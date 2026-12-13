/** Validation helpers shared by snapshot intake, metadata checks, and writes. */

import { isAbsolute, relative } from 'node:path'

import { MANAGER_DIR, METADATA_FILE } from '../shared/protocol.ts'

const INVALID_WINDOWS_CHARS = /[<>:"|?*\u0000-\u001f]/
const RESERVED_WINDOWS_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i
const DRIVE_LETTER = /^[A-Za-z]:/

/**
 * Validate a snapshot or record path without touching the filesystem.
 * Returns a human-readable reason, or undefined when the path is safe.
 */
export function validateRelativePath(path: unknown): string | undefined {
  if (typeof path !== 'string' || path.length === 0) return 'path must be a non-empty string'
  if (path.length > 1024) return 'path is too long'
  if (path.startsWith('/') || path.startsWith('\\')) return 'path must be relative'
  if (DRIVE_LETTER.test(path)) return 'path must not contain a drive letter'
  if (path.includes('\\')) return 'path must use forward slashes'
  if (path.includes('\0')) return 'path must not contain NUL'

  const segments = path.split('/')
  if (segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
    return 'path must not contain empty, dot, or parent segments'
  }
  for (const segment of segments) {
    if (segment.length > 255) return 'path segment is too long'
    if (segment.endsWith('.') || segment.endsWith(' ')) return 'path segments must not end with a dot or space'
    if (INVALID_WINDOWS_CHARS.test(segment)) return 'path contains characters Windows cannot store'
    if (RESERVED_WINDOWS_NAME.test(segment)) return 'path uses a reserved Windows device name'
  }
  if (segments[0] === MANAGER_DIR) return `path must not use ${MANAGER_DIR}`
  if (segments.includes(METADATA_FILE)) return `path must not use ${METADATA_FILE}`
  return undefined
}

/** Whether a value is a path this plugin can safely create below a skill directory. */
export function isSafeRelativePath(path: unknown): path is string {
  return validateRelativePath(path) === undefined
}

/** Whether a candidate path stays inside a root directory. */
export function isWithinRoot(root: string, candidate: string): boolean {
  const rel = relative(root, candidate)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

/** Reject duplicate paths and paths that would need both a file and a directory. */
export function hasPathConflicts(paths: readonly string[]): boolean {
  const lowered = paths.map(path => path.toLowerCase()).sort()
  for (let index = 1; index < lowered.length; index += 1) {
    if (lowered[index] === lowered[index - 1]) return true
    if (lowered[index]?.startsWith(`${lowered[index - 1]}/`) === true) return true
  }
  return false
}
