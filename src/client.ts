import { CacheProvider, MemoryCache, MemoryCacheOptions } from "./common/cache/memoryCache.js";
import { AbortError, ApiError, isAbortError, IzmirError, NetworkError, TimeoutError } from "./common/errors/index.js";
import { executeWithRetry, parseRetryAfter, RetryConfig } from "./common/retry/retryMiddleware.js";
import { fetchJsonpSafe } from "./common/transport/jsonp.js";
import { CsvParseOptions, parseCsvRecords } from "./common/utils/csv.js";
import { ResponseValidator } from "./common/utils/validation.js";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type BrowserTransportMode = "jsonp" | "fetch" | "fetch-first";

export type CacheMode = "default" | "no-cache" | "reload";

export interface IzmirLogger {
    debug?: (message: string, meta?: Record<string, unknown>) => void;
    info?: (message: string, meta?: Record<string, unknown>) => void;
    warn?: (message: string, meta?: Record<string, unknown>) => void;
    error?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface IzmirRequestContext {
    url: string;
    operation: "get" | "ckan" | "dump" | "csv" | "raw";
    cacheKey?: string;
}

export interface IzmirResponseContext extends IzmirRequestContext {
    durationMs: number;
    fromCache: boolean;
}

export interface IzmirErrorContext extends IzmirRequestContext {
    durationMs: number;
    error: unknown;
}

export interface IzmirInterceptors {
    onRequest?: (ctx: IzmirRequestContext) => void | Promise<void>;
    onResponse?: (ctx: IzmirResponseContext) => void | Promise<void>;
    onError?: (ctx: IzmirErrorContext) => void | Promise<void>;
}

export interface RequestOptions<T = unknown> {
    /** İstek bazlı zaman aşımı süresi (ms). 0 verilirse istemci varsayılanı devre dışı bırakılır. */
    timeoutMs?: number;
    /** İsteği iptal etmek için AbortSignal */
    signal?: AbortSignal;
    /** İstek bazlı çalışma zamanı yanıt doğrulayıcısı (ValidationError fırlatır) */
    validate?: ResponseValidator<T>;
    /** İstek bazlı önbellek davranışı ('default' | 'no-cache' | 'reload'). Varsayılan: 'default'. */
    cache?: CacheMode;
}

/** Açık Veri API sorgu parametreleri. null/undefined değerler gönderilmez. */
export type OpenDataParams = Record<string, string | number | boolean | null | undefined>;

export interface CsvRequestOptions<T = unknown> extends RequestOptions<T>, CsvParseOptions {}

export interface IzmirClientOptions {
    baseUrl?: string;
    ckanBaseUrl?: string;
    ckanDumpBaseUrl?: string;
    /** Belediyenin yeni Açık Veri API'si (İZSU baraj, su kalitesi ve OData servisleri). Varsayılan: https://acikveriwapi.izmir.bel.tr/ */
    openDataBaseUrl?: string;
    /** In-Memory TTL Cache (true: varsayılan 5dk, ayar objesi veya özel CacheProvider) */
    cache?: boolean | MemoryCacheOptions | CacheProvider;
    /** İstek yeniden deneme (retry) yapılandırması (true: varsayılan 3 deneme + jitter, false: kapalı) */
    retry?: boolean | RetryConfig;
    /** Varsayılan istek zaman aşımı süresi (ms). Tanımsızsa zaman aşımı uygulanmaz. */
    timeoutMs?: number;
    /** Özel fetch implementasyonu (test, proxy veya özel runtime ortamları için). */
    fetch?: FetchLike;
    /** Tarayıcı ortamında CKAN/Dump taşıma modu ('jsonp' | 'fetch' | 'fetch-first'). Varsayılan: 'jsonp'. */
    browserTransport?: BrowserTransportMode;
    /** İsteğe bağlı global çalışma zamanı yanıt doğrulayıcısı. */
    responseValidator?: ResponseValidator<any>;
    /** İsteğe bağlı yapılandırılmış logger. */
    logger?: IzmirLogger;
    /** İstek/yanıt/hata yaşam döngüsü kancaları. */
    interceptors?: IzmirInterceptors;
}

const DEFAULT_OPEN_DATA_BASE_URL = "https://acikveriwapi.izmir.bel.tr/";

function isBrowserEnv(): boolean {
    return typeof window !== "undefined";
}

function createHttpApiError(res: Response, message: string, url: string): ApiError {
    const retryAfterHeader = typeof res.headers?.get === "function" ? res.headers.get("retry-after") : null;
    const retryAfterMs = parseRetryAfter(retryAfterHeader);
    return new ApiError(message, {
        status: res.status,
        retryAfterMs,
        url,
    });
}

export class IzmirClient {
    private readonly baseUrl: string;
    private readonly ckanBaseUrl: string;
    private readonly ckanDumpBaseUrl: string;
    private readonly openDataBaseUrl: string;
    private readonly cacheProvider?: CacheProvider;
    private readonly retryConfig?: boolean | RetryConfig;
    private readonly defaultTimeoutMs?: number;
    private readonly customFetch?: FetchLike;
    private readonly browserTransport: BrowserTransportMode;
    private readonly responseValidator?: ResponseValidator<any>;
    private readonly logger?: IzmirLogger;
    private readonly interceptors?: IzmirInterceptors;

