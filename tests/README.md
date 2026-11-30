[← Back to Main Documentation](../README.md)

# Test Suite

This directory contains unit, integration, and security test suites for `izmir-open-data-js`, executed using Vitest.

## Test Structure

| File / Directory | Scope | Execution Mode |
| :--- | :--- | :--- |
| `api.test.ts` | Core `IzmirClient` and endpoint dispatchers | Unit (Offline) |
| `ckan.test.ts` | CKAN datastore search and package querying | Unit (Offline mocks) |
| `examples.test.ts` | SDK calls shown in the Turkish and English README quick starts | Unit (Offline mocks) |
| `cli.test.ts` | CLI output, discovery, datastore queries, and displayed package version | Unit (Offline mocks) |
| `mcp.test.ts` | MCP dataset search, resource inspection, datastore queries, and server version | Unit (In-memory MCP transport) |
| `new_modules.test.ts` | Smart toilets, Fire department, İZUM, Orange Circle | Unit (Offline mocks) |
| `roadmap_v210.test.ts` | In-memory cache, Retry middleware, Query builder, GeoJSON | Unit (Offline mocks) |
| `security.test.ts` | Prototype pollution, SSRF, and path traversal | Unit (Offline mocks) |
| `integration/` | Live checks against municipal upstream endpoints | Optional integration (`LIVE_API_TESTS=1`) |
| `helpers/` | Mock response fixtures and test doubles | Utility |

## Running Tests

Execute the offline test suite:

```bash
npm test
```

Execute tests with coverage reporting:

```bash
npm run test:coverage
```

Execute optional live checks against municipal upstream services:

```bash
LIVE_API_TESTS=1 npm run test:live
```

Live checks are excluded from `npm test` and do not determine the offline package test result. Failures in the scheduled or manually triggered live workflow can indicate upstream availability changes rather than a package regression.
