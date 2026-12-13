// src/shared/protocol.ts
var RPC_PATH = "/api/skill-manager/rpc";
var METADATA_FILE = ".dsh-skill-manager.json";
var MANAGER_DIR = ".manager";
var MAX_RPC_BODY_BYTES = 64 * 1024;
var SKILLS_SH_ORIGIN = "https://www.skills.sh";
var MAX_SEARCH_QUERY_LENGTH = 100;
var SEARCH_RESULT_LIMIT = 12;
var SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var SHA256_PATTERN = /^[a-f0-9]{64}$/;
var SOURCE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
function isSkillName(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 64 && SKILL_NAME_PATTERN.test(value);
}
function isSourceId(value) {
  if (typeof value !== "string" || value.length > 200) return false;
  const segments = value.split("/");
  return segments.length === 3 && segments.every((segment) => SOURCE_SEGMENT_PATTERN.test(segment));
}
function isSha256(value) {
  return typeof value === "string" && SHA256_PATTERN.test(value);
}
function skillPageUrl(sourceId) {
  return `${SKILLS_SH_ORIGIN}/${sourceId}`;
}

// src/host/manager.ts
import { readdir as readdir2 } from "node:fs/promises";

// src/host/errors.ts
var SkillOperationError = class extends Error {
  code;
  status;
  constructor(code, status, message) {
    super(message);
    this.name = "SkillOperationError";
    this.code = code;
    this.status = status;
  }
};

// src/host/skills-sh.ts
import { parse as parseYaml } from "yaml";

