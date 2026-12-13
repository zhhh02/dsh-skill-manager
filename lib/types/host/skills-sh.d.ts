/** Fixed-origin Skills.sh search and description loading. */
import { type SearchPayload } from '../shared/protocol.ts';
export type SkillsShErrorCode = 'timeout' | 'upstream' | 'invalid-response' | 'too-large';
/** Stable failure categories the RPC layer maps to HTTP responses. */
export declare class SkillsShError extends Error {
    readonly code: SkillsShErrorCode;
    constructor(code: SkillsShErrorCode, message: string);
}
/** The search surface injected into the Host manager. */
export interface SkillsShClient {
    search(query: string): Promise<SearchPayload>;
}
/** Construction options; tests inject a fake fetch and small limits. */
export interface SkillsShClientOptions {
    readonly fetch?: typeof fetch;
    readonly searchTimeoutMs?: number;
    readonly snapshotTimeoutMs?: number;
    readonly maxSearchBytes?: number;
    readonly maxSnapshotBytes?: number;
    readonly descriptionConcurrency?: number;
}
/** Create the fixed-origin Skills.sh client. */
export declare function createSkillsShClient(options?: SkillsShClientOptions): SkillsShClient;
