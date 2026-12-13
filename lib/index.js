// src/shared/protocol.ts
var RPC_PATH = "/api/skill-manager/rpc";
var METADATA_FILE = ".dsh-skill-manager.json";
var MANAGER_DIR = ".manager";
var MAX_RPC_BODY_BYTES = 64 * 1024;
var SKILLS_SH_ORIGIN = "https://www.skills.sh";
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
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonEmptyString(value, maxLength = 512) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}
function isOptionalInstalls(value) {
  return value === null || typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function isIsoDate(value) {
  if (typeof value !== "string" || value.length > 64) return false;
  return !Number.isNaN(Date.parse(value));
}
function parseRecord(value, directoryName) {
  if (!isRecord(value)) return void 0;
  if (value.schemaVersion !== 1) return void 0;
  if (!isSourceId(value.sourceId)) return void 0;
  if (value.source !== value.sourceId.split("/").slice(0, 2).join("/")) return void 0;
  if (!isSkillName(value.name) || value.name !== directoryName) return void 0;
  if (!isNonEmptyString(value.description, 4096)) return void 0;
  if (!isOptionalInstalls(value.installs)) return void 0;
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
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    source: record.source,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash
  };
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
  constructor(options = {}) {
    this.root = options.root ?? resolveSkillRoot();
  }
  /** Return the offline list of managed skills and any skipped records. */
  list() {
    return readManagedSkills(this.root);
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
  if (request.body === null) return "";
  const reader = request.body.getReader();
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
    if (action !== "list") {
      return failure(400, "unknown-action", "unsupported action");
    }
    try {
      const data = await manager.list();
      return jsonResponse(200, { ok: true, data });
    } catch (error) {
      logger?.error("skill-manager: list failed", error);
      return failure(500, "internal", "the Host could not read the managed skill list");
    }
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
