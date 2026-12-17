import { afterEach, describe, expect, it, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { collectPages, createMockClient, IzmirAPI, paginateDatastore, paginatePackages } from "../src/index.js";
import { CLI_EXIT_CODES, createProgram, formatCsv } from "../src/cli/index.js";
import { createMcpServer } from "../src/mcp/index.js";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    process.exitCode = undefined;
});

describe("P1: SDK Ergonomics (Cache Modes, Logger, Interceptors, Pagination, Mock Client)", () => {
    it("per-request cache modları (default, no-cache, reload) doğru çalışır", async () => {
        let counter = 0;
        const { client, calls } = createMockClient(
            [
                {
                    match: "items",
                    response: () => ({ json: { v: ++counter } }),
                },
            ],
            { cache: true },
        );

        // 1. default: ilk çağrı ağdan, ikincisi önbellekten
        expect(await client.get("items")).toEqual({ v: 1 });
        expect(await client.get("items")).toEqual({ v: 1 });
        expect(calls).toHaveLength(1);

        // 2. no-cache: önbelleği okumaz ve üzerine yazmaz
        expect(await client.get("items", { cache: "no-cache" })).toEqual({ v: 2 });
        expect(calls).toHaveLength(2);
        expect(await client.get("items")).toEqual({ v: 1 }); // eski önbellek korunur
        expect(calls).toHaveLength(2);

        // 3. reload: önbelleği atlar, taze veriyi çeker ve önbelleği günceller
        expect(await client.get("items", { cache: "reload" })).toEqual({ v: 3 });
        expect(calls).toHaveLength(3);
        expect(await client.get("items")).toEqual({ v: 3 }); // güncellenmiş önbellek
        expect(calls).toHaveLength(3);
    });

    it("logger ve interceptors (onRequest, onResponse, onError) önbellek ve hata bilgisini iletir", async () => {
        const events: string[] = [];
        const logger = {
            debug: vi.fn(),
            info: vi.fn(),
            error: vi.fn(),
        };

        const { client } = createMockClient(
            [
                { match: "ok", response: { json: { ok: true } } },
                { match: "fail", response: { status: 500, json: { err: true } } },
            ],
            {
                cache: true,
                logger,
                interceptors: {
                    onRequest: (ctx) => {
                        events.push(`req:${ctx.operation}`);
                    },
                    onResponse: (ctx) => {
                        events.push(`res:${ctx.fromCache ? "cache" : "net"}`);
                    },
                    onError: (ctx) => {
                        events.push(`err:${ctx.operation}`);
                    },
                },
            },
        );

        await client.get("ok");
        await client.get("ok");
        await expect(client.get("fail")).rejects.toThrow("API response error: 500");

        expect(events).toEqual(["req:get", "res:net", "req:get", "res:cache", "req:get", "err:get"]);
        expect(logger.debug).toHaveBeenCalled();
        expect(logger.info).toHaveBeenCalledTimes(1);
        expect(logger.error).toHaveBeenCalledTimes(1);
    });

    it("paginatePackages ve paginateDatastore çok sayfalı sonuçları, maxPages ve maxItems sınırlarını yönetir", async () => {
        const { client } = createMockClient([
            {
                match: "package_search",
                response: (url) => {
                    const u = new URL(url);
                    const start = Number(u.searchParams.get("start") ?? 0);
                    const rows = Number(u.searchParams.get("rows") ?? 2);
                    const all = [
                        { id: "1", name: "ds-1", title: "DS 1" },
                        { id: "2", name: "ds-2", title: "DS 2" },
                        { id: "3", name: "ds-3", title: "DS 3" },
                    ];
                    return {
                        json: { success: true, result: { count: all.length, results: all.slice(start, start + rows) } },
                    };
                },
            },
            {
                match: "datastore_search",
                response: (url) => {
                    const u = new URL(url);
                    const offset = Number(u.searchParams.get("offset") ?? 0);
                    const limit = Number(u.searchParams.get("limit") ?? 2);
                    const all = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }];
                    return {
                        json: {
                            success: true,
                            result: { total: all.length, records: all.slice(offset, offset + limit), fields: [] },
                        },
                    };
                },
            },
        ]);

        const pkgs = await collectPages(paginatePackages(client, "otopark", { pageSize: 2 }));
        expect(pkgs.map((p) => p.id)).toEqual(["1", "2", "3"]);

        const limitedRecords = await collectPages(
            paginateDatastore<{ id: number }>(client, "res-1", { pageSize: 2, maxPages: 2 }),
        );
        expect(limitedRecords.map((r) => r.id)).toEqual([1, 2, 3, 4]);

        const maxItemRecords = await collectPages(
            paginateDatastore<{ id: number }>(client, "res-1", { pageSize: 2, maxItems: 3 }),
        );
        expect(maxItemRecords.map((r) => r.id)).toEqual([1, 2, 3]);
    });

    it("createMockClient eşleşmeyen rotalarda 404 döner, RegExp/fonksiyon eşleştiricileri ve gecikme iptalini destekler", async () => {
        const { client, calls, resetCalls } = createMockClient([
            { match: /\/custom\/\d+$/, response: { json: { matched: true } } },
            { match: (url) => url.endsWith("/slow"), response: { delayMs: 200, json: { slow: true } } },
        ]);

        expect(await client.get("custom/42")).toEqual({ matched: true });
        await expect(client.get("unknown")).rejects.toThrow("API response error: 404");

        const ac = new AbortController();
        const slowReq = client.get("slow", { signal: ac.signal });
        setTimeout(() => ac.abort(), 15);
        await expect(slowReq).rejects.toThrow("İstek iptal edildi");

        expect(calls).toHaveLength(3);
        resetCalls();
        expect(calls).toHaveLength(0);
    });
});

