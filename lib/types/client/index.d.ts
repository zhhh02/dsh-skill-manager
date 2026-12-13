/** Browser half: register the skill-manager settings section. */
import type { ClientContext } from './types.ts';
/** The slot service must exist before the section can be contributed. */
export declare const inject: string[];
/** Register the independent settings entry. */
export declare function apply(ctx: ClientContext): void;
