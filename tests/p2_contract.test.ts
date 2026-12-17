import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ApiError, createMockClient, isRetryableError, IzmirAPI, IzmirClient, parseRetryAfter } from "../src/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const contractPath = path.resolve(__dirname, "../specs/api-contract.v1.json");
const contract = JSON.parse(fs.readFileSync(contractPath, "utf8"));

describe(`P2: Cross-SDK Shared API Contract Suite (v${contract.contractVersion})`, () => {
    it("sözleşme temel URL'leri ve SDK listesini tanımlar", () => {
        expect(contract.sdks).toEqual(
            expect.arrayContaining([
                "izmir-open-data-js",
                "izmir-open-data-py",
                "izmir-open-data-go",
                "izmir-open-data-java",
            ]),
        );
        expect(contract.baseUrls.openapi).toBe("https://openapi.izmir.bel.tr/api/");
        expect(contract.baseUrls.ckan).toBe("https://acikveri.bizizmir.com/api/3/action/");
        expect(contract.baseUrls.ckanDump).toBe("https://acikveri.bizizmir.com/datastore/dump/");
    });

    for (const endpoint of contract.endpoints) {
        it(`endpoint sözleşmesi: ${endpoint.id}`, async () => {
            const { client, calls } = createMockClient([
                {
                    match: () => true,
                    response: { json: endpoint.fixture },
                },
            ]);
            const api = new IzmirAPI({ fetch: (url, init) => client.fetchRaw(url, init) });
            const service = (api as any)[endpoint.namespace];
            expect(service).toBeDefined();
            expect(typeof service[endpoint.method]).toBe("function");

            const result = await service[endpoint.method](...endpoint.args);

            expect(calls).toHaveLength(1);
            const calledUrl = new URL(calls[0].url);
            const expectedBase = endpoint.transport === "ckan" ? contract.baseUrls.ckan : contract.baseUrls.openapi;
            expect(calls[0].url.startsWith(`${expectedBase}${endpoint.expectedPath}`)).toBe(true);

            if (endpoint.expectedQuery) {
                for (const [key, value] of Object.entries(endpoint.expectedQuery)) {
                    expect(calledUrl.searchParams.get(key)).toBe(value);
                }
            }

            const sample = Array.isArray(result) ? result[0] : result;
            for (const field of endpoint.requiredFields) {
                expect(sample).toHaveProperty(field);
            }
        });
    }

    it("hata semantiği sözleşmesi (4xx vs 5xx, Retry-After, CKAN hata zarfı) doğrulanır", async () => {
        const retryCodes: number[] = contract.errorSemantics.retryableStatuses;

        for (const status of contract.errorSemantics.nonRetryableClientStatuses) {
            const err = new ApiError(`API response error: ${status}`, { status });
            expect(err.isClientError).toBe(true);
            expect(err.retryable).toBe(false);
            expect(isRetryableError(err, retryCodes)).toBe(false);
        }

        for (const status of retryCodes) {
            const err = new ApiError(`API response error: ${status}`, { status });
            expect(err.retryable).toBe(true);
            expect(isRetryableError(err, retryCodes)).toBe(true);
        }

        expect(parseRetryAfter("3")).toBe(3000);

        const { client } = createMockClient([
            {
                match: "package_show",
                response: { json: { success: false, error: { message: "Not found" } } },
            },
        ]);
        await expect(client.getCKAN("package_show", { id: "missing" })).rejects.toThrow("Not found");
    });

    it("güvenlik vektörleri sözleşmesi (path traversal, SSRF, CSV prototype pollution) engellenir", async () => {
        const client = new IzmirClient();

        for (const badPath of contract.securityVectors.rejectedPaths) {
            await expect(client.get(badPath)).rejects.toThrow("Geçersiz veya güvensiz istek yolu");
        }

        for (const badAction of contract.securityVectors.rejectedCkanActions) {
            await expect(client.getCKAN(badAction)).rejects.toThrow("Geçersiz veya güvensiz CKAN aksiyonu");
        }

        const headerLine = [...contract.securityVectors.forbiddenCsvHeaders, "VALID"].join(";");
        const csv = `${headerLine}\n1;2;3;ok`;
        const { client: csvClient } = createMockClient([{ match: "test.csv", response: { text: csv } }]);
        const rows = await csvClient.getCSV<Record<string, unknown>>("https://example.test/test.csv");
        expect(rows).toEqual([{ VALID: "ok" }]);
    });
});
