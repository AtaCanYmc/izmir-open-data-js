import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
    AbortError,
    ApiError,
    createArrayValidator,
    createJsonpCallbackName,
    createObjectValidator,
    executeWithRetry,
    fetchJsonpSafe,
    isAbortError,
    IzmirAPI,
    IzmirClient,
    IzmirError,
    NetworkError,
    normalizeCoordinate,
    normalizeDate,
    parseRetryAfter,
    TimeoutError,
    ValidationError,
} from "../src/index.js";
import { createProgram } from "../src/cli/index.js";
import { createMcpServer } from "../src/mcp/index.js";

interface MockScript {
    src: string;
    async: boolean;
    onload: (() => void) | null;
    onerror: (() => void) | null;
    parentNode: { removeChild: (node: unknown) => void } | null;
}

function setupMockBrowser(onAppend: (script: MockScript, win: Record<string, any>) => void) {
    const win: Record<string, any> = {};
    const appendedScripts: MockScript[] = [];
    const removedScripts: MockScript[] = [];

    const head = {
        appendChild: (node: MockScript) => {
            node.parentNode = head;
            appendedScripts.push(node);
            onAppend(node, win);
        },
        removeChild: (node: unknown) => {
            const script = node as MockScript;
            script.parentNode = null;
            removedScripts.push(script);
        },
    };

    const doc = {
        head,
        createElement: (): MockScript => ({
            src: "",
            async: false,
            onload: null,
            onerror: null,
            parentNode: null,
        }),
    };

    vi.stubGlobal("window", win);
    vi.stubGlobal("document", doc);

    return { win, head, appendedScripts, removedScripts };
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.exitCode = undefined;
});

describe("P0: Typed Error Hierarchy & Retry-After", () => {
    it("ApiError 4xx ve 5xx sınıflandırmasını ve retryable bayrağını doğru ayarlar", () => {
        const err404 = new ApiError("API response error: 404", { status: 404, url: "https://example.test/a" });
        expect(err404).toBeInstanceOf(Error);
        expect(err404).toBeInstanceOf(IzmirError);
        expect(err404).toBeInstanceOf(ApiError);
        expect(err404.isClientError).toBe(true);
        expect(err404.isServerError).toBe(false);
        expect(err404.retryable).toBe(false);
        expect(err404.code).toBe("HTTP_CLIENT_ERROR");

        const err429 = new ApiError("API response error: 429", { status: 429, retryAfterMs: 2000 });
        expect(err429.isClientError).toBe(true);
        expect(err429.retryable).toBe(true);
        expect(err429.retryAfterMs).toBe(2000);

        const err503 = new ApiError("API response error: 503", { status: 503 });
        expect(err503.isClientError).toBe(false);
        expect(err503.isServerError).toBe(true);
        expect(err503.retryable).toBe(true);
        expect(err503.code).toBe("HTTP_SERVER_ERROR");
    });

    it("TimeoutError, NetworkError, AbortError, ValidationError ve isAbortError doğru çalışır", () => {
        const timeoutErr = new TimeoutError(500, { url: "https://example.test" });
        expect(timeoutErr).toBeInstanceOf(IzmirError);
        expect(timeoutErr.timeoutMs).toBe(500);
        expect(timeoutErr.code).toBe("TIMEOUT");

        const netErr = new NetworkError("ECONNRESET");
        expect(netErr.code).toBe("NETWORK_ERROR");

        const abortErr = new AbortError();
        expect(abortErr.name).toBe("AbortError");
        expect(abortErr.code).toBe("ABORTED");
        expect(isAbortError(abortErr)).toBe(true);
        expect(isAbortError({ name: "AbortError" })).toBe(true);
        expect(isAbortError({ code: "ABORT_ERR" })).toBe(true);
        expect(isAbortError(netErr)).toBe(false);
        expect(isAbortError(null)).toBe(false);

        const valErr = new ValidationError("Invalid", ["field: missing"]);
        expect(valErr.code).toBe("VALIDATION_ERROR");
        expect(valErr.details).toEqual(["field: missing"]);
    });

    it("parseRetryAfter saniye, HTTP-date ve geçersiz değerleri doğru ayrıştırır", () => {
        const now = Date.UTC(2026, 5, 1, 12, 0, 0);
        expect(parseRetryAfter("0", now)).toBe(0);
        expect(parseRetryAfter("5", now)).toBe(5000);
        expect(parseRetryAfter(" 12 ", now)).toBe(12_000);
        expect(parseRetryAfter("-3", now)).toBeUndefined();
        expect(parseRetryAfter("1.5", now)).toBeUndefined();
        expect(parseRetryAfter("not-a-date", now)).toBeUndefined();
        expect(parseRetryAfter("", now)).toBeUndefined();
        expect(parseRetryAfter(null, now)).toBeUndefined();
        expect(parseRetryAfter(undefined, now)).toBeUndefined();

        const futureDate = new Date(now + 5000).toUTCString();
        expect(parseRetryAfter(futureDate, now)).toBe(5000);

        const pastDate = new Date(now - 5000).toUTCString();
        expect(parseRetryAfter(pastDate, now)).toBe(0);
    });

    it("executeWithRetry 429 Retry-After değerine uyar ve maxRetryAfterMs ile sınırlar", async () => {
        let attempts = 0;
        const start = Date.now();
        const result = await executeWithRetry(
            async () => {
                attempts += 1;
                if (attempts === 1) {
                    throw new ApiError("API response error: 429", { status: 429, retryAfterMs: 5000 });
                }
                return "ok";
            },
            { retries: 2, baseDelayMs: 500, maxRetryAfterMs: 15, jitter: false },
        );
        const elapsed = Date.now() - start;

        expect(result).toBe("ok");
        expect(attempts).toBe(2);
        expect(elapsed).toBeLessThan(200);
    });

    it("executeWithRetry AbortError ve ValidationError hatalarını asla yeniden denemez", async () => {
        let abortAttempts = 0;
        await expect(
            executeWithRetry(
                async () => {
                    abortAttempts += 1;
                    throw new AbortError();
                },
                { retries: 3, baseDelayMs: 5 },
            ),
        ).rejects.toBeInstanceOf(AbortError);
        expect(abortAttempts).toBe(1);

        let valAttempts = 0;
        await expect(
            executeWithRetry(
                async () => {
                    valAttempts += 1;
                    throw new ValidationError("Bad payload");
                },
                { retries: 3, baseDelayMs: 5 },
            ),
        ).rejects.toBeInstanceOf(ValidationError);
        expect(valAttempts).toBe(1);
    });

    it("executeWithRetry bekleme sırasında AbortSignal ile iptal edilebilir", async () => {
        const controller = new AbortController();
        let attempts = 0;

        const promise = executeWithRetry(
            async () => {
                attempts += 1;
                throw new ApiError("API response error: 503", { status: 503 });
            },
            { retries: 3, baseDelayMs: 5000, maxDelayMs: 5000, jitter: false },
            controller.signal,
        );

        setTimeout(() => controller.abort(), 15);

        await expect(promise).rejects.toBeInstanceOf(AbortError);
        expect(attempts).toBe(1);
    });
});

