<p align="center">
  <img src="assets/logo.svg" alt="izmir-open-data-js logo" width="160" height="160" />
</p>

# izmir-open-data-js

TypeScript and JavaScript client SDK, terminal CLI utility, and Model Context Protocol (MCP) server for the İzmir Metropolitan Municipality Open Data Portal API services.

[![CI](https://github.com/AtaCanYmc/izmir-open-data-js/actions/workflows/ci.yml/badge.svg)](https://github.com/AtaCanYmc/izmir-open-data-js/actions/workflows/ci.yml)
[![Pages Deployment](https://github.com/AtaCanYmc/izmir-open-data-js/actions/workflows/pages.yml/badge.svg)](https://github.com/AtaCanYmc/izmir-open-data-js/actions/workflows/pages.yml)
[![npm version](https://img.shields.io/npm/v/izmir-open-data-js.svg)](https://www.npmjs.com/package/izmir-open-data-js)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Node Version](https://img.shields.io/node/v/izmir-open-data-js.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)

[English](README.en.md) | [Türkçe](README.md) | [Live Showcase Site](https://atacanymc.github.io/izmir-open-data-js/)

[![izmir-open-data-js launch video: 35 services, 260+ datasets, one city in 40 seconds.](https://img.youtube.com/vi/YiMzMLCQuxw/maxresdefault.jpg)](https://youtu.be/YiMzMLCQuxw)

---

## At a Glance

| Component | Entry point | Scope |
| --- | --- | --- |
| Library | `import { IzmirAPI } from "izmir-open-data-js"` | 35 service namespaces, CKAN query builder, cache, retry, timeouts, typed errors, and GeoJSON conversion. |
| CLI | `izmir-cli` (`izmir` via Homebrew) | `get`, `search`, `inspect`, `datastore`, `stats`, `health`, and `completion` commands with table, JSON, and CSV output. |
| MCP server | `izmir-mcp` | 7 tools for the CKAN catalog, Datastore queries, nearby stop lookup, and service methods. |
| Agent skills | `npx skills add AtaCanYmc/izmir-open-data-js` | 5 skills for the SDK, CKAN, GeoJSON, public transit, and MCP operations. |

### Compatibility

| Environment | Requirement and behavior |
| --- | --- |
| Node.js | 22.12 or later. CI runs on 22.x and 24.x. `package.json` `engines.node` declares `>=22.12.0`. |
| Browser | Works with an ESM-capable bundler. CKAN requests use JSONP by default; set `browserTransport: "fetch"` or `"fetch-first"` to change this. |
| Module format | ESM only (`"type": "module"`). Type definitions (`.d.ts`) ship with the package. |
| Authentication | Not required. Municipal servers may apply IP-based rate limits. |

### Documentation

| Document | Contents |
| --- | --- |
| [Endpoint Reference](docs/ENDPOINTS.md) | Every method across the 35 namespaces, with descriptions. |
| [CLI Guide](docs/CLI.md) | Commands, options, output formats, and shell pipeline examples. |
| [MCP Guide](docs/MCP.md) | Client configurations, tool schemas, and response limits. |
| [Code Examples](docs/EXAMPLES.md) | Index of the runnable scripts in `examples/`. |
| [Official Specifications](docs/specs/README.md) | Web service specifications from municipal departments. |
| [Agent Skills](skills/README.md) | Skill packages for coding agents. |
| [Roadmap](ROADMAP.md) and [Changelog](CHANGELOG.md) | Release goals and published changes. |
| [Wiki](https://github.com/AtaCanYmc/izmir-open-data-js/wiki) | Guides for installation, the CKAN workflow, CLI recipes, MCP setup, and troubleshooting (Turkish). |
| [Website](https://atacanymc.github.io/izmir-open-data-js/) | Live playground, endpoint catalog, CLI, and MCP pages. |

---

## Table of Contents

- [At a Glance](#at-a-glance)
- [System Architecture](#system-architecture)
- [Installation](#installation)
- [Quick Start](#quick-start)
  - [1. Programmatic Library Usage](#1-programmatic-library-usage)
  - [2. Terminal CLI Utility](#2-terminal-cli-utility)
  - [3. Model Context Protocol (MCP) Server](#3-model-context-protocol-mcp-server)
  - [4. Advanced Features (Cache, Retry, CKAN Query Builder, GeoJSON)](#4-advanced-features-cache-retry-ckan-query-builder-geojson)
- [Endpoint Modules](#endpoint-modules)
- [Code Examples](#code-examples)
- [Repository Structure](#repository-structure)
- [Development and Testing](#development-and-testing)
- [Technical FAQ](#technical-faq)
- [Contributing](#contributing)
- [License](#license)

---

## System Architecture

The package provides a unified client layer across application runtimes, terminal users, and autonomous LLM agents. The underlying client engine relies on native `fetch` in Node.js environments and switches automatically to JSONP in browser contexts to bypass CKAN cross-origin constraints.

![System architecture connecting applications, CLI, and MCP clients through the core client to municipal web, CKAN, GIS, and CSV services.](docs/diagrams/architecture-en.svg)

Editable diagram source: [architecture-en.html](docs/diagrams/architecture-en.html).

---

## Installation

Install as a project dependency:

```bash
npm install izmir-open-data-js
```

Or using yarn or pnpm:

```bash
yarn add izmir-open-data-js
# or
pnpm add izmir-open-data-js
```

---

## Quick Start

### 1. Programmatic Library Usage

The library exports complete TypeScript interfaces. Instantiate `IzmirAPI` to access namespaced municipal endpoints:

```typescript
import { IzmirAPI } from "izmir-open-data-js";

const api = new IzmirAPI();

// Query active duty pharmacies
const pharmacies = await api.eczaneler.getNobetciList();
console.log(`Active duty pharmacies: ${pharmacies.length}`);

// Retrieve public bus routes
const busLines = await api.eshot.getHatlar();
console.log(`Total bus lines: ${busLines.length}`);

// Query smart bike station availability
const bisim = await api.bisim.getIstasyonList();
console.log("BİSİM status:", bisim);
```

### 2. Terminal CLI Utility

Query municipal datasets from your terminal with `izmir-cli`. Results use tables by default; `--format json` writes the complete result to stdout for scripts.

![izmir-cli terminal demo showing command help, duty pharmacies, CKAN search, dataset inspection, datastore query, and JSON output.](assets/demo.gif)

Install via Homebrew (macOS / Linux):

```bash
brew tap AtaCanYmc/tap
brew install izmir-cli
# or install directly in one command:
brew install AtaCanYmc/tap/izmir-cli
```

Or execute instantly via `npx`:

```bash
# Display duty pharmacies in a formatted terminal table
izmir get nobetcieczaneler
# or
npx izmir-cli get nobetcieczaneler

# Query smart bike station statuses
izmir get cbs/bisimistasyon

# Query hospital locations and contact details
izmir get cbs/hastaneler

# Pipe complete dataset results to jq
izmir get cbs/hastaneler --format json | jq '.onemliyer[0]'

# Search datasets and print their IDs
npx izmir-cli search otopark --format json | jq -r '.results[].name'

# Inspect a dataset's resources and queryable fields
dataset=$(npx izmir-cli search otopark --format json | jq -r '.results[0].name')
npx izmir-cli inspect "$dataset" --format json | jq '.resources[] | select(.datastore_active) | {id, format, fields}'
```

Use `search` to find a dataset, `inspect` to identify a queryable resource and its fields, then `datastore` to query its records. `stats` summarizes field distributions and `health` checks municipal service availability. See [docs/CLI.md](docs/CLI.md) for options and examples.

### 3. Model Context Protocol (MCP) Server

`izmir-open-data-js` includes a Model Context Protocol server (`izmir-mcp`) for municipal data. Use `search_datasets`, `inspect_dataset`, and `query_datastore` to move from the CKAN catalog to records. `find_nearby_stops` returns ESHOT stops near a coordinate and `summarize_datastore` summarizes a resource. `list_endpoints` and `call_endpoint` are for advanced use.

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "izmir-open-data": {
      "command": "npx",
      "args": ["-y", "-p", "izmir-open-data-js", "izmir-mcp"]
    }
  }
}
```

For tool schemas and stdio configurations, see [docs/MCP.md](docs/MCP.md).

Install the bundled multi-purpose Agent Skills ([skills/README.md](skills/README.md)) for coding agents:

```bash
npx skills add AtaCanYmc/izmir-open-data-js
```

### 4. Advanced Features (Cache, Retry, CKAN Query Builder, GeoJSON)

#### In-Memory TTL Cache

In-memory cache provider to prevent redundant network roundtrips against rate-limited municipal servers:

```typescript
import { IzmirAPI } from "izmir-open-data-js";

// Enable cache with default 5-minute TTL
const api = new IzmirAPI({
    cache: true,
});

// Or customize TTL and maximum item capacity:
const customApi = new IzmirAPI({
    cache: {
        defaultTtlMs: 60_000, // 1 minute
        maxItems: 200,
    },
});

// First call fetches from network, second returns from memory
const pharmacies1 = await api.eczaneler.getNobetciList();
const pharmacies2 = await api.eczaneler.getNobetciList();

// Clear cached entries or bypass/refresh per request
api.clearCache();
const fresh = await api.ckan.listPackages(undefined, { cache: "reload" });
```

#### Request Retry Middleware, Timeouts, and Typed Errors

Exponential backoff with full jitter, HTTP 429 `Retry-After` handling, request timeouts, `AbortSignal` cancellation, custom `fetch`, and browser transport selection:

```typescript
import { ApiError, IzmirAPI, TimeoutError, createArrayValidator } from "izmir-open-data-js";

const api = new IzmirAPI({
    timeoutMs: 8000,                 // Default request timeout (ms)
    browserTransport: "fetch-first", // Try CORS fetch in browsers, fall back to JSONP on network error
    retry: {
        retries: 3,         // Maximum attempts
        baseDelayMs: 300,   // Initial delay (ms)
        maxDelayMs: 3000,   // Maximum delay cap (ms)
        jitter: true,       // Full jitter to prevent thundering herd
    },
});

const controller = new AbortController();
try {
    const validator = createArrayValidator({ Adi: { type: "string" } });
    const data = await api.ckan.listPackages(undefined, { signal: controller.signal });
    console.log(data.length, validator);
} catch (error) {
    if (error instanceof TimeoutError) {
        console.error("Timed out:", error.timeoutMs);
    } else if (error instanceof ApiError) {
        console.error("HTTP Error:", error.status, error.isClientError, error.retryAfterMs);
    }
}
```

#### CKAN Fluent Query Builder

Fluent chainable interface for CKAN Datastore filtering, full-text search, sorting, and pagination:

```typescript
const query = api.ckan.query("d87de3c1-9bc0-4a8c-842a-90cd2a30d03a")
    .where("ILCE", "KONAK")
    .search("Alsancak")
    .sort("TARIH", "desc")
    .page(1, 20);

// Execute single page request
const result = await query.execute();
console.log(result.records);

// Auto-paginate and fetch all matching records
const allRecords = await query.fetchAll({ batchSize: 100, maxRecords: 500 });
```

#### GeoJSON Geometry Normalizer

Convert municipal spatial coordinates (CBS `BOYLAM`/`ENLEM`, Software Branch `LokasyonX`/`LokasyonY`) into standard RFC 7946 GeoJSON format:

```typescript
import { toGeoJSON, extractCoordinates } from "izmir-open-data-js";

// Extract coordinate pair as [longitude, latitude]
const coords = extractCoordinates({ LokasyonX: "38.4192", LokasyonY: "27.1287" });
// [27.1287, 38.4192]

// Convert CBS or POI arrays to standard GeoJSON FeatureCollection
const squares = await api.cografi.getMeydanlarList();
const geojson = toGeoJSON(squares);

console.log(geojson.type); // "FeatureCollection"
console.log(geojson.features[0].geometry.coordinates); // [27.1428, 38.4237]
```

---

## Endpoint Modules

The library organizes municipal services into distinct domain namespaces:

| Domain | Namespace | Scope and Primary Methods |
| --- | --- | --- |
| **Public Transit** | `api.eshot`, `api.metro`, `api.tramvay`, `api.izban`, `api.vapur`, `api.tren`, `api.izmirimkart` | Lines, stops, timetables, live bus positions, stations, terminals, and İzmirimKart top-up points. |
| **Micro-mobility and Traffic** | `api.bisim`, `api.taksi`, `api.otopark`, `api.trafik`, `api.izum` | BİSİM stations, taxi stands, parking occupancy, traffic cameras, vehicle counts, and İZUM speed data. |
| **Healthcare** | `api.eczaneler`, `api.saglik` | On-duty and registered pharmacies, hospitals, family health centers, and emergency stations. |
| **Water, Disaster, and Environment** | `api.izsu`, `api.afetler`, `api.iklim`, `api.itfaiye` | Dam levels, water production, assembly areas, air quality, and fire incidents. |
| **City Services** | `api.tuvalet`, `api.turuncucember`, `api.pazarlar`, `api.hizmet`, `api.wizmirnet`, `api.muhtarliklar` | Smart restrooms, Orange Circle businesses, district markets and wholesale prices, service points, free Wi-Fi, and neighborhood offices. |
| **Culture, Education, and Social** | `api.kutuphane`, `api.etkinlikler`, `api.egitim`, `api.tarihi`, `api.sosyal`, `api.spor`, `api.plaj` | Libraries, museums, events, schools, historic sites, social facilities, sports venues, and beaches. |
| **Public Administration and Geography** | `api.kamu`, `api.cografi`, `api.iztek` | Notaries, post offices, tax offices, squares, lakes, peaks, and suspended İzmirimKart statistics. |
| **Open Data CKAN** | `api.ckan` | Search 260+ datasets (`searchPackages`), the `query()` builder, `searchDatastore`, and `dumpDatastore`. |

For the complete parameter list and response types, consult [docs/ENDPOINTS.md](docs/ENDPOINTS.md). For official municipality web service specifications, see [Official Specifications (Specs)](docs/specs/README.md).

---

## Code Examples

The repository includes TypeScript examples that make live requests to municipal APIs. Run a script from the repository root with `tsx`:

```bash
# ESHOT bus line and stop queries
npx --yes tsx examples/eshot-example.ts

# BİSİM smart bike station queries
npx --yes tsx examples/bisim-example.ts

# İZSU dam water levels and production metrics
npx --yes tsx examples/izsu.ts
```

The project does not depend directly on `tsx`; `npx --yes` downloads it when needed. These examples require network access. For the full index and execution details, see [examples/README.md](examples/README.md) and [docs/EXAMPLES.md](docs/EXAMPLES.md).

---

## Repository Structure

```text
izmir-open-data-js/
├── .github/
│   ├── ISSUE_TEMPLATE/        # Structured bug report and feature request forms
│   ├── PULL_REQUEST_TEMPLATE/ # Pull request template enforcing verification
│   └── workflows/             # CI, linting, security, and release pipelines
├── docs/                      # CLI, MCP, and endpoint reference documents
├── examples/                  # Executable example scripts for each domain
├── Formula/                   # Homebrew tap formula specifications
├── skills/                    # Multi-purpose Agent Skills (`skills/README.md`)
├── specs/                     # Shared cross-SDK API contract (`api-contract.v1.json`)
├── src/
│   ├── cli/                   # izmir-cli terminal application source
│   ├── common/                # Shared utilities and core type definitions
│   ├── endpoints/             # Modular endpoint classes for each municipal API
│   ├── mcp/                   # Model Context Protocol stdio server implementation
│   ├── client.ts              # HTTP and JSONP transport engine
│   └── index.ts               # Primary library export (IzmirAPI)
├── tests/                     # Unit and integration test suites
├── Makefile                   # Automation targets for build, lint, and test
├── LICENSE                    # Apache 2.0 license text
├── CONTRIBUTING.md            # Contribution guidelines and Conventional Commits
├── SECURITY.md                # Security policy and private disclosure channel
└── ROADMAP.md                 # Semantic version milestones and project roadmap
```

---

## Development and Testing

Execute the verification pipeline with a single `make` command:

```bash
# Run full verification pipeline (build + lint + test)
make check

# View all available automation targets
make help
```

Standard `npm` commands are supported as alternatives:

```bash
# 1. Install dependencies
npm install

# 2. Compile TypeScript source code (emits to dist/)
npm run build

# 3. Run ESLint static analysis
npm run lint

# 4. Automatically fix linter formatting violations
npm run lint:fix

# 5. Execute unit tests (no network requests)
npm test

# 6. Generate test coverage report
npm run test:coverage

# 7. Execute live API integration tests against upstream servers
LIVE_API_TESTS=1 npm run test:live
```

`npm test` runs the offline package suite. Live integration checks depend on municipal upstream services and run separately; their failures are not package regression results.

---

## Technical FAQ

### Does this package run directly in browser runtimes?
Yes. The package is distributed as an ECMAScript Module (ESM). In Node.js, requests execute through native `fetch`. In browser environments, CKAN datastore requests automatically fall back to JSONP to circumvent cross-origin CORS limitations on municipal servers.

### Do I need to obtain an API key?
No. The İzmir Metropolitan Municipality Open Data Portal exposes public endpoints without mandatory API key authentication. Upstream servers may impose IP-based rate limiting under excessive traffic.

### Does the MCP server function without internet access?
The `izmir-mcp` binary is a local process communicating with the client over `stdio`. It requires outbound HTTPS internet access to retrieve live municipal records from the open data servers.

---

## Contributing

Bug reports, missing endpoint definitions, and documentation refinements are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) for branch naming conventions, Conventional Commits specifications, and verification requirements.

For security vulnerabilities, follow the private reporting process outlined in [SECURITY.md](SECURITY.md).

---

## License

This project is licensed under the [Apache 2.0 License](LICENSE). Copyright (c) 2026 Ata Can Yaymacı.
