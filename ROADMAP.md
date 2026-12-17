# Project Roadmap

This roadmap focuses on making İzmir open data reliable to access, easy to discover, and consistent across the SDK, CLI, and MCP server. It also tracks packaging, testing, and cross-SDK alignment work needed to keep the repository dependable. Items are ordered by priority and user value, not assigned release dates.

## Shipped in v2.2.0

- TypeScript SDK for İzmir municipal and CKAN endpoints.
- CLI commands for fetching datasets, searching the CKAN catalog, and querying datastore resources.
- MCP server for calling SDK endpoints from compatible assistants.
- Optional in-memory caching (`MemoryCache` and custom `CacheProvider`) and request retries with exponential backoff and jitter.
- CKAN query builder and GeoJSON conversion helpers.
- Build, unit-test, coverage, lint, type-check, and documentation-link checks in CI.
- Release Please configuration for Conventional Commit based release PRs and OIDC provenance npm publishing.

## Shipped in v2.3.0

- Pipeline-friendly CLI output: `get`, `search`, and `datastore` support complete JSON output alongside interactive tables, with datastore filtering, field selection, sorting, pagination, numeric validation, non-zero exit codes, and offline CLI tests.
- Dataset discovery: the `inspect` CLI command shows package descriptions, resources, formats, resource IDs, datastore availability, and field definitions.
- Task-focused MCP tools: `search_datasets`, `inspect_dataset`, and `query_datastore` provide named arguments, JSON input schemas, parameter validation, structured content, a 64 KB serialized response-size limit, and structured tool error codes alongside `list_endpoints` and `call_endpoint`.
- Consistent package metadata and local/CI parity: CLI `--version` and MCP server metadata read from `package.json`, `engines.node` and the CI matrix align on Node `>=22.12.0` (`22.x` and `24.x`), and `make check` / `make package-dry-run` match CI checks.
- Verifiable examples and architecture docs: offline tests cover documented SDK, CLI, and MCP workflows; optional municipal live integration checks remain isolated; English and Turkish system architecture diagrams are included.

## Implemented after v2.3.0

- **Timeouts and cancellation**: Default and per-request `timeoutMs` plus `AbortSignal` / `AbortController` cancellation across `IzmirClient` (`get`, `getCKAN`, `getCKANDump`, `getCSV`, `fetchRaw`), propagated through CLI (`--timeout` and `SIGINT`/`SIGTERM`) and MCP (`McpServerOptions.timeoutMs` and request signal cancellation).
- **Typed error classes and Retry-After**: Structured error hierarchy (`IzmirError`, `ApiError` with 4xx/5xx classification and `retryable`, `TimeoutError`, `NetworkError`, `AbortError`, `ValidationError`) and HTTP `429`/`503` `Retry-After` parsing (`parseRetryAfter`) with abortable retry waits.
- **Custom fetch and transport consistency**: Custom `fetch` injection via `IzmirClientOptions.fetch`, with `eshot.scrapEshotSiraliDurakListesi` routed through `IzmirClient.fetchRaw` while preserving its fallback behavior on upstream errors.
- **Browser and JSONP hardening**: Hardened `fetchJsonpSafe` transport with collision-safe unique callbacks, guaranteed DOM/global cleanup on success, error, timeout, or abort, malformed payload validation, optional `browserTransport` (`"jsonp"`, `"fetch"`, `"fetch-first"`), and automated browser/JSONP tests.
- **Normalization and opt-in runtime validation**: Strict `normalizeDate` and `normalizeCoordinate` helpers plus zero-dependency opt-in validators (`createObjectValidator`, `createArrayValidator`, `RequestOptions.validate`, `IzmirClientOptions.responseValidator`) that reject invalid payloads before caching.
- **Catalog search filters and sorting**: CKAN `fq` filters (`--fq`, `--organization`, `--tag` in CLI; `fq` in MCP) and `sort` support in CLI `search` and MCP `search_datasets`.
- **SDK ergonomics**: Per-request cache modes (`"default"`, `"no-cache"`, `"reload"`), optional `logger` and request/response/error `interceptors`, async pagination helpers (`paginatePackages`, `paginateDatastore`, `collectPages`), and a deterministic `createMockClient` helper for downstream tests.
- **CLI formatting and ergonomics**: RFC 4180 `--format csv`, `--pretty` / `--compact` JSON flags, standardized exit codes (`CLI_EXIT_CODES`: `0` success, `1` upstream/runtime error, `2` invalid arguments), `completion` (`bash`, `zsh`, `fish`), and `stats <resource_id> [--by <field>]`.
- **MCP server maturity**: Added `find_nearby_stops` and `summarize_datastore` tools alongside `fq`/`sort` catalog search and expanded protocol compliance tests.
- **Package and distribution quality**: Explicit `package.json` `"exports"` map with `"types"`, `sourceMap` and `declarationMap` output, ESM consumer/exports smoke tests, and dynamic version metadata in `scripts/build-site.js`.
- **Cross-SDK API contract specification**: Added language-agnostic `specs/api-contract.v1.json` covering base URLs, core endpoints, error semantics, and security vectors, backed by an automated contract test suite (`tests/p2_contract.test.ts`).
- **Upstream API health and schema-drift monitoring**: Added `checkApiHealth`, `checkEndpointHealth`, `detectSchemaDrift`, `izmir-cli health`, and scheduled health/drift reporting in `.github/workflows/live-api.yml`.
- **Bounded-memory streaming helpers**: Added `streamCSVRows` (Web `ReadableStream` with multi-byte UTF-8 and `AbortSignal` support), `streamDatastoreNDJSON`, and CLI `--format ndjson` for large CSV and datastore exports.

## Future (v3.0 horizon)

- Align `izmir-open-data-py`, `izmir-open-data-go`, and `izmir-open-data-java` against `specs/api-contract.v1.json` and reserve any breaking module or response contract changes for `v3.0`.
- Evaluate server-push streaming (SSE/WebSocket) only if municipal upstream services document and maintain a stable streaming interface.

**Done when:** each addition solves a demonstrated use case, has defined behavior when upstream data changes or is unavailable, and does not imply guarantees the municipal APIs do not provide.

## Scope

This project remains a client library, CLI, and MCP server for municipal open data. A hosted dashboard, paid service, or promise of uninterrupted or real-time data is not planned without a clear user need and a dependable upstream contract.