// src/shared/guards.ts
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonEmptyString(value, maxLength = 512) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}
function isNullableInstalls(value) {
  return value === null || typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// src/host/read-limited.ts
async function readTextLimited(stream, maxBytes) {
  if (stream === null) return "";
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return void 0;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

// src/host/skills-sh.ts
var DEFAULT_SEARCH_TIMEOUT_MS = 1e4;
var DEFAULT_SNAPSHOT_TIMEOUT_MS = 15e3;
var DEFAULT_MAX_SEARCH_BYTES = 2 * 1024 * 1024;
var DEFAULT_MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024;
var DEFAULT_DESCRIPTION_CONCURRENCY = 4;
var MAX_SNAPSHOT_FILES = 200;
var MAX_DESCRIPTION_LENGTH = 4096;
var SkillsShError = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.name = "SkillsShError";
    this.code = code;
  }
};
function isAbortLike(error) {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}
function upstreamError(error) {
  if (error instanceof SkillsShError) return error;
  if (isAbortLike(error)) return new SkillsShError("timeout", "Skills.sh did not respond in time");
  return new SkillsShError("upstream", "Skills.sh request failed");
}
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new SkillsShError("invalid-response", "Skills.sh returned invalid JSON");
  }
}
function parseSearchItem(value) {
  if (!isRecord(value)) return void 0;
  if (!isSourceId(value.id)) return void 0;
  const segments = value.id.split("/");
  const sourceRepo = segments.slice(0, 2).join("/");
  if (value.source !== sourceRepo) return void 0;
  if (value.skillId !== segments[2]) return void 0;
  if (!isNonEmptyString(value.name, 200)) return void 0;
  if (!isNullableInstalls(value.installs)) return void 0;
  const description = isNonEmptyString(value.description, MAX_DESCRIPTION_LENGTH) ? value.description.trim() : null;
  return {
    sourceId: value.id,
    name: value.name,
    sourceRepo,
    description,
    installs: value.installs,
    pageUrl: skillPageUrl(value.id)
  };
}
function descriptionFromSkillMarkdown(contents) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents);
  if (match === null) throw new SkillsShError("invalid-response", "SKILL.md has no frontmatter");
  let frontmatter;
  try {
    frontmatter = parseYaml(match[1] ?? "");
  } catch {
    throw new SkillsShError("invalid-response", "SKILL.md frontmatter is invalid");
  }
  if (!isRecord(frontmatter) || typeof frontmatter.description !== "string") {
    throw new SkillsShError("invalid-response", "SKILL.md has no description");
  }
  const description = frontmatter.description.trim();
  if (description.length === 0) throw new SkillsShError("invalid-response", "SKILL.md description is empty");
  return description.slice(0, MAX_DESCRIPTION_LENGTH);
}
async function mapWithConcurrency(items, limit, run) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (; ; ) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await run(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}
function createSkillsShClient(options = {}) {
  const fetcher = options.fetch ?? fetch;
  const searchTimeoutMs = options.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS;
  const snapshotTimeoutMs = options.snapshotTimeoutMs ?? DEFAULT_SNAPSHOT_TIMEOUT_MS;
  const maxSearchBytes = options.maxSearchBytes ?? DEFAULT_MAX_SEARCH_BYTES;
  const maxSnapshotBytes = options.maxSnapshotBytes ?? DEFAULT_MAX_SNAPSHOT_BYTES;
  const descriptionConcurrency = options.descriptionConcurrency ?? DEFAULT_DESCRIPTION_CONCURRENCY;
  async function requestText(url, timeoutMs, maxBytes) {
    let response;
    try {
      response = await fetcher(url, {
        redirect: "error",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (error) {
      throw upstreamError(error);
    }
    if (response.status === 404) throw new SkillsShError("not-found", "Skills.sh has no snapshot for this skill");
    if (!response.ok) throw new SkillsShError("upstream", `Skills.sh answered HTTP ${response.status}`);
    if (response.url !== "" && new URL(response.url).origin !== SKILLS_SH_ORIGIN) {
      throw new SkillsShError("upstream", "Skills.sh answered from a foreign origin");
    }
    let text;
    try {
      text = await readTextLimited(response.body, maxBytes);
    } catch (error) {
      throw upstreamError(error);
    }
    if (text === void 0) throw new SkillsShError("too-large", "Skills.sh response is too large");
    return text;
  }
  const snapshots = /* @__PURE__ */ new Map();
  function fetchSnapshot(sourceId) {
    const pending = snapshots.get(sourceId);
    if (pending !== void 0) return pending;
    const request = (async () => {
      if (!isSourceId(sourceId)) throw new SkillsShError("invalid-response", "invalid source id");
      const encoded = sourceId.split("/").map((segment) => encodeURIComponent(segment)).join("/");
      const text = await requestText(
        new URL(`/api/download/${encoded}`, SKILLS_SH_ORIGIN),
        snapshotTimeoutMs,
        maxSnapshotBytes
      );
      const parsed = parseJson(text);
      if (!isRecord(parsed) || !Array.isArray(parsed.files) || parsed.files.length > MAX_SNAPSHOT_FILES) {
        throw new SkillsShError("invalid-response", "Skills.sh snapshot is malformed");
      }
      const files = [];
      for (const file of parsed.files) {
        if (!isRecord(file) || typeof file.path !== "string" || typeof file.contents !== "string") {
          throw new SkillsShError("invalid-response", "Skills.sh snapshot is malformed");
        }
        files.push({ path: file.path, contents: file.contents });
      }
      return { files };
    })();
    snapshots.set(sourceId, request);
    void request.finally(() => {
      if (snapshots.get(sourceId) === request) snapshots.delete(sourceId);
    }).catch(() => void 0);
    return request;
  }
  async function loadDescription(sourceId) {
    const snapshot = await fetchSnapshot(sourceId);
    const skillFile = snapshot.files.find((file) => file.path === "SKILL.md");
    if (skillFile === void 0) {
      throw new SkillsShError("invalid-response", "Skills.sh snapshot has no SKILL.md");
    }
    return descriptionFromSkillMarkdown(skillFile.contents);
  }
  return {
    download: fetchSnapshot,
    async search(query) {
      const url = new URL("/api/search", SKILLS_SH_ORIGIN);
      url.searchParams.set("q", query.trim());
      url.searchParams.set("limit", String(SEARCH_RESULT_LIMIT));
      const parsed = parseJson(await requestText(url, searchTimeoutMs, maxSearchBytes));
      if (!isRecord(parsed) || !Array.isArray(parsed.skills)) {
        throw new SkillsShError("invalid-response", "Skills.sh search response is malformed");
      }
      const warnings = [];
      const items = [];
      for (const raw of parsed.skills.slice(0, SEARCH_RESULT_LIMIT)) {
        const item = parseSearchItem(raw);
        if (item !== void 0) {
          items.push(item);
          continue;
        }
        const sourceId = isRecord(raw) && typeof raw.id === "string" ? raw.id : null;
        warnings.push(
          sourceId !== null && sourceId.split("/").length === 2 ? `${sourceId}: not hosted on Skills.sh` : "Skills.sh returned an invalid search result"
        );
      }
      const described = await mapWithConcurrency(items, descriptionConcurrency, async (item) => {
        if (item.description !== null) return { ...item, warning: null };
        try {
          return { ...item, description: await loadDescription(item.sourceId), warning: null };
        } catch {
          return { ...item, description: null, warning: `${item.sourceId}: description unavailable` };
        }
      });
      const results = [];
      for (const item of described) {
        if (item.warning !== null) warnings.push(item.warning);
        results.push({
          sourceId: item.sourceId,
          name: item.name,
          description: item.description,
          sourceRepo: item.sourceRepo,
          installs: item.installs,
          pageUrl: item.pageUrl
        });
      }
      return { results, warnings };
    }
  };
}

// src/host/content.ts
import { createHash } from "node:crypto";
import { parse as parseYaml2 } from "yaml";

// src/host/paths.ts
import { isAbsolute, relative } from "node:path";
var INVALID_WINDOWS_CHARS = /[<>:"|?*\u0000-\u001f]/;
var RESERVED_WINDOWS_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
var DRIVE_LETTER = /^[A-Za-z]:/;
function validateRelativePath(path) {
  if (typeof path !== "string" || path.length === 0) return "path must be a non-empty string";
  if (path.length > 1024) return "path is too long";
  if (path.startsWith("/") || path.startsWith("\\")) return "path must be relative";
  if (DRIVE_LETTER.test(path)) return "path must not contain a drive letter";
  if (path.includes("\\")) return "path must use forward slashes";
  if (path.includes("\0")) return "path must not contain NUL";
  const segments = path.split("/");
  if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
    return "path must not contain empty, dot, or parent segments";
  }
  for (const segment of segments) {
    if (segment.length > 255) return "path segment is too long";
    if (segment.endsWith(".") || segment.endsWith(" ")) return "path segments must not end with a dot or space";
    if (INVALID_WINDOWS_CHARS.test(segment)) return "path contains characters Windows cannot store";
    if (RESERVED_WINDOWS_NAME.test(segment)) return "path uses a reserved Windows device name";
  }
  if (segments[0] === MANAGER_DIR) return `path must not use ${MANAGER_DIR}`;
  if (segments.includes(METADATA_FILE)) return `path must not use ${METADATA_FILE}`;
  return void 0;
}
function isSafeRelativePath(path) {
  return validateRelativePath(path) === void 0;
}
function isWithinRoot(root, candidate) {
  const rel = relative(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
}
function hasPathConflicts(paths) {
  const lowered = paths.map((path) => path.toLowerCase()).sort();
  for (let index = 1; index < lowered.length; index += 1) {
    if (lowered[index] === lowered[index - 1]) return true;
    if (lowered[index]?.startsWith(`${lowered[index - 1]}/`) === true) return true;
  }
  return false;
}

// src/host/content.ts
var MAX_SKILL_FILES = 200;
var MAX_SKILL_FILE_BYTES = 2 * 1024 * 1024;
var MAX_SKILL_TOTAL_BYTES = 8 * 1024 * 1024;
var MAX_DESCRIPTION_LENGTH2 = 4096;
function comparePaths(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}
function byteLength(text) {
  return Buffer.byteLength(text, "utf8");
}
function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
function sha256Bytes(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function buildFileRecords(files) {
  return [...files].sort((left, right) => comparePaths(left.path, right.path)).map((file) => ({ path: file.path, size: byteLength(file.contents), sha256: sha256(file.contents) }));
}
function computeContentHash(files) {
  const hash = createHash("sha256");
  for (const file of [...files].sort((left, right) => comparePaths(left.path, right.path))) {
    hash.update(file.path);
    hash.update("\0");
    hash.update(String(file.size));
    hash.update("\0");
    hash.update(file.sha256);
    hash.update("\n");
  }
  return hash.digest("hex");
}
function isManagedFileRecord(value) {
  return isRecord(value) && isSafeRelativePath(value.path) && typeof value.size === "number" && Number.isSafeInteger(value.size) && value.size >= 0 && value.size <= MAX_SKILL_FILE_BYTES && isSha256(value.sha256);
}
function parseSkillFrontmatter(contents) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents);
  if (match === null) return void 0;
  let parsed;
  try {
    parsed = parseYaml2(match[1] ?? "");
  } catch {
    return void 0;
  }
  if (!isRecord(parsed)) return void 0;
  if (!isSkillName(parsed.name)) return void 0;
  if (!isNonEmptyString(parsed.description, MAX_DESCRIPTION_LENGTH2)) return void 0;
  return { name: parsed.name, description: parsed.description.trim() };
}

// src/host/snapshot.ts
var SnapshotError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "SnapshotError";
  }
};
function prepareSnapshot(sourceId, snapshot) {
  if (!isSourceId(sourceId)) throw new SnapshotError("invalid source id");
  if (!Array.isArray(snapshot.files) || snapshot.files.length === 0) {
    throw new SnapshotError("snapshot has no files");
  }
  if (snapshot.files.length > MAX_SKILL_FILES) throw new SnapshotError("snapshot has too many files");
  const files = [];
  let totalBytes = 0;
  for (const raw of snapshot.files) {
    if (!isRecord(raw) || typeof raw.path !== "string" || typeof raw.contents !== "string") {
      throw new SnapshotError("snapshot contains a malformed file");
    }
    const reason = validateRelativePath(raw.path);
    if (reason !== void 0) throw new SnapshotError(`unsafe snapshot path: ${reason}`);
    if (raw.contents.includes("\0")) throw new SnapshotError("snapshot contains a NUL byte");
    const size = byteLength(raw.contents);
    if (size > MAX_SKILL_FILE_BYTES) throw new SnapshotError(`${raw.path}: file is too large`);
    totalBytes += size;
    if (totalBytes > MAX_SKILL_TOTAL_BYTES) throw new SnapshotError("snapshot is too large");
    files.push({ path: raw.path, contents: raw.contents });
  }
  const paths = files.map((file) => file.path);
  if (hasPathConflicts(paths)) throw new SnapshotError("snapshot paths collide");
  const skillFile = files.find((file) => file.path === "SKILL.md");
  if (skillFile === void 0) throw new SnapshotError("snapshot has no root SKILL.md");
  const frontmatter = parseSkillFrontmatter(skillFile.contents);
  if (frontmatter === void 0) throw new SnapshotError("SKILL.md has no valid name and description");
  const records = buildFileRecords(files);
  return {
    sourceId,
    name: frontmatter.name,
    description: frontmatter.description,
    contentHash: computeContentHash(records),
    files: records,
    totalBytes,
    contents: files
  };
}
function contentSummaryOf(skill) {
  return {
    sourceId: skill.sourceId,
    name: skill.name,
    description: skill.description,
    contentHash: skill.contentHash,
    files: skill.files,
    totalBytes: skill.totalBytes
  };
}

// src/host/store.ts
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { lstat, open, readdir, readFile } from "node:fs/promises";
var MAX_METADATA_BYTES = 256 * 1024;
function expandHomePath(path) {
  if (path === "~") return homedir();
  if (path.startsWith("~/") || path.startsWith("~\\")) return join(homedir(), path.slice(2));
  return path;
}
function resolveDshHome(env = process.env) {
  const configured = env.DSH_HOME;
  const selected = configured !== void 0 && configured.trim().length > 0 ? configured : join(homedir(), ".dsh");
  return resolve(expandHomePath(selected));
}
function resolveSkillRoot(env = process.env) {
  return join(resolveDshHome(env), "skills");
}
function isIsoDate(value) {
  if (typeof value !== "string" || value.length > 64) return false;
  return !Number.isNaN(Date.parse(value));
}
function parseRecord(value, directoryName) {
  if (!isRecord(value)) return void 0;
  if (value.schemaVersion !== 1) return void 0;
  if (!isSourceId(value.sourceId)) return void 0;
  if (!isSkillName(value.name) || value.name !== directoryName) return void 0;
  if (!isNonEmptyString(value.description, 4096)) return void 0;
  if (!isNullableInstalls(value.installs)) return void 0;
  if (value.pageUrl !== skillPageUrl(value.sourceId)) return void 0;
  if (!isIsoDate(value.installedAt)) return void 0;
  if (!isSha256(value.contentHash)) return void 0;
  if (!Array.isArray(value.files) || !value.files.every(isManagedFileRecord)) return void 0;
  if (value.files.length > 0) {
    if (!value.files.some((file) => file.path === "SKILL.md")) return void 0;
    if (computeContentHash(value.files) !== value.contentHash) return void 0;
  }
  return {
    schemaVersion: 1,
    sourceId: value.sourceId,
    name: value.name,
    description: value.description,
    installs: value.installs,
    pageUrl: value.pageUrl,
    installedAt: value.installedAt,
    contentHash: value.contentHash,
    modified: false,
    files: value.files
  };
}
async function readFileLimited(path, maxBytes) {
  let handle;
  try {
    handle = await open(path, "r");
    const stats = await handle.stat();
    if (!stats.isFile() || stats.size > maxBytes) return void 0;
    return await handle.readFile();
  } catch {
    return void 0;
  } finally {
    await handle?.close().catch(() => void 0);
  }
}
function summaryOf(record, modified) {
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash,
    modified
  };
}
async function collectSkillFiles(directory) {
  const files = [];
  let totalBytes = 0;
  async function walk(current, prefix, depth) {
    if (depth > 32) return false;
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return false;
    }
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (prefix === "" && entry.name === METADATA_FILE) continue;
      if (entry.isSymbolicLink()) return false;
      const relativePath = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      if (validateRelativePath(relativePath) !== void 0) return false;
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        if (!await walk(path, relativePath, depth + 1)) return false;
        continue;
      }
      if (!entry.isFile()) return false;
      let stats;
      try {
        stats = await lstat(path);
      } catch {
        return false;
      }
      if (!stats.isFile() || stats.isSymbolicLink() || stats.size > MAX_SKILL_FILE_BYTES) return false;
      totalBytes += stats.size;
      if (totalBytes > MAX_SKILL_TOTAL_BYTES || files.length >= MAX_SKILL_FILES) return false;
      let contents;
      try {
        contents = await readFile(path);
      } catch {
        return false;
      }
      files.push({ path: relativePath, size: stats.size, sha256: sha256Bytes(contents) });
    }
    return true;
  }
  if (!await walk(directory, "", 0)) return void 0;
  files.sort((left, right) => comparePaths(left.path, right.path));
  return { files, totalBytes };
}
async function inspectManagedSkill(root, name2) {
  if (!isSkillName(name2) || name2 === MANAGER_DIR) return { kind: "invalid", warning: `${name2}: invalid skill name` };
  const directory = join(root, name2);
  if (!isWithinRoot(root, directory)) return { kind: "invalid", warning: `${name2}: path outside the skill root` };
  let directoryStats;
  try {
    directoryStats = await lstat(directory);
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return { kind: "absent" };
    return { kind: "invalid", warning: `${name2}: could not inspect the directory` };
  }
  if (directoryStats.isSymbolicLink()) return { kind: "invalid", warning: `${name2}: skipped a symbolic link` };
  if (!directoryStats.isDirectory()) return { kind: "invalid", warning: `${name2}: not a directory` };
  const metadataPath = join(directory, METADATA_FILE);
  let metadataStats;
  try {
    metadataStats = await lstat(metadataPath);
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return { kind: "unmanaged" };
    return { kind: "invalid", warning: `${name2}: could not read its manager record` };
  }
  if (!metadataStats.isFile() || metadataStats.isSymbolicLink()) {
    return { kind: "invalid", warning: `${name2}: its manager record is not a regular file` };
  }
  const raw = await readFileLimited(metadataPath, MAX_METADATA_BYTES);
  if (raw === void 0) return { kind: "invalid", warning: `${name2}: its manager record is unreadable or too large` };
  let parsed;
  try {
    parsed = JSON.parse(raw.toString("utf8"));
  } catch {
    return { kind: "invalid", warning: `${name2}: its manager record is not valid JSON` };
  }
  const record = parseRecord(parsed, name2);
  if (record === void 0) return { kind: "invalid", warning: `${name2}: its manager record is invalid` };
  let skillFileStats;
  try {
    skillFileStats = await lstat(join(directory, "SKILL.md"));
  } catch {
    return { kind: "invalid", warning: `${name2}: its SKILL.md is missing` };
  }
  if (!skillFileStats.isFile() || skillFileStats.isSymbolicLink()) {
    return { kind: "invalid", warning: `${name2}: its SKILL.md is not a regular file` };
  }
  let modified = false;
  if (record.files.length > 0) {
    const collected = await collectSkillFiles(directory);
    modified = collected === void 0 || computeContentHash(collected.files) !== record.contentHash;
  }
  return { kind: "managed", record: { ...record, modified }, modified };
}
async function readManagedSkills(root = resolveSkillRoot()) {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return { skills: [], warnings: [] };
    throw error;
  }
  const skills = [];
  const warnings = [];
  const ordered = [...entries].sort((left, right) => left.name.localeCompare(right.name));
  for (const entry of ordered) {
    const name2 = entry.name;
    if (name2 === MANAGER_DIR || !isSkillName(name2)) continue;
    if (entry.isSymbolicLink()) {
      warnings.push(`${name2}: skipped a symbolic link`);
      continue;
    }
    if (!entry.isDirectory()) continue;
    const inspection = await inspectManagedSkill(root, name2);
    if (inspection.kind === "managed") {
      skills.push(summaryOf(inspection.record, inspection.modified));
    } else if (inspection.kind === "invalid") {
      warnings.push(inspection.warning);
    }
  }
  return { skills, warnings };
}

