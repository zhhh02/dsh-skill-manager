// src/shared/protocol.ts
var RPC_PATH = "/api/skill-manager/rpc";
var METADATA_FILE = ".dsh-skill-manager.json";
var MANAGER_DIR = ".manager";
var MAX_RPC_BODY_BYTES = 64 * 1024;
var SKILLS_SH_ORIGIN = "https://www.skills.sh";
var MAX_SEARCH_QUERY_LENGTH = 100;
var SEARCH_RESULT_LIMIT = 12;
var SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var SOURCE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
function isSkillName(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 64 && SKILL_NAME_PATTERN.test(value);
}
function isSourceId(value) {
  if (typeof value !== "string" || value.length > 200) return false;
  const segments = value.split("/");
  return segments.length === 3 && segments.every((segment) => SOURCE_SEGMENT_PATTERN.test(segment));
}
function skillPageUrl(sourceId) {
  return `${SKILLS_SH_ORIGIN}/${sourceId}`;
}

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
  async function loadDescription(sourceId) {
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
    const skillFile = parsed.files.find((file) => isRecord(file) && file.path === "SKILL.md");
    if (skillFile === void 0 || typeof skillFile.contents !== "string") {
      throw new SkillsShError("invalid-response", "Skills.sh snapshot has no SKILL.md");
    }
    return descriptionFromSkillMarkdown(skillFile.contents);
  }
  return {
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

// src/host/store.ts
import { homedir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { lstat, open, readdir } from "node:fs/promises";
var MAX_METADATA_BYTES = 256 * 1024;
var HASH_PATTERN = /^[a-f0-9]{64}$/;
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
function isWithinRoot(root, candidate) {
  const rel = relative(root, candidate);
  return rel === "" || !rel.startsWith("..") && !isAbsolute(rel);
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
  if (typeof value.contentHash !== "string" || !HASH_PATTERN.test(value.contentHash)) return void 0;
  if (!Array.isArray(value.files)) return void 0;
  return value;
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
function summaryOf(record) {
  const { schemaVersion: _schemaVersion, files: _files, ...summary } = record;
  return summary;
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
    const directory = join(root, name2);
    if (!isWithinRoot(root, directory)) {
      warnings.push(`${name2}: skipped a path outside the skill root`);
      continue;
    }
    let directoryStats;
    try {
      directoryStats = await lstat(directory);
    } catch {
      warnings.push(`${name2}: the directory disappeared while listing`);
      continue;
    }
    if (!directoryStats.isDirectory() || directoryStats.isSymbolicLink()) {
      warnings.push(`${name2}: skipped a non-directory or linked entry`);
      continue;
    }
    const metadataPath = join(directory, METADATA_FILE);
    let metadataStats;
    try {
      metadataStats = await lstat(metadataPath);
    } catch (error) {
      if (isRecord(error) && error.code === "ENOENT") continue;
      warnings.push(`${name2}: could not read its manager record`);
      continue;
    }
    if (!metadataStats.isFile() || metadataStats.isSymbolicLink()) {
      warnings.push(`${name2}: its manager record is not a regular file`);
      continue;
    }
    const raw = await readFileLimited(metadataPath, MAX_METADATA_BYTES);
    if (raw === void 0) {
      warnings.push(`${name2}: its manager record is unreadable or too large`);
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw.toString("utf8"));
    } catch {
      warnings.push(`${name2}: its manager record is not valid JSON`);
      continue;
    }
    const record = parseRecord(parsed, name2);
    if (record === void 0) {
      warnings.push(`${name2}: its manager record is invalid`);
      continue;
    }
    let skillFileStats;
    try {
      skillFileStats = await lstat(join(directory, "SKILL.md"));
    } catch {
      warnings.push(`${name2}: its SKILL.md is missing`);
      continue;
    }
    if (!skillFileStats.isFile() || skillFileStats.isSymbolicLink()) {
      warnings.push(`${name2}: its SKILL.md is not a regular file`);
      continue;
    }
    skills.push(summaryOf(record));
  }
  return { skills, warnings };
}

// src/host/manager.ts
var SkillManager = class {
  /** The single user-level skill root this plugin is allowed to manage. */
  root;
  skillsSh;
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
