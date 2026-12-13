/** Offline discovery of managed skill records inside the user DSH skill root. */
import { type ListPayload } from '../shared/protocol.ts';
/**
 * Resolve the DSH home with the same precedence as the official filesystem
 * skill provider: `$DSH_HOME`, then `~/.dsh`.
 */
export declare function resolveDshHome(env?: Readonly<Record<string, string | undefined>>): string;
/** Resolve the user-level DSH skill root. This plugin writes nowhere else. */
export declare function resolveSkillRoot(env?: Readonly<Record<string, string | undefined>>): string;
/** Whether a candidate path stays inside a root directory. */
export declare function isWithinRoot(root: string, candidate: string): boolean;
/**
 * List skills carrying a valid manager record. Unmanaged directories, flat
 * Markdown skills, links, and malformed records are never treated as managed.
 * The function is read-only and works without network access.
 */
export declare function readManagedSkills(root?: string): Promise<ListPayload>;
