/** Host operations for searching, installing, updating, and removing skills. */
import { type InstallResult, type ListPayload, type SearchPayload, type UninstallResult, type UpdateCheckResult, type UpdateResult } from '../shared/protocol.ts';
import { type SkillsShClient } from './skills-sh.ts';
/** Construction options; tests inject a temporary root and a fake Skills.sh client. */
export interface SkillManagerOptions {
    readonly root?: string;
    readonly skillsSh?: SkillsShClient;
}
/** Read-only manager operations plus guarded mutations inside the skill root. */
export declare class SkillManager {
    /** The single user-level skill root this plugin is allowed to manage. */
    readonly root: string;
    private readonly skillsSh;
    private readonly locks;
    constructor(options?: SkillManagerOptions);
    /** Return the offline list of managed skills and any skipped records. */
    list(): Promise<ListPayload>;
    /** Search Skills.sh and load descriptions for the returned hits. */
    search(query: string): Promise<SearchPayload>;
    /** Install a selected snapshot, requiring explicit confirmation to replace. */
    install(sourceId: string, confirm?: boolean, expectedCurrentHash?: string, expectedIncomingHash?: string): Promise<InstallResult>;
    /** Check for an update without writing anything. */
    checkUpdate(name: string): Promise<UpdateCheckResult>;
    /** Replace a managed skill after an explicit, hash-bound confirmation. */
    update(name: string, confirm?: boolean, expectedCurrentHash?: string, expectedIncomingHash?: string): Promise<UpdateResult>;
    /** Remove only an unmodified managed skill after confirmation. */
    uninstall(name: string, confirm?: boolean, expectedCurrentHash?: string): Promise<UninstallResult>;
    private fetchPrepared;
    private findCaseCollision;
    private withLock;
}
