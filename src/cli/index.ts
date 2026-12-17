#!/usr/bin/env node
import { Command, Option } from "commander";
import Table from "cli-table3";
import pc from "picocolors";
import { pathToFileURL } from "node:url";
import { IzmirClient, RequestOptions } from "../client.js";
import { checkApiHealth } from "../common/monitoring/healthCheck.js";
import { CKANPackage, CKANResource, ckan } from "../endpoints/ckan.js";
import { IzmirAPI } from "../index.js";
import { PACKAGE_VERSION } from "../version.js";

export type OutputFormat = "table" | "json" | "csv" | "ndjson";

export const CLI_EXIT_CODES = {
    SUCCESS: 0,
    UPSTREAM_ERROR: 1,
    INVALID_ARGUMENTS: 2,
} as const;

class CliUsageError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "CliUsageError";
    }
}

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

function escapeCsvCell(value: unknown): string {
    if (value === null || value === undefined) {
        return "";
    }
    const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/[",\r\n]/.test(raw)) {
        return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
}

/**
 * Kayıt dizisini RFC 4180 uyumlu CSV metnine dönüştürür.
 */
export function formatCsv(items: Record<string, unknown>[]): string {
    if (items.length === 0) {
        return "";
    }
    const keySet = new Set<string>();
    for (const item of items) {
        if (item && typeof item === "object") {
            for (const key of Object.keys(item)) {
                keySet.add(key);
            }
        }
    }
    const headers = Array.from(keySet);
    const lines: string[] = [headers.map(escapeCsvCell).join(",")];
    for (const item of items) {
        lines.push(headers.map((header) => escapeCsvCell(item?.[header])).join(","));
    }
    return lines.join("\n");
}

function parseInteger(value: string, option: string, allowZero = false): number {
    if (!/^\d+$/.test(value)) {
        throw new CliUsageError(`${option} pozitif bir tam sayı olmalıdır.`);
    }

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || (allowZero ? parsed < 0 : parsed < 1)) {
        throw new CliUsageError(`${option} ${allowZero ? "sıfır veya pozitif" : "pozitif"} bir tam sayı olmalıdır.`);
    }

    return parsed;
}