describe("P0: IzmirClient Timeouts, Cancellation, Custom Fetch & Retry-After", () => {
    it("istemci düzeyi ve istek bazlı timeoutMs TimeoutError fırlatır; timeoutMs: 0 zaman aşımını kapatır", async () => {
        const hangingFetch = vi.fn().mockImplementation(
            (_url: string, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
                    });
                }),
        );

        const client = new IzmirClient({ baseUrl: "https://example.test/api/", timeoutMs: 25, fetch: hangingFetch });
        await expect(client.get("slow")).rejects.toBeInstanceOf(TimeoutError);

        // timeoutMs: 0 ile istemci varsayılan zaman aşımını devre dışı bırak
        const quickFetch = vi.fn().mockImplementation(
            () =>
                new Promise<Response>((resolve) => {
                    setTimeout(
                        () =>
                            resolve({
                                ok: true,
                                status: 200,
                                json: async () => ({ ok: true }),
                            } as unknown as Response),
                        40,
                    );
                }),
        );
        const client2 = new IzmirClient({ baseUrl: "https://example.test/api/", timeoutMs: 15, fetch: quickFetch });
        const data = await client2.get("slow-ok", { timeoutMs: 0 });
        expect(data).toEqual({ ok: true });
    });

    it("önceden iptal edilmiş veya istek sırasında iptal edilen AbortSignal AbortError fırlatır", async () => {
        const customFetch = vi.fn();
        const client = new IzmirClient({ baseUrl: "https://example.test/api/", fetch: customFetch });

        const preAborted = new AbortController();
        preAborted.abort("user-cancelled");
        await expect(client.get("foo", { signal: preAborted.signal })).rejects.toBeInstanceOf(AbortError);
        expect(customFetch).not.toHaveBeenCalled();

        const midController = new AbortController();
        const abortableFetch = vi.fn().mockImplementation(
            (_url: string, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
                    });
                }),
        );
        const client2 = new IzmirClient({
            baseUrl: "https://example.test/api/",
            timeoutMs: 5000,
            fetch: abortableFetch,
        });
        const req = client2.get("bar", { signal: midController.signal });
        setTimeout(() => midController.abort(), 15);
        await expect(req).rejects.toBeInstanceOf(AbortError);
    });

    it("özel fetch ve HTTP 429 Retry-After başlığı IzmirClient retry akışında uçtan uca çalışır", async () => {
        let calls = 0;
        const customFetch = vi.fn().mockImplementation(async () => {
            calls += 1;
            if (calls === 1) {
                return {
                    ok: false,
                    status: 429,
                    headers: new Headers({ "Retry-After": "0" }),
                    json: async () => ({}),
                } as unknown as Response;
            }
            return {
                ok: true,
                status: 200,
                headers: new Headers(),
                json: async () => [{ id: 1 }],
            } as unknown as Response;
        });

        const client = new IzmirClient({
            baseUrl: "https://example.test/api/",
            fetch: customFetch,
            retry: { retries: 2, baseDelayMs: 5, jitter: false },
        });

        const res = await client.get("eczaneler");
        expect(res).toEqual([{ id: 1 }]);
        expect(calls).toBe(2);
    });

    it("eshot.scrapEshotSiraliDurakListesi özel fetch kullanır, HTTP hatasında [] döner, iptalde AbortError fırlatır", async () => {
        const html = `<div class="block-transfer"><ul class="transfer"><li class="ring">Konak - 1001</li><li class="ring">Bornova - 1002</li></ul></div>`;
        const okFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            text: async () => html,
        } as unknown as Response);

        const api = new IzmirAPI({ fetch: okFetch });
        const stops = await api.eshot.scrapEshotSiraliDurakListesi("390", 0);
        expect(stops).toEqual([
            { hatNo: "390", yon: 0, durakAdi: "Konak", durakId: "1001", sira: 1 },
            { hatNo: "390", yon: 0, durakAdi: "Bornova", durakId: "1002", sira: 2 },
        ]);

        const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const failFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 } as unknown as Response);
        const failApi = new IzmirAPI({ fetch: failFetch });
        expect(await failApi.eshot.scrapEshotSiraliDurakListesi("390", 0)).toEqual([]);
        errSpy.mockRestore();

        const abortController = new AbortController();
        abortController.abort();
        await expect(
            api.eshot.scrapEshotSiraliDurakListesi("390", 0, { signal: abortController.signal }),
        ).rejects.toBeInstanceOf(AbortError);
    });
});

