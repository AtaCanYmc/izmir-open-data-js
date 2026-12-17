---
name: izmir-open-data-sdk
description: >-
  Build TypeScript and JavaScript applications with izmir-open-data-js in Node.js or browsers.
  Use when integrating IzmirAPI or IzmirClient, configuring timeouts, AbortSignal cancellation,
  typed error handling, Retry-After retries, caching modes, browserTransport, runtime validation,
  pagination, or offline mock tests.
---

# izmir-open-data-sdk

Use this skill when writing or reviewing Node.js or browser code that depends on `izmir-open-data-js`.

## 1. Initialize `IzmirAPI` Safely

Configure timeouts, retry with HTTP `429` `Retry-After` handling, cache, and browser transport up front:

```typescript
import {
    ApiError,
    IzmirAPI,
    NetworkError,
    TimeoutError,
    AbortError,
    ValidationError,
} from "izmir-open-data-js";

const api = new IzmirAPI({
    timeoutMs: 10_000,
    cache: { defaultTtlMs: 300_000, maxItems: 500 },
    retry: { retries: 3, baseDelayMs: 300, maxDelayMs: 3000, jitter: true },
    browserTransport: "fetch-first", // "jsonp" (default) | "fetch" | "fetch-first"
});
```

## 2. Per-Request Controls (`RequestOptions`)

Pass `timeoutMs`, `signal`, `cache` (`"default" | "no-cache" | "reload"`), or `validate` on `IzmirClient` and CKAN methods:

```typescript
import { createArrayValidator } from "izmir-open-data-js";

const controller = new AbortController();
const pharmacyValidator = createArrayValidator<{ Adi: string; Telefon: string }>({
    Adi: { type: "string" },
    Telefon: { type: "string" },
});

const packages = await api.ckan.listPackages(
    { limit: 20 },
    {
        timeoutMs: 5000,
        signal: controller.signal,
        cache: "reload",
    },
);
```

- Pass `timeoutMs: 0` on a single request to disable the client-level default timeout.
- Use `cache: "no-cache"` to bypass cache read and write, or `cache: "reload"` to force refresh.
- Opt-in validators (`createObjectValidator`, `createArrayValidator`) throw `ValidationError` before caching and are never retried.

## 3. Distinguish Errors Programmatically

- `ApiError`: check `error.status`, `error.isClientError` (4xx), `error.isServerError` (5xx), `error.retryable`, and `error.retryAfterMs`.
- `TimeoutError`: inspect `error.timeoutMs`.
- `NetworkError`: transient transport or CORS failure.
- `AbortError`: caller-initiated cancellation (never retried).
- `ValidationError`: inspect `error.details` for failing field paths.

## 4. Offline Testing with `createMockClient`

Avoid mutating global `fetch` in downstream tests by using `createMockClient`:

```typescript
import { createMockClient, IzmirAPI } from "izmir-open-data-js";

const { client, calls } = createMockClient([
    { match: "nobetcieczaneler", response: { json: [{ Adi: "Alsancak", Telefon: "0232" }] } },
]);

const api = new IzmirAPI({ fetch: (url, init) => client.fetchRaw(url, init) });
const list = await api.eczaneler.getNobetciList();
```

## 5. Observability

Supply `logger` (`debug`, `info`, `warn`, `error`) and `interceptors` (`onRequest`, `onResponse`, `onError`) in `IzmirClientOptions` to trace latency, cache hits (`fromCache`), and upstream failures.
