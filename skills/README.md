[← Back to Main Documentation](../README.md)

# Agent Skills

This directory contains multi-purpose Agent Skills following the `skills/<name>/SKILL.md` format for coding agents (Antigravity, Claude Code, Codex, Cursor, Gemini CLI).

## Installation

Install all skills from this repository:

```bash
npx skills add AtaCanYmc/izmir-open-data-js
```

## Available Skills

| Skill | Purpose |
| --- | --- |
| [`izmir-open-data-sdk`](./izmir-open-data-sdk/SKILL.md) | Build Node.js and browser apps with `IzmirAPI`, timeouts, `AbortSignal`, typed errors, `Retry-After`, caching modes, validation, and `createMockClient`. |
| [`izmir-ckan-explorer`](./izmir-ckan-explorer/SKILL.md) | Discover, inspect, filter (`fq` vs `--filter`), aggregate (`stats`), paginate, and export (`json`, `csv`, `ndjson`) CKAN datasets. |
| [`izmir-transit-mobility`](./izmir-transit-mobility/SKILL.md) | Query ESHOT, Metro, Tramvay, IZBAN, Vapur, BISIM, parking, traffic, and stream large ESHOT CSV files with `streamCSVRows`. |
| [`izmir-geojson-gis`](./izmir-geojson-gis/SKILL.md) | Convert municipal coordinates to RFC 7946 GeoJSON (`toGeoJSON`, `extractCoordinates`) and normalize coordinates and dates (`normalizeCoordinate`, `normalizeDate`). |
| [`izmir-mcp-ops`](./izmir-mcp-ops/SKILL.md) | Configure and operate `izmir-mcp` tools (`search_datasets`, `inspect_dataset`, `query_datastore`, `find_nearby_stops`, `summarize_datastore`) and run `izmir-cli health` / `checkApiHealth` drift monitoring. |
