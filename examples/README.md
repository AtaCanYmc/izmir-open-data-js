[← Back to Root Repository](../README.md)

# Code Examples

These scripts make live requests to İzmir municipal APIs. Run them from the repository root unless noted otherwise. README SDK snippets and representative CLI and MCP workflows are verified separately by offline tests.

## Requirements

- Node.js 18 or later.
- Project dependencies installed with `npm ci`.
- Network access to the municipal services used by each example.
- `tsx` for TypeScript scripts. It is not a direct project dependency, so `npx --yes tsx` downloads it when needed.
- `jq` only for the JSON pipeline examples.

Run a single example:

```bash
npx --yes tsx examples/eczaneler.ts
npx --yes tsx examples/ckan-ve-yeni-moduller.ts
```

The aggregate runner queries several services in sequence and can take longer or stop when an upstream request fails:

```bash
npx --yes tsx examples/all.ts
```

To run the CLI examples, build the package first. The script resolves the repository root from its own location, so it can be started from any working directory:

```bash
npm run build
bash examples/run-cli.sh
```

The MCP client example starts the local MCP server through `npx tsx`, searches CKAN, inspects the first matching dataset, and requests a small page of records. It requires access to the CKAN portal:

```bash
npx --yes tsx examples/mcp-client.ts
```

## File index

| File | Demonstrates |
| --- | --- |
| `all.ts` | Sequential queries across pharmacy, transit, water, health, education, culture, public services, geography, history, Wi-Fi, and disaster endpoints. |
| `bisim-example.ts` | BİSİM stations. `bisim.getIstasyonList()` is deprecated; the service returns HTTP 503. |
| `ckan-ve-yeni-moduller.ts` | CKAN search, smart toilets, fire stations, and İZUM traffic data. |
| `cografi.ts` | Geographic and historical places, including mountains, lakes, bays, and monuments. |
| `diger.ts` | Wi-Fi, neighborhood offices, markets, taxi stands, disaster areas, municipal service points, care homes, and beaches. |
| `eczaneler.ts` | On-duty pharmacies and pharmacy locations. |
| `egitim.ts` | Universities, schools, and adult education centers. |
| `eshot-example.ts` | Nearby stops and ESHOT bus lines. |
| `izsu.ts` | Dam levels, water production, facilities and water quality, offices, and payment locations. |
| `kamu.ts` | Banks, municipal offices, post offices, notaries, tax offices, fire stations, and consulates. |
| `kultur.ts` | Events, libraries, museums, theaters, and cinemas. |
| `mcp-client.ts` | MCP dataset search, resource inspection, and a bounded datastore query. |
| `run-cli.sh` | Builds the package and runs two live CLI dataset queries. |
| `saglik.ts` | Hospitals, emergency stations, family health centers, blood centers, and veterinary services. |
| `ulasim.ts` | ESHOT, metro, tram, İZBAN, ferry, parking, airport, rail, and bus terminal data. |