describe("P1: CLI Catalog Search (fq/sort), CSV, Pretty/Compact, Exit Codes, Completion, Stats", () => {
    it("formatCsv RFC 4180 kurallarına göre virgül, tırnak, yeni satır, null ve nesneleri kaçışlar", () => {
        expect(formatCsv([])).toBe("");
        const csv = formatCsv([
            { id: 1, name: 'Konak, "Merkez"', note: "Satır 1\nSatır 2", meta: { a: 1 }, empty: null },
        ]);
        expect(csv).toBe('id,name,note,meta,empty\n1,"Konak, ""Merkez""","Satır 1\nSatır 2","{""a"":1}",');
    });

    it("CLI search --fq, --organization, --tag, --sort ve --format csv / --compact seçeneklerini destekler", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        const { client, calls } = createMockClient([
            {
                match: "package_search",
                response: {
                    json: {
                        success: true,
                        result: {
                            count: 1,
                            results: [
                                {
                                    id: "ds-1",
                                    name: "otopark",
                                    title: "Otopark, İzmir",
                                    organization: { name: "ulasim", title: "Ulaşım" },
                                    num_resources: 2,
                                },
                            ],
                        },
                    },
                },
            },
        ]);

        const program = createProgram(() => client);
        await program.parseAsync([
            "node",
            "izmir-cli",
            "--compact",
            "search",
            "otopark",
            "--fq",
            "res_format:CSV",
            "--organization",
            "ulasim",
            "--tag",
            "park",
            "--sort",
            "metadata_modified desc",
            "--format",
            "json",
        ]);

        const url = new URL(calls[0].url);
        expect(url.searchParams.get("fq")).toBe("res_format:CSV AND organization:ulasim AND tags:park");
        expect(url.searchParams.get("sort")).toBe("metadata_modified desc");
        // Compact JSON tek satır olmalı
        expect(String(logSpy.mock.calls[0][0])).not.toContain("\n");

        logSpy.mockClear();
        await createProgram(() => client).parseAsync(["node", "izmir-cli", "search", "otopark", "--format", "csv"]);
        expect(String(logSpy.mock.calls[0][0])).toContain('"Otopark, İzmir"');
    });

    it("CLI --pretty ve --compact birlikte verildiğinde exit code 2 döndürür", async () => {
        const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        const { client } = createMockClient([]);
        await createProgram(() => client).parseAsync([
            "node",
            "izmir-cli",
            "--pretty",
            "--compact",
            "get",
            "cbs/hastaneler",
            "--format",
            "json",
        ]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);
        expect(errSpy).toHaveBeenCalled();
    });

    it("CLI stats komutu kayıt sayısını ve --by alan dağılımını hesaplar", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        const { client } = createMockClient([
            {
                match: "datastore_search",
                response: {
                    json: {
                        success: true,
                        result: {
                            total: 4,
                            fields: [
                                { id: "ILCE", type: "text" },
                                { id: "ADI", type: "text" },
                            ],
                            records: [
                                { ILCE: "KONAK", ADI: "A" },
                                { ILCE: "KONAK", ADI: "B" },
                                { ILCE: "BORNOVA", ADI: "C" },
                                { ILCE: "", ADI: "D" },
                            ],
                        },
                    },
                },
            },
        ]);

        await createProgram(() => client).parseAsync([
            "node",
            "izmir-cli",
            "stats",
            "res-123",
            "--by",
            "ILCE",
            "--format",
            "json",
        ]);

        const output = JSON.parse(String(logSpy.mock.calls[0][0]));
        expect(output.total).toBe(4);
        expect(output.breakdown).toEqual([
            { value: "KONAK", count: 2 },
            { value: "(boş)", count: 1 },
            { value: "BORNOVA", count: 1 },
        ]);
    });

    it("CLI completion komutu bash, zsh, fish betiklerini üretir ve geçersiz kabukta exit code 2 döner", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

        for (const shell of ["bash", "zsh", "fish"]) {
            logSpy.mockClear();
            await createProgram().parseAsync(["node", "izmir-cli", "completion", shell]);
            expect(String(logSpy.mock.calls[0][0])).toContain("izmir-cli");
        }

        await createProgram().parseAsync(["node", "izmir-cli", "completion", "powershell"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.INVALID_ARGUMENTS);
        expect(errSpy).toHaveBeenCalled();
    });
});

