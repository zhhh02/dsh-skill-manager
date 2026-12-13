/** Offline discovery of managed skill records inside the user DSH skill root. */

import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { lstat, open, readdir } from 'node:fs/promises'

import {
  MANAGER_DIR,
  METADATA_FILE,
  isSkillName,
  isSourceId,
  skillPageUrl,
  type ListPayload,
  type ManagedSkillSummary,
} from '../shared/protocol.ts'

const MAX_METADATA_BYTES = 256 * 1024
const HASH_PATTERN = /^[a-f0-9]{64}$/

/** Expand the `~` forms DSH accepts for configured roots. */
function expandHomePath(path: string): string {
  if (path === '~') return homedir()
  if (path.startsWith('~/') || path.startsWith('~\\')) return join(homedir(), path.slice(2))
  return path
}

/**
 * Resolve the DSH home with the same precedence as the official filesystem
 * skill provider: `$DSH_HOME`, then `~/.dsh`.
 */
export function resolveDshHome(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const configured = env.DSH_HOME
  const selected = configured !== undefined && configured.trim().length > 0
    ? configured
    : join(homedir(), '.dsh')
  return resolve(expandHomePath(selected))
}

/** Resolve the user-level DSH skill root. This plugin writes nowhere else. */
export function resolveSkillRoot(env: Readonly<Record<string, string | undefined>> = process.env): string {
  return join(resolveDshHome(env), 'skills')
}

/** Whether a candidate path stays inside a root directory. */
export function isWithinRoot(root: string, candidate: string): boolean {
  const rel = relative(root, candidate)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown, maxLength = 512): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength
}

function isOptionalInstalls(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0)
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64) return false
  return !Number.isNaN(Date.parse(value))
}

interface ManagedRecord {
  readonly schemaVersion: 1
  readonly sourceId: string
  readonly source: string
  readonly name: string
  readonly description: string
  readonly installs: number | null
  readonly pageUrl: string
  readonly installedAt: string
  readonly contentHash: string
  readonly files: readonly unknown[]
}

function parseRecord(value: unknown, directoryName: string): ManagedRecord | undefined {
  if (!isRecord(value)) return undefined
  if (value.schemaVersion !== 1) return undefined
  if (!isSourceId(value.sourceId)) return undefined
  if (value.source !== value.sourceId.split('/').slice(0, 2).join('/')) return undefined
  if (!isSkillName(value.name) || value.name !== directoryName) return undefined
  if (!isNonEmptyString(value.description, 4096)) return undefined
  if (!isOptionalInstalls(value.installs)) return undefined
  if (value.pageUrl !== skillPageUrl(value.sourceId)) return undefined
  if (!isIsoDate(value.installedAt)) return undefined
  if (typeof value.contentHash !== 'string' || !HASH_PATTERN.test(value.contentHash)) return undefined
  if (!Array.isArray(value.files)) return undefined
  return value as unknown as ManagedRecord
}

async function readFileLimited(path: string, maxBytes: number): Promise<Buffer | undefined> {
  let handle
  try {
    handle = await open(path, 'r')
    const stats = await handle.stat()
    if (!stats.isFile() || stats.size > maxBytes) return undefined
    return await handle.readFile()
  } catch {
    return undefined
  } finally {
    await handle?.close().catch(() => undefined)
  }
}

function summaryOf(record: ManagedRecord): ManagedSkillSummary {
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    source: record.source,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash,
  }
}

/**
 * List skills carrying a valid manager record. Unmanaged directories, flat
 * Markdown skills, links, and malformed records are never treated as managed.
 * The function is read-only and works without network access.
 */
export async function readManagedSkills(root: string = resolveSkillRoot()): Promise<ListPayload> {
  let entries
  try {
    entries = await readdir(root, { withFileTypes: true })
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') return { skills: [], warnings: [] }
    throw error
  }

  const skills: ManagedSkillSummary[] = []
  const warnings: string[] = []
  const ordered = [...entries].sort((left, right) => left.name.localeCompare(right.name))

  for (const entry of ordered) {
    const name = entry.name
    if (name === MANAGER_DIR || !isSkillName(name)) continue
    if (entry.isSymbolicLink()) {
      warnings.push(`${name}: skipped a symbolic link`)
      continue
    }
    if (!entry.isDirectory()) continue

    const directory = join(root, name)
    if (!isWithinRoot(root, directory)) {
      warnings.push(`${name}: skipped a path outside the skill root`)
      continue
    }

    let directoryStats
    try {
      directoryStats = await lstat(directory)
    } catch {
      warnings.push(`${name}: the directory disappeared while listing`)
      continue
    }
    if (!directoryStats.isDirectory() || directoryStats.isSymbolicLink()) {
      warnings.push(`${name}: skipped a non-directory or linked entry`)
      continue
    }

    const metadataPath = join(directory, METADATA_FILE)
    let metadataStats
    try {
      metadataStats = await lstat(metadataPath)
    } catch (error) {
      if (isRecord(error) && error.code === 'ENOENT') continue
      warnings.push(`${name}: could not read its manager record`)
      continue
    }
    if (!metadataStats.isFile() || metadataStats.isSymbolicLink()) {
      warnings.push(`${name}: its manager record is not a regular file`)
      continue
    }

    const raw = await readFileLimited(metadataPath, MAX_METADATA_BYTES)
    if (raw === undefined) {
      warnings.push(`${name}: its manager record is unreadable or too large`)
      continue
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw.toString('utf8'))
    } catch {
      warnings.push(`${name}: its manager record is not valid JSON`)
      continue
    }

    const record = parseRecord(parsed, name)
    if (record === undefined) {
      warnings.push(`${name}: its manager record is invalid`)
      continue
    }

    let skillFileStats
    try {
      skillFileStats = await lstat(join(directory, 'SKILL.md'))
    } catch {
      warnings.push(`${name}: its SKILL.md is missing`)
      continue
    }
    if (!skillFileStats.isFile() || skillFileStats.isSymbolicLink()) {
      warnings.push(`${name}: its SKILL.md is not a regular file`)
      continue
    }

    skills.push(summaryOf(record))
  }

  return { skills, warnings }
}