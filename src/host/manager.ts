/** Host operations for searching, installing, updating, and removing skills. */

import { readdir } from 'node:fs/promises'

import {
  isSkillName,
  isSourceId,
  type InstallResult,
  type ListPayload,
  type ManagedSkillSummary,
  type SearchPayload,
  type UninstallResult,
  type UpdateCheckResult,
  type UpdateResult,
} from '../shared/protocol.ts'
import { SkillOperationError } from './errors.ts'
import { createSkillsShClient, type SkillsShClient } from './skills-sh.ts'
import { contentSummaryOf, prepareSnapshot, SnapshotError, type PreparedSkill } from './snapshot.ts'
import {
  inspectManagedSkill,
  readManagedSkills,
  resolveSkillRoot,
  type ManagedRecord,
} from './store.ts'
import { commitSkill, removeSkill } from './transaction.ts'

/** Construction options; tests inject a temporary root and a fake Skills.sh client. */
export interface SkillManagerOptions {
  readonly root?: string
  readonly skillsSh?: SkillsShClient
}

function publicSummary(record: ManagedRecord): ManagedSkillSummary {
  return {
    name: record.name,
    description: record.description,
    sourceId: record.sourceId,
    installs: record.installs,
    pageUrl: record.pageUrl,
    installedAt: record.installedAt,
    contentHash: record.contentHash,
    modified: record.modified,
  }
}

function requireName(name: string): void {
  if (!isSkillName(name)) throw new SkillOperationError('invalid-name', 400, 'invalid skill name')
}

/** Read-only manager operations plus guarded mutations inside the skill root. */
export class SkillManager {
  /** The single user-level skill root this plugin is allowed to manage. */
  readonly root: string
  private readonly skillsSh: SkillsShClient
  private readonly locks = new Map<string, Promise<void>>()

  constructor(options: SkillManagerOptions = {}) {
    this.root = options.root ?? resolveSkillRoot()
    this.skillsSh = options.skillsSh ?? createSkillsShClient()
  }

  /** Return the offline list of managed skills and any skipped records. */
  list(): Promise<ListPayload> {
    return readManagedSkills(this.root)
  }

  /** Search Skills.sh and load descriptions for the returned hits. */
  search(query: string): Promise<SearchPayload> {
    return this.skillsSh.search(query)
  }

  /** Install a selected snapshot, requiring explicit confirmation to replace. */
  async install(
    sourceId: string,
    confirm = false,
    expectedCurrentHash?: string,
    expectedIncomingHash?: string,
  ): Promise<InstallResult> {
    if (!isSourceId(sourceId)) throw new SkillOperationError('invalid-source', 400, 'invalid source id')
    const prepared = await this.fetchPrepared(sourceId)

    return this.withLock(prepared.name, async () => {
      const collision = await this.findCaseCollision(prepared.name)
      if (collision !== undefined) {
        return {
          status: 'conflict',
          reason: 'case-collision',
          message: `${collision} already occupies this name on a case-insensitive filesystem`,
        }
      }

      const inspection = await inspectManagedSkill(this.root, prepared.name)
      if (inspection.kind === 'absent') {
        const skill = await commitSkill(this.root, prepared)
        return { status: 'installed', skill }
      }
      if (inspection.kind === 'unmanaged') {
        return {
          status: 'conflict',
          reason: 'unmanaged',
          message: 'a skill with this name was installed by hand; it was not changed',
        }
      }
      if (inspection.kind === 'invalid') {
        return {
          status: 'conflict',
          reason: inspection.warning.includes('not a directory') ? 'not-directory' : 'invalid-target',
          message: 'the existing entry is not a managed skill directory; it was not changed',
        }
      }

      const record = inspection.record
      if (inspection.modified) {
        return {
          status: 'conflict',
          reason: 'local-modified',
          message: 'the installed copy has local changes; it was not changed',
        }
      }
      if (record.sourceId !== prepared.sourceId) {
        return {
          status: 'conflict',
          reason: 'different-source',
          message: 'a skill with this name came from another source; it was not changed',
        }
      }
      if (record.contentHash === prepared.contentHash) {
        return { status: 'already-installed', skill: publicSummary(record) }
      }
      if (!confirm) {
        return {
          status: 'confirmation-required',
          reason: 'reinstall',
          current: publicSummary(record),
          incoming: contentSummaryOf(prepared),
        }
      }
      if (expectedCurrentHash !== record.contentHash || expectedIncomingHash !== prepared.contentHash) {
        return {
          status: 'conflict',
          reason: 'state-changed',
          message: 'the skill or snapshot changed while waiting for confirmation; review it again',
        }
      }

      const skill = await commitSkill(this.root, prepared, {
        installs: record.installs,
        installedAt: record.installedAt,
      })
      return { status: 'installed', skill }
    })
  }

