# AGENTS.md

## What this repo is

- `izmir-open-data-js` v2.3.0<!-- x-release-please-version -->: single-package TypeScript ESM library + CLI + MCP server wrapping the Izmir Büyükşehir Belediyesi open-data APIs. No monorepo.
- `package.json` `"type": "module"`, docs target Node >= 18 (see engine caveat below). Published package ships only `dist/`; `main`/`types` are `dist/index.js` / `dist/index.d.ts`. `dist/` is generated and gitignored. `prepublishOnly` runs `npm run build`.
- Three shipped entrypoints:
  - Library `IzmirAPI` from `src/index.ts` (`dist/index.js`).
  - CLI `izmir-cli` from `src/cli/index.ts` (`dist/cli/index.js`); commands `get <dataset_id>`, `search <query>`, `datastore <resource_id>`. Homebrew formula also installs `izmir` alias. `izmir-cli --version` is hardcoded `2.0.0`, independent of package version.
  - MCP stdio server `izmir-mcp` from `src/mcp/index.ts` (`dist/mcp/index.js`); `@modelcontextprotocol/sdk`; tools `list_endpoints`, `call_endpoint`. Needs network at runtime.
- Run `npm run build` before exercising `dist/`, the CLI, or MCP, and after TS changes.

## Commands (repo root)

- Install: `npm ci`. CI uses Node 18/20/22; publish workflows use 24.
- Build: `npm run build` (`tsc`, strict, emits `.js` + `.d.ts` to `dist/`, `src` only).
- Typecheck: `npx tsc --noEmit` (exactly what CI runs; uses `tsconfig.json`, `src` only). Do NOT run `npx tsc -p tsconfig.test.json`; it currently fails on `tests/`. `tsconfig.test.json` exists only for Vitest `typecheck` (not enabled); Vitest transpiles tests without typechecking.
- Lint/format: `npm run lint`; `npm run lint:fix`; `npm run format`. ESLint 8 + `@typescript-eslint/recommended` + `prettier/prettier: error`. Disabled rules: `@typescript-eslint/no-explicit-any`, `ban-types`, `no-empty-interface`, `no-empty-object-type`, `ban-ts-comment`, `no-var`. ESLint targets `src/**/*.{ts,js}` and `tests/**/*.{ts,js}`.
- Unit tests (offline, no network): `npm test` = `vitest run --exclude 'tests/integration/**'`. Watch `npm run test:watch`. Coverage `npm run test:coverage` (`src/**/*.ts`, exclude `src/index.ts`).
- Single test: `npx vitest run tests/ckan.test.ts`; single case `npx vitest run tests/ckan.test.ts -t 'pattern'`; `npm test -- tests/ckan.test.ts`.
- Live API tests (network to municipal hosts): `LIVE_API_TESTS=1 npm run test:live` (`vitest run tests/integration/`); `npm run test:all`. Offline `npm test` excludes `tests/integration/**`, and integration suites `describe.skip` unless `LIVE_API_TESTS === '1'`. Not part of normal CI; scheduled `live-api.yml`, `continue-on-error`. `dotenv/config` is loaded; `.env` gitignored; `.env.example` sets `LIVE_API_TESTS=0`.
- Full pipeline: `make check` (`build lint test`); `make help`; `make clean`. CI order: `npm run build`, `npm test`, `npm run test:coverage`, `npm run lint`, `npx tsc --noEmit`, validate internal Markdown links on all `*.md`, `npm publish --dry-run`. Keep relative Markdown links pointing to existing files.
- Docs site: `npm run site:build` (`scripts/build-site.js`, regenerates committed `site/` from `docs/` + READMEs); `npm run site:serve` (`python3 -m http.server 8080 --directory site`); `docs:*` aliases. `docs/specs/` (official municipal specs) is copied into `site/specs`. Pages deploys `site/`. `site/` is generated but committed; don't hand-edit.
- Examples: `npx tsx examples/<file>.ts`; `tsx` is not a direct devDependency (only a Vite peer). `examples/` is not typechecked or linted.

## Architecture

