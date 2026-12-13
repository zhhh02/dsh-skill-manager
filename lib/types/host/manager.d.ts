/** Host service backing the skill-manager settings page. */
import type { ListPayload, SearchPayload } from '../shared/protocol.ts';
import { type SkillsShClient } from './skills-sh.ts';
/** Construction options; tests inject a temporary root and a fake Skills.sh client. */
export interface SkillManagerOptions {
    readonly root?: string;
    readonly skillsSh?: SkillsShClient;
}
/** Read-only manager operations for the current milestone. */
export declare class SkillManager {
    /** The single user-level skill root this plugin is allowed to manage. */
    readonly root: string;
    private readonly skillsSh;
    constructor(options?: SkillManagerOptions);
    /** Return the offline list of managed skills and any skipped records. */
    list(): Promise<ListPayload>;
    /** Search Skills.sh and load descriptions for the returned hits. */
    search(query: string): Promise<SearchPayload>;
}
