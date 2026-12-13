/**
 * Host half: claim one authenticated `/api` route for the browser settings
 * section. The empty Host surface keeps all filesystem work behind validated
 * actions; the page never supplies a path or URL.
 */
import type { HostContext } from './types.ts';
/** Cordis plugin name. */
export declare const name = "skill-manager";
/** The authenticated route registry must exist before the route is claimed. */
export declare const inject: string[];
/** Register the skill-manager RPC route. */
export declare function apply(ctx: HostContext): void;