- `src/index.ts` `IzmirAPI`: constructs a private `IzmirClient`, exposes 35 readonly endpoint namespaces (`api.eshot`, `api.eczaneler`, `api.kutuphane`, `api.ckan`, ...; note `kutuphane`, no `kultur`; private `client` is still an own key; `cache`/`clearCache` are prototype getters excluded by MCP). Re-exports `IzmirClient`, `IzmirClientOptions`, `MemoryCache`/`CacheProvider`, retry, `toGeoJSON`/`extractCoordinates`, `CKANQueryBuilder`, `ckan`, `tuvalet`, `itfaiye`, `izum`, `turuncucember`. `IzmirAPI` accepts `string | IzmirClientOptions`.
- `src/endpoints/*.ts`: 35 modules + `ckanQueryBuilder.ts`. Pattern `export function <name>(client: IzmirClient) { return { ...methods }; }`, endpoint-specific interfaces exported from the same file; methods call `client.get<T>(path)` / `client.getCKAN<T>(...)`.
  - Add a new endpoint: create `src/endpoints/x.ts`, in `src/index.ts` `import`, `public readonly x;`, `this.x = x(this.client);`, add tests in `tests/`, keep TypeScript types. No registry list; MCP `getEndpoints()` discovers methods dynamically.
  - `docs/ENDPOINTS.md` lists methods; `docs/CLI.md`, `docs/MCP.md`, `docs/EXAMPLES.md`, `docs/specs/`, `tests/README.md` are reference docs. README.md (Turkish) + README.en.md.
- `src/client.ts` `IzmirClient`: `get`, `getCKAN`, `getCKANDump`, `getCSV`; `src/common/`: `cache/memoryCache`, `retry/retryMiddleware`, `types`, `utils/{dateUtils,geojson}`.
- One endpoint bypasses `IzmirClient`: `eshot.scrapEshotSiraliDurakListesi` POSTs to `https://www.eshot.gov.tr`, scrapes HTML with `cheerio`, swallows failures as `[]`, and gets no cache/retry. It is covered only by the live integration suite, not `tests/api.test.ts`.
- `src/cli/index.ts`: `commander`, `cli-table3`, `picocolors`; `dataset_id` / `resource_id` regex-validated; prints first 6 columns. `src/mcp/index.ts`: `Server` + `StdioServerTransport`; `call_endpoint` passes `args` array; blocked names `__proto__`, `constructor`, `prototype`, `client`, `cache`, `clearCache`; own-property checks. `Formula/` is a Homebrew tap formula pinned to a specific npm tarball `url`+`sha256`, independent of `package.json`; update `url`/`sha256` and `Formula/README.md` together, and do not expect `npm run build` to touch it.

## Client behavior

- Defaults: `baseUrl https://openapi.izmir.bel.tr/api/`; `ckanBaseUrl https://acikveri.bizizmir.com/api/3/action/`; `ckanDumpBaseUrl https://acikveri.bizizmir.com/datastore/dump/`. No auth; upstream may rate-limit.
- `get(path)`: strip leading `/`, reject `..` and `scheme:` (SSRF / path traversal); `GET`; `!res.ok` -> `API response error: <status>`; JSON. `getCKAN(action, params)`: strip leading `/` from action, reject `..`/scheme, drop `null`/`undefined`, JSON-stringify object params, unwrap `success` -> `result`, error `error.message`. `getCKANDump(resourceId)`: `encodeURIComponent`, `?format=json`. `getCSV(url, delimiter=';')` takes an absolute URL with no host/scheme validation (do not pass untrusted URLs); CSV header prototype-pollution keys (`__proto__`,`constructor`,`prototype`, empty) are skipped; number coercion.
- Browser vs Node: `isBrowser = typeof window !== 'undefined'`; CKAN + dump use JSONP (`fetch-jsonp`, `callback`, timeouts 10s/30s) in browser, `fetch` in Node. Library is ESM for Node >= 18 and browsers.
- Cache: off unless `cache` passed; `cache: true` -> `MemoryCache` (TTL 300_000 ms / 5 min, max 500, FIFO evict); `MemoryCacheOptions { defaultTtlMs, maxItems }`; custom `CacheProvider`. Keys `GET:`/`CKAN:`/`DUMP:`/`CSV:`. `clearCache()`. Not persisted.
- Retry: off unless `retry` passed; `retry: true` or `RetryConfig`; `executeWithRetry`; defaults `retries 3`, `baseDelayMs 300`, `maxDelayMs 3000`, `jitter true`, `statusCodes [408,429,500,502,503,504]`, transient network phrases; `retry:false`. Applied to `get`, `getCKAN`, `getCKANDump`, `getCSV`. `DEFAULT_RETRY_CONFIG` exported.

## Code style and language

