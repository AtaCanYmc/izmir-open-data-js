import { IzmirClient, RequestOptions } from "../../client.js";
import { AbortError, ApiError } from "../errors/index.js";
import { paginateDatastore, PaginateDatastoreOptions } from "./pagination.js";

export interface StreamCsvOptions {
    /** Sütun ayırıcı karakter (varsayılan: ";") */
    delimiter?: string;
    /** En fazla üretilecek satır sayısı */
    maxRows?: number;
    /** İstek bazlı zaman aşımı ve iptal seçenekleri */
    requestOptions?: RequestOptions<any>;
}

function cleanCsvCell(val: string): string {
    let cleaned = val.trim();
    if (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2) {
        cleaned = cleaned.slice(1, -1);
    }
    return cleaned;
}

function parseCsvDataRow<T>(line: string, headers: string[], delimiter: string): T {
    const values = line.split(delimiter);
    const obj: Record<string, string | number> = {};

    for (let j = 0; j < headers.length; j++) {
        const header = headers[j];
        if (!header || header === "__proto__" || header === "constructor" || header === "prototype") {
            continue;
        }
        const value = cleanCsvCell(values[j] ?? "");
        if (
            value === "" ||
            value.includes(":") ||
            value.includes("-") ||
            value.toLowerCase() === "true" ||
            value.toLowerCase() === "false"
        ) {
            obj[header] = value;
        } else {
            const numValue = Number(value);
            obj[header] = !Number.isNaN(numValue) ? numValue : value;
        }
    }

    return obj as T;
}

/**
 * Büyük belediye CSV dosyalarını (ör. 560.000+ satırlı ESHOT güzergahları) tüm dosyayı belleğe almadan
 * Web ReadableStream üzerinden satır satır akış (stream) halinde ayrıştırır.
 */
export async function* streamCSVRows<T = Record<string, string | number>>(
    client: IzmirClient,
    url: string,
    options: StreamCsvOptions = {},
): AsyncGenerator<T, void, unknown> {
    const { delimiter = ";", maxRows, requestOptions } = options;
    const signal = requestOptions?.signal;

    const res = await client.fetchRaw(url, undefined, requestOptions);
    if (!res.ok) {
        throw new ApiError(`CSV API response error: ${res.status}`, { status: res.status, url });
    }

    let headers: string[] | null = null;
    let yielded = 0;

    const processLine = (rawLine: string): T | null => {
        const line = rawLine.replace(/\r$/, "");
        if (!line.trim()) {
            return null;
        }
        if (!headers) {
            headers = line.split(delimiter).map((h) => cleanCsvCell(h));
            return null;
        }
        return parseCsvDataRow<T>(line, headers, delimiter);
    };

    // Mock Response.body yoksa res.text() üzerinden zarif geri dönüş
    if (!res.body || typeof res.body.getReader !== "function") {
        const text = await res.text();
        for (const line of text.split("\n")) {
            if (signal?.aborted) {
                throw new AbortError("Akış iptal edildi", { url, cause: signal.reason });
            }
            const row = processLine(line);
            if (row !== null) {
                yield row;
                yielded += 1;
                if (maxRows !== undefined && yielded >= maxRows) {
                    return;
                }
            }
        }
        return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    try {
        while (true) {
            if (signal?.aborted) {
                throw new AbortError("Akış iptal edildi", { url, cause: signal.reason });
            }
            const { value, done } = await reader.read();
            if (done) {
                break;
            }
            buffer += decoder.decode(value, { stream: true });

            let newlineIndex = buffer.indexOf("\n");
            while (newlineIndex !== -1) {
                const line = buffer.slice(0, newlineIndex);
                buffer = buffer.slice(newlineIndex + 1);

                const row = processLine(line);
                if (row !== null) {
                    yield row;
                    yielded += 1;
                    if (maxRows !== undefined && yielded >= maxRows) {
                        return;
                    }
                }
                newlineIndex = buffer.indexOf("\n");
            }
        }

        // Kalan UTF-8 baytları ve son satırı işle
        buffer += decoder.decode();
        if (buffer.trim()) {
            const row = processLine(buffer);
            if (row !== null && (maxRows === undefined || yielded < maxRows)) {
                yield row;
            }
        }
    } finally {
        await reader.cancel().catch(() => {});
    }
}

/**
 * CKAN Datastore kayıtlarını sayfalı olarak NDJSON satırları (satır başına bir JSON nesnesi) halinde üretir.
 */
export async function* streamDatastoreNDJSON(
    client: IzmirClient,
    resourceId: string,
    options: PaginateDatastoreOptions = {},
): AsyncGenerator<string, void, unknown> {
    for await (const page of paginateDatastore(client, resourceId, options)) {
        for (const record of page) {
            yield JSON.stringify(record);
        }
    }
}
