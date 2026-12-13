/** Small runtime guards shared by Host modules that read untrusted JSON. */
/** Whether a value is a plain JSON object. */
export declare function isRecord(value: unknown): value is Record<string, unknown>;
/** Whether a value is a non-empty string within the optional length limit. */
export declare function isNonEmptyString(value: unknown, maxLength?: number): value is string;
/** Whether a value is a non-negative safe integer or an explicit null. */
export declare function isNullableInstalls(value: unknown): value is number | null;
