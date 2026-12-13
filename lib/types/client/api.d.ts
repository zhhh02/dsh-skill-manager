/** Browser-side call into the authenticated Host route. */
import { type ListPayload } from '../shared/protocol.ts';
/**
 * Read the offline managed-skill list. The page resolves the route against its
 * document base so a path-prefixing proxy keeps working, and reuses the shell
 * transport when the Host runs in another execution context.
 */
export declare function listManagedSkills(signal?: AbortSignal): Promise<ListPayload>;
