import { IzmirClient, RequestOptions } from "../../client.js";
import { ckan, CKANDatastoreSearchOptions, CKANPackage, CKANPackageSearchOptions } from "../../endpoints/ckan.js";

export interface PaginatePackagesOptions extends Omit<CKANPackageSearchOptions, "rows" | "start"> {
    /** Sayfa başına veri seti adedi (varsayılan: 50) */
    pageSize?: number;
    /** Başlangıç indeksi (varsayılan: 0) */
    startOffset?: number;
    /** En fazla çekilecek sayfa sayısı (sınırsız için tanımsız) */
    maxPages?: number;
    /** En fazla döndürülecek toplam kayıt sayısı */
    maxItems?: number;
    /** İstek bazlı zaman aşımı, iptal ve önbellek seçenekleri */
    requestOptions?: RequestOptions<any>;
}

export interface PaginateDatastoreOptions extends Omit<CKANDatastoreSearchOptions, "resource_id" | "limit" | "offset"> {
    /** Sayfa başına kayıt adedi (varsayılan: 100) */
    pageSize?: number;
    /** Başlangıç indeksi (varsayılan: 0) */
    startOffset?: number;
    /** En fazla çekilecek sayfa sayısı (sınırsız için tanımsız) */
    maxPages?: number;
    /** En fazla döndürülecek toplam kayıt sayısı */
    maxItems?: number;
    /** İstek bazlı zaman aşımı, iptal ve önbellek seçenekleri */
    requestOptions?: RequestOptions<any>;
}

/**
 * CKAN veri seti kataloğu üzerinde sayfa sayfa dönen async generator yardımcısı.
 */
export async function* paginatePackages(
    client: IzmirClient,
    query?: string,
    options: PaginatePackagesOptions = {},
): AsyncGenerator<CKANPackage[], void, unknown> {
    const { pageSize = 50, startOffset = 0, maxPages, maxItems, requestOptions, ...searchOptions } = options;

    const safePageSize = Math.max(1, Math.floor(pageSize));
    const endpoint = ckan(client);
    let offset = Math.max(0, Math.floor(startOffset));
    let pagesFetched = 0;
    let totalYielded = 0;

    while (true) {
        if (maxPages !== undefined && pagesFetched >= maxPages) {
            break;
        }
        if (maxItems !== undefined && totalYielded >= maxItems) {
            break;
        }

        const remaining = maxItems !== undefined ? maxItems - totalYielded : safePageSize;
        const rows = Math.min(safePageSize, remaining);

        const result = await endpoint.searchPackages(
            query,
            {
                ...searchOptions,
                rows,
                start: offset,
            },
            requestOptions,
        );

        const batch = result.results ?? [];
        if (batch.length === 0) {
            break;
        }

        yield batch;
        pagesFetched += 1;
        totalYielded += batch.length;
        offset += batch.length;

        if (batch.length < rows || offset >= result.count) {
            break;
        }
    }
}

/**
 * CKAN Datastore kaynağı üzerinde sayfa sayfa dönen async generator yardımcısı.
 */
export async function* paginateDatastore<T = Record<string, any>>(
    client: IzmirClient,
    resourceId: string,
    options: PaginateDatastoreOptions = {},
): AsyncGenerator<T[], void, unknown> {
    const { pageSize = 100, startOffset = 0, maxPages, maxItems, requestOptions, ...searchOptions } = options;

    const safePageSize = Math.max(1, Math.floor(pageSize));
    const endpoint = ckan(client);
    let offset = Math.max(0, Math.floor(startOffset));
    let pagesFetched = 0;
    let totalYielded = 0;

    while (true) {
        if (maxPages !== undefined && pagesFetched >= maxPages) {
            break;
        }
        if (maxItems !== undefined && totalYielded >= maxItems) {
            break;
        }

        const remaining = maxItems !== undefined ? maxItems - totalYielded : safePageSize;
        const limit = Math.min(safePageSize, remaining);

        const result = await endpoint.searchDatastore<T>(
            resourceId,
            {
                ...searchOptions,
                limit,
                offset,
            },
            requestOptions,
        );

        const batch = result.records ?? [];
        if (batch.length === 0) {
            break;
        }

        yield batch;
        pagesFetched += 1;
        totalYielded += batch.length;
        offset += batch.length;

        if (batch.length < limit || (typeof result.total === "number" && offset >= result.total)) {
            break;
        }
    }
}

/**
 * Sayfa üreten bir AsyncIterable'ı düz diziye toplar.
 */
export async function collectPages<T>(iterable: AsyncIterable<T[]>, maxItems?: number): Promise<T[]> {
    const items: T[] = [];
    for await (const page of iterable) {
        for (const item of page) {
            items.push(item);
            if (maxItems !== undefined && items.length >= maxItems) {
                return items;
            }
        }
    }
    return items;
}