    constructor(
        baseUrlOrOptions: string | IzmirClientOptions = "https://openapi.izmir.bel.tr/api/",
        ckanBaseUrl = "https://acikveri.bizizmir.com/api/3/action/",
        ckanDumpBaseUrl = "https://acikveri.bizizmir.com/datastore/dump/",
    ) {
        if (typeof baseUrlOrOptions === "object" && baseUrlOrOptions !== null) {
            this.baseUrl = baseUrlOrOptions.baseUrl ?? "https://openapi.izmir.bel.tr/api/";
            this.ckanBaseUrl = baseUrlOrOptions.ckanBaseUrl ?? "https://acikveri.bizizmir.com/api/3/action/";
            this.ckanDumpBaseUrl = baseUrlOrOptions.ckanDumpBaseUrl ?? "https://acikveri.bizizmir.com/datastore/dump/";
            this.openDataBaseUrl = baseUrlOrOptions.openDataBaseUrl ?? DEFAULT_OPEN_DATA_BASE_URL;
            this.retryConfig = baseUrlOrOptions.retry;
            this.defaultTimeoutMs = baseUrlOrOptions.timeoutMs;
            this.customFetch = baseUrlOrOptions.fetch;
            this.browserTransport = baseUrlOrOptions.browserTransport ?? "jsonp";
            this.responseValidator = baseUrlOrOptions.responseValidator;
            this.logger = baseUrlOrOptions.logger;
            this.interceptors = baseUrlOrOptions.interceptors;

            if (baseUrlOrOptions.cache === true) {
                this.cacheProvider = new MemoryCache();
            } else if (typeof baseUrlOrOptions.cache === "object" && baseUrlOrOptions.cache !== null) {
                if ("get" in baseUrlOrOptions.cache) {
                    this.cacheProvider = baseUrlOrOptions.cache as CacheProvider;
                } else {
                    this.cacheProvider = new MemoryCache(baseUrlOrOptions.cache);
                }
            }
        } else {
            this.baseUrl = baseUrlOrOptions;
            this.ckanBaseUrl = ckanBaseUrl;
            this.ckanDumpBaseUrl = ckanDumpBaseUrl;
            this.openDataBaseUrl = DEFAULT_OPEN_DATA_BASE_URL;
            this.browserTransport = "jsonp";
        }
    }

    /**
     * Etkin önbellek sağlayıcısını döndürür (tanımlıysa).
     */
    get cache(): CacheProvider | undefined {
        return this.cacheProvider;
    }

    /**
     * Tüm önbellek kayıtlarını temizler.
     */
    clearCache(): void {
        this.cacheProvider?.clear();
    }

    private resolveTimeout(options?: RequestOptions<any>, fallbackMs?: number): number | undefined {
        const candidate = options?.timeoutMs !== undefined ? options.timeoutMs : this.defaultTimeoutMs;
        if (candidate === 0) {
            return undefined;
        }
        if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
            return candidate;
        }
        return fallbackMs;
    }

    private validateResponse<T>(data: unknown, url: string, options?: RequestOptions<T>): T {
        const validator = options?.validate ?? this.responseValidator;
        return validator ? validator(data, { url }) : (data as T);
    }

