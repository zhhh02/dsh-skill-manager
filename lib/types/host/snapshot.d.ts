/** Validate untrusted Skills.sh snapshots before anything touches the skill root. */
import { type SkillContentSummary, type SkillSnapshot } from '../shared/protocol.ts';
import { type FileContent } from './content.ts';
/** Snapshot validation failed; the message is safe to show to the user. */
export declare class SnapshotError extends Error {
    constructor(message: string);
}
/** Validated content plus the exact bytes needed to stage it. */
export interface PreparedSkill extends SkillContentSummary {
    readonly contents: readonly FileContent[];
}
/**
 * Validate every path, size, and the root SKILL.md, then return a content
 * summary. No filesystem access and no writes happen here.
 */
export declare function prepareSnapshot(sourceId: string, snapshot: SkillSnapshot): PreparedSkill;
/** Strip staged bytes before sending a summary to the browser. */
export declare function contentSummaryOf(skill: PreparedSkill): SkillContentSummary;
