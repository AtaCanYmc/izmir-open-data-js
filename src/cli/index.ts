#!/usr/bin/env node
import { Command, Option } from "commander";
import Table from "cli-table3";
import pc from "picocolors";
import { pathToFileURL } from "node:url";
import { IzmirClient } from "../client.js";
import { ckan } from "../endpoints/ckan.js";

type OutputFormat = "table" | "json";

const formatValue = (val: any) => {
    if (typeof val === "object" && val !== null) {
        val = JSON.stringify(val);
    }
    let str = String(val ?? "");
    str = str.replace(/[\r\n\t]+/g, " ");
    if (str.length > 40) {
        str = str.slice(0, 37) + "...";
    }
    return str;
};

function parseInteger(value: string, option: string, allowZero = false): number {
    if (!/^\d+$/.test(value)) {
        throw new Error(`${option} pozitif bir tam sayı olmalıdır.`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || (allowZero ? parsed < 0 : parsed < 1)) {
        throw new Error(`${option} ${allowZero ? "sıfır veya pozitif" : "pozitif"} bir tam sayı olmalıdır.`);
    }

    return parsed;
}

function parseFilters(filters: string[] = []): Record<string, string> {
    const parsedFilters = Object.create(null) as Record<string, string>;
    for (const filter of filters) {
        const separator = filter.indexOf("=");
        const field = filter.slice(0, separator).trim();
        if (separator < 1 || !field || Object.prototype.hasOwnProperty.call(parsedFilters, field)) {
            throw new Error(`Geçersiz veya yinelenen filtre: '${filter}'. --filter alan=değer biçiminde olmalıdır.`);
        }
        parsedFilters[field] = filter.slice(separator + 1);
    }
    return parsedFilters;
}

function parseFields(fields?: string): string[] | undefined {
    if (fields === undefined) {
        return undefined;
    }
    const parsedFields = fields.split(",").map((field) => field.trim());
    if (parsedFields.some((field) => !field)) {
        throw new Error("--fields boş olmayan, virgülle ayrılmış alan adları almalıdır.");
    }
    return parsedFields;
}

function reportFailure(message: string): void {
    console.error(pc.bold(pc.red("Hata: ")) + pc.red(message));
    process.exitCode = 1;
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function outputFormatOption(): Option {
    return new Option("-f, --format <format>", "Çıktı biçimi").choices(["table", "json"]).default("table");
}

function printJson(value: unknown): void {
    console.log(JSON.stringify(value, null, 2));
}

function printTable(items: any[], emptyMessage: string): void {
    if (items.length === 0) {
        console.log(pc.yellow(emptyMessage));
        return;
    }

    const allKeys = Object.keys(items[0]);
    const keysToShow = allKeys.slice(0, 6);
    const table = new Table({
        head: keysToShow.map((key) => pc.bold(pc.magenta(key))),
        style: { head: [], border: ["cyan"] },
    });

    for (const item of items) {
        table.push(keysToShow.map((key) => formatValue(item[key])));
    }

    console.log(table.toString());

    if (allKeys.length > 6) {
        console.log(
            pc.gray(
                `\nNot: Terminale sığması için toplam ${allKeys.length} sütundan sadece ilk 6'sı gösteriliyor.\n` +
                    `Görünmeyen sütunlar: ${allKeys.slice(6).join(", ")}`,
            ),
        );
    }
}

export function createProgram(clientFactory: () => IzmirClient = () => new IzmirClient()): Command {
    const program = new Command();
    program.name("izmir-cli").description("Izmir Open Data CLI").version("2.0.0");

    program
        .command("get")
        .description("Fetch and display a dataset from Izmir Open Data API.")
        .argument("<dataset_id>", "The ID of the dataset to fetch (e.g. 'cbs/adayarimada')")
        .addOption(outputFormatOption())
        .action(async (datasetId: string, options: { format: OutputFormat }) => {
            if (!/^[a-zA-Z0-9_\-/]+$/.test(datasetId) || datasetId.includes("..")) {
                reportFailure("Geçersiz veya güvensiz dataset_id formatı.");
                return;
            }

            try {
                const data = await clientFactory().get(`ibb/${datasetId}`);
                if (options.format === "json") {
                    printJson(data);
                    return;
                }

                console.log(
                    pc.blue("Fetching dataset: ") + pc.bold(pc.cyan(datasetId)) + pc.blue(" from İzmir Open Data..."),
                );

                let items: any[] = [];
                if (Array.isArray(data)) {
                    items = data;
                } else if (typeof data === "object" && data !== null) {
                    if (Array.isArray(data.onemliyer)) {
                        items = data.onemliyer;
                    } else if (Array.isArray(data.kayitlar)) {
                        items = data.kayitlar;
                    } else {
                        console.log(JSON.stringify(data, null, 2));
                        return;
                    }
                }

                printTable(items, "Veri bulunamadı veya liste boş.");
            } catch (error) {
                reportFailure(errorMessage(error));
            }
        });

    program
        .command("search")
        .description("Search the CKAN dataset catalog.")
        .argument("<query>", "Search keyword (e.g. 'otopark', 'tuvalet', 'itfaiye')")
        .option("-l, --limit <number>", "Maximum results to display", "10")
        .option("--offset <number>", "Starting result index", "0")
        .addOption(outputFormatOption())
        .action(async (query: string, options: { limit: string; offset: string; format: OutputFormat }) => {
            try {
                const limit = parseInteger(options.limit, "--limit");
                const offset = parseInteger(options.offset, "--offset", true);
                const result = await ckan(clientFactory()).searchPackages(query, { rows: limit, start: offset });

                if (options.format === "json") {
                    printJson(result);
                    return;
                }

                if (!result.results || result.results.length === 0) {
                    console.log(pc.yellow(`"${query}" ile eşleşen veri seti bulunamadı.`));
                    return;
                }

                console.log(
                    pc.green(`Toplam bulunan veri seti: ${result.count} (Gösterilen: ${result.results.length})\n`),
                );
                const table = new Table({
                    head: [
                        pc.bold(pc.magenta("ID / Slug")),
                        pc.bold(pc.magenta("Başlık")),
                        pc.bold(pc.magenta("Kaynak Sayısı")),
                    ],
                    style: { head: [], border: ["cyan"] },
                });

                for (const pkg of result.results) {
                    table.push([formatValue(pkg.name), formatValue(pkg.title), formatValue(pkg.num_resources)]);
                }

                console.log(table.toString());
            } catch (error) {
                reportFailure(errorMessage(error));
            }
        });

    program
        .command("datastore")
        .description("Query records from any CKAN datastore resource ID.")
        .argument("<resource_id>", "The UUID of the CKAN resource")
        .option("-l, --limit <number>", "Number of records to fetch", "10")
        .option("-q, --query <string>", "Full text query")
        .option(
            "--filter <field=value>",
            "Filter by field; repeat to add filters",
            (value: string, previous: string[]) => [...previous, value],
            [],
        )
        .option("--fields <field,...>", "Comma-separated fields to return")
        .option("--sort <field [direction]>", "Sort results, for example '_id asc'")
        .option("--offset <number>", "Starting record index", "0")
        .addOption(outputFormatOption())
        .action(
            async (
                resourceId: string,
                options: {
                    limit: string;
                    query?: string;
                    filter: string[];
                    fields?: string;
                    sort?: string;
                    offset: string;
                    format: OutputFormat;
                },
            ) => {
                if (!/^[a-zA-Z0-9_-]+$/.test(resourceId)) {
                    reportFailure("Geçersiz veya güvensiz resource_id formatı.");
                    return;
                }

                try {
                    const limit = parseInteger(options.limit, "--limit");
                    const offset = parseInteger(options.offset, "--offset", true);
                    const result = await ckan(clientFactory()).searchDatastore(resourceId, {
                        limit,
                        q: options.query,
                        filters: parseFilters(options.filter),
                        fields: parseFields(options.fields),
                        sort: options.sort,
                        offset,
                    });

                    if (options.format === "json") {
                        printJson(result);
                        return;
                    }

                    if (!result.records || result.records.length === 0) {
                        console.log(pc.yellow("Kayıt bulunamadı."));
                        return;
                    }

                    console.log(pc.green(`Toplam kayıt: ${result.total} (Gösterilen: ${result.records.length})\n`));
                    printTable(result.records, "Kayıt bulunamadı.");
                } catch (error) {
                    reportFailure(errorMessage(error));
                }
            },
        );

    return program;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    void createProgram().parseAsync();
}
