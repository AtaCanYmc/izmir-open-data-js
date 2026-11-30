import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));

function readToolResult<T>(result: {
    content: { type: string; text?: string }[];
    structuredContent?: Record<string, unknown>;
    isError?: boolean;
}): T {
    if (result.isError) {
        throw new Error(result.content.find((item) => item.type === "text")?.text ?? "MCP tool failed.");
    }
    if (result.structuredContent) {
        return result.structuredContent as T;
    }
    const text = result.content.find((item) => item.type === "text")?.text;
    if (!text) {
        throw new Error("MCP tool returned no result.");
    }
    return JSON.parse(text) as T;
}

async function main() {
    const serverPath = resolve(directory, "../src/mcp/index.ts");
    const transport = new StdioClientTransport({
        command: "npx",
        args: ["--yes", "tsx", serverPath],
    });
    const client = new Client(
        {
            name: "izmir-mcp-example-client",
            version: "1.0.0",
        },
        { capabilities: {} },
    );

    await client.connect(transport);
    try {
        const search = readToolResult<{
            results: { name: string; title: string }[];
        }>(
            await client.callTool({
                name: "search_datasets",
                arguments: { query: "otopark", limit: 5 },
            }),
        );
        const dataset = search.results[0];
        if (!dataset) {
            console.log("Arama eşleşmesi bulunamadı.");
            return;
        }

        const inspection = readToolResult<{
            resources: { id: string; name: string; datastore_active: boolean; fields?: { id: string }[] }[];
        }>(
            await client.callTool({
                name: "inspect_dataset",
                arguments: { dataset: dataset.name },
            }),
        );
        const resource = inspection.resources.find((item) => item.datastore_active);
        if (!resource) {
            console.log(`${dataset.title} veri setinde sorgulanabilir kaynak yok.`);
            return;
        }

        const result = readToolResult<{
            records: Record<string, unknown>[];
            total: number;
        }>(
            await client.callTool({
                name: "query_datastore",
                arguments: {
                    resource_id: resource.id,
                    fields: resource.fields?.slice(0, 5).map((field) => field.id),
                    limit: 5,
                    offset: 0,
                },
            }),
        );

        console.log(`Veri seti: ${dataset.title}`);
        console.log(`Kaynak: ${resource.name} (${resource.id})`);
        console.log(`Toplam kayıt: ${result.total}`);
        console.log(JSON.stringify(result.records, null, 2));
    } finally {
        await client.close();
    }
}

main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
});
