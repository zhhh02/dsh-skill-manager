/** Browser-side call into the authenticated Host route. */
import { type InstallResult, type ListPayload, type SearchPayload, type UninstallResult, type UpdateCheckResult, type UpdateResult } from '../shared/protocol.ts';
/** A failed Host RPC with its stable machine code. */
export declare class HostRequestError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
/** Read the offline managed-skill list. */
export declare function listManagedSkills(signal?: AbortSignal): Promise<ListPayload>;
/** Search Skills.sh by keyword. */
export declare function searchSkills(query: string, signal?: AbortSignal): Promise<SearchPayload>;
/** Install a selected snapshot; confirmation fields bind the retry to what was shown. */
export declare function installSkill(sourceId: string, confirmation?: {
    readonly currentHash: string;
    readonly incomingHash: string;
}, signal?: AbortSignal): Promise<InstallResult>;
/** Check for an update without writing. */
export declare function checkSkillUpdate(name: string, signal?: AbortSignal): Promise<UpdateCheckResult>;
/** Apply an update after confirmation. */
export declare function updateSkill(name: string, confirmation?: {
    readonly currentHash: string;
    readonly incomingHash: string;
}, signal?: AbortSignal): Promise<UpdateResult>;
/** Remove a managed skill after confirmation. */
export declare function uninstallSkill(name: string, confirmation?: {
    readonly currentHash: string;
}, signal?: AbortSignal): Promise<UninstallResult>;
