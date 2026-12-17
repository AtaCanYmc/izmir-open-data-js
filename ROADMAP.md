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

## Now (P0): HTTP client reliability, browser safety, and typed errors

- **Timeouts and cancellation**: Add default and per-request timeout configuration plus `AbortSignal` / `AbortController` cancellation across `IzmirClient` (`get`, `getCKAN`, `getCKANDump`, `getCSV`), and propagate cancellation from CLI and MCP calls.
- **Typed error classes and Retry-After**: Replace generic `Error` throws with structured error types (`ApiError` with HTTP status and 4xx/5xx classification, `NetworkError`, `TimeoutError`), and honor HTTP `429` `Retry-After` headers in `executeWithRetry`.
- **Custom fetch and transport consistency**: Allow a custom `fetch` implementation in `IzmirClientOptions` for custom runtimes and deterministic testing, and align or explicitly document endpoints that bypass `IzmirClient` (such as `eshot.scrapEshotSiraliDurakListesi`).
- **Browser and JSONP hardening**: Offer an optional CORS `fetch`-first mode in browsers, enforce unique safe callback names and script cleanup on timeout or failure, validate malformed JSONP responses, and add automated browser/JSONP compatibility tests.
- **Type safety at API boundaries**: Audit nullable fields across municipal response models, standardize date and coordinate normalization helpers, and provide opt-in runtime response validation so unexpected upstream payloads fail predictably without breaking existing callers.

**Done when:** requests can be timed out and cancelled reliably, 4xx/5xx and network failures are distinguishable programmatically, `Retry-After` is respected on rate limits, and browser/JSONP behavior is covered by automated tests.

## Next (P1): Catalog search, SDK ergonomics, CLI, MCP, and packaging

- **Catalog search filters and sorting**: Expose CKAN `fq` filters and `sort` options in the CLI `search` command and the MCP `search_datasets` tool while keeping keyword search defaults, with tests and documentation distinguishing catalog filters from datastore record filters.
- **SDK developer experience**: Add per-request options (timeout, signal, explicit cache bypass or refresh), reusable pagination helpers for CKAN and datastore queries, optional lightweight logger/interceptor hooks, and a mock client helper for downstream tests.
- **CLI formatting and ergonomics**: Add `--format csv`, `--pretty` and `--compact` JSON output flags, standardized exit codes (distinguishing invalid arguments from upstream failures), shell completion, and focused dataset summary/export commands.
- **MCP server maturity**: Propagate request timeouts and cancellation for long-running queries, expand MCP protocol compliance tests, and add focused analytical or proximity tools where upstream schemas are stable.
- **Package and distribution quality**: Add an explicit `package.json` `"exports"` map with a `"types"` condition so registries and `NodeNext` module resolution locate `.d.ts` files cleanly, publish source maps, add consumer install/import smoke tests (ESM and browser bundles; evaluate dual CJS only if user demand warrants it), and keep generated docs-site version metadata synchronized with `package.json`.

**Done when:** users can narrow and sort catalog searches across CLI and MCP, export structured CLI output cleanly, control per-request client behavior, and rely on verified package exports and type resolution in CI.

## Later (P2): Ecosystem contract standard and upstream monitoring

- **Cross-SDK API specification and contract tests**: Define a shared API contract (services, parameters, response shapes, and error semantics) and a shared contract test suite across `izmir-open-data-js`, `izmir-open-data-py`, `izmir-open-data-go`, and `izmir-open-data-java` once upstream contracts can be verified automatically; reserve any breaking architectural or contract alignment for `v3.0`.
- **Upstream API health and drift monitoring**: Extend the scheduled live integration workflow to track endpoint availability, response latency, and response schema drift across municipal services.
- **Streaming**: Consider streaming only for upstream services that document and support a stable streaming interface.

**Done when:** each addition solves a demonstrated use case, has defined behavior when upstream data changes or is unavailable, and does not imply guarantees the municipal APIs do not provide.

## Scope

This project remains a client library, CLI, and MCP server for municipal open data. A hosted dashboard, paid service, or promise of uninterrupted or real-time data is not planned without a clear user need and a dependable upstream contract.