describe("P1: MCP Server Maturity (fq/sort, find_nearby_stops, summarize_datastore)", () => {
    it("search_datasets fq ve sort parametrelerini iletir; find_nearby_stops ve summarize_datastore doğru çalışır", async () => {
        const { client: mockClient, calls } = createMockClient([
            {
                match: "package_search",
                response: {
                    json: {
                        success: true,
                        result: { count: 0, results: [] },
                    },
                },
            },
            {
                match: "noktayayakinduraklar",
                response: {
                    json: [
                        { durakId: "2", adi: "Uzak Durak", enlem: 38.42, boylam: 27.14, mesafe: 250 },
                        { durakId: "1", adi: "Yakın Durak", enlem: 38.419, boylam: 27.129, mesafe: 45 },
                    ],
                },
            },
            {
                match: "datastore_search",
                response: {
                    json: {
                        success: true,
                        result: {
                            total: 3,
                            fields: [{ id: "ILCE", type: "text" }],
                            records: [{ ILCE: "KARSIYAKA" }, { ILCE: "KONAK" }, { ILCE: "KARSIYAKA" }],
                        },
                    },
                },
            },
        ]);

        const api = new IzmirAPI({ fetch: mockClient.fetchRaw.bind(mockClient) });
        const server = createMcpServer(api);
        const mcpClient = new Client({ name: "p1-mcp-test", version: "1.0.0" });
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

        await Promise.all([server.connect(serverTransport), mcpClient.connect(clientTransport)]);

        try {
            const { tools } = await mcpClient.listTools();
            expect(tools.map((t) => t.name)).toEqual(
                expect.arrayContaining(["search_datasets", "find_nearby_stops", "summarize_datastore"]),
            );

            // 1. search_datasets with fq & sort
            await mcpClient.callTool({
                name: "search_datasets",
                arguments: { query: "otopark", fq: "organization:ulasim", sort: "metadata_modified desc" },
            });
            const searchUrl = new URL(calls[0].url);
            expect(searchUrl.searchParams.get("fq")).toBe("organization:ulasim");
            expect(searchUrl.searchParams.get("sort")).toBe("metadata_modified desc");

            // 2. find_nearby_stops sorted by distance
            const stopsRes = await mcpClient.callTool({
                name: "find_nearby_stops",
                arguments: { latitude: 38.4192, longitude: 27.1287, limit: 1 },
            });
            expect(stopsRes.isError).toBeFalsy();
            expect(stopsRes.structuredContent).toMatchObject({
                total_returned: 1,
                stops: [{ durakId: "1", adi: "Yakın Durak", mesafe: 45 }],
            });

            // 3. find_nearby_stops invalid coordinate range
            const badStops = await mcpClient.callTool({
                name: "find_nearby_stops",
                arguments: { latitude: 120, longitude: 27.1 },
            });
            expect(badStops.isError).toBe(true);
            expect(badStops.structuredContent).toMatchObject({ error: { code: "INVALID_ARGUMENTS" } });

            // 4. summarize_datastore with group_by
            const summaryRes = await mcpClient.callTool({
                name: "summarize_datastore",
                arguments: { resource_id: "res-1", group_by: "ILCE", top_n: 1 },
            });
            expect(summaryRes.isError).toBeFalsy();
            expect(summaryRes.structuredContent).toMatchObject({
                total: 3,
                sampled: 3,
                group_by: "ILCE",
                breakdown: [{ value: "KARSIYAKA", count: 2 }],
                breakdown_truncated: true,
            });
        } finally {
            await mcpClient.close();
            await server.close();
        }
    });
});