  /** Check for an update without writing anything. */
  async checkUpdate(name: string): Promise<UpdateCheckResult> {
    requireName(name)
    const inspection = await inspectManagedSkill(this.root, name)
    if (inspection.kind !== 'managed') {
      throw new SkillOperationError('not-managed', 409, 'only managed skills can be updated')
    }
    if (inspection.modified) return { status: 'local-modified', skill: publicSummary(inspection.record) }

    const prepared = await this.fetchPrepared(inspection.record.sourceId)
    if (prepared.contentHash === inspection.record.contentHash) {
      return { status: 'up-to-date', skill: publicSummary(inspection.record) }
    }
    return {
      status: 'update-available',
      skill: publicSummary(inspection.record),
      incoming: contentSummaryOf(prepared),
    }
  }

  /** Replace a managed skill after an explicit, hash-bound confirmation. */
  async update(
    name: string,
    confirm = false,
    expectedCurrentHash?: string,
    expectedIncomingHash?: string,
  ): Promise<UpdateResult> {
    requireName(name)
    return this.withLock(name, async () => {
      const inspection = await inspectManagedSkill(this.root, name)
      if (inspection.kind !== 'managed') {
        throw new SkillOperationError('not-managed', 409, 'only managed skills can be updated')
      }
      if (inspection.modified) return { status: 'local-modified', skill: publicSummary(inspection.record) }

      const record = inspection.record
      const prepared = await this.fetchPrepared(record.sourceId)
      if (prepared.contentHash === record.contentHash) {
        return { status: 'up-to-date', skill: publicSummary(record) }
      }
      if (!confirm) {
        return {
          status: 'confirmation-required',
          current: publicSummary(record),
          incoming: contentSummaryOf(prepared),
        }
      }
      if (expectedCurrentHash !== record.contentHash || expectedIncomingHash !== prepared.contentHash) {
        throw new SkillOperationError('state-changed', 409, 'the skill or snapshot changed while waiting for confirmation')
      }

      const skill = await commitSkill(this.root, prepared, {
        installs: record.installs,
        installedAt: record.installedAt,
      })
      return { status: 'updated', skill }
    })
  }

  /** Remove only an unmodified managed skill after confirmation. */
  async uninstall(
    name: string,
    confirm = false,
    expectedCurrentHash?: string,
  ): Promise<UninstallResult> {
    requireName(name)
    return this.withLock(name, async () => {
      const inspection = await inspectManagedSkill(this.root, name)
      if (inspection.kind !== 'managed') {
        throw new SkillOperationError('not-managed', 409, 'only managed skills can be uninstalled')
      }
      if (inspection.modified) return { status: 'local-modified', skill: publicSummary(inspection.record) }
      if (!confirm) return { status: 'confirmation-required', skill: publicSummary(inspection.record) }
      if (expectedCurrentHash !== inspection.record.contentHash) {
        throw new SkillOperationError('state-changed', 409, 'the skill changed while waiting for confirmation')
      }

      await removeSkill(this.root, name)
      return { status: 'removed', name }
    })
  }

  private async fetchPrepared(sourceId: string): Promise<PreparedSkill> {
    if (this.skillsSh.download === undefined) {
      throw new SkillOperationError('source-unavailable', 502, 'Skills.sh snapshots are unavailable')
    }
    try {
      return prepareSnapshot(sourceId, await this.skillsSh.download(sourceId))
    } catch (error) {
      if (error instanceof SnapshotError) {
        throw new SkillOperationError('invalid-snapshot', 502, 'Skills.sh returned an unsafe skill snapshot')
      }
      throw error
    }
  }

  private async findCaseCollision(name: string): Promise<string | undefined> {
    let entries
    try {
      entries = await readdir(this.root, { withFileTypes: true })
    } catch {
      return undefined
    }
    const lowered = name.toLowerCase()
    return entries.find(entry => entry.name !== name && entry.name.toLowerCase() === lowered)?.name
  }

  private async withLock<T>(key: string, run: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve()
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => { release = resolve })
    const queued = previous.then(() => gate)
    this.locks.set(key, queued)
    await previous.catch(() => undefined)
    try {
      return await run()
    } finally {
      release()
      if (this.locks.get(key) === queued) this.locks.delete(key)
    }
  }
}
