/** Wire contract shared by the Host route and the browser settings section. */
/** Absolute Host route below the authenticated `/api` channel. */
export declare const RPC_PATH = "/api/skill-manager/rpc";
/** Browser-relative form resolved against the document base URI. */
export declare const RPC_CLIENT_PATH = "api/skill-manager/rpc";
/** Reserved metadata file stored inside each managed skill directory. */
export declare const METADATA_FILE = ".dsh-skill-manager.json";
/** Reserved staging/backup directory kept inside the user skill root. */
export declare const MANAGER_DIR = ".manager";
/** Largest JSON request body accepted by the RPC route. */
export declare const MAX_RPC_BODY_BYTES: number;
/** The only origin this plugin reads online data from. */
export declare const SKILLS_SH_ORIGIN = "https://www.skills.sh";
/** Longest keyword accepted by the search action. */
export declare const MAX_SEARCH_QUERY_LENGTH = 100;
/** Maximum number of search results requested and displayed. */
export declare const SEARCH_RESULT_LIMIT = 12;
/** Canonical DSH skill name rule, shared with the filesystem provider. */
export declare const SKILL_NAME_PATTERN: RegExp;
/** Lowercase SHA-256 digest used by manager records and confirmation binding. */
export declare const SHA256_PATTERN: RegExp;
/** Whether a value is a canonical DSH skill name. */
export declare function isSkillName(value: unknown): value is string;
/**
 * Whether a value is a complete Skills.sh source id (`owner/repo/skill`).
 * Segments are validated before any URL is constructed from them.
 */
export declare function isSourceId(value: unknown): value is string;
/** Whether a value is a lowercase SHA-256 digest. */
export declare function isSha256(value: unknown): value is string;
/** Build the canonical Skills.sh page URL for a validated source id. */
export declare function skillPageUrl(sourceId: string): string;
/** Actions the Host route currently accepts. */
export type RpcAction = {
    readonly action: 'list';
} | {
    readonly action: 'search';
    readonly query: string;
} | {
    readonly action: 'install';
    readonly sourceId: string;
    readonly confirm?: boolean;
    readonly expectedCurrentHash?: string;
    readonly expectedIncomingHash?: string;
} | {
    readonly action: 'update-check';
    readonly name: string;
} | {
    readonly action: 'update';
    readonly name: string;
    readonly confirm?: boolean;
    readonly expectedCurrentHash?: string;
    readonly expectedIncomingHash?: string;
} | {
    readonly action: 'uninstall';
    readonly name: string;
    readonly confirm?: boolean;
    readonly expectedCurrentHash?: string;
};
/** One managed skill as shown by the offline list. */
export interface ManagedSkillSummary {
    readonly name: string;
    readonly description: string;
    readonly sourceId: string;
    readonly installs: number | null;
    readonly pageUrl: string;
    readonly installedAt: string;
    readonly contentHash: string;
    /** True when files on disk no longer match the manager record. */
    readonly modified: boolean;
}
/** Result of the offline managed-skill list. */
export interface ListPayload {
    readonly skills: readonly ManagedSkillSummary[];
    readonly warnings: readonly string[];
}
/** One search hit from Skills.sh. */
export interface SearchResult {
    readonly sourceId: string;
    readonly name: string;
    readonly description: string | null;
    readonly sourceRepo: string;
    readonly installs: number | null;
    readonly pageUrl: string;
}
/** Result of a Skills.sh keyword search. */
export interface SearchPayload {
    readonly results: readonly SearchResult[];
    readonly warnings: readonly string[];
}
/** One file in a Skills.sh snapshot, before any local validation. */
export interface SnapshotFile {
    readonly path: string;
    readonly contents: string;
}
/** Raw multi-file snapshot returned by Skills.sh. */
export interface SkillSnapshot {
    readonly files: readonly SnapshotFile[];
}
/** One file recorded in a managed skill's metadata. */
export interface ManagedFileRecord {
    readonly path: string;
    readonly size: number;
    readonly sha256: string;
}
/** Validated content that can be written to a managed skill directory. */
export interface SkillContentSummary {
    readonly sourceId: string;
    readonly name: string;
    readonly description: string;
    readonly contentHash: string;
    readonly files: readonly ManagedFileRecord[];
    readonly totalBytes: number;
}
/** Result of an install attempt. */
export type InstallResult = {
    readonly status: 'installed';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'already-installed';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'confirmation-required';
    readonly reason: 'reinstall';
    readonly current: ManagedSkillSummary;
    readonly incoming: SkillContentSummary;
} | {
    readonly status: 'conflict';
    readonly reason: 'different-source' | 'unmanaged' | 'local-modified' | 'case-collision' | 'not-directory' | 'invalid-target' | 'state-changed';
    readonly message: string;
};
/** Result of a read-only update check. */
export type UpdateCheckResult = {
    readonly status: 'up-to-date';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'update-available';
    readonly skill: ManagedSkillSummary;
    readonly incoming: SkillContentSummary;
} | {
    readonly status: 'local-modified';
    readonly skill: ManagedSkillSummary;
};
/** Result of an update attempt. */
export type UpdateResult = {
    readonly status: 'updated';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'up-to-date';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'confirmation-required';
    readonly current: ManagedSkillSummary;
    readonly incoming: SkillContentSummary;
} | {
    readonly status: 'local-modified';
    readonly skill: ManagedSkillSummary;
};
/** Result of an uninstall attempt. */
export type UninstallResult = {
    readonly status: 'removed';
    readonly name: string;
} | {
    readonly status: 'confirmation-required';
    readonly skill: ManagedSkillSummary;
} | {
    readonly status: 'local-modified';
    readonly skill: ManagedSkillSummary;
};
/** Successful RPC envelope. */
export interface RpcOk<T> {
    readonly ok: true;
    readonly data: T;
}
/** Failed RPC envelope with a stable machine code. */
export interface RpcErr {
    readonly ok: false;
    readonly error: {
        readonly code: string;
        readonly message: string;
    };
}
/** Response envelope for every RPC action. */
export type RpcResponse<T> = RpcOk<T> | RpcErr;
