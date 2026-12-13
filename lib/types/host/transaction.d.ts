/** Staging and two-rename commits confined to the user skill root. */
import { type ManagedSkillSummary } from '../shared/protocol.ts';
import type { PreparedSkill } from './snapshot.ts';
export type Rename = (oldPath: string, newPath: string) => Promise<void>;
export interface CommitOptions {
    readonly renameImpl?: Rename;
    readonly installs?: number | null;
    readonly installedAt?: string;
}
/** Create the skill root and reserved manager directory without following links. */
export declare function ensureRoots(root: string): Promise<void>;
/**
 * Stage, then swap a skill directory into place. The old directory is renamed
 * to a backup first; if the second rename fails, the backup is restored.
 */
export declare function commitSkill(root: string, skill: PreparedSkill, options?: CommitOptions): Promise<ManagedSkillSummary>;
/** Move a managed skill out of discovery, then delete it; restore it on failure. */
export declare function removeSkill(root: string, name: string, renameImpl?: Rename): Promise<void>;
