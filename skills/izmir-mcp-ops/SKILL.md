---
name: izmir-mcp-ops
description: >-
  Configure, operate, and troubleshoot the izmir-mcp stdio server for AI assistants, and run
  upstream Izmir Open Data API health and schema-drift checks via izmir-cli health or SDK
  monitoring helpers.
---

# izmir-mcp-ops

Use this skill when connecting AI assistants to `izmir-mcp` or monitoring upstream municipal API reliability and schema drift.

## 1. Configure `izmir-mcp` for MCP Clients

Add the stdio server to Claude Desktop, Cursor, or Antigravity MCP configuration:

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

If installed globally via npm or Homebrew (`brew install AtaCanYmc/tap/izmir-cli`), set `"command": "izmir-mcp"` with `"args": []`.

## 2. Prefer Task-Focused MCP Tools First

| Tool | Use When |
| --- | --- |
| `search_datasets` | Finding datasets by keyword with optional `fq`, `sort`, `limit`, `offset`. |
| `inspect_dataset` | Checking dataset resources, formats, datastore availability, and field schemas. |
| `query_datastore` | Querying records with `filters`, `fields`, `sort`, `query`, `limit`, `offset`. |
| `find_nearby_stops` | Finding nearest ESHOT stops by WGS84 `latitude`, `longitude`, and `limit`. |
| `summarize_datastore` | Getting total record count, field schema, and optional `group_by` value counts. |
| `list_endpoints` / `call_endpoint` | Calling any of the 35 municipal SDK namespaces directly when no task-focused tool fits. |

## 3. Handle Limits, Timeouts, and Cancellation

- Serialized MCP tool responses are capped at 64 KB. If `RESPONSE_TOO_LARGE` is returned, lower `limit` or restrict `fields`.
- When embedding `createMcpServer(api, { timeoutMs })` programmatically, request cancellation (`AbortSignal`) and timeouts map to structured error codes `REQUEST_CANCELLED` and `TIMEOUT`.

## 4. Upstream Health and Schema-Drift Monitoring

Run health checks from the terminal or CI:

```bash
# Table summary
izmir-cli health --timeout 10000

# Structured JSON report for automation
izmir-cli health --format json --timeout 15000
```

Or programmatically in Node.js:

```typescript
import { IzmirAPI, checkApiHealth, detectSchemaDrift } from "izmir-open-data-js";

const api = new IzmirAPI({ timeoutMs: 10_000 });
const report = await checkApiHealth(api);
console.log(report.overallStatus, report.results);
```

- `healthy`: probe succeeded within latency threshold with no missing expected fields.
- `degraded`: probe succeeded but exceeded `slowThresholdMs` or reported missing fields in `missingFields`.
- `unhealthy`: probe failed with HTTP, network, or timeout error.
