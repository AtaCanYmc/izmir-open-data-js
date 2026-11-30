import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IzmirAPI } from "../src/index.js";
import { createMcpServer } from "../src/mcp/index.js";
import { PACKAGE_VERSION } from "../src/version.js";

const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

function mockApiResponse(data: unknown): void {
    mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => data,
    });
}

async function createMcpClient() {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test-client", version: "1.0.0" });
    const server = createMcpServer(new IzmirAPI());
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    return { client, server };
}

describe("MCP task-focused CKAN tools", () => {
    beforeEach(() => {
        mockFetch.mockReset();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("lists the focused dataset tools and retains the generic endpoint caller", async () => {
        const { client, server } = await createMcpClient();
        const { tools } = await client.listTools();

        expect(client.getServerVersion()?.version).toBe(PACKAGE_VERSION);
        expect(tools.map((tool) => tool.name)).toEqual(
            expect.arrayContaining([
                "search_datasets",
                "inspect_dataset",
                "query_datastore",
                "list_endpoints",
                "call_endpoint",
            ]),
        );

        await client.close();
        await server.close();
    });

    it("searches datasets with bounded pagination and returns structured summaries", async () => {
        mockApiResponse({
            success: true,
            result: {
                count: 1,
                results: [
                    {
                        id: "dataset-1",
                        name: "otopark-verileri",
                        title: "Otopark Verileri",
                        notes: "Dataset notes",
                        organization: { id: "org-1", name: "ulasim", title: "Ulaşım" },
                        num_resources: 2,
                        tags: [{ id: "tag-1", name: "ulasim" }],
                    },
                ],
            },
        });
        const { client, server } = await createMcpClient();

        const result = await client.callTool({
            name: "search_datasets",
            arguments: { query: "otopark", limit: 5, offset: 10 },
        });

        expect(result.isError).toBeFalsy();
        expect(result.structuredContent).toEqual({
            count: 1,
            limit: 5,
            offset: 10,
            results: [
                {
                    id: "dataset-1",
                    name: "otopark-verileri",
                    title: "Otopark Verileri",
                    notes: "Dataset notes",
                    notes_truncated: false,
                    organization: { name: "ulasim", title: "Ulaşım" },
                    num_resources: 2,
                    tags: ["ulasim"],
                },
            ],
        });
        const url = new URL(mockFetch.mock.calls[0][0]);
        expect(url.pathname).toContain("package_search");
        expect(url.searchParams.get("rows")).toBe("5");
        expect(url.searchParams.get("start")).toBe("10");

        await client.close();
        await server.close();
    });

    it("returns an empty search result as success and an upstream failure as an error", async () => {
        mockApiResponse({ success: true, result: { count: 0, results: [] } });
        mockApiResponse({ success: false, error: { message: "CKAN unavailable" } });
        const { client, server } = await createMcpClient();

        const empty = await client.callTool({
            name: "search_datasets",
            arguments: { query: "no-match" },
        });
        const failed = await client.callTool({
            name: "search_datasets",
            arguments: { query: "otopark" },
        });

        expect(empty.isError).toBeFalsy();
        expect(empty.structuredContent).toMatchObject({ count: 0, results: [] });
        expect(failed.isError).toBe(true);
        expect(failed.structuredContent).toMatchObject({
            error: { code: "UPSTREAM_ERROR", message: "CKAN Hatası: CKAN unavailable" },
        });

        await client.close();
        await server.close();
    });

    it("inspects queryable resources and includes their field schema", async () => {
        mockApiResponse({
            success: true,
            result: {
                id: "dataset-1",
                name: "otopark-verileri",
                title: "Otopark Verileri",
                num_resources: 2,
                tags: [],
                resources: [
                    {
                        id: "resource-1",
                        package_id: "dataset-1",
                        name: "Otoparklar",
                        description: "Otopark kayıtları",
                        format: "CSV",
                        url: "https://example.test/otopark.csv",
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
            },
        });
        mockApiResponse({
            success: true,
            result: {
                resource_id: "resource-1",
                fields: [{ id: "ILCE", type: "text", info: { label: "İlçe" } }],
                records: [],
                total: 0,
                limit: 0,
            },
        });
        const { client, server } = await createMcpClient();

        const result = await client.callTool({
            name: "inspect_dataset",
            arguments: { dataset: "otopark-verileri" },
        });

        expect(result.isError).toBeFalsy();
        expect(result.structuredContent).toMatchObject({
            dataset: { id: "dataset-1", name: "otopark-verileri" },
            resources: [
                {
                    id: "resource-1",
                    datastore_active: true,
                    fields: [{ id: "ILCE", type: "text", label: "İlçe" }],
                },
                { id: "resource-2", datastore_active: false },
            ],
            resources_truncated: false,
        });
        const schemaUrl = new URL(mockFetch.mock.calls[1][0]);
        expect(schemaUrl.searchParams.get("resource_id")).toBe("resource-1");
        expect(schemaUrl.searchParams.get("limit")).toBe("0");

        await client.close();
        await server.close();
    });

    it("marks schema lookup failures while preserving dataset and resource details", async () => {
        mockApiResponse({
            success: true,
            result: {
                id: "dataset-1",
                name: "dataset",
                title: "Dataset",
                num_resources: 1,
                tags: [],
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
        mockApiResponse({ success: false, error: { message: "Datastore unavailable" } });
        const { client, server } = await createMcpClient();

        const result = await client.callTool({
            name: "inspect_dataset",
            arguments: { dataset: "dataset" },
        });

        expect(result.isError).toBe(true);
        expect(result.structuredContent).toMatchObject({
            warning: "One or more datastore schemas could not be loaded.",
            resources: [{ id: "resource-1", schema_error: "CKAN Hatası: Datastore unavailable" }],
        });

        await client.close();
        await server.close();
    });

    it("queries datastore records with filters, fields, sorting, and pagination", async () => {
        const datastoreResult = {
            resource_id: "resource-1",
            fields: [{ id: "ILCE", type: "text" }],
            records: [{ ILCE: "KONAK" }],
            total: 1,
            limit: 10,
            offset: 20,
        };
        mockApiResponse({ success: true, result: datastoreResult });
        const { client, server } = await createMcpClient();

        const result = await client.callTool({
            name: "query_datastore",
            arguments: {
                resource_id: "resource-1",
                filters: { ILCE: "KONAK" },
                fields: ["ILCE"],
                sort: "ILCE asc",
                query: "Konak",
                limit: 10,
                offset: 20,
            },
        });

        expect(result.isError).toBeFalsy();
        expect(result.structuredContent).toEqual(datastoreResult);
        const url = new URL(mockFetch.mock.calls[0][0]);
        expect(url.pathname).toContain("datastore_search");
        expect(url.searchParams.get("resource_id")).toBe("resource-1");
        expect(url.searchParams.get("filters")).toBe(JSON.stringify({ ILCE: "KONAK" }));
        expect(url.searchParams.get("fields")).toBe("ILCE");
        expect(url.searchParams.get("sort")).toBe("ILCE asc");
        expect(url.searchParams.get("q")).toBe("Konak");
        expect(url.searchParams.get("limit")).toBe("10");
        expect(url.searchParams.get("offset")).toBe("20");

        await client.close();
        await server.close();
    });

    it("returns clear errors for invalid limits and oversized results", async () => {
        const { client, server } = await createMcpClient();
        const invalidLimit = await client.callTool({
            name: "query_datastore",
            arguments: { resource_id: "resource-1", limit: 101 },
        });

        expect(invalidLimit.isError).toBe(true);
        expect(invalidLimit.structuredContent).toMatchObject({
            error: { code: "INVALID_ARGUMENTS" },
        });
        expect(mockFetch).not.toHaveBeenCalled();

        mockApiResponse({
            success: true,
            result: {
                resource_id: "resource-1",
                fields: [{ id: "VALUE", type: "text" }],
                records: [{ VALUE: "x".repeat(70_000) }],
                total: 1,
                limit: 1,
            },
        });
        const oversized = await client.callTool({
            name: "query_datastore",
            arguments: { resource_id: "resource-1", limit: 1 },
        });

        expect(oversized.isError).toBe(true);
        expect(oversized.structuredContent).toMatchObject({
            error: { code: "RESPONSE_TOO_LARGE" },
        });

        await client.close();
        await server.close();
    });
});
