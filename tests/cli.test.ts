import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createProgram } from "../src/cli/index.js";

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
