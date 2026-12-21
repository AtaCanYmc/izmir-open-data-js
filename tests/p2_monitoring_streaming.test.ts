import { afterEach, describe, expect, it, vi } from "vitest";
import {
    AbortError,
    ApiError,
    checkApiHealth,
    checkEndpointHealth,
    createMockClient,
    detectSchemaDrift,
    HealthProbe,
    IzmirAPI,
    IzmirClient,
    streamCSVRows,
    streamDatastoreNDJSON,
} from "../src/index.js";
import { CLI_EXIT_CODES, createProgram } from "../src/cli/index.js";

afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
});

describe("P2: Upstream API Health & Schema-Drift Monitoring", () => {
    it("detectSchemaDrift eksik ve beklenmeyen alanları doğru tespit eder", () => {
        expect(detectSchemaDrift([{ Adi: "A", Telefon: "1" }], ["Adi", "Telefon"])).toEqual({
            missingFields: [],
            unexpectedFields: [],
        });

        expect(detectSchemaDrift([{ Adi: "A", YeniAlan: 99 }], ["Adi", "Telefon"])).toEqual({
            missingFields: ["Telefon"],
            unexpectedFields: ["YeniAlan"],
        });

        // sarmalanmış yanıt (onemliyer) desteği
        expect(detectSchemaDrift({ onemliyer: [{ ADI: "Konak" }] }, ["ADI", "ILCE"])).toEqual({
            missingFields: ["ILCE"],
            unexpectedFields: [],
        });

        // boş liste veya boş expectedFields
        expect(detectSchemaDrift([], ["Adi"])).toEqual({ missingFields: [], unexpectedFields: [] });
        expect(detectSchemaDrift([{ Adi: "A" }], [])).toEqual({ missingFields: [], unexpectedFields: [] });
    });

    it("checkEndpointHealth ve checkApiHealth healthy, degraded (drift/slow) ve unhealthy durumlarını raporlar", async () => {
        const { client } = createMockClient([
            {
                match: "nobetcieczaneler",
                response: {
                    json: [{ Adi: "E1", Telefon: "1", Adres: "A", Bolge: "B", LokasyonX: "38", LokasyonY: "27" }],
                },
            },
            {
                match: "barajdurum",
                response: { json: [{ BarajKuyuAdi: "Tahtalı" }] }, // DolulukOrani ve DurumTarihi eksik -> degraded
            },
            {
                match: "izulas/bisim/istasyonlar",
                response: { status: 503, json: { error: "down" } }, // unhealthy
            },
        ]);

        const api = new IzmirAPI({ fetch: (url, init) => client.fetchRaw(url, init) });

        const probes: HealthProbe[] = [
            {
                name: "eczaneler",
                run: (a) => a.eczaneler.getNobetciList(),
                expectedFields: ["Adi", "Telefon"],
            },
            {
                name: "izsu",
                run: (a) => a.izsu.getBarajDolulukOranlari(),
                expectedFields: ["BarajKuyuAdi", "DolulukOrani"],
            },
            {
                name: "bisim",
                run: (a) => a.bisim.getIstasyonList(),
            },
        ];

        const report = await checkApiHealth(api, probes);
        expect(report.overallStatus).toBe("degraded");
        expect(report.totalProbes).toBe(3);
        expect(report.healthy).toBe(1);
        expect(report.degraded).toBe(1);
        expect(report.unhealthy).toBe(1);

        const izsuResult = report.results.find((r) => r.name === "izsu")!;
        expect(izsuResult.status).toBe("degraded");
        expect(izsuResult.missingFields).toEqual(["DolulukOrani"]);

        const bisimResult = report.results.find((r) => r.name === "bisim")!;
        expect(bisimResult.status).toBe("unhealthy");
        expect(bisimResult.httpStatus).toBe(503);

        // Yavaş eşik aşımı -> degraded
        const slowProbe: HealthProbe = {
            name: "slow-service",
            slowThresholdMs: 10,
            run: async () => {
                await new Promise((r) => setTimeout(r, 25));
                return [{ ok: 1 }];
            },
        };
        const slowResult = await checkEndpointHealth(api, slowProbe);
        expect(slowResult.status).toBe("degraded");
        expect(slowResult.latencyMs).toBeGreaterThanOrEqual(10);

        // Tüm problar başarısızsa overallStatus = unhealthy
        const allFail = await checkApiHealth(api, [probes[2]]);
        expect(allFail.overallStatus).toBe("unhealthy");
    });
});