    private async runWithLifecycle<T>(
        ctx: IzmirRequestContext,
        options: RequestOptions<T> | undefined,
        fetcher: () => Promise<T>,
    ): Promise<T> {
        const cacheMode: CacheMode = options?.cache ?? "default";
        const startedAt = Date.now();

        this.logger?.debug?.("İstek başlatıldı", { operation: ctx.operation, url: ctx.url, cacheMode });
        await this.interceptors?.onRequest?.(ctx);

        try {
            if (this.cacheProvider && ctx.cacheKey && cacheMode === "default") {
                const cached = await this.cacheProvider.get<T>(ctx.cacheKey);
                if (cached !== undefined) {
                    const durationMs = Date.now() - startedAt;
                    this.logger?.debug?.("Önbellekten yanıt döndü", {
                        operation: ctx.operation,
                        url: ctx.url,
                        durationMs,
                    });
                    await this.interceptors?.onResponse?.({ ...ctx, durationMs, fromCache: true });
                    return cached;
                }
            }

            const result = this.retryConfig
                ? await executeWithRetry(fetcher, this.retryConfig, options?.signal)
                : await fetcher();

            if (this.cacheProvider && ctx.cacheKey && cacheMode !== "no-cache") {
                await this.cacheProvider.set(ctx.cacheKey, result);
            }

            const durationMs = Date.now() - startedAt;
            this.logger?.info?.("İstek tamamlandı", { operation: ctx.operation, url: ctx.url, durationMs });
            await this.interceptors?.onResponse?.({ ...ctx, durationMs, fromCache: false });
            return result;
        } catch (error) {
            const durationMs = Date.now() - startedAt;
            this.logger?.error?.("İstek başarısız", {
                operation: ctx.operation,
                url: ctx.url,
                durationMs,
                error: error instanceof Error ? error.message : String(error),
            });
            await this.interceptors?.onError?.({ ...ctx, durationMs, error });
            throw error;
        }
    }

    /**
     * Yapılandırılmış fetch, zaman aşımı ve AbortSignal desteğiyle ham HTTP isteği gönderir.
     */
    async fetchRaw(url: string, init?: RequestInit, options?: RequestOptions<any>): Promise<Response> {
        const timeoutMs = this.resolveTimeout(options);
        const externalSignal = options?.signal ?? init?.signal ?? undefined;

        if (externalSignal?.aborted) {
            throw new AbortError("İstek iptal edildi", { url, cause: externalSignal.reason });
        }

        const fetchFn: FetchLike =
            this.customFetch ?? ((input, reqInit) => (reqInit === undefined ? fetch(input) : fetch(input, reqInit)));

        // Zaman aşımı veya sinyal yoksa tek argümanlı çağrıyı koru (mevcut testler ve mock'lar ile tam uyumluluk)
        if (!timeoutMs && !externalSignal) {
            try {
                return init ? await fetchFn(url, init) : await fetchFn(url);
            } catch (error) {
                if (error instanceof IzmirError) {
                    throw error;
                }
                if (isAbortError(error)) {
                    throw new AbortError("İstek iptal edildi", { url, cause: error });
                }
                throw new NetworkError(error instanceof Error ? error.message : String(error), { url, cause: error });
            }
        }

        const controller = new AbortController();
        let timedOut = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const onExternalAbort = () => {
            controller.abort(externalSignal?.reason);
        };

        if (externalSignal) {
            externalSignal.addEventListener("abort", onExternalAbort, { once: true });
        }

        if (timeoutMs) {
            timer = setTimeout(() => {
                timedOut = true;
                controller.abort();
            }, timeoutMs);
        }

        try {
            return await fetchFn(url, {
                ...(init ?? {}),
                signal: controller.signal,
            });
        } catch (error) {
            if (timedOut && timeoutMs) {
                throw new TimeoutError(timeoutMs, { url, cause: error });
            }
            if (externalSignal?.aborted || isAbortError(error)) {
                throw new AbortError("İstek iptal edildi", { url, cause: error });
            }
            if (error instanceof IzmirError) {
                throw error;
            }
            throw new NetworkError(error instanceof Error ? error.message : String(error), { url, cause: error });
        } finally {
            if (timer !== undefined) {
                clearTimeout(timer);
            }
            if (externalSignal) {
                externalSignal.removeEventListener("abort", onExternalAbort);
            }
        }
    }

    async get<T = any>(path: string, options?: RequestOptions<T>): Promise<T> {
        // Path traversal ve SSRF koruması
        const normalizedPath = path.startsWith("/") ? path.slice(1) : path;
        if (normalizedPath.includes("..") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalizedPath)) {
            throw new Error(`Geçersiz veya güvensiz istek yolu: ${path}`);
        }
        const url = this.baseUrl + normalizedPath;
        const cacheKey = `GET:${url}`;