- ESM; `moduleResolution: Node`; `target ES2020`; `strict: true`; relative TS imports use `.js` extension (`./client.js`, `../client.js`); build emits `.js` + `.d.ts`. No `engines` pin; Node >= 18 is documented, not enforced (see engine caveat).
- Prettier (`plugin:prettier` + `eslint-plugin-prettier`): `printWidth 120`, `tabWidth 4`, `singleQuote false`, `semi true`, `trailingComma all`, `endOfLine auto`. Code is 4-space. `.editorconfig` says `indent_size = 2`, but Prettier config governs TS; don't reformat to 2. `.markdownlint.json`; `.gitattributes` LF; `.gitignore`.
- Project language is Turkish: comments, JSDoc, error strings (`Geçersiz veya güvensiz istek yolu`, `API response error`, `CKAN Hatası`, ...), test names, docs. Upstream API field names are Turkish (`Eczane.Adi`, `Eczane.Telefon`, `LokasyonX`/`LokasyonY`, `BOYLAM`/`ENLEM`, `kayitlar`, `onemliyer`, `HAT_NO`, `HAT_ADI`, `ILCE`, `TARIH`, ...); don't rename.
- Runtime deps: `@modelcontextprotocol/sdk`, `cheerio`, `cli-table3`, `commander`, `fetch-jsonp`, `picocolors`.
- Node engine caveat: `package.json` has no `engines` field and docs/CI mention Node >= 18, but installed `commander@15` declares `>=22.12` and `cheerio@1.2` declares `>=20.18`. `npm ci` only warns on older Node, so do not assume Node 18 actually works.

## Testing conventions

- Vitest `tests/**/*.test.ts`, `environment node`, `testTimeout 30000`, `setupFiles: ['dotenv/config', './tests/setup.ts']`. `tests/setup.ts` polyfills `globalThis.File`. `tests/globals.d.ts`. `tsconfig.test.json`.
- Unit tests are offline: mock global `fetch` (`vi.stubGlobal`, `vi.fn`, `vi.unstubAllGlobals`, `vi.restoreAllMocks`, `vi.clearAllMocks`, `mockResolvedValue`/`mockImplementation`, `mockResolvedValueOnce`). `tests/helpers/mockFetch.ts` `installMockFetch`. `tests/helpers/retry.ts` `withRetry`/`withTimeout`. Fetch contract: `{ ok, status, json }` (+ `text` for CSV); CKAN expects `{ success, result }` / `{ success:false, error.message }`.
- `tests/api.test.ts`: `IzmirClient` URL/errors + a hand-maintained route-contract list of endpoint calls with mocked fetch. New endpoint methods are not auto-discovered; add a call there manually. `tests/ckan.test.ts`, `tests/new_modules.test.ts`, `tests/roadmap_v210.test.ts`, `tests/security.test.ts` (CSV prototype pollution, SSRF, path traversal, CKAN action, resource id encoding), `tests/integration/` live. `tests/README.md`.
- Add tests under `tests/`, `*.test.ts`. Coverage excludes `src/index.ts`. `npm test` excludes `tests/integration/**`. `LIVE_API_TESTS` must be exactly `1`.
- Anti-slop for docs/tests: no hyperbolic adjectives ("seamless", "revolutionary", "blazingly fast", etc.; CI forbids marketing words in `README.md`), no emojis in comments/docs, no fabricated metrics, declarative sentences ending in periods, no em-dash `—` in `README.md`. `CONTRIBUTING.md`.

## Releases and repo rules

- Conventional Commits `<type>(<scope>): <desc>`, types `feat|fix|docs|refactor|test|chore`; branches `feat/`, `fix/`, `docs/`, `chore/`; PR targets `main`; `.github/PULL_REQUEST_TEMPLATE/`; CODEOWNERS `@AtaCanYmc`; `SECURITY.md`.
- Releases: release-please (`release-please-config.json`, `.release-please-manifest.json`, `CHANGELOG.md`); don't bump `package.json` version or edit `CHANGELOG.md` manually. npm publish uses trusted publishing OIDC (`id-token: write`, `npm publish --provenance --access public`, `publish.yml`, `release-please.yml`, `npm publish --dry-run` in CI). `ROADMAP.md`.
- `dist/`, `node_modules/`, `coverage/`, `.vitest/`, `.env`, `docs/api/` gitignored. `.idea/`/`.vscode/` gitignored. `site/`, `Formula/`, `examples/`, `docs/` committed.
- `well-document-gate.yml` requires `README.md`, `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `ROADMAP.md`, checks README anti-slop + no `—`, checks internal links on all Markdown. `.markdownlint.json`. `docs/api` output ignored. `site/` regeneration may create diffs; run `npm run site:build` before committing site changes.

## References

- `README.md`, `README.en.md`, `CONTRIBUTING.md`, `Makefile`, `package.json`, `tsconfig.json`, `tsconfig.test.json`, `vitest.config.ts`, `.eslintrc.json`, `.prettierrc`, `.editorconfig`, `.github/workflows/*.yml`, `docs/`, `tests/README.md`, `tests/`, `examples/README.md`, `src/`.
