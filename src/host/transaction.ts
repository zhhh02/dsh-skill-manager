/** Staging and two-rename commits confined to the user skill root. */

import { randomUUID } from 'node:crypto'
import { lstat, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

import {
  MANAGER_DIR,
  METADATA_FILE,
  skillPageUrl,
  type ManagedSkillSummary,
} from '../shared/protocol.ts'
import { SkillOperationError } from './errors.ts'
import { isWithinRoot } from './paths.ts'
import type { PreparedSkill } from './snapshot.ts'

export type Rename = (oldPath: string, newPath: string) => Promise<void>

const defaultRename: Rename = async (oldPath, newPath) => { await rename(oldPath, newPath) }

export interface CommitOptions {
  readonly renameImpl?: Rename
  readonly installs?: number | null
  readonly installedAt?: string
}

async function ensureDirectory(path: string, label: string): Promise<void> {
  await mkdir(path, { recursive: true })
  const stats = await lstat(path)
  if (!stats.isDirectory() || stats.isSymbolicLink()) {
    throw new SkillOperationError('io-error', 500, `${label} is not a safe directory`)
  }
}

/** Create the skill root and reserved manager directory without following links. */
export async function ensureRoots(root: string): Promise<void> {
  await ensureDirectory(root, 'skill root')
  const manager = join(root, MANAGER_DIR)
  await ensureDirectory(manager, 'manager directory')
  try {
    await lstat(join(manager, 'SKILL.md'))
    throw new SkillOperationError('io-error', 500, 'manager directory contains a SKILL.md')
  } catch (error) {
    if (error instanceof SkillOperationError) throw error
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw new SkillOperationError('io-error', 500, 'manager directory is not readable')
    }
  }
}

interface TransactionPaths {
  readonly dir: string
  readonly stage: string
  readonly backup: string
}

async function createTransaction(root: string): Promise<TransactionPaths> {
  await ensureRoots(root)
  const dir = join(root, MANAGER_DIR, randomUUID())
  const stage = join(dir, 'stage')
  const backup = join(dir, 'backup')
  await mkdir(stage, { recursive: true })
  return { dir, stage, backup }
}

async function discardTransaction(paths: TransactionPaths): Promise<void> {
  await rm(paths.dir, { recursive: true, force: true }).catch(() => undefined)
}

/** Write validated files and metadata into the transaction's stage directory. */
async function stageSkill(
  stage: string,
  skill: PreparedSkill,
  options: CommitOptions,
): Promise<void> {
  for (const file of skill.contents) {
    const target = resolve(stage, ...file.path.split('/'))
    if (!isWithinRoot(stage, target)) {
      throw new SkillOperationError('io-error', 500, 'snapshot path escaped the stage directory')
    }
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, file.contents, { encoding: 'utf8', flag: 'wx' })
  }

  const record = {
    schemaVersion: 1,
    sourceId: skill.sourceId,
    name: skill.name,
    description: skill.description,
    installs: options.installs ?? null,
    pageUrl: skillPageUrl(skill.sourceId),
    installedAt: options.installedAt ?? new Date().toISOString(),
    contentHash: skill.contentHash,
    files: skill.files,
  }
  await writeFile(join(stage, METADATA_FILE), `${JSON.stringify(record, null, 2)}\n`, {
    encoding: 'utf8',
    flag: 'wx',
  })
}

/** Build the summary the browser sees after a successful commit. */
function summaryOf(skill: PreparedSkill, options: CommitOptions): ManagedSkillSummary {
  return {
    name: skill.name,
    description: skill.description,
    sourceId: skill.sourceId,
    installs: options.installs ?? null,
    pageUrl: skillPageUrl(skill.sourceId),
    installedAt: options.installedAt ?? new Date().toISOString(),
    contentHash: skill.contentHash,
    modified: false,
  }
}

/**
 * Stage, then swap a skill directory into place. The old directory is renamed
 * to a backup first; if the second rename fails, the backup is restored.
 */
export async function commitSkill(
  root: string,
  skill: PreparedSkill,
  options: CommitOptions = {},
): Promise<ManagedSkillSummary> {
  const renameImpl = options.renameImpl ?? defaultRename
  const target = join(root, skill.name)
  if (!isWithinRoot(root, target) || target === root) {
    throw new SkillOperationError('invalid-name', 400, 'skill name escapes the skill root')
  }

  const paths = await createTransaction(root)
  let movedOld = false
  try {
    const effective = { ...options, installedAt: options.installedAt ?? new Date().toISOString() }
    await stageSkill(paths.stage, skill, effective)
    try {
      await lstat(target)
      await renameImpl(target, paths.backup)
      movedOld = true
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }

    try {
      await renameImpl(paths.stage, target)
    } catch (error) {
      if (movedOld) await renameImpl(paths.backup, target).catch(() => undefined)
      throw error
    }

    await rm(paths.backup, { recursive: true, force: true }).catch(() => undefined)
    return summaryOf(skill, effective)
  } catch (error) {
    if (error instanceof SkillOperationError) throw error
    throw new SkillOperationError('io-error', 500, `could not install ${skill.name}`)
  } finally {
    await discardTransaction(paths)
  }
}

/** Move a managed skill out of discovery, then delete it; restore it on failure. */
export async function removeSkill(
  root: string,
  name: string,
  renameImpl: Rename = defaultRename,
): Promise<void> {
  const target = join(root, name)
  if (!isWithinRoot(root, target) || target === root) {
    throw new SkillOperationError('invalid-name', 400, 'skill name escapes the skill root')
  }

  const paths = await createTransaction(root)
  try {
    await renameImpl(target, paths.backup)
    try {
      await rm(paths.backup, { recursive: true, force: true })
    } catch {
      await renameImpl(paths.backup, target).catch(() => undefined)
      throw new SkillOperationError('io-error', 500, `could not remove ${name}`)
    }
  } catch (error) {
    if (error instanceof SkillOperationError) throw error
    throw new SkillOperationError('io-error', 500, `could not remove ${name}`)
  } finally {
    await discardTransaction(paths)
  }
}
