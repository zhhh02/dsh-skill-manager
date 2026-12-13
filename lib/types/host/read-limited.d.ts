/** Read a byte stream as UTF-8 text without exceeding a fixed budget. */
/**
 * Consume at most `maxBytes`. Returns `undefined` when the stream is larger;
 * the caller decides which stable error code to report.
 */
export declare function readTextLimited(stream: ReadableStream<Uint8Array> | null, maxBytes: number): Promise<string | undefined>;