function parseFilters(filters: string[] = []): Record<string, string> {
    const parsedFilters = Object.create(null) as Record<string, string>;
    for (const filter of filters) {
        const separator = filter.indexOf("=");
        const field = filter.slice(0, separator).trim();
        if (separator < 1 || !field || Object.prototype.hasOwnProperty.call(parsedFilters, field)) {
            throw new CliUsageError(
                `Geçersiz veya yinelenen filtre: '${filter}'. --filter alan=değer biçiminde olmalıdır.`,
            );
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
        throw new CliUsageError("--fields boş olmayan, virgülle ayrılmış alan adları almalıdır.");
    }
    return parsedFields;
}

function buildCatalogFq(fqList: string[] = [], organization?: string, tag?: string): string | undefined {
    const clauses: string[] = [];
    for (const expr of fqList) {
        const trimmed = expr.trim();
        if (!trimmed) {
            throw new CliUsageError("--fq boş olmayan bir CKAN filtre ifadesi olmalıdır.");
        }
        clauses.push(trimmed);
    }
    if (organization !== undefined) {
        const org = organization.trim();
        if (!org) {
            throw new CliUsageError("--organization boş olamaz.");
        }
        clauses.push(`organization:${org}`);
    }
    if (tag !== undefined) {
        const cleanTag = tag.trim();
        if (!cleanTag) {
            throw new CliUsageError("--tag boş olamaz.");
        }
        clauses.push(`tags:${cleanTag}`);
    }
    return clauses.length > 0 ? clauses.join(" AND ") : undefined;
}

function reportFailure(message: string, exitCode: number = CLI_EXIT_CODES.UPSTREAM_ERROR): void {
    console.error(pc.bold(pc.red("Hata: ")) + pc.red(message));
    process.exitCode = exitCode;
}

function handleCommandError(error: unknown): void {
    const code = error instanceof CliUsageError ? CLI_EXIT_CODES.INVALID_ARGUMENTS : CLI_EXIT_CODES.UPSTREAM_ERROR;
    reportFailure(errorMessage(error), code);
}

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function outputFormatOption(): Option {
    return new Option("-f, --format <format>", "Çıktı biçimi")
        .choices(["table", "json", "csv", "ndjson"])
        .default("table");
}

function printJson(value: unknown, compact: boolean): void {
    console.log(compact ? JSON.stringify(value) : JSON.stringify(value, null, 2));
}

function printCsv(items: Record<string, unknown>[]): void {
    console.log(formatCsv(items));
}

function printNdjson(items: unknown[]): void {
    for (const item of items) {
        console.log(JSON.stringify(item));
    }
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

function extractTabularItems(data: any): Record<string, unknown>[] {
    if (Array.isArray(data)) {
        return data;
    }
    if (typeof data === "object" && data !== null) {
        if (Array.isArray(data.onemliyer)) {
            return data.onemliyer;
        }
        if (Array.isArray(data.kayitlar)) {
            return data.kayitlar;
        }
        return [data];
    }
    return [];
}

function generateCompletionScript(shell: string): string {
    const commands = "get search inspect datastore stats health completion";
    const globalFlags = "--timeout --pretty --compact --version --help";
    switch (shell) {
        case "bash":
            return `# izmir-cli bash completion
_izmir_cli_completions() {
  local cur="\${COMP_WORDS[COMP_CWORD]}"
  if [[ \${COMP_CWORD} -eq 1 ]]; then
    COMPREPLY=( $(compgen -W "${commands} ${globalFlags}" -- "$cur") )
    return 0
  fi
  case "\${COMP_WORDS[1]}" in
    get) COMPREPLY=( $(compgen -W "--format --pretty --compact --timeout --help" -- "$cur") ) ;;
    search) COMPREPLY=( $(compgen -W "--limit --offset --fq --organization --tag --sort --format --pretty --compact --timeout --help" -- "$cur") ) ;;
    inspect) COMPREPLY=( $(compgen -W "--format --pretty --compact --timeout --help" -- "$cur") ) ;;
    datastore) COMPREPLY=( $(compgen -W "--limit --offset --query --filter --fields --sort --format --pretty --compact --timeout --help" -- "$cur") ) ;;
    stats) COMPREPLY=( $(compgen -W "--by --limit --format --pretty --compact --timeout --help" -- "$cur") ) ;;
    health) COMPREPLY=( $(compgen -W "--format --pretty --compact --timeout --help" -- "$cur") ) ;;
    completion) COMPREPLY=( $(compgen -W "bash zsh fish" -- "$cur") ) ;;
  esac
}
complete -F _izmir_cli_completions izmir-cli izmir`;
        case "zsh":
            return `#compdef izmir-cli izmir
_izmir_cli() {
  local -a commands
  commands=(
    'get:Fetch and display a dataset'
    'search:Search the CKAN dataset catalog'
    'inspect:Inspect a CKAN dataset and its resources'
    'datastore:Query records from a CKAN datastore resource'
    'stats:Summarize record counts and field distribution'
    'health:Check upstream municipal API availability, latency, and schema drift'
    'completion:Generate shell completion script'
  )
  _arguments '1:command:->cmd' '*::arg:->args'
  case $state in
    cmd) _describe 'command' commands ;;
  esac
}
compdef _izmir_cli izmir-cli izmir`;
        case "fish":
            return `# izmir-cli fish completion
complete -c izmir-cli -f -n "__fish_use_subcommand" -a "${commands}"
complete -c izmir -f -n "__fish_use_subcommand" -a "${commands}"
complete -c izmir-cli -n "__fish_seen_subcommand_from completion" -a "bash zsh fish"
complete -c izmir -n "__fish_seen_subcommand_from completion" -a "bash zsh fish"`;
        default:
            throw new CliUsageError(`Desteklenmeyen kabuk: '${shell}'. Desteklenen değerler: bash, zsh, fish.`);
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
        .option("--timeout <ms>", "İstek zaman aşımı süresi (milisaniye)")
        .option("--pretty", "JSON çıktısını girintili biçimlendir (varsayılan)")
        .option("--compact", "JSON çıktısını tek satır sıkıştırılmış biçimde yazdır");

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

    const isCompactJson = (): boolean => {
        const opts = program.opts<{ pretty?: boolean; compact?: boolean }>();
        if (opts.pretty && opts.compact) {
            throw new CliUsageError("--pretty ve --compact seçenekleri aynı anda kullanılamaz.");
        }
        return opts.compact === true;
    };

    program
        .command("get")
        .description("Fetch and display a dataset from Izmir Open Data API.")
        .argument("<dataset_id>", "The ID of the dataset to fetch (e.g. 'cbs/adayarimada')")
        .addOption(outputFormatOption())
        .action(async (datasetId: string, options: { format: OutputFormat }) => {
            if (!/^[a-zA-Z0-9_\-/]+$/.test(datasetId) || datasetId.includes("..")) {
                reportFailure("Geçersiz veya güvensiz dataset_id formatı.", CLI_EXIT_CODES.INVALID_ARGUMENTS);
                return;
            }

            try {
                const compact = isCompactJson();
                const requestOptions = getRequestOptions();
                const data = await clientFactory().get(`ibb/${datasetId}`, requestOptions);
                if (options.format === "json") {
                    printJson(data, compact);
                    return;
                }
                if (options.format === "csv") {
                    printCsv(extractTabularItems(data));
                    return;
                }
                if (options.format === "ndjson") {
                    printNdjson(extractTabularItems(data));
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
                        printJson(data, compact);
                        return;
                    }
                }

                printTable(items, "Veri bulunamadı veya liste boş.");
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("search")
        .description("Search the CKAN dataset catalog.")
        .argument("<query>", "Search keyword (e.g. 'otopark', 'tuvalet', 'itfaiye')")
        .option("-l, --limit <number>", "Maximum results to display", "10")
        .option("--offset <number>", "Starting result index", "0")
        .option(
            "--fq <expression>",
            "CKAN catalog filter query (Solr fq); repeat to combine with AND",
            (value: string, previous: string[]) => [...previous, value],
            [],
        )
        .option("--organization <slug>", "Filter catalog by organization slug")
        .option("--tag <tag>", "Filter catalog by tag")
        .option("--sort <expression>", "Sort catalog results, for example 'metadata_modified desc'")
        .addOption(outputFormatOption())
        .action(
            async (
                query: string,
                options: {
                    limit: string;
                    offset: string;
                    fq: string[];
                    organization?: string;
                    tag?: string;
                    sort?: string;
                    format: OutputFormat;
                },
            ) => {
                try {
                    const compact = isCompactJson();
                    const limit = parseInteger(options.limit, "--limit");
                    const offset = parseInteger(options.offset, "--offset", true);
                    const fq = buildCatalogFq(options.fq, options.organization, options.tag);
                    const sort = options.sort?.trim() || undefined;
                    const requestOptions = getRequestOptions();
                    const result = await ckan(clientFactory()).searchPackages(
                        query,
                        {
                            rows: limit,
                            start: offset,
                            ...(fq !== undefined ? { fq } : {}),
                            ...(sort !== undefined ? { sort } : {}),
                        },
                        requestOptions,
                    );

                    if (options.format === "json") {
                        printJson(result, compact);
                        return;
                    }
                    if (options.format === "csv") {
                        printCsv(
                            (result.results ?? []).map((pkg) => ({
                                id: pkg.id,
                                name: pkg.name,
                                title: pkg.title,
                                organization: pkg.organization?.name ?? "",
                                num_resources: pkg.num_resources,
                            })),
                        );
                        return;
                    }
                    if (options.format === "ndjson") {
                        printNdjson(result.results ?? []);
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
                    handleCommandError(error);
                }
            },
        );

    program
        .command("inspect")
        .description("Inspect a CKAN dataset, its resources, and queryable fields.")
        .argument("<dataset>", "The CKAN dataset ID or name")
        .addOption(outputFormatOption())
        .action(async (dataset: string, options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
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
                    printJson(
                        {
                            id: pkg.id,
                            name: pkg.name,
                            title: pkg.title,
                            notes: pkg.notes,
                            organization: pkg.organization,
                            resources,
                        },
                        compact,
                    );
                } else if (options.format === "csv") {
                    printCsv(
                        resources.map((resource) => ({
                            id: resource.id,
                            name: resource.name,
                            format: resource.format,
                            datastore_active: resource.datastore_active,
                            url: resource.url,
                        })),
                    );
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
                handleCommandError(error);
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
                    reportFailure("Geçersiz veya güvensiz resource_id formatı.", CLI_EXIT_CODES.INVALID_ARGUMENTS);
                    return;
                }

                try {
                    const compact = isCompactJson();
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
                        printJson(result, compact);
                        return;
                    }
                    if (options.format === "csv") {
                        printCsv(result.records ?? []);
                        return;
                    }
                    if (options.format === "ndjson") {
                        printNdjson(result.records ?? []);
                        return;
                    }

                    if (!result.records || result.records.length === 0) {
                        console.log(pc.yellow("Kayıt bulunamadı."));
                        return;
                    }

                    console.log(pc.green(`Toplam kayıt: ${result.total} (Gösterilen: ${result.records.length})\n`));
                    printTable(result.records, "Kayıt bulunamadı.");
                } catch (error) {
                    handleCommandError(error);
                }
            },
        );

    program
        .command("stats")
        .description("Summarize record count, fields, and optional field value distribution for a CKAN datastore.")
        .argument("<resource_id>", "The UUID of the CKAN resource")
        .option("--by <field>", "Group and count records by this field (e.g. 'ILCE')")
        .option("-l, --limit <number>", "Maximum sample records to analyze", "1000")
        .addOption(outputFormatOption())
        .action(async (resourceId: string, options: { by?: string; limit: string; format: OutputFormat }) => {
            if (!/^[a-zA-Z0-9_-]+$/.test(resourceId)) {
                reportFailure("Geçersiz veya güvensiz resource_id formatı.", CLI_EXIT_CODES.INVALID_ARGUMENTS);
                return;
            }

            try {
                const compact = isCompactJson();
                const limit = parseInteger(options.limit, "--limit");
                const groupField = options.by?.trim() || undefined;
                const requestOptions = getRequestOptions();

                const result = await ckan(clientFactory()).searchDatastore<Record<string, unknown>>(
                    resourceId,
                    { limit: groupField ? limit : 0 },
                    requestOptions,
                );

                const fields = (result.fields ?? []).map((f) => ({ id: f.id, type: f.type }));
                const records = result.records ?? [];
                let breakdown: { value: string; count: number }[] | undefined;

                if (groupField) {
                    const counts = new Map<string, number>();
                    for (const record of records) {
                        const raw = record[groupField];
                        const key =
                            raw === null || raw === undefined || String(raw).trim() === ""
                                ? "(boş)"
                                : String(raw).trim();
                        counts.set(key, (counts.get(key) ?? 0) + 1);
                    }
                    breakdown = Array.from(counts.entries())
                        .map(([value, count]) => ({ value, count }))
                        .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
                }

                const summary = {
                    resource_id: resourceId,
                    total: result.total,
                    sampled: records.length,
                    field_count: fields.length,
                    fields,
                    ...(groupField ? { group_by: groupField, breakdown } : {}),
                };

                if (options.format === "json") {
                    printJson(summary, compact);
                    return;
                }
                if (options.format === "csv") {
                    if (breakdown) {
                        printCsv(breakdown);
                    } else {
                        printCsv(fields);
                    }
                    return;
                }

                console.log(`${pc.bold("Resource:")} ${resourceId}`);
                console.log(`${pc.bold("Total Records:")} ${result.total}`);
                console.log(`${pc.bold("Fields:")} ${fields.map((f) => f.id).join(", ") || "-"}`);
                if (breakdown) {
                    console.log(`\n${pc.bold(`Distribution by ${groupField} (sampled: ${records.length})`)}`);
                    printTable(breakdown, "Kayıt bulunamadı.");
                }
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("health")
        .description("Check upstream municipal API availability, latency, and schema drift.")
        .addOption(outputFormatOption())
        .action(async (options: { format: OutputFormat }) => {
            try {
                const compact = isCompactJson();
                const requestOptions = getRequestOptions();
                const client = clientFactory();
                const api = new IzmirAPI({
                    fetch: (url, init) => client.fetchRaw(url, init),
                    ...(requestOptions?.timeoutMs !== undefined ? { timeoutMs: requestOptions.timeoutMs } : {}),
                });
                const report = await checkApiHealth(api, undefined, {
                    timeoutMs: requestOptions?.timeoutMs ?? 10_000,
                    signal: requestOptions?.signal,
                });

                if (options.format === "json") {
                    printJson(report, compact);
                } else if (options.format === "csv") {
                    printCsv(
                        report.results.map((r) => ({
                            name: r.name,
                            status: r.status,
                            latencyMs: r.latencyMs,
                            recordCount: r.recordCount ?? "",
                            missingFields: r.missingFields.join("|"),
                            errorCode: r.errorCode ?? "",
                        })),
                    );
                } else if (options.format === "ndjson") {
                    printNdjson(report.results);
                } else {
                    console.log(`${pc.bold("Overall Status:")} ${report.overallStatus} (${report.checkedAt})\n`);
                    printTable(
                        report.results.map((r) => ({
                            probe: r.name,
                            status: r.status,
                            latencyMs: r.latencyMs,
                            records: r.recordCount ?? "-",
                            drift: r.missingFields.length > 0 ? r.missingFields.join(",") : "none",
                            error: r.errorCode ?? "",
                        })),
                        "Prob bulunamadı.",
                    );
                }

                if (report.overallStatus === "unhealthy") {
                    process.exitCode = CLI_EXIT_CODES.UPSTREAM_ERROR;
                }
            } catch (error) {
                handleCommandError(error);
            }
        });

    program
        .command("completion")
        .description("Generate shell completion script (bash, zsh, or fish).")
        .argument("<shell>", "Target shell: bash, zsh, or fish")
        .action((shell: string) => {
            try {
                console.log(generateCompletionScript(shell.trim().toLowerCase()));
            } catch (error) {
                handleCommandError(error);
            }
        });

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
