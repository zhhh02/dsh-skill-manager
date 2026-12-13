/** Offline discovery and integrity checks for managed skills. */

import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { lstat, open, readdir, readFile } from 'node:fs/promises'

import { isNonEmptyString, isNullableInstalls, isRecord } from '../shared/guards.ts'
import {
  MANAGER_DIR,
  METADATA_FILE,
  isSha256,
  isSkillName,
  isSourceId,
  skillPageUrl,
  type ListPayload,
  type ManagedFileRecord,
  type ManagedSkillSummary,
} from '../shared/protocol.ts'
import {
  MAX_SKILL_FILES,
  MAX_SKILL_FILE_BYTES,
  MAX_SKILL_TOTAL_BYTES,
  comparePaths,
  computeContentHash,
  isManagedFileRecord,
  sha256Bytes,
} from './content.ts'
import { isWithinRoot, validateRelativePath } from './paths.ts'

const MAX_METADATA_BYTES = 256 * 1024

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

function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64) return false
  return !Number.isNaN(Date.parse(value))
}

/** A valid manager record plus the derived modification flag. */
export interface ManagedRecord extends ManagedSkillSummary {
  readonly schemaVersion: 1
  readonly files: readonly ManagedFileRecord[]
}

/** Result of inspecting one directory below the skill root. */
export type SkillInspection =
  | { readonly kind: 'managed'; readonly record: ManagedRecord; readonly modified: boolean }
  | { readonly kind: 'absent' }
  | { readonly kind: 'unmanaged' }
  | { readonly kind: 'invalid'; readonly warning: string }

function parseRecord(value: unknown, directoryName: string): ManagedRecord | undefined {
  if (!isRecord(value)) return undefined
  if (value.schemaVersion !== 1) return undefined
  if (!isSourceId(value.sourceId)) return undefined
  if (!isSkillName(value.name) || value.name !== directoryName) return undefined
  if (!isNonEmptyString(value.description, 4096)) return undefined
  if (!isNullableInstalls(value.installs)) return undefined
  if (value.pageUrl !== skillPageUrl(value.sourceId)) return undefined
  if (!isIsoDate(value.installedAt)) return undefined
  if (!isSha256(value.contentHash)) return undefined
  if (!Array.isArray(value.files) || !value.files.every(isManagedFileRecord)) return undefined
  if (value.files.length > 0) {
    if (!value.files.some(file => file.path === 'SKILL.md')) return undefined
    if (computeContentHash(value.files) !== value.contentHash) return undefined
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
    files: value.files,
  }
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

function summaryOf(record: ManagedRecord, modified: boolean): ManagedSkillSummary {
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash,
    modified,
  }
}

/** Files and total bytes collected from one managed skill directory. */
export interface CollectedSkillFiles {
  readonly files: readonly ManagedFileRecord[]
  readonly totalBytes: number
}

/**
 * Read every regular file below a skill directory, excluding the manager
 * record. Links, special files, oversized files, and path conflicts fail closed.
 */
export async function collectSkillFiles(directory: string): Promise<CollectedSkillFiles | undefined> {
  const files: ManagedFileRecord[] = []
  let totalBytes = 0

  async function walk(current: string, prefix: string, depth: number): Promise<boolean> {
    if (depth > 32) return false
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch {
      return false
    }
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      if (prefix === '' && entry.name === METADATA_FILE) continue
      if (entry.isSymbolicLink()) return false
      const relativePath = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (validateRelativePath(relativePath) !== undefined) return false
      const path = join(current, entry.name)
      if (entry.isDirectory()) {
        if (!(await walk(path, relativePath, depth + 1))) return false
        continue
      }
      if (!entry.isFile()) return false
      let stats
      try {
        stats = await lstat(path)
      } catch {
        return false
      }
      if (!stats.isFile() || stats.isSymbolicLink() || stats.size > MAX_SKILL_FILE_BYTES) return false
      totalBytes += stats.size
      if (totalBytes > MAX_SKILL_TOTAL_BYTES || files.length >= MAX_SKILL_FILES) return false
      let contents: Buffer
      try {
        contents = await readFile(path)
      } catch {
        return false
      }
      files.push({ path: relativePath, size: stats.size, sha256: sha256Bytes(contents) })
    }
    return true
  }

  if (!(await walk(directory, '', 0))) return undefined
  files.sort((left, right) => comparePaths(left.path, right.path))
  return { files, totalBytes }
}

/**
 * Inspect one top-level directory without following links. A valid record plus
 * unchanged files is managed; anything else is absent, unmanaged, or invalid.
 */
export async function inspectManagedSkill(root: string, name: string): Promise<SkillInspection> {
  if (!isSkillName(name) || name === MANAGER_DIR) return { kind: 'invalid', warning: `${name}: invalid skill name` }
  const directory = join(root, name)
  if (!isWithinRoot(root, directory)) return { kind: 'invalid', warning: `${name}: path outside the skill root` }

  let directoryStats
  try {
    directoryStats = await lstat(directory)
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') return { kind: 'absent' }
    return { kind: 'invalid', warning: `${name}: could not inspect the directory` }
  }
  if (directoryStats.isSymbolicLink()) return { kind: 'invalid', warning: `${name}: skipped a symbolic link` }
  if (!directoryStats.isDirectory()) return { kind: 'invalid', warning: `${name}: not a directory` }

  const metadataPath = join(directory, METADATA_FILE)
  let metadataStats
  try {
    metadataStats = await lstat(metadataPath)
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') return { kind: 'unmanaged' }
    return { kind: 'invalid', warning: `${name}: could not read its manager record` }
  }
  if (!metadataStats.isFile() || metadataStats.isSymbolicLink()) {
    return { kind: 'invalid', warning: `${name}: its manager record is not a regular file` }
  }

  const raw = await readFileLimited(metadataPath, MAX_METADATA_BYTES)
  if (raw === undefined) return { kind: 'invalid', warning: `${name}: its manager record is unreadable or too large` }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    return { kind: 'invalid', warning: `${name}: its manager record is not valid JSON` }
  }

  const record = parseRecord(parsed, name)
  if (record === undefined) return { kind: 'invalid', warning: `${name}: its manager record is invalid` }

  let skillFileStats
  try {
    skillFileStats = await lstat(join(directory, 'SKILL.md'))
  } catch {
    return { kind: 'invalid', warning: `${name}: its SKILL.md is missing` }
  }
  if (!skillFileStats.isFile() || skillFileStats.isSymbolicLink()) {
    return { kind: 'invalid', warning: `${name}: its SKILL.md is not a regular file` }
  }

  let modified = false
  if (record.files.length > 0) {
    const collected = await collectSkillFiles(directory)
    modified = collected === undefined || computeContentHash(collected.files) !== record.contentHash
  }
  return { kind: 'managed', record: { ...record, modified }, modified }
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

    const inspection = await inspectManagedSkill(root, name)
    if (inspection.kind === 'managed') {
      skills.push(summaryOf(inspection.record, inspection.modified))
    } else if (inspection.kind === 'invalid') {
      warnings.push(inspection.warning)
    }
  }

  return { skills, warnings }
}
