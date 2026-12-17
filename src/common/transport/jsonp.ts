import { AbortError, NetworkError, TimeoutError, ValidationError } from "../errors/index.js";

export interface JsonpOptions {
    /** JSONP callback sorgu parametresi adı (varsayılan: "callback") */
    callbackParam?: string;
    /** İstek zaman aşımı süresi (ms, varsayılan: 10000) */
    timeoutMs?: number;
    /** İsteği iptal etmek için AbortSignal */
    signal?: AbortSignal;
    /** Callback isim öneki (varsayılan: "__izmir_jsonp") */
    callbackPrefix?: string;
}

interface JsonpScriptLike {
    src: string;
    async: boolean;
    onload: (() => void) | null;
    onerror: (() => void) | null;
    parentNode?: { removeChild: (node: unknown) => void } | null;
}

interface JsonpDocumentLike {
    createElement: (tag: string) => JsonpScriptLike;
    head?: { appendChild: (node: unknown) => void } | null;
    body?: { appendChild: (node: unknown) => void } | null;
    documentElement?: { appendChild: (node: unknown) => void } | null;
}

let jsonpSequence = 0;

/**
 * Çakışmaya dayanıklı ve geçerli JS tanımlayıcısı formatında benzersiz JSONP callback adı üretir.
 */
export function createJsonpCallbackName(prefix = "__izmir_jsonp"): string {
    const safePrefix = prefix.replace(/[^A-Za-z0-9_$]/g, "_").replace(/^(\d)/, "_$1") || "__izmir_jsonp";
    const win = typeof window !== "undefined" ? (window as unknown as Record<string, unknown>) : undefined;

    for (let attempt = 0; attempt < 10; attempt++) {
        jsonpSequence += 1;
        const randomPart = Math.random().toString(36).slice(2, 10);
        const candidate = `${safePrefix}_${Date.now()}_${jsonpSequence}_${randomPart}`;
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(candidate) && (!win || !(candidate in win))) {
            return candidate;
        }
    }

    jsonpSequence += 1;
    return `${safePrefix}_${Date.now()}_${jsonpSequence}`;
}

/**
 * Tarayıcı ortamı için güvenli JSONP taşıma katmanı.
 * Benzersiz callback adı üretir; başarı, hata, zaman aşımı veya iptal durumunda DOM script'ini ve global callback'i temizler.
 */
export function fetchJsonpSafe<T = any>(url: string, options: JsonpOptions = {}): Promise<T> {
    const { callbackParam = "callback", timeoutMs = 10_000, signal, callbackPrefix } = options;

    if (signal?.aborted) {
        return Promise.reject(new AbortError("JSONP Hatası: İstek iptal edildi", { url, cause: signal.reason }));
    }

    if (typeof window === "undefined" || typeof document === "undefined") {
        return Promise.reject(new NetworkError("JSONP Hatası: Tarayıcı DOM ortamı bulunamadı", { url }));
    }

    let parsedUrl: URL;
    try {
        parsedUrl = new URL(url);
    } catch (error) {
        return Promise.reject(new ValidationError("JSONP Hatası: Geçersiz istek URL'i", [], { url, cause: error }));
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        return Promise.reject(
            new ValidationError(`JSONP Hatası: Desteklenmeyen protokol (${parsedUrl.protocol})`, [], { url }),
        );
    }

    const doc = document as unknown as JsonpDocumentLike;
    const container = doc.head ?? doc.body ?? doc.documentElement;
    if (!container || typeof doc.createElement !== "function") {
        return Promise.reject(
            new NetworkError("JSONP Hatası: Script eklenebilecek DOM kapsayıcısı bulunamadı", { url }),
        );
    }

    const win = window as unknown as Record<string, unknown>;
    const callbackName = createJsonpCallbackName(callbackPrefix);
    parsedUrl.searchParams.set(callbackParam, callbackName);

    return new Promise<T>((resolve, reject) => {
        let settled = false;
        let callbackInvoked = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const script = doc.createElement("script");

        const cleanup = () => {
            if (timer !== undefined) {
                clearTimeout(timer);
                timer = undefined;
            }
            if (signal) {
                signal.removeEventListener("abort", onAbort);
            }
            try {
                delete win[callbackName];
            } catch {
                win[callbackName] = undefined;
            }
            script.onload = null;
            script.onerror = null;
            if (script.parentNode) {
                script.parentNode.removeChild(script);
            }
        };

        const finishResolve = (data: T) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(data);
        };

        const finishReject = (error: Error) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(error);
        };

        const onAbort = () => {
            finishReject(new AbortError("JSONP Hatası: İstek iptal edildi", { url, cause: signal?.reason }));
        };

        win[callbackName] = (data: unknown) => {
            callbackInvoked = true;
            if (data === undefined) {
                finishReject(new ValidationError("JSONP Hatası: Sunucudan boş veya geçersiz yanıt döndü", [], { url }));
                return;
            }
            finishResolve(data as T);
        };

        if (signal) {
            signal.addEventListener("abort", onAbort, { once: true });
        }

        if (typeof timeoutMs === "number" && Number.isFinite(timeoutMs) && timeoutMs > 0) {
            timer = setTimeout(() => {
                finishReject(
                    new TimeoutError(timeoutMs, {
                        message: `JSONP Hatası: İstek zaman aşımına uğradı (${timeoutMs} ms)`,
                        url,
                    }),
                );
            }, timeoutMs);
        }

        script.async = true;
        script.onerror = () => {
            finishReject(new NetworkError("JSONP Hatası: Script yüklenemedi", { url }));
        };
        script.onload = () => {
            if (!settled && !callbackInvoked) {
                finishReject(new ValidationError("JSONP Hatası: Beklenen JSONP callback çağrılmadı", [], { url }));
            }
        };
        script.src = parsedUrl.toString();

        container.appendChild(script);
    });
}
