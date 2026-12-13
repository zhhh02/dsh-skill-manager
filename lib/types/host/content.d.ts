/** Content hashing, frontmatter parsing, and record validation. */
import { type ManagedFileRecord } from '../shared/protocol.ts';
export declare const MAX_SKILL_FILES = 200;
export declare const MAX_SKILL_FILE_BYTES: number;
export declare const MAX_SKILL_TOTAL_BYTES: number;
export declare const MAX_DESCRIPTION_LENGTH = 4096;
/** A validated in-memory file ready to be staged. */
export interface FileContent {
    readonly path: string;
    readonly contents: string;
}
/** Locale-independent path ordering so hashes are stable across machines. */
export declare function comparePaths(left: string, right: string): number;
/** UTF-8 byte length, matching what is written to disk. */
export declare function byteLength(text: string): number;
/** Lowercase SHA-256 of a UTF-8 string. */
export declare function sha256(text: string): string;
/** Lowercase SHA-256 of raw bytes, used when re-reading files from disk. */
export declare function sha256Bytes(bytes: Uint8Array): string;
/** Build sorted metadata entries for a set of files. */
export declare function buildFileRecords(files: readonly FileContent[]): ManagedFileRecord[];
/** Stable digest over path, size, and per-file digest; metadata is excluded. */
export declare function computeContentHash(files: readonly ManagedFileRecord[]): string;
/** Validate one file entry read back from a manager record. */
export declare function isManagedFileRecord(value: unknown): value is ManagedFileRecord;
/** Parse the root SKILL.md frontmatter and return its canonical name and description. */
export declare function parseSkillFrontmatter(contents: string): {
    name: string;
    description: string;
} | undefined;
