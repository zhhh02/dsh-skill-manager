/** Authenticated JSON RPC surface for the settings page. */
import type { SkillManager } from './manager.ts';
import type { HostLogger } from './types.ts';
/**
 * Build the exact Fetch route. Connection admits only the owner principal and
 * has already applied Host/Origin checks before this handler runs.
 */
export declare function createRpcRoute(manager: SkillManager, logger?: HostLogger): (request: Request) => Promise<Response>;
