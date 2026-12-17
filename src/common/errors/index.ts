export interface IzmirErrorOptions {
    code?: string;
    url?: string;
    cause?: unknown;
}

/**
 * İzmir Open Data SDK hata sınıfı tabanı.
 */
export class IzmirError extends Error {
    public readonly code: string;
    public readonly url?: string;
    public readonly cause?: unknown;

    constructor(message: string, options: IzmirErrorOptions = {}) {
        super(message);
        this.name = new.target.name;
        this.code = options.code ?? "IZMIR_ERROR";
        this.url = options.url;
        this.cause = options.cause;
        Object.setPrototypeOf(this, new.target.prototype);
    }
}

export interface ApiErrorOptions extends IzmirErrorOptions {
    status: number;
    retryAfterMs?: number;
    retryable?: boolean;
}

/**
 * HTTP durum kodu dönen API hatalarını (4xx / 5xx) temsil eder.
 */
export class ApiError extends IzmirError {
    public readonly status: number;
    public readonly isClientError: boolean;
    public readonly isServerError: boolean;
    public readonly retryAfterMs?: number;
    public readonly retryable: boolean;

    constructor(message: string, options: ApiErrorOptions) {
        const isClientError = options.status >= 400 && options.status < 500;
        const isServerError = options.status >= 500 && options.status < 600;
        const defaultRetryable = options.status === 408 || options.status === 429 || isServerError;

        super(message, {
            code:
                options.code ??
                (isClientError ? "HTTP_CLIENT_ERROR" : isServerError ? "HTTP_SERVER_ERROR" : "API_ERROR"),
            url: options.url,
            cause: options.cause,
        });

        this.status = options.status;
        this.isClientError = isClientError;
        this.isServerError = isServerError;
        this.retryAfterMs = options.retryAfterMs;
        this.retryable = options.retryable ?? defaultRetryable;
    }
}

/**
 * İstek zaman aşımına uğradığında fırlatılır.
 */
export class TimeoutError extends IzmirError {
    public readonly timeoutMs: number;

    constructor(timeoutMs: number, options: Omit<IzmirErrorOptions, "code"> & { message?: string } = {}) {
        super(options.message ?? `İstek zaman aşımına uğradı (${timeoutMs} ms)`, {
            code: "TIMEOUT",
            url: options.url,
            cause: options.cause,
        });
        this.timeoutMs = timeoutMs;
    }
}

/**
 * Ağ veya bağlantı düzeyindeki geçici hataları temsil eder.
 */
export class NetworkError extends IzmirError {
    constructor(message: string, options: Omit<IzmirErrorOptions, "code"> = {}) {
        super(message, {
            code: "NETWORK_ERROR",
            url: options.url,
            cause: options.cause,
        });
    }
}

/**
 * İstek kullanıcı veya üst çağırıcı tarafından iptal edildiğinde fırlatılır.
 */
export class AbortError extends IzmirError {
    constructor(message = "İstek iptal edildi", options: Omit<IzmirErrorOptions, "code"> = {}) {
        super(message, {
            code: "ABORTED",
            url: options.url,
            cause: options.cause,
        });
        this.name = "AbortError";
    }
}

/**
 * Çalışma zamanı yanıt doğrulaması başarısız olduğunda fırlatılır.
 */
export class ValidationError extends IzmirError {
    public readonly details: string[];

    constructor(message: string, details: string[] = [], options: Omit<IzmirErrorOptions, "code"> = {}) {
        super(message, {
            code: "VALIDATION_ERROR",
            url: options.url,
            cause: options.cause,
        });
        this.details = details;
    }
}

/**
 * Verilen hatanın iptal (abort) kaynaklı olup olmadığını kontrol eder.
 */
export function isAbortError(error: unknown): boolean {
    if (!error || typeof error !== "object") {
        return false;
    }
    const err = error as { name?: unknown; code?: unknown };
    return err.name === "AbortError" || err.code === "ABORTED" || err.code === "ABORT_ERR";
}
