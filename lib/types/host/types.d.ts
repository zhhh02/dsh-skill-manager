/** Minimal Host-facing surface of the DSH Cordis context used by this plugin. */
/** One exact Fetch route on the authenticated `/api` channel. */
export interface HostFetchRoute {
    readonly path: string;
    readonly methods: readonly ('GET' | 'HEAD' | 'POST')[];
    readonly requestBody: 'buffered' | 'streaming';
    readonly fetch: (request: Request) => Promise<Response>;
}
/** Host Connection registry used to claim an authenticated route. */
export interface HostConnection {
    readonly fetch: {
        register(route: HostFetchRoute): () => Promise<void>;
    };
}
/** Logging surface used for diagnostics that must not leak into responses. */
export interface HostLogger {
    warn(message: string): void;
    error(message: string, error?: unknown): void;
}
/** Subset of the Cordis Context this plugin relies on. */
export interface HostContext {
    readonly connection: HostConnection;
    readonly logger: HostLogger;
    effect(callback: () => unknown, label?: string): unknown;
}
