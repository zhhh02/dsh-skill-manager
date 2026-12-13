/** Validate untrusted Skills.sh snapshots before anything touches the skill root. */

import { isRecord } from '../shared/guards.ts'
import { isSourceId, type SkillContentSummary, type SkillSnapshot } from '../shared/protocol.ts'
import {
  MAX_SKILL_FILES,
  MAX_SKILL_FILE_BYTES,
  MAX_SKILL_TOTAL_BYTES,
  buildFileRecords,
  byteLength,
  computeContentHash,
  parseSkillFrontmatter,
  type FileContent,
} from './content.ts'
import { hasPathConflicts, validateRelativePath } from './paths.ts'

/** Snapshot validation failed; the message is safe to show to the user. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SnapshotError'
  }
}

/** Validated content plus the exact bytes needed to stage it. */
export interface PreparedSkill extends SkillContentSummary {
  readonly contents: readonly FileContent[]
}

/**
 * Validate every path, size, and the root SKILL.md, then return a content
 * summary. No filesystem access and no writes happen here.
 */
export function prepareSnapshot(sourceId: string, snapshot: SkillSnapshot): PreparedSkill {
  if (!isSourceId(sourceId)) throw new SnapshotError('invalid source id')
  if (!Array.isArray(snapshot.files) || snapshot.files.length === 0) {
    throw new SnapshotError('snapshot has no files')
  }
  if (snapshot.files.length > MAX_SKILL_FILES) throw new SnapshotError('snapshot has too many files')

  const files: FileContent[] = []
  let totalBytes = 0
  for (const raw of snapshot.files) {
    if (!isRecord(raw) || typeof raw.path !== 'string' || typeof raw.contents !== 'string') {
      throw new SnapshotError('snapshot contains a malformed file')
    }
    const reason = validateRelativePath(raw.path)
    if (reason !== undefined) throw new SnapshotError(`unsafe snapshot path: ${reason}`)
    if (raw.contents.includes('\0')) throw new SnapshotError('snapshot contains a NUL byte')
    const size = byteLength(raw.contents)
    if (size > MAX_SKILL_FILE_BYTES) throw new SnapshotError(`${raw.path}: file is too large`)
    totalBytes += size
    if (totalBytes > MAX_SKILL_TOTAL_BYTES) throw new SnapshotError('snapshot is too large')
    files.push({ path: raw.path, contents: raw.contents })
  }

  const paths = files.map(file => file.path)
  if (hasPathConflicts(paths)) throw new SnapshotError('snapshot paths collide')
  const skillFile = files.find(file => file.path === 'SKILL.md')
  if (skillFile === undefined) throw new SnapshotError('snapshot has no root SKILL.md')

  const frontmatter = parseSkillFrontmatter(skillFile.contents)
  if (frontmatter === undefined) throw new SnapshotError('SKILL.md has no valid name and description')

  const records = buildFileRecords(files)
  return {
    sourceId,
    name: frontmatter.name,
    description: frontmatter.description,
    contentHash: computeContentHash(records),
    files: records,
    totalBytes,
    contents: files,
  }
}

/** Strip staged bytes before sending a summary to the browser. */
export function contentSummaryOf(skill: PreparedSkill): SkillContentSummary {
  return {
    sourceId: skill.sourceId,
    name: skill.name,
    description: skill.description,
    contentHash: skill.contentHash,
    files: skill.files,
    totalBytes: skill.totalBytes,
  }
}
