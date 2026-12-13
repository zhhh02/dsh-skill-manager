/** Host service backing the skill-manager settings page. */

import type { ListPayload, SearchPayload } from '../shared/protocol.ts'
import { createSkillsShClient, type SkillsShClient } from './skills-sh.ts'
import { readManagedSkills, resolveSkillRoot } from './store.ts'

/** Construction options; tests inject a temporary root and a fake Skills.sh client. */
export interface SkillManagerOptions {
  readonly root?: string
  readonly skillsSh?: SkillsShClient
}

/** Read-only manager operations for the current milestone. */
export class SkillManager {
  /** The single user-level skill root this plugin is allowed to manage. */
  readonly root: string
  private readonly skillsSh: SkillsShClient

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
}