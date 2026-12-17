import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import * as sdk from "../src/index.js";
import { createProgram } from "../src/cli/index.js";
import { createMcpServer } from "../src/mcp/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const skillsDir = path.resolve(__dirname, "../skills");

function parseFrontmatter(content: string): { name?: string; description?: string } {
    const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
    if (!match) {
        return {};
    }
    const block = match[1];
    const nameMatch = /^name:\s*(.+)$/m.exec(block);
    const descSingle = /^description:\s*(?!>-)(.+)$/m.exec(block);
    const descMulti = /^description:\s*>-\r?\n((?:[ \t]+.+\r?\n?)+)/m.exec(block);

    return {
        name: nameMatch?.[1]?.trim(),
        description: descMulti
            ? descMulti[1]
                  .split(/\r?\n/)
                  .map((line) => line.trim())
                  .filter(Boolean)
                  .join(" ")
            : descSingle?.[1]?.trim(),
    };
}

describe("Agent Skills (`skills/`) Validation & Codebase Grounding", () => {
    const entries = fs
        .readdirSync(skillsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

    it("en az 5 çok amaçlı skill klasörü ve skills/README.md indeksi mevcut olmalı", () => {
        expect(entries.length).toBeGreaterThanOrEqual(5);
        const readmePath = path.join(skillsDir, "README.md");
        expect(fs.existsSync(readmePath)).toBe(true);
        const readme = fs.readFileSync(readmePath, "utf8");
        expect(readme).not.toContain("—");

        for (const name of entries) {
            expect(readme).toContain(`./${name}/SKILL.md`);
        }
    });

    it("her SKILL.md geçerli YAML frontmatter ve anti-slop kurallarına uymalı", () => {
        const forbidden = /seamlessly|blazingly fast|cutting-edge|revolutionary|comprehensive and robust|effortlessly/i;

        for (const dirName of entries) {
            const skillPath = path.join(skillsDir, dirName, "SKILL.md");
            expect(fs.existsSync(skillPath)).toBe(true);

            const content = fs.readFileSync(skillPath, "utf8");
            const fm = parseFrontmatter(content);

            expect(fm.name).toBe(dirName);
            expect(fm.name).toMatch(/^[a-z0-9-]+$/);
            expect(fm.description).toBeDefined();
            expect(fm.description!.length).toBeGreaterThan(20);
            expect(content).not.toContain("—");
            expect(forbidden.test(content)).toBe(false);
        }
    });

    it("skillerde referans verilen tüm SDK sembolleri ve CLI komutları gerçek kod tabanında mevcut", () => {
        const referencedSymbols = [
            "IzmirAPI",
            "IzmirClient",
            "ApiError",
            "TimeoutError",
            "NetworkError",
            "AbortError",
            "ValidationError",
            "createArrayValidator",
            "createObjectValidator",
            "createMockClient",
            "collectPages",
            "paginateDatastore",
            "streamDatastoreNDJSON",
            "streamCSVRows",
            "extractCoordinates",
            "toGeoJSON",
            "toGeoJSONFeature",
            "normalizeCoordinate",
            "normalizeDate",
            "checkApiHealth",
            "detectSchemaDrift",
        ];

        for (const sym of referencedSymbols) {
            expect((sdk as Record<string, unknown>)[sym], `Missing SDK export: ${sym}`).toBeDefined();
        }

        const program = createProgram();
        const cliCommands = new Set(program.commands.map((c) => c.name()));
        for (const cmd of ["get", "search", "inspect", "datastore", "stats", "health", "completion"]) {
            expect(cliCommands.has(cmd), `Missing CLI command: ${cmd}`).toBe(true);
        }
    });

    it("izmir-mcp-ops skillinde listelenen tüm MCP araçları gerçek MCP sunucusunda kayıtlı", async () => {
        const server = createMcpServer(new sdk.IzmirAPI());
        const client = new Client({ name: "skills-test", version: "1.0.0" });
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

        await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
        try {
            const { tools } = await client.listTools();
            const registered = new Set(tools.map((t) => t.name));

            const mcpSkill = fs.readFileSync(path.join(skillsDir, "izmir-mcp-ops", "SKILL.md"), "utf8");
            const expectedTools = [
                "search_datasets",
                "inspect_dataset",
                "query_datastore",
                "find_nearby_stops",
                "summarize_datastore",
                "list_endpoints",
                "call_endpoint",
            ];

            for (const toolName of expectedTools) {
                expect(mcpSkill).toContain(`\`${toolName}\``);
                expect(registered.has(toolName), `Missing MCP tool: ${toolName}`).toBe(true);
            }
        } finally {
            await client.close();
            await server.close();
        }
    });
});