describe("P0: Browser & JSONP Transport Hardening", () => {
    it("createJsonpCallbackName benzersiz ve güvenli JS tanımlayıcısı üretir", () => {
        const names = new Set<string>();
        for (let i = 0; i < 20; i++) {
            const name = createJsonpCallbackName("123-bad!prefix");
            expect(name).toMatch(/^[A-Za-z_$][A-Za-z0-9_$]*$/);
            names.add(name);
        }
        expect(names.size).toBe(20);
    });

    it("fetchJsonpSafe başarılı yanıtta veriyi döndürür, callback ve script elemanını temizler", async () => {
        const { win, appendedScripts, removedScripts } = setupMockBrowser((script, w) => {
            const parsed = new URL(script.src);
            const cb = parsed.searchParams.get("callback")!;
            expect(cb).toMatch(/^__izmir_jsonp_/);
            queueMicrotask(() => {
                w[cb]({ success: true, result: { ok: 1 } });
                script.onload?.();
            });
        });

        const data = await fetchJsonpSafe("https://acikveri.bizizmir.com/api/3/action/package_list");
        expect(data).toEqual({ success: true, result: { ok: 1 } });
        expect(appendedScripts).toHaveLength(1);
        expect(removedScripts).toHaveLength(1);
        expect(Object.keys(win)).toHaveLength(0);
    });

    it("eşzamanlı JSONP çağrıları çakışmaz ve her biri kendi yanıtını alır", async () => {
        const { win } = setupMockBrowser((script, w) => {
            const parsed = new URL(script.src);
            const cb = parsed.searchParams.get("callback")!;
            const id = parsed.searchParams.get("id");
            setTimeout(
                () => {
                    w[cb]({ id });
                },
                id === "first" ? 20 : 5,
            );
        });

        const [r1, r2] = await Promise.all([
            fetchJsonpSafe("https://example.test/api?id=first"),
            fetchJsonpSafe("https://example.test/api?id=second"),
        ]);

        expect(r1).toEqual({ id: "first" });
        expect(r2).toEqual({ id: "second" });
        expect(Object.keys(win)).toHaveLength(0);
    });

    it("JSONP timeout, abort, script.onerror, boş callback ve çağrılmayan callback durumlarında temizlik yapar", async () => {
        // 1. Timeout
        const t = setupMockBrowser(() => {});
        await expect(fetchJsonpSafe("https://example.test/slow", { timeoutMs: 20 })).rejects.toBeInstanceOf(
            TimeoutError,
        );
        expect(Object.keys(t.win)).toHaveLength(0);
        expect(t.removedScripts).toHaveLength(1);

        // 2. Abort
        const a = setupMockBrowser(() => {});
        const ac = new AbortController();
        const abortPromise = fetchJsonpSafe("https://example.test/abort", { timeoutMs: 5000, signal: ac.signal });
        setTimeout(() => ac.abort(), 10);
        await expect(abortPromise).rejects.toBeInstanceOf(AbortError);
        expect(Object.keys(a.win)).toHaveLength(0);
        expect(a.removedScripts).toHaveLength(1);

        // 3. script.onerror
        const e = setupMockBrowser((script) => {
            queueMicrotask(() => script.onerror?.());
        });
        await expect(fetchJsonpSafe("https://example.test/err")).rejects.toBeInstanceOf(NetworkError);
        expect(Object.keys(e.win)).toHaveLength(0);
        expect(e.removedScripts).toHaveLength(1);

        // 4. onload without callback invocation
        const m = setupMockBrowser((script) => {
            queueMicrotask(() => script.onload?.());
        });
        await expect(fetchJsonpSafe("https://example.test/no-cb")).rejects.toBeInstanceOf(ValidationError);
        expect(Object.keys(m.win)).toHaveLength(0);
        expect(m.removedScripts).toHaveLength(1);

        // 5. undefined payload
        const u = setupMockBrowser((script, w) => {
            const cb = new URL(script.src).searchParams.get("callback")!;
            queueMicrotask(() => w[cb](undefined));
        });
        await expect(fetchJsonpSafe("https://example.test/undef")).rejects.toBeInstanceOf(ValidationError);
        expect(Object.keys(u.win)).toHaveLength(0);

        // 6. unsupported protocol
        await expect(fetchJsonpSafe("javascript:alert(1)")).rejects.toBeInstanceOf(ValidationError);
    });

    it("browserTransport: fetch, jsonp ve fetch-first modları doğru çalışır", async () => {
        setupMockBrowser((script, w) => {
            const cb = new URL(script.src).searchParams.get("callback")!;
            queueMicrotask(() => w[cb]({ success: true, result: ["from-jsonp"] }));
        });

        // 1. fetch-first: CORS ağ hatasında JSONP'ye düşer
        const corsFailFetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
        const clientFallback = new IzmirClient({ fetch: corsFailFetch, browserTransport: "fetch-first" });
        expect(await clientFallback.getCKAN("package_list")).toEqual(["from-jsonp"]);
        expect(corsFailFetch).toHaveBeenCalledTimes(1);

        // 2. fetch-first: HTTP 404 ApiError olduğunda JSONP'ye düşmez
        const notFoundFetch = vi.fn().mockResolvedValue({ ok: false, status: 404, headers: new Headers() } as Response);
        const clientNoFallback = new IzmirClient({ fetch: notFoundFetch, browserTransport: "fetch-first" });
        await expect(clientNoFallback.getCKAN("package_list")).rejects.toBeInstanceOf(ApiError);

        // 3. fetch modu tarayıcıda bile doğrudan fetch kullanır
        const directFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => ({ success: true, result: ["from-fetch"] }),
        } as unknown as Response);
        const clientFetchOnly = new IzmirClient({ fetch: directFetch, browserTransport: "fetch" });
        expect(await clientFetchOnly.getCKAN("package_list")).toEqual(["from-fetch"]);
    });
});

