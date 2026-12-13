/** Offline discovery and integrity checks for managed skills. */
import { type ListPayload, type ManagedFileRecord, type ManagedSkillSummary } from '../shared/protocol.ts';
/**
 * Resolve the DSH home with the same precedence as the official filesystem
 * skill provider: `$DSH_HOME`, then `~/.dsh`.
 */
export declare function resolveDshHome(env?: Readonly<Record<string, string | undefined>>): string;
/** Resolve the user-level DSH skill root. This plugin writes nowhere else. */
export declare function resolveSkillRoot(env?: Readonly<Record<string, string | undefined>>): string;
/** A valid manager record plus the derived modification flag. */
export interface ManagedRecord extends ManagedSkillSummary {
    readonly schemaVersion: 1;
    readonly files: readonly ManagedFileRecord[];
}
/** Result of inspecting one directory below the skill root. */
export type SkillInspection = {
    readonly kind: 'managed';
    readonly record: ManagedRecord;
    readonly modified: boolean;
} | {
    readonly kind: 'absent';
} | {
    readonly kind: 'unmanaged';
} | {
    readonly kind: 'invalid';
    readonly warning: string;
};
/** Files and total bytes collected from one managed skill directory. */
export interface CollectedSkillFiles {
    readonly files: readonly ManagedFileRecord[];
    readonly totalBytes: number;
}
/**
 * Read every regular file below a skill directory, excluding the manager
 * record. Links, special files, oversized files, and path conflicts fail closed.
 */
export declare function collectSkillFiles(directory: string): Promise<CollectedSkillFiles | undefined>;
/**
 * Inspect one top-level directory without following links. A valid record plus
 * unchanged files is managed; anything else is absent, unmanaged, or invalid.
 */
export declare function inspectManagedSkill(root: string, name: string): Promise<SkillInspection>;
/**
 * List skills carrying a valid manager record. Unmanaged directories, flat
 * Markdown skills, links, and malformed records are never treated as managed.
 * The function is read-only and works without network access.
 */
export declare function readManagedSkills(root?: string): Promise<ListPayload>;
