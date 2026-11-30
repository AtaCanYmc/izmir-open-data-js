# Project Roadmap

This roadmap focuses on making İzmir open data easier to discover, query, and use in applications. It also tracks the release and documentation work needed to keep the repository dependable. Items are ordered by user value, not assigned release dates.

## Shipped in v2.2.0

- TypeScript SDK for İzmir municipal and CKAN endpoints.
- CLI commands for fetching datasets, searching the CKAN catalog, and querying datastore resources.
- MCP server for calling SDK endpoints from compatible assistants.
- Optional in-memory caching and request retries.
- CKAN query builder and GeoJSON conversion helpers.
- Build, unit-test, coverage, lint, type-check, and documentation-link checks in CI.

## Implemented after v2.2.0

### Pipeline-friendly CLI output

- Tables remain the interactive default; `get`, `search`, and `datastore` support complete JSON output.
- Datastore filtering, field selection, sorting, and pagination are available in the CLI.
- Numeric options are validated, and failed requests return non-zero exit codes.
- Shell-pipeline examples are documented and covered by offline CLI tests.

### Dataset discovery from search to records

- The `inspect` CLI command shows package descriptions, resources, formats, resource IDs, and datastore availability.
- Datastore-enabled resources include field definitions so users can proceed to a record query.

### Task-focused MCP tools

- `search_datasets`, `inspect_dataset`, and `query_datastore` cover common CKAN tasks with named arguments.
- Results include MCP structured content and are bounded by a serialized response-size limit.
- Validation, schema, and upstream failures return clear tool errors.
- `list_endpoints` and `call_endpoint` remain available for advanced use.

## Next: strengthen trust and maintenance

### Keep package metadata consistent

- Derive CLI and MCP server versions from the package version instead of maintaining separate constants.
- Test the version shown by each installed entry point.

**Done when:** package, CLI, and MCP report the same release version.

### Make examples verifiable

- Add offline tests for the documented SDK, CLI, and MCP workflows.
- Keep live municipal API checks optional, and report upstream failures separately from package regressions.
- Check English and Turkish guides when commands or public behavior change.

**Done when:** examples match current command behavior and can be checked without relying on municipal services being available.

## Later: improve data handling where users need it

- Add focused helpers for common CKAN filtering and pagination patterns when examples or user requests show repeated need.
- Improve cache controls for callers that need explicit refresh or freshness behavior.
- Consider generated API specifications only when there is a source contract that can be checked against the upstream services.
- Consider streaming only for upstream services that document and support a stable streaming interface.

**Done when:** each addition solves a demonstrated use case, has defined behavior when upstream data changes or is unavailable, and does not imply guarantees the municipal APIs do not provide.

## Scope

This project remains a client library, CLI, and MCP server for municipal open data. A hosted dashboard, paid service, or promise of uninterrupted or real-time data is not planned without a clear user need and a dependable upstream contract.
