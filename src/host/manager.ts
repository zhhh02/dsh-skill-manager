/** Host service backing the skill-manager settings page. */

import type { ListPayload } from '../shared/protocol.ts'
import { readManagedSkills, resolveSkillRoot } from './store.ts'

/** Construction options; tests inject a temporary root. */
export interface SkillManagerOptions {
  readonly root?: string
}

/** Read-only manager operations for the current milestone. */
export class SkillManager {
  /** The single user-level skill root this plugin is allowed to manage. */
  readonly root: string

  constructor(options: SkillManagerOptions = {}) {
    this.root = options.root ?? resolveSkillRoot()
  }

  /** Return the offline list of managed skills and any skipped records. */
  list(): Promise<ListPayload> {
    return readManagedSkills(this.root)
  }
}