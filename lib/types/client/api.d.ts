/** Browser-side call into the authenticated Host route. */
import { type ListPayload, type SearchPayload } from '../shared/protocol.ts';
/** A failed Host RPC with its stable machine code. */
export declare class HostRequestError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
/** Read the offline managed-skill list. */
export declare function listManagedSkills(signal?: AbortSignal): Promise<ListPayload>;
/** Search Skills.sh by keyword. */
export declare function searchSkills(query: string, signal?: AbortSignal): Promise<SearchPayload>;