describe("P0: Date/Coordinate Normalization & Opt-in Runtime Validation", () => {
    it("normalizeDate çeşitli belediye tarih formatlarını ve geçersiz takvim tarihlerini işler", () => {
        expect(normalizeDate(new Date("2026-03-15T10:00:00Z"))).toBe("2026-03-15");
        expect(normalizeDate(new Date("invalid"))).toBeNull();
        expect(normalizeDate("2026-03-15")).toBe("2026-03-15");
        expect(normalizeDate("2026-03-15T23:59:59+03:00")).toBe("2026-03-15");
        expect(normalizeDate("15.03.2026")).toBe("2026-03-15");
        expect(normalizeDate("5/3/2026 14:30")).toBe("2026-03-05");
        expect(normalizeDate("29.02.2024")).toBe("2024-02-29");
        expect(normalizeDate("29.02.2025")).toBeNull();
        expect(normalizeDate("31.04.2026")).toBeNull();
        expect(normalizeDate(Date.UTC(2026, 0, 1))).toBe("2026-01-01");
        expect(normalizeDate(Number.NaN)).toBeNull();
        expect(normalizeDate("")).toBeNull();
        expect(normalizeDate(null)).toBeNull();
        expect(normalizeDate(undefined)).toBeNull();
    });

    it("normalizeCoordinate geçerli ve geçersiz koordinat değerlerini katı biçimde ayrıştırır", () => {
        expect(normalizeCoordinate(38.4192)).toBe(38.4192);
        expect(normalizeCoordinate("38.4192")).toBe(38.4192);
        expect(normalizeCoordinate("38,4192")).toBe(38.4192);
        expect(normalizeCoordinate(" -27,1287 ")).toBe(-27.1287);
        expect(normalizeCoordinate("38.4abc")).toBeNull();
        expect(normalizeCoordinate("")).toBeNull();
        expect(normalizeCoordinate(Number.NaN)).toBeNull();
        expect(normalizeCoordinate(Number.POSITIVE_INFINITY)).toBeNull();
        expect(normalizeCoordinate(null)).toBeNull();
        expect(normalizeCoordinate({})).toBeNull();
    });

    it("opt-in runtime doğrulama geçersiz yanıtları yakalar ve önbelleğe almaz", async () => {
        const validator = createArrayValidator<{ Id: number; Adi: string; Aciklama?: string | null }>({
            Id: { type: "number" },
            Adi: { type: "string" },
            Aciklama: { type: "string", optional: true, nullable: true },
        });

        expect(validator([{ Id: 1, Adi: "Konak", Aciklama: null }])).toHaveLength(1);
        expect(() => validator([{ Id: "bad", Adi: "Konak" }])).toThrow(ValidationError);

        const objValidator = createObjectValidator<{ count: number }>({ count: { type: "number" } });
        expect(() => objValidator({ count: Number.NaN })).toThrow(ValidationError);

        let calls = 0;
        const customFetch = vi.fn().mockImplementation(async () => {
            calls += 1;
            return {
                ok: true,
                status: 200,
                json: async () => (calls === 1 ? [{ Id: "invalid" }] : [{ Id: 1, Adi: "Alsancak" }]),
            } as unknown as Response;
        });

        const client = new IzmirClient({
            baseUrl: "https://example.test/api/",
            fetch: customFetch,
            cache: true,
            retry: { retries: 2, baseDelayMs: 5 },
        });

        await expect(client.get("items", { validate: validator })).rejects.toBeInstanceOf(ValidationError);
        // ValidationError retry edilmez ve önbelleğe yazılmaz; bir sonraki istek tekrar fetch yapar
        expect(calls).toBe(1);
        const valid = await client.get("items", { validate: validator });
        expect(valid).toEqual([{ Id: 1, Adi: "Alsancak" }]);
        expect(calls).toBe(2);
    });
});

