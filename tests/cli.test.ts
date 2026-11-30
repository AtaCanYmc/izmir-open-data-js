import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../src/cli/index.js";
import { PACKAGE_VERSION } from "../src/version.js";

const mockFetch = vi.fn();

vi.stubGlobal("fetch", mockFetch);

async function runCli(args: string[]): Promise<void> {
    await createProgram().parseAsync(args, { from: "user" });
}

function mockApiResponse(data: unknown): void {
    mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => data,
    });
}

describe("CLI", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    beforeEach(() => {
        process.exitCode = 0;
    });

    afterEach(() => {
        vi.clearAllMocks();
        process.exitCode = 0;
    });

    it("prints the package version from the CLI entry point", async () => {
        const writeOut = vi.fn();
        const program = createProgram().configureOutput({ writeOut }).exitOverride();

        expect(program.version()).toBe(PACKAGE_VERSION);
        await expect(program.parseAsync(["--version"], { from: "user" })).rejects.toMatchObject({
            code: "commander.version",
        });
        expect(writeOut).toHaveBeenCalledWith(`${PACKAGE_VERSION}\n`);
    });

    it("prints complete get results as JSON", async () => {
        const data = [{ name: "A".repeat(80), nested: { value: true } }];
        mockApiResponse(data);

        await runCli(["get", "cbs/hastaneler", "--format", "json"]);

        expect(log).toHaveBeenCalledWith(JSON.stringify(data, null, 2));
        expect(error).not.toHaveBeenCalled();
    });

    it("prints full search results as JSON and returns empty results successfully", async () => {
        const result = { count: 0, results: [] };
        mockApiResponse({ success: true, result });

        await runCli(["search", "olmayan", "--limit", "4", "--offset", "10", "--format", "json"]);

        expect(log).toHaveBeenCalledWith(JSON.stringify(result, null, 2));
        const requestedUrl = new URL(mockFetch.mock.calls[0][0]);
        expect(requestedUrl.searchParams.get("rows")).toBe("4");
        expect(requestedUrl.searchParams.get("start")).toBe("10");
        expect(process.exitCode).toBe(0);
    });

    it("inspects CKAN package resources and fetches fields only for datastore resources", async () => {
        const pkg = {
            id: "dataset-1",
            name: "ulasim-verileri",
            title: "Ulaşım Verileri",
            notes: "Toplu taşıma verileri.",
            organization: { id: "org-1", name: "ulasim", title: "Ulaşım" },
            resources: [
                {
                    id: "resource-1",
                    package_id: "dataset-1",
                    name: "Duraklar",
                    description: "Durak konumları.",
                    format: "CSV",
                    url: "https://example.test/duraklar.csv",
                    datastore_active: true,
                },
                {
                    id: "resource-2",
                    package_id: "dataset-1",
                    name: "Harita",
                    format: "PDF",
                    url: "https://example.test/harita.pdf",
                    datastore_active: false,
                },
            ],
            tags: [],
            num_resources: 2,
            num_tags: 0,
            metadata_created: "2025-01-01",
            metadata_modified: "2025-01-01",
        };
        const fields = [{ id: "DURAK_ADI", type: "text", info: { label: "Durak adı", notes: "Resmi ad." } }];
        mockApiResponse({ success: true, result: pkg });
        mockApiResponse({
            success: true,
            result: { resource_id: "resource-1", fields, records: [], total: 0, limit: 0 },
        });

        await runCli(["inspect", "ulasim-verileri", "--format", "json"]);

        expect(mockFetch).toHaveBeenCalledTimes(2);
        const schemaUrl = new URL(mockFetch.mock.calls[1][0]);
        expect(schemaUrl.searchParams.get("action")).toBeNull();
        expect(schemaUrl.pathname).toContain("datastore_search");
        expect(schemaUrl.searchParams.get("resource_id")).toBe("resource-1");
        expect(schemaUrl.searchParams.get("limit")).toBe("0");
        expect(log).toHaveBeenCalledWith(
            JSON.stringify(
                {
                    id: pkg.id,
                    name: pkg.name,
                    title: pkg.title,
                    notes: pkg.notes,
                    organization: pkg.organization,
                    resources: [
                        {
                            id: "resource-1",
                            name: "Duraklar",
                            description: "Durak konumları.",
                            format: "CSV",
                            url: "https://example.test/duraklar.csv",
                            datastore_active: true,
                            fields: [{ id: "DURAK_ADI", type: "text", label: "Durak adı", notes: "Resmi ad." }],
                        },
                        {
                            id: "resource-2",
                            name: "Harita",
                            format: "PDF",
                            url: "https://example.test/harita.pdf",
                            datastore_active: false,
                        },
                    ],
                },
                null,
                2,
            ),
        );
        expect(process.exitCode).toBe(0);
    });

    it("reports datastore schema lookup errors from inspect", async () => {
        mockApiResponse({
            success: true,
            result: {
                id: "dataset-1",
                name: "dataset",
                title: "Dataset",
                resources: [
                    {
                        id: "resource-1",
                        package_id: "dataset-1",
                        name: "Records",
                        format: "CSV",
                        url: "https://example.test/data.csv",
                        datastore_active: true,
                    },
                ],
                tags: [],
                num_resources: 1,
                num_tags: 0,
                metadata_created: "2025-01-01",
                metadata_modified: "2025-01-01",
            },
        });
        mockApiResponse({ success: false, error: { message: "Datastore unavailable" } });

        await runCli(["inspect", "dataset", "--format", "json"]);

        expect(log).toHaveBeenCalledWith(
            expect.stringContaining('"schema_error": "CKAN Hatası: Datastore unavailable"'),
        );
        expect(error).toHaveBeenCalledWith(expect.stringContaining("alan bilgileri alınamadı"));
        expect(process.exitCode).toBe(1);
    });

    it("prints dataset resources and queryable fields as a table by default", async () => {
        mockApiResponse({
            success: true,
            result: {
                id: "dataset-1",
                name: "dataset",
                title: "Dataset",
                notes: "Dataset description",
                resources: [
                    {
                        id: "resource-1",
                        package_id: "dataset-1",
                        name: "Records",
                        format: "CSV",
                        url: "https://example.test/data.csv",
                        datastore_active: true,
                    },
                ],
            },
        });
        mockApiResponse({
            success: true,
            result: {
                resource_id: "resource-1",
                fields: [{ id: "FIELD_NAME", type: "text" }],
                records: [],
                total: 0,
                limit: 0,
            },
        });

        await runCli(["inspect", "dataset"]);

        const output = log.mock.calls.map(([line]) => String(line)).join("\n");
        expect(output).toContain("Dataset description");
        expect(output).toContain("resource-1");
        expect(output).toContain("queryable");
        expect(output).toContain("FIELD_NAME");
        expect(process.exitCode).toBe(0);
    });

    it("passes datastore filters, fields, sorting, and pagination to CKAN", async () => {
        const result = { records: [], total: 0, fields: [{ id: "ILCE", type: "text" }] };
        mockApiResponse({ success: true, result });

        await runCli([
            "datastore",
            "resource-123",
            "--filter",
            "ILCE=KONAK",
            "--filter",
            "AKTIF=true",
            "--fields",
            "ILCE,ADI",
            "--sort",
            "ADI asc",
            "--limit",
            "25",
            "--offset",
            "50",
            "--format",
            "json",
        ]);

        const requestedUrl = new URL(mockFetch.mock.calls[0][0]);
        expect(requestedUrl.searchParams.get("filters")).toBe(JSON.stringify({ ILCE: "KONAK", AKTIF: "true" }));
        expect(requestedUrl.searchParams.get("fields")).toBe("ILCE,ADI");
        expect(requestedUrl.searchParams.get("sort")).toBe("ADI asc");
        expect(requestedUrl.searchParams.get("limit")).toBe("25");
        expect(requestedUrl.searchParams.get("offset")).toBe("50");
        expect(log).toHaveBeenCalledWith(JSON.stringify(result, null, 2));
        expect(process.exitCode).toBe(0);
    });

    it("rejects invalid numeric options and returns a failing exit code", async () => {
        await runCli(["search", "otopark", "--limit", "3x"]);

        expect(mockFetch).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalled();
        expect(process.exitCode).toBe(1);
    });

    it("returns a failing exit code when the API request fails", async () => {
        mockFetch.mockRejectedValueOnce(new Error("Network unavailable"));

        await runCli(["get", "cbs/hastaneler", "--format", "json"]);

        expect(error).toHaveBeenCalled();
        expect(process.exitCode).toBe(1);
    });

    it("keeps table output as the default and reports an empty result without failure", async () => {
        mockApiResponse([]);

        await runCli(["get", "cbs/hastaneler"]);

        expect(log).toHaveBeenCalledWith(expect.stringContaining("Veri bulunamadı"));
        expect(process.exitCode).toBe(0);
    });
});
