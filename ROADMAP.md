# Project Roadmap

This roadmap focuses on making İzmir open data easier to discover, query, and use in applications. It also tracks the release and documentation work needed to keep the repository dependable. Items are ordered by user value, not assigned release dates.

## Shipped in v2.2.0

- TypeScript SDK for İzmir municipal and CKAN endpoints.
- CLI commands for fetching datasets, searching the CKAN catalog, and querying datastore resources.
- MCP server for listing SDK endpoints and calling them from compatible assistants.
- Optional in-memory caching and request retries.
- CKAN query builder and GeoJSON conversion helpers.
- Build, unit-test, coverage, lint, type-check, and documentation-link checks in CI.

## Next: make common data tasks easier

### Pipeline-friendly CLI output

Keep tables as the interactive default and add machine-readable output for scripts.

- Add JSON output for `get`, `search`, and `datastore` without truncating or reshaping returned values.
- Expose the datastore filters, fields, sorting, and pagination already supported by the CKAN client.
- Validate numeric options and return non-zero exit codes for invalid input and failed requests.
- Document and test shell-pipeline examples.

**Done when:** scripts can consume complete results, pass filters and pagination, and distinguish a successful empty result from a failed request.

### Dataset discovery from search to records

The CKAN client already searches datasets and retrieves package metadata. Connect those capabilities in the CLI so users can move from a search result to a usable resource.

- Add a dataset inspection command for package description, resources, formats, and resource IDs.
- Make it clear which resources support datastore queries.
- Show available fields before users build a datastore query.

**Done when:** a user can find a dataset, identify a queryable resource, inspect its fields, and retrieve matching records without manually copying details from the portal.

### Task-focused MCP tools

Keep the generic endpoint caller for advanced use, and add tools that describe common data workflows directly.

- Search the dataset catalog.
- Inspect a dataset and its resources.
- Query a datastore resource with filters, fields, and pagination.
- Return structured results with bounded response sizes and clear errors.

**Done when:** an MCP client can discover a dataset and retrieve a focused result without guessing endpoint names or positional arguments.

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
