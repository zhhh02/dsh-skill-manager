/** Validation helpers shared by snapshot intake, metadata checks, and writes. */
/**
 * Validate a snapshot or record path without touching the filesystem.
 * Returns a human-readable reason, or undefined when the path is safe.
 */
export declare function validateRelativePath(path: unknown): string | undefined;
/** Whether a value is a path this plugin can safely create below a skill directory. */
export declare function isSafeRelativePath(path: unknown): path is string;
/** Whether a candidate path stays inside a root directory. */
export declare function isWithinRoot(root: string, candidate: string): boolean;
/** Reject duplicate paths and paths that would need both a file and a directory. */
export declare function hasPathConflicts(paths: readonly string[]): boolean;
