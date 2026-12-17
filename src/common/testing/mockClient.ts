import { FetchLike, IzmirClient, IzmirClientOptions } from "../../client.js";

export type MockRouteMatcher = string | RegExp | ((url: string, init?: RequestInit) => boolean);

export interface MockRouteResponse {
    /** HTTP durum kodu (varsayılan: 200) */
    status?: number;
    /** JSON yanıt gövdesi */
    json?: unknown;
    /** Metin/CSV/HTML yanıt gövdesi */
    text?: string;
    /** Yanıt başlıkları */
    headers?: Record<string, string>;
    /** Simüle edilecek gecikme (ms) */
    delayMs?: number;
    /** Ağ hatası simülasyonu için fırlatılacak hata */
    error?: Error;
}

export interface MockRoute {
    match: MockRouteMatcher;
    response: MockRouteResponse | ((url: string, init?: RequestInit) => MockRouteResponse | Promise<MockRouteResponse>);
}

export interface MockClientResult {
    client: IzmirClient;
    fetch: FetchLike;
    calls: { url: string; init?: RequestInit }[];
    resetCalls: () => void;
}

function matchesRoute(matcher: MockRouteMatcher, url: string, init?: RequestInit): boolean {
    if (typeof matcher === "string") {
        return url.includes(matcher);
    }
    if (matcher instanceof RegExp) {
        return matcher.test(url);
    }
    return matcher(url, init);
}

/**
 * Global fetch'i değiştirmeden test yazmak için deterministik mock IzmirClient üretir.
 */
export function createMockClient(
    routes: MockRoute[],
    clientOptions: Omit<IzmirClientOptions, "fetch"> = {},
): MockClientResult {
    const calls: { url: string; init?: RequestInit }[] = [];

    const mockFetch: FetchLike = async (url: string, init?: RequestInit): Promise<Response> => {
        calls.push({ url, init });

        const matched = routes.find((route) => matchesRoute(route.match, url, init));
        const spec: MockRouteResponse = matched
            ? typeof matched.response === "function"
                ? await matched.response(url, init)
                : matched.response
            : { status: 404, json: { error: `Mock route bulunamadı: ${url}` } };

        if (spec.delayMs && spec.delayMs > 0) {
            await new Promise<void>((resolve, reject) => {
                const signal = init?.signal;
                if (signal?.aborted) {
                    reject(Object.assign(new Error("The operation was aborted."), { name: "AbortError" }));
                    return;
                }
                const onAbort = () => {
                    clearTimeout(timer);
                    reject(Object.assign(new Error("The operation was aborted."), { name: "AbortError" }));
                };
                const timer = setTimeout(() => {
                    signal?.removeEventListener("abort", onAbort);
                    resolve();
                }, spec.delayMs);
                signal?.addEventListener("abort", onAbort, { once: true });
            });
        }

        if (spec.error) {
            throw spec.error;
        }

        const status = spec.status ?? 200;
        const headers = new Headers(spec.headers ?? {});
        const textBody = spec.text !== undefined ? spec.text : JSON.stringify(spec.json ?? null);

        return {
            ok: status >= 200 && status < 300,
            status,
            headers,
            json: async () => (spec.json !== undefined ? spec.json : JSON.parse(textBody)),
            text: async () => textBody,
        } as unknown as Response;
    };

    const client = new IzmirClient({
        ...clientOptions,
        fetch: mockFetch,
    });

    return {
        client,
        fetch: mockFetch,
        calls,
        resetCalls: () => {
            calls.length = 0;
        },
    };
}
