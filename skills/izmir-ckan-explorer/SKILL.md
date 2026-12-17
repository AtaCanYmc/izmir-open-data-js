---
name: izmir-ckan-explorer
description: >-
  Discover, inspect, filter, aggregate, and export datasets from the Izmir CKAN Open Data Portal
  using izmir-cli or SDK pagination helpers. Use when searching datasets with fq/sort, inspecting
  datastore schemas, querying records, computing field distributions, or exporting CSV/JSON/NDJSON.
---

# izmir-ckan-explorer

Follow the four-step CKAN workflow from catalog discovery to structured export.

## 1. Search the Catalog (`search`)

Catalog filters use Solr `fq` syntax (`--fq`, `--organization`, `--tag`), which filters **datasets** in the catalog (distinct from `--filter`, which filters **records** inside a datastore resource):

```bash
# Keyword search with catalog filters and sorting
izmir-cli search otopark --organization ulasim --sort "metadata_modified desc" --format json --compact

# Combine multiple fq expressions (joined with AND) and export CSV
izmir-cli search durak --fq "res_format:CSV" --tag ulasim --format csv
```

## 2. Inspect Resources and Schemas (`inspect`)

Resolve dataset resource IDs and check which resources are datastore-queryable:

```bash
izmir-cli inspect otopark-verileri --format json
```

Look for `datastore_active: true` and note the `id` (resource UUID) and `fields` definitions.

## 3. Query, Aggregate, and Export (`datastore` and `stats`)

```bash
# Filter records, select columns, sort, and stream NDJSON into jq
izmir-cli datastore <resource_id> \
  --filter ILCE=KONAK \
  --fields ILCE,ADI,KAPASITE \
  --sort "ADI asc" \
  --limit 50 \
  --format ndjson

# Export RFC 4180 CSV
izmir-cli datastore <resource_id> --limit 100 --format csv > export.csv

# Compute total record count and value distribution by district
izmir-cli stats <resource_id> --by ILCE --format table
```

Exit codes are standardized: `0` for success (including empty results), `1` for upstream/network/timeout failures, and `2` for invalid CLI arguments.

## 4. Programmatic Pagination and NDJSON Streaming

For multi-page SDK queries, use `CKANQueryBuilder`, `paginatePackages`, `paginateDatastore`, or `streamDatastoreNDJSON`:

```typescript
import { IzmirClient, collectPages, paginateDatastore, streamDatastoreNDJSON } from "izmir-open-data-js";

const client = new IzmirClient({ timeoutMs: 15_000, retry: true });

const records = await collectPages(
    paginateDatastore(client, "<resource_id>", {
        filters: { ILCE: "KONAK" },
        pageSize: 100,
        maxItems: 500,
    }),
);

for await (const line of streamDatastoreNDJSON(client, "<resource_id>", { pageSize: 100 })) {
    process.stdout.write(line + "\n");
}
```
