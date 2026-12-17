#!/usr/bin/env node
import { Command, Option } from "commander";
import Table from "cli-table3";
import pc from "picocolors";
import { pathToFileURL } from "node:url";
import { IzmirClient, RequestOptions } from "../client.js";
import { CKANPackage, CKANResource, ckan } from "../endpoints/ckan.js";
import { PACKAGE_VERSION } from "../version.js";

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

interface InspectedResource extends Pick<CKANResource, "id" | "name" | "description" | "format" | "url"> {
    datastore_active: boolean;
    fields?: { id: string; type: string; label?: string; notes?: string }[];
    schema_error?: string;
}

function printInspectionTable(
    pkg: Pick<CKANPackage, "name" | "title" | "notes" | "organization">,
    resources: InspectedResource[],
): void {
    console.log(`${pc.bold("Dataset:")} ${pkg.title} (${pkg.name})`);
    if (pkg.organization?.title) {
        console.log(`${pc.bold("Organization:")} ${pkg.organization.title}`);
    }
    if (pkg.notes) {
        console.log(`\n${pc.bold("Description:")}\n${pkg.notes}`);
    }

    console.log(`\n${pc.bold("Resources")}`);
    printTable(
        resources.map((resource) => ({
            id: resource.id,
            name: resource.name,
            format: resource.format,
            datastore: resource.datastore_active ? "queryable" : "not queryable",
        })),
        "Bu veri setinde kaynak bulunamadı.",
    );

    for (const resource of resources) {
        if (resource.datastore_active) {
            console.log(`\n${pc.bold(`Fields: ${resource.name} (${resource.id})`)}`);
            if (resource.schema_error) {
                console.log(pc.red(`Alan bilgileri alınamadı: ${resource.schema_error}`));
            } else {
                printTable(
                    (resource.fields ?? []).map((field) => ({
                        id: field.id,
                        type: field.type,
                        label: field.label ?? "",
                        notes: field.notes ?? "",
                    })),
                    "Alan bilgisi bulunamadı.",
                );
            }
        }
    }
}

export function createProgram(
    clientFactory: () => IzmirClient = () => new IzmirClient(),
    signal?: AbortSignal,
): Command {
    const program = new Command();
    program
        .name("izmir-cli")
        .description("Izmir Open Data CLI")
        .version(PACKAGE_VERSION)
        .option("--timeout <ms>", "İstek zaman aşımı süresi (milisaniye)");

    const getRequestOptions = (): RequestOptions<any> | undefined => {
        const rawTimeout = program.opts<{ timeout?: string }>().timeout;
        const timeoutMs = rawTimeout !== undefined ? parseInteger(rawTimeout, "--timeout") : undefined;
        if (timeoutMs === undefined && !signal) {
            return undefined;
        }
        return {
            ...(timeoutMs !== undefined ? { timeoutMs } : {}),
            ...(signal ? { signal } : {}),
        };
    };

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
                const requestOptions = getRequestOptions();
                const data = await clientFactory().get(`ibb/${datasetId}`, requestOptions);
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
                const requestOptions = getRequestOptions();
                const result = await ckan(clientFactory()).searchPackages(
                    query,
                    { rows: limit, start: offset },
                    requestOptions,
                );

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
        .command("inspect")
        .description("Inspect a CKAN dataset, its resources, and queryable fields.")
        .argument("<dataset>", "The CKAN dataset ID or name")
        .addOption(outputFormatOption())
        .action(async (dataset: string, options: { format: OutputFormat }) => {
            try {
                const requestOptions = getRequestOptions();
                const endpoint = ckan(clientFactory());
                const pkg = await endpoint.getPackage(dataset, requestOptions);
                const resources = await Promise.all(
                    (pkg.resources ?? []).map(async (resource): Promise<InspectedResource> => {
                        const inspected: InspectedResource = {
                            id: resource.id,
                            name: resource.name,
                            description: resource.description,
                            format: resource.format,
                            url: resource.url,
                            datastore_active: resource.datastore_active === true,
                        };

                        if (inspected.datastore_active) {
                            try {
                                const schema = await endpoint.searchDatastore(
                                    resource.id,
                                    { limit: 0 },
                                    requestOptions,
                                );
                                inspected.fields = schema.fields.map((field) => ({
                                    id: field.id,
                                    type: field.type,
                                    label: field.info?.label,
                                    notes: field.info?.notes,
                                }));
                            } catch (error) {
                                inspected.schema_error = errorMessage(error);
                            }
                        }

                        return inspected;
                    }),
                );

                if (options.format === "json") {
                    printJson({
                        id: pkg.id,
                        name: pkg.name,
                        title: pkg.title,
                        notes: pkg.notes,
                        organization: pkg.organization,
                        resources,
                    });
                } else {
                    printInspectionTable(pkg, resources);
                }

                if (resources.some((resource) => resource.schema_error)) {
                    for (const resource of resources) {
                        if (resource.schema_error) {
                            reportFailure(
                                `'${resource.name}' (${resource.id}) alan bilgileri alınamadı: ${resource.schema_error}`,
                            );
                        }
                    }
                }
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
                    const requestOptions = getRequestOptions();
                    const result = await ckan(clientFactory()).searchDatastore(
                        resourceId,
                        {
                            limit,
                            q: options.query,
                            filters: parseFilters(options.filter),
                            fields: parseFields(options.fields),
                            sort: options.sort,
                            offset,
                        },
                        requestOptions,
                    );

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
    const controller = new AbortController();
    const onSignal = () => controller.abort();
    process.once("SIGINT", onSignal);
    process.once("SIGTERM", onSignal);
    void createProgram(undefined, controller.signal)
        .parseAsync()
        .finally(() => {
            process.removeListener("SIGINT", onSignal);
            process.removeListener("SIGTERM", onSignal);
        });
}