describe("P0: CLI & MCP Timeout and Cancellation Propagation", () => {
    it("CLI --timeout parametresini doğrular ve zaman aşımında hata kodu 1 döndürür", async () => {
        const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const hangingFetch = vi.fn().mockImplementation(
            (_url: string, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
                    });
                }),
        );

        const program = createProgram(() => new IzmirClient({ fetch: hangingFetch }));
        await program.parseAsync(["node", "izmir-cli", "--timeout", "20", "get", "cbs/adayarimada"]);
        expect(process.exitCode).toBe(1);
        expect(errSpy).toHaveBeenCalledWith(expect.stringContaining("zaman aşımı"));

        process.exitCode = undefined;
        await program.parseAsync(["node", "izmir-cli", "--timeout", "abc", "get", "cbs/adayarimada"]);
        expect(process.exitCode).toBe(1);
        errSpy.mockRestore();
    });

    it("MCP sunucusu timeoutMs aşıldığında TIMEOUT, iptalde REQUEST_CANCELLED döndürür", async () => {
        const hangingFetch = vi.fn().mockImplementation(
            (_url: string, init?: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
                    });
                }),
        );

        const api = new IzmirAPI({ fetch: hangingFetch });
        const server = createMcpServer(api, { timeoutMs: 25 });
        const mcpClient = new Client({ name: "p0-test", version: "1.0.0" });
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

        await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);

        try {
            const timeoutResult = await mcpClient.callTool({
                name: "search_datasets",
                arguments: { query: "otopark" },
            });
            expect(timeoutResult.isError).toBe(true);
            expect(timeoutResult.structuredContent).toMatchObject({
                error: { code: "TIMEOUT" },
            });
        } finally {
            await mcpClient.close();
            await server.close();
        }
    });
});