        return this.runWithLifecycle({ url, operation: "get", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `API response error: ${res.status}`, url);
            }
            const data = await res.json();
            return this.validateResponse<T>(data, url, options);
        });
    }

    /**
     * Belediyenin yeni Açık Veri API'sinden (acikveriwapi.izmir.bel.tr) JSON çeker.
     * Sorgu parametreleri `params` ile verilir; `{ ok: false }` zarfı ApiError olarak fırlatılır.
     */
    async getOpenData<T = any>(path: string, params: OpenDataParams = {}, options?: RequestOptions<T>): Promise<T> {
        const normalizedPath = path.startsWith("/") ? path.slice(1) : path;
        if (
            normalizedPath.includes("..") ||
            /[?#]/.test(normalizedPath) ||
            /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalizedPath)
        ) {
            throw new Error(`Geçersiz veya güvensiz istek yolu: ${path}`);
        }
        const query = new URLSearchParams();
        for (const key of Object.keys(params).sort()) {
            const value = params[key];
            if (value !== null && value !== undefined) {
                query.append(key, String(value));
            }
        }
        const qs = query.toString();
        const url = this.openDataBaseUrl + normalizedPath + (qs ? `?${qs}` : "");
        const cacheKey = `OPENDATA:${url}`;

        return this.runWithLifecycle({ url, operation: "get", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `Açık Veri API response error: ${res.status}`, url);
            }
            const data = await res.json();
            if (data && typeof data === "object" && (data as { ok?: unknown }).ok === false) {
                const envelope = data as { statusCode?: unknown; errorMessage?: unknown };
                const status =
                    typeof envelope.statusCode === "number" && envelope.statusCode >= 400 && envelope.statusCode <= 599
                        ? envelope.statusCode
                        : 502;
                throw new ApiError(String(envelope.errorMessage || "Açık Veri API hatası"), { status, url });
            }
            return this.validateResponse<T>(data, url, options);
        });
    }

    /**
     * CKAN API'den veri çeker.
     * Tarayıcıda yapılandırılan browserTransport moduna göre JSONP, fetch veya fetch-first kullanır.
     */
    async getCKAN<T = any>(action: string, params: Record<string, any> = {}, options?: RequestOptions<T>): Promise<T> {
        const cleanAction = action.replace(/^\/+/, "");
        if (cleanAction.includes("..") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleanAction)) {
            throw new Error(`Geçersiz veya güvensiz CKAN aksiyonu: ${action}`);
        }
        const queryParams = new URLSearchParams();

        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null) {
                if (typeof value === "object") {
                    queryParams.append(key, JSON.stringify(value));
                } else {
                    queryParams.append(key, String(value));
                }
            }
        }

        const qs = queryParams.toString();
        const url = qs ? `${this.ckanBaseUrl}${cleanAction}?${qs}` : `${this.ckanBaseUrl}${cleanAction}`;
        const cacheKey = `CKAN:${url}`;

        return this.runWithLifecycle({ url, operation: "ckan", cacheKey }, options, async () => {
            let rawResult: unknown;
            if (!isBrowserEnv() || this.browserTransport === "fetch") {
                rawResult = await this.getCKANWithFetch<T>(url, options);
            } else if (this.browserTransport === "fetch-first") {
                try {
                    rawResult = await this.getCKANWithFetch<T>(url, options);
                } catch (error) {
                    if (error instanceof NetworkError) {
                        rawResult = await this.getCKANWithJsonp<T>(url, options);
                    } else {
                        throw error;
                    }
                }
            } else {
                rawResult = await this.getCKANWithJsonp<T>(url, options);
            }

            return this.validateResponse<T>(rawResult, url, options);
        });
    }

    /**
     * Güvenli JSONP ile CKAN API çağrısı (tarayıcı için)
     */
    private async getCKANWithJsonp<T>(url: string, options?: RequestOptions<T>): Promise<T> {
        const timeoutMs = this.resolveTimeout(options, 10_000);
        const data = await fetchJsonpSafe<any>(url, {
            callbackParam: "callback",
            timeoutMs,
            signal: options?.signal,
        });

        if (data && typeof data === "object" && data.success) {
            return data.result as T;
        }
        throw new IzmirError(`JSONP Hatası: ${data?.error?.message || "API verisi alınamadı"}`, {
            code: "CKAN_ERROR",
            url,
        });
    }

    /**
     * Normal fetch ile CKAN API çağrısı (Node.js veya tarayıcı CORS modu için)
     */
    private async getCKANWithFetch<T>(url: string, options?: RequestOptions<T>): Promise<T> {
        let res: Response;
        try {
            res = await this.fetchRaw(url, undefined, options);
        } catch (error) {
            if (error instanceof NetworkError) {
                throw new NetworkError(`CKAN Hatası: ${error.message}`, { url, cause: error.cause ?? error });
            }
            throw error;
        }

        if (!res.ok) {
            throw createHttpApiError(res, `CKAN Hatası: CKAN API response error: ${res.status}`, url);
        }

        let data: any;
        try {
            data = await res.json();
        } catch (error) {
            throw new IzmirError(`CKAN Hatası: ${error instanceof Error ? error.message : "JSON çözümlenemedi"}`, {
                code: "CKAN_PARSE_ERROR",
                url,
                cause: error,
            });
        }

        if (data && typeof data === "object" && data.success) {
            return data.result as T;
        }
        throw new IzmirError(`CKAN Hatası: ${data?.error?.message || "API verisi alınamadı"}`, {
            code: "CKAN_ERROR",
            url,
        });
    }

    /**
     * CKAN dump endpoint'inden veri çeker.
     * Tüm veriyi JSON formatında döndürür.
     * @param resourceId Kaynak ID'si
     */
    async getCKANDump<T = any>(resourceId: string, options?: RequestOptions<T>): Promise<T> {
        const cleanId = encodeURIComponent(resourceId.trim());
        const url = `${this.ckanDumpBaseUrl}${cleanId}?format=json`;
        const cacheKey = `DUMP:${url}`;

        return this.runWithLifecycle({ url, operation: "dump", cacheKey }, options, async () => {
            let rawResult: unknown;
            if (!isBrowserEnv() || this.browserTransport === "fetch") {
                rawResult = await this.getCKANDumpWithFetch<T>(url, options);
            } else if (this.browserTransport === "fetch-first") {
                try {
                    rawResult = await this.getCKANDumpWithFetch<T>(url, options);
                } catch (error) {
                    if (error instanceof NetworkError) {
                        rawResult = await this.getCKANDumpWithJsonp<T>(url, options);
                    } else {
                        throw error;
                    }
                }
            } else {
                rawResult = await this.getCKANDumpWithJsonp<T>(url, options);
            }

            return this.validateResponse<T>(rawResult, url, options);
        });
    }

    /**
     * Güvenli JSONP ile CKAN dump API çağrısı (tarayıcı için)
     */
    private async getCKANDumpWithJsonp<T>(url: string, options?: RequestOptions<T>): Promise<T> {
        const timeoutMs = this.resolveTimeout(options, 30_000);
        return fetchJsonpSafe<T>(url, {
            callbackParam: "callback",
            timeoutMs,
            signal: options?.signal,
        });
    }

    /**
     * Normal fetch ile CKAN dump API çağrısı
     */
    private async getCKANDumpWithFetch<T>(url: string, options?: RequestOptions<T>): Promise<T> {
        const res = await this.fetchRaw(url, undefined, options);

        if (!res.ok) {
            throw createHttpApiError(res, `CKAN Dump Hatası: CKAN Dump API response error: ${res.status}`, url);
        }

        try {
            return (await res.json()) as T;
        } catch (error) {
            throw new IzmirError(`CKAN Dump Hatası: ${error instanceof Error ? error.message : "JSON çözümlenemedi"}`, {
                code: "CKAN_DUMP_PARSE_ERROR",
                url,
                cause: error,
            });
        }
    }

    /**
     * CSV dosyasını çeker ve parse eder.
     * @param url CSV dosyasının URL'i
     * @param delimiter Ayırıcı karakter (varsayılan: ;)
     */
    async getCSV<T = Record<string, string>>(
        url: string,
        delimiter = ";",
        options?: CsvRequestOptions<T[]>,
    ): Promise<T[]> {
        const cacheKey = `CSV:${url}`;

        return this.runWithLifecycle({ url, operation: "csv", cacheKey }, options, async () => {
            const res = await this.fetchRaw(url, undefined, options);
            if (!res.ok) {
                throw createHttpApiError(res, `CSV API response error: ${res.status}`, url);
            }
            const text = await res.text();
            const parsed = this.parseCSV<T>(text, delimiter, options);
            return this.validateResponse<T[]>(parsed, url, options);
        });
    }

    /**
     * CSV string'i parse eder.
     * @param csv CSV string
     * @param delimiter Ayırıcı karakter
     */
    private parseCSV<T>(csv: string, delimiter: string, options?: CsvParseOptions): T[] {
        return parseCsvRecords<T>(csv, delimiter, options);
    }
}