// src/host/transaction.ts
import { randomUUID } from "node:crypto";
import { lstat as lstat2, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join as join2, resolve as resolve2 } from "node:path";
var defaultRename = async (oldPath, newPath) => {
  await rename(oldPath, newPath);
};
async function ensureDirectory(path, label) {
  await mkdir(path, { recursive: true });
  const stats = await lstat2(path);
  if (!stats.isDirectory() || stats.isSymbolicLink()) {
    throw new SkillOperationError("io-error", 500, `${label} is not a safe directory`);
  }
}
async function ensureRoots(root) {
  await ensureDirectory(root, "skill root");
  const manager = join2(root, MANAGER_DIR);
  await ensureDirectory(manager, "manager directory");
  try {
    await lstat2(join2(manager, "SKILL.md"));
    throw new SkillOperationError("io-error", 500, "manager directory contains a SKILL.md");
  } catch (error) {
    if (error instanceof SkillOperationError) throw error;
    if (error.code !== "ENOENT") {
      throw new SkillOperationError("io-error", 500, "manager directory is not readable");
    }
  }
}
async function createTransaction(root) {
  await ensureRoots(root);
  const dir = join2(root, MANAGER_DIR, randomUUID());
  const stage = join2(dir, "stage");
  const backup = join2(dir, "backup");
  await mkdir(stage, { recursive: true });
  return { dir, stage, backup };
}
async function discardTransaction(paths) {
  await rm(paths.dir, { recursive: true, force: true }).catch(() => void 0);
}
async function stageSkill(stage, skill, options) {
  for (const file of skill.contents) {
    const target = resolve2(stage, ...file.path.split("/"));
    if (!isWithinRoot(stage, target)) {
      throw new SkillOperationError("io-error", 500, "snapshot path escaped the stage directory");
    }
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.contents, { encoding: "utf8", flag: "wx" });
  }
  const record = {
    schemaVersion: 1,
    sourceId: skill.sourceId,
    name: skill.name,
    description: skill.description,
    installs: options.installs ?? null,
    pageUrl: skillPageUrl(skill.sourceId),
    installedAt: options.installedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
    contentHash: skill.contentHash,
    files: skill.files
  };
  await writeFile(join2(stage, METADATA_FILE), `${JSON.stringify(record, null, 2)}
`, {
    encoding: "utf8",
    flag: "wx"
  });
}
function summaryOf2(skill, options) {
  return {
    name: skill.name,
    description: skill.description,
    sourceId: skill.sourceId,
    installs: options.installs ?? null,
    pageUrl: skillPageUrl(skill.sourceId),
    installedAt: options.installedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
    contentHash: skill.contentHash,
    modified: false
  };
}
async function commitSkill(root, skill, options = {}) {
  const renameImpl = options.renameImpl ?? defaultRename;
  const target = join2(root, skill.name);
  if (!isWithinRoot(root, target) || target === root) {
    throw new SkillOperationError("invalid-name", 400, "skill name escapes the skill root");
  }
  const paths = await createTransaction(root);
  let movedOld = false;
  try {
    const effective = { ...options, installedAt: options.installedAt ?? (/* @__PURE__ */ new Date()).toISOString() };
    await stageSkill(paths.stage, skill, effective);
    try {
      await lstat2(target);
      await renameImpl(target, paths.backup);
      movedOld = true;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    try {
      await renameImpl(paths.stage, target);
    } catch (error) {
      if (movedOld) await renameImpl(paths.backup, target).catch(() => void 0);
      throw error;
    }
    await rm(paths.backup, { recursive: true, force: true }).catch(() => void 0);
    return summaryOf2(skill, effective);
  } catch (error) {
    if (error instanceof SkillOperationError) throw error;
    throw new SkillOperationError("io-error", 500, `could not install ${skill.name}`);
  } finally {
    await discardTransaction(paths);
  }
}
async function removeSkill(root, name2, renameImpl = defaultRename) {
  const target = join2(root, name2);
  if (!isWithinRoot(root, target) || target === root) {
    throw new SkillOperationError("invalid-name", 400, "skill name escapes the skill root");
  }
  const paths = await createTransaction(root);
  try {
    await renameImpl(target, paths.backup);
    try {
      await rm(paths.backup, { recursive: true, force: true });
    } catch {
      await renameImpl(paths.backup, target).catch(() => void 0);
      throw new SkillOperationError("io-error", 500, `could not remove ${name2}`);
    }
  } catch (error) {
    if (error instanceof SkillOperationError) throw error;
    throw new SkillOperationError("io-error", 500, `could not remove ${name2}`);
  } finally {
    await discardTransaction(paths);
  }
}

// src/host/manager.ts
function publicSummary(record) {
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash,
    modified: record.modified
  };
}
function requireName(name2) {
  if (!isSkillName(name2)) throw new SkillOperationError("invalid-name", 400, "invalid skill name");
}
var SkillManager = class {
  /** The single user-level skill root this plugin is allowed to manage. */
  root;
  skillsSh;
  locks = /* @__PURE__ */ new Map();
  constructor(options = {}) {
    this.root = options.root ?? resolveSkillRoot();
    this.skillsSh = options.skillsSh ?? createSkillsShClient();
  }
  /** Return the offline list of managed skills and any skipped records. */
  list() {
    return readManagedSkills(this.root);
  }
  /** Search Skills.sh and load descriptions for the returned hits. */
  search(query) {
    return this.skillsSh.search(query);
  }
  /** Install a selected snapshot, requiring explicit confirmation to replace. */
  async install(sourceId, confirm = false, expectedCurrentHash, expectedIncomingHash) {
    if (!isSourceId(sourceId)) throw new SkillOperationError("invalid-source", 400, "invalid source id");
    const prepared = await this.fetchPrepared(sourceId);
    return this.withLock(prepared.name, async () => {
      const collision = await this.findCaseCollision(prepared.name);
      if (collision !== void 0) {
        return {
          status: "conflict",
          reason: "case-collision",
          message: `${collision} already occupies this name on a case-insensitive filesystem`
        };
      }
      const inspection = await inspectManagedSkill(this.root, prepared.name);
      if (inspection.kind === "absent") {
        const skill2 = await commitSkill(this.root, prepared);
        return { status: "installed", skill: skill2 };
      }
      if (inspection.kind === "unmanaged") {
        return {
          status: "conflict",
          reason: "unmanaged",
          message: "a skill with this name was installed by hand; it was not changed"
        };
      }
      if (inspection.kind === "invalid") {
        return {
          status: "conflict",
          reason: inspection.warning.includes("not a directory") ? "not-directory" : "invalid-target",
          message: "the existing entry is not a managed skill directory; it was not changed"
        };
      }
      const record = inspection.record;
      if (inspection.modified) {
        return {
          status: "conflict",
          reason: "local-modified",
          message: "the installed copy has local changes; it was not changed"
        };
      }
      if (record.sourceId !== prepared.sourceId) {
        return {
          status: "conflict",
          reason: "different-source",
          message: "a skill with this name came from another source; it was not changed"
        };
      }
      if (record.contentHash === prepared.contentHash) {
        return { status: "already-installed", skill: publicSummary(record) };
      }
      if (!confirm) {
        return {
          status: "confirmation-required",
          reason: "reinstall",
          current: publicSummary(record),
          incoming: contentSummaryOf(prepared)
        };
      }
      if (expectedCurrentHash !== record.contentHash || expectedIncomingHash !== prepared.contentHash) {
        return {
          status: "conflict",
          reason: "state-changed",
          message: "the skill or snapshot changed while waiting for confirmation; review it again"
        };
      }
      const skill = await commitSkill(this.root, prepared, {
        installs: record.installs,
        installedAt: record.installedAt
      });
      return { status: "installed", skill };
    });
  }
  /** Check for an update without writing anything. */
  async checkUpdate(name2) {
    requireName(name2);
    const inspection = await inspectManagedSkill(this.root, name2);
    if (inspection.kind !== "managed") {
      throw new SkillOperationError("not-managed", 409, "only managed skills can be updated");
    }
    if (inspection.modified) return { status: "local-modified", skill: publicSummary(inspection.record) };
    const prepared = await this.fetchPrepared(inspection.record.sourceId);
    if (prepared.contentHash === inspection.record.contentHash) {
      return { status: "up-to-date", skill: publicSummary(inspection.record) };
    }
    return {
      status: "update-available",
      skill: publicSummary(inspection.record),
      incoming: contentSummaryOf(prepared)
    };
  }
  /** Replace a managed skill after an explicit, hash-bound confirmation. */
  async update(name2, confirm = false, expectedCurrentHash, expectedIncomingHash) {
    requireName(name2);
    return this.withLock(name2, async () => {
      const inspection = await inspectManagedSkill(this.root, name2);
      if (inspection.kind !== "managed") {
        throw new SkillOperationError("not-managed", 409, "only managed skills can be updated");
      }
      if (inspection.modified) return { status: "local-modified", skill: publicSummary(inspection.record) };
      const record = inspection.record;
      const prepared = await this.fetchPrepared(record.sourceId);
      if (prepared.contentHash === record.contentHash) {
        return { status: "up-to-date", skill: publicSummary(record) };
      }
      if (!confirm) {
        return {
          status: "confirmation-required",
          current: publicSummary(record),
          incoming: contentSummaryOf(prepared)
        };
      }
      if (expectedCurrentHash !== record.contentHash || expectedIncomingHash !== prepared.contentHash) {
        throw new SkillOperationError("state-changed", 409, "the skill or snapshot changed while waiting for confirmation");
      }
      const skill = await commitSkill(this.root, prepared, {
        installs: record.installs,
        installedAt: record.installedAt
      });
      return { status: "updated", skill };
    });
  }
  /** Remove only an unmodified managed skill after confirmation. */
  async uninstall(name2, confirm = false, expectedCurrentHash) {
    requireName(name2);
    return this.withLock(name2, async () => {
      const inspection = await inspectManagedSkill(this.root, name2);
      if (inspection.kind !== "managed") {
        throw new SkillOperationError("not-managed", 409, "only managed skills can be uninstalled");
      }
      if (inspection.modified) return { status: "local-modified", skill: publicSummary(inspection.record) };
      if (!confirm) return { status: "confirmation-required", skill: publicSummary(inspection.record) };
      if (expectedCurrentHash !== inspection.record.contentHash) {
        throw new SkillOperationError("state-changed", 409, "the skill changed while waiting for confirmation");
      }
      await removeSkill(this.root, name2);
      return { status: "removed", name: name2 };
    });
  }
  async fetchPrepared(sourceId) {
    if (this.skillsSh.download === void 0) {
      throw new SkillOperationError("source-unavailable", 502, "Skills.sh snapshots are unavailable");
    }
    try {
      return prepareSnapshot(sourceId, await this.skillsSh.download(sourceId));
    } catch (error) {
      if (error instanceof SnapshotError) {
        throw new SkillOperationError("invalid-snapshot", 502, "Skills.sh returned an unsafe skill snapshot");
      }
      throw error;
    }
  }
  async findCaseCollision(name2) {
    let entries;
    try {
      entries = await readdir2(this.root, { withFileTypes: true });
    } catch {
      return void 0;
    }
    const lowered = name2.toLowerCase();
    return entries.find((entry) => entry.name !== name2 && entry.name.toLowerCase() === lowered)?.name;
  }
  async withLock(key, run) {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release = () => void 0;
    const gate = new Promise((resolve3) => {
      release = resolve3;
    });
    const queued = previous.then(() => gate);
    this.locks.set(key, queued);
    await previous.catch(() => void 0);
    try {
      return await run();
    } finally {
      release();
      if (this.locks.get(key) === queued) this.locks.delete(key);
    }
  }
};