describe("P2: Bounded-Memory CSV/NDJSON Streaming & CLI health/ndjson", () => {
    it("streamCSVRows parçalı UTF-8 ReadableStream, CRLF, prototype pollution ve maxRows durumlarını doğru işler", async () => {
        const csvContent =
            "__proto__;HAT_NO;HAT_ADI\r\nbad;390;Tınaztepe - Bornova\r\nbad;5;Üçkuyular Şehir\r\nbad;12;Çiğli\r\n";
        const bytes = new TextEncoder().encode(csvContent);

        // 5 baytlık küçük parçalara bölerek çok baytlı UTF-8 karakterlerin ortadan bölünmesini test et
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                for (let i = 0; i < bytes.length; i += 5) {
                    controller.enqueue(bytes.slice(i, i + 5));
                }
                controller.close();
            },
        });

        const client = new IzmirClient({
            fetch: async () =>
                ({
                    ok: true,
                    status: 200,
                    body: stream,
                    text: async () => csvContent,
                }) as unknown as Response,
        });

        const rows: Record<string, unknown>[] = [];
        for await (const row of streamCSVRows(client, "https://example.test/eshot.csv", { maxRows: 2 })) {
            rows.push(row);
        }

        expect(rows).toEqual([
            { HAT_NO: 390, HAT_ADI: "Tınaztepe - Bornova" },
            { HAT_NO: 5, HAT_ADI: "Üçkuyular Şehir" },
        ]);
        expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it("streamCSVRows body olmadan text() geri dönüşünü, HTTP hatasını ve AbortSignal iptalini yönetir", async () => {
        const { client } = createMockClient([
            { match: "ok.csv", response: { text: "ID;AD\n1;Konak\n2;Buca" } },
            { match: "err.csv", response: { status: 500, text: "fail" } },
        ]);

        const rows: any[] = [];
        for await (const row of streamCSVRows(client, "https://example.test/ok.csv")) {
            rows.push(row);
        }
        expect(rows).toEqual([
            { ID: 1, AD: "Konak" },
            { ID: 2, AD: "Buca" },
        ]);

        const consumeErr = async () => {
            const collected: unknown[] = [];
            for await (const row of streamCSVRows(client, "https://example.test/err.csv")) {
                collected.push(row);
            }
            return collected;
        };
        await expect(consumeErr()).rejects.toBeInstanceOf(ApiError);

        const ac = new AbortController();
        ac.abort();
        const consumeAbort = async () => {
            const collected: unknown[] = [];
            for await (const row of streamCSVRows(client, "https://example.test/ok.csv", {
                requestOptions: { signal: ac.signal },
            })) {
                collected.push(row);
            }
            return collected;
        };
        await expect(consumeAbort()).rejects.toBeInstanceOf(AbortError);
    });

    it("streamDatastoreNDJSON çok sayfalı kayıtları NDJSON satırları olarak üretir", async () => {
        const { client } = createMockClient([
            {
                match: "datastore_search",
                response: (url) => {
                    const u = new URL(url);
                    const offset = Number(u.searchParams.get("offset") ?? 0);
                    const limit = Number(u.searchParams.get("limit") ?? 2);
                    const all = [{ id: 1 }, { id: 2 }, { id: 3 }];
                    return {
                        json: {
                            success: true,
                            result: { total: 3, records: all.slice(offset, offset + limit), fields: [] },
                        },
                    };
                },
            },
        ]);

        const lines: string[] = [];
        for await (const line of streamDatastoreNDJSON(client, "res-1", { pageSize: 2 })) {
            lines.push(line);
        }

        expect(lines).toEqual(['{"id":1}', '{"id":2}', '{"id":3}']);
    });

    it("CLI health ve --format ndjson komutları doğru çalışır", async () => {
        const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
        const { client } = createMockClient([
            {
                match: "nobetcieczaneler",
                response: {
                    json: [{ Adi: "E1", Telefon: "1", Adres: "A", Bolge: "B", LokasyonX: "38", LokasyonY: "27" }],
                },
            },
            {
                match: "DamWaterStatus",
                response: {
                    json: {
                        data: [
                            {
                                date: "2026-01-01",
                                waterStatus: 1,
                                occupancyRate: 50,
                                waterLevel: 40,
                                damWellFacility: { id: "x", name: "Tahtalı Barajı" },
                            },
                        ],
                        statusCode: 200,
                        ok: true,
                        errorMessage: null,
                    },
                },
            },
            { match: "package_list", response: { json: { success: true, result: ["ds-1"] } } },
            {
                match: "datastore_search",
                response: {
                    json: { success: true, result: { total: 2, fields: [], records: [{ id: 1 }, { id: 2 }] } },
                },
            },
        ]);

        await createProgram(() => client).parseAsync(["node", "izmir-cli", "health", "--format", "json"]);
        const healthReport = JSON.parse(String(logSpy.mock.calls[0][0]));
        expect(healthReport.overallStatus).toBe("healthy");
        expect(healthReport.totalProbes).toBe(3);

        logSpy.mockClear();
        await createProgram(() => client).parseAsync(["node", "izmir-cli", "datastore", "res-1", "--format", "ndjson"]);
        expect(logSpy.mock.calls.map(([line]) => line)).toEqual(['{"id":1}', '{"id":2}']);

        // Tüm problar başarısız olduğunda health exit code 1 döndürür
        const { client: failClient } = createMockClient([{ match: () => true, response: { status: 503 } }]);
        await createProgram(() => failClient).parseAsync(["node", "izmir-cli", "health", "--format", "json"]);
        expect(process.exitCode).toBe(CLI_EXIT_CODES.UPSTREAM_ERROR);
    });
});
