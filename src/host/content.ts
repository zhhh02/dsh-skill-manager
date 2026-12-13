/** Content hashing, frontmatter parsing, and record validation. */

import { createHash } from 'node:crypto'

import { parse as parseYaml } from 'yaml'

import { isNonEmptyString, isRecord } from '../shared/guards.ts'
import { isSha256, isSkillName, type ManagedFileRecord } from '../shared/protocol.ts'
import { isSafeRelativePath } from './paths.ts'

export const MAX_SKILL_FILES = 200
export const MAX_SKILL_FILE_BYTES = 2 * 1024 * 1024
export const MAX_SKILL_TOTAL_BYTES = 8 * 1024 * 1024
export const MAX_DESCRIPTION_LENGTH = 4096

/** A validated in-memory file ready to be staged. */
export interface FileContent {
  readonly path: string
  readonly contents: string
}

/** Locale-independent path ordering so hashes are stable across machines. */
export function comparePaths(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

/** UTF-8 byte length, matching what is written to disk. */
export function byteLength(text: string): number {
  return Buffer.byteLength(text, 'utf8')
}

/** Lowercase SHA-256 of a UTF-8 string. */
export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** Lowercase SHA-256 of raw bytes, used when re-reading files from disk. */
export function sha256Bytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Build sorted metadata entries for a set of files. */
export function buildFileRecords(files: readonly FileContent[]): ManagedFileRecord[] {
  return [...files]
    .sort((left, right) => comparePaths(left.path, right.path))
    .map(file => ({ path: file.path, size: byteLength(file.contents), sha256: sha256(file.contents) }))
}

/** Stable digest over path, size, and per-file digest; metadata is excluded. */
export function computeContentHash(files: readonly ManagedFileRecord[]): string {
  const hash = createHash('sha256')
  for (const file of [...files].sort((left, right) => comparePaths(left.path, right.path))) {
    hash.update(file.path)
    hash.update('\0')
    hash.update(String(file.size))
    hash.update('\0')
    hash.update(file.sha256)
    hash.update('\n')
  }
  return hash.digest('hex')
}

/** Validate one file entry read back from a manager record. */
export function isManagedFileRecord(value: unknown): value is ManagedFileRecord {
  return isRecord(value)
    && isSafeRelativePath(value.path)
    && typeof value.size === 'number'
    && Number.isSafeInteger(value.size)
    && value.size >= 0
    && value.size <= MAX_SKILL_FILE_BYTES
    && isSha256(value.sha256)
}

/** Parse the root SKILL.md frontmatter and return its canonical name and description. */
export function parseSkillFrontmatter(contents: string): { name: string; description: string } | undefined {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents)
  if (match === null) return undefined
  let parsed: unknown
  try {
    parsed = parseYaml(match[1] ?? '')
  } catch {
    return undefined
  }
  if (!isRecord(parsed)) return undefined
  if (!isSkillName(parsed.name)) return undefined
  if (!isNonEmptyString(parsed.description, MAX_DESCRIPTION_LENGTH)) return undefined
  return { name: parsed.name, description: parsed.description.trim() }
}