// src/host/rpc.ts
var JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
};
function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}
function failure(status, code, message) {
  return jsonResponse(status, { ok: false, error: { code, message } });
}
function isJsonMediaType(value) {
  if (value === null) return false;
  return value.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}
function optionalBoolean(value) {
  if (value === void 0) return void 0;
  if (typeof value === "boolean") return value;
  return null;
}
function optionalHash(value) {
  if (value === void 0) return void 0;
  if (isSha256(value)) return value;
  return null;
}
async function operation(run) {
  try {
    return jsonResponse(200, { ok: true, data: await run() });
  } catch (error) {
    if (error instanceof SkillOperationError) {
      return failure(error.status, error.code, error.message);
    }
    if (error instanceof SkillsShError) {
      if (error.code === "timeout") return failure(504, "upstream-timeout", "Skills.sh did not respond in time");
      if (error.code === "too-large") return failure(502, "upstream-too-large", "Skills.sh returned too much data");
      if (error.code === "not-found") return failure(502, "source-unavailable", "Skills.sh has no snapshot for this skill");
      return failure(502, "upstream-error", "Skills.sh request failed");
    }
    return failure(500, "internal", "the Host could not complete the operation");
  }
}
async function readBodyLimited(request, maxBytes) {
  const declared = request.headers.get("content-length");
  if (declared !== null) {
    const length = Number(declared);
    if (!Number.isSafeInteger(length) || length < 0 || length > maxBytes) return void 0;
  }
  return readTextLimited(request.body, maxBytes);
}
function createRpcRoute(manager, logger) {
  return async (request) => {
    if (request.method !== "POST") return failure(405, "method-not-allowed", "use POST");
    if (!isJsonMediaType(request.headers.get("content-type"))) {
      return failure(415, "unsupported-media-type", "content type must be application/json");
    }
    const body = await readBodyLimited(request, MAX_RPC_BODY_BYTES);
    if (body === void 0) return failure(413, "payload-too-large", "request body is too large");
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      return failure(400, "invalid-json", "request body must be valid JSON");
    }
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return failure(400, "invalid-request", "request body must be a JSON object");
    }
    const action = Reflect.get(payload, "action");
    if (action === "list") {
      try {
        const data = await manager.list();
        return jsonResponse(200, { ok: true, data });
      } catch (error) {
        logger?.error("skill-manager: list failed", error);
        return failure(500, "internal", "the Host could not read the managed skill list");
      }
    }
    if (action === "search") {
      const query = Reflect.get(payload, "query");
      if (typeof query !== "string") {
        return failure(400, "invalid-query", "query must be a string");
      }
      const trimmed = query.trim();
      if (trimmed.length === 0 || trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
        return failure(400, "invalid-query", `query must be 1-${MAX_SEARCH_QUERY_LENGTH} characters`);
      }
      try {
        const data = await manager.search(trimmed);
        return jsonResponse(200, { ok: true, data });
      } catch (error) {
        if (error instanceof SkillsShError && error.code === "timeout") {
          return failure(504, "upstream-timeout", "Skills.sh did not respond in time");
        }
        if (error instanceof SkillsShError && error.code === "too-large") {
          return failure(502, "upstream-too-large", "Skills.sh returned too much data");
        }
        logger?.error("skill-manager: search failed", error);
        return failure(502, "upstream-error", "Skills.sh search failed");
      }
    }
    if (action === "install") {
      const sourceId = Reflect.get(payload, "sourceId");
      if (!isSourceId(sourceId)) return failure(400, "invalid-source", "sourceId must be owner/repo/skill");
      const confirm = optionalBoolean(Reflect.get(payload, "confirm"));
      const expectedCurrentHash = optionalHash(Reflect.get(payload, "expectedCurrentHash"));
      const expectedIncomingHash = optionalHash(Reflect.get(payload, "expectedIncomingHash"));
      if (confirm === null || expectedCurrentHash === null || expectedIncomingHash === null) {
        return failure(400, "invalid-request", "confirmation fields are malformed");
      }
      return operation(() => manager.install(sourceId, confirm, expectedCurrentHash, expectedIncomingHash));
    }
    if (action === "update-check") {
      const name2 = Reflect.get(payload, "name");
      if (!isSkillName(name2)) return failure(400, "invalid-name", "invalid skill name");
      return operation(() => manager.checkUpdate(name2));
    }
    if (action === "update") {
      const name2 = Reflect.get(payload, "name");
      if (!isSkillName(name2)) return failure(400, "invalid-name", "invalid skill name");
      const confirm = optionalBoolean(Reflect.get(payload, "confirm"));
      const expectedCurrentHash = optionalHash(Reflect.get(payload, "expectedCurrentHash"));
      const expectedIncomingHash = optionalHash(Reflect.get(payload, "expectedIncomingHash"));
      if (confirm === null || expectedCurrentHash === null || expectedIncomingHash === null) {
        return failure(400, "invalid-request", "confirmation fields are malformed");
      }
      return operation(() => manager.update(name2, confirm, expectedCurrentHash, expectedIncomingHash));
    }
    if (action === "uninstall") {
      const name2 = Reflect.get(payload, "name");
      if (!isSkillName(name2)) return failure(400, "invalid-name", "invalid skill name");
      const confirm = optionalBoolean(Reflect.get(payload, "confirm"));
      const expectedCurrentHash = optionalHash(Reflect.get(payload, "expectedCurrentHash"));
      if (confirm === null || expectedCurrentHash === null) {
        return failure(400, "invalid-request", "confirmation fields are malformed");
      }
      return operation(() => manager.uninstall(name2, confirm, expectedCurrentHash));
    }
    return failure(400, "unknown-action", "unsupported action");
  };
}

// src/host/index.ts
var name = "skill-manager";
var inject = ["connection"];
function apply(ctx) {
  const manager = new SkillManager();
  const route = createRpcRoute(manager, ctx.logger);
  ctx.effect(
    () => ctx.connection.fetch.register({
      path: RPC_PATH,
      methods: ["POST"],
      requestBody: "buffered",
      fetch: route
    }),
    "skill-manager: authenticated RPC route"
  );
}
export {
  apply,
  inject,
  name
};
