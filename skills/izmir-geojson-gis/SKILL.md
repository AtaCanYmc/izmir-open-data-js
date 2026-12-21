---
name: izmir-geojson-gis
description: >-
  Convert Izmir municipal spatial datasets into RFC 7946 GeoJSON and normalize inconsistent
  coordinate and date formats using izmir-open-data-js. Use when working with maps, Leaflet,
  Mapbox, PostGIS, QGIS, BOYLAM/ENLEM, LokasyonX/LokasyonY, or Turkish DD.MM.YYYY dates.
---

# izmir-geojson-gis

Use this skill when normalizing İzmir municipal location or date fields for mapping, GIS exports, or analytics.

## 1. Convert Municipal Responses to GeoJSON

`izmir-open-data-js` automatically detects multiple municipal coordinate conventions:
- CBS / general: `BOYLAM` / `ENLEM`, `boylam` / `enlem`, `Boylam` / `Enlem`
- Pharmacies / Software Branch: `LokasyonX` (latitude) / `LokasyonY` (longitude), `KoordinatX` / `KoordinatY`
- Standard English: `latitude` / `longitude`, `lat` / `lng` or `lon`

```typescript
import { IzmirAPI, extractCoordinates, toGeoJSON, toGeoJSONFeature } from "izmir-open-data-js";

const api = new IzmirAPI({ cache: true, timeoutMs: 10_000 });
const pharmacies = await api.eczaneler.getNobetciList();

// Convert list or { onemliyer: [...] } / { records: [...] } wrapper to FeatureCollection
const collection = toGeoJSON(pharmacies);

// Extract single WGS84 [longitude, latitude] position
const pos = extractCoordinates(pharmacies[0]);
const feature = toGeoJSONFeature(pharmacies[0]);
```

Invalid or out-of-range WGS84 coordinates (outside `[-180, 180]` longitude or `[-90, 90]` latitude) are safely skipped.

## 2. Strict Coordinate and Date Normalization

Use `normalizeCoordinate` (supports Turkish comma decimals such as `"38,4192"` and rejects malformed strings like `"38.4abc"`) and `normalizeDate` (converts `Date`, ISO-8601, `DD.MM.YYYY`, `DD/MM/YYYY`, and epoch timestamps to `YYYY-MM-DD`, returning `null` for invalid calendar dates):

```typescript
import { normalizeCoordinate, normalizeDate } from "izmir-open-data-js";

normalizeCoordinate("38,4192"); // 38.4192
normalizeCoordinate("38.4abc"); // null

normalizeDate("15.03.2026"); // "2026-03-15"
normalizeDate("29.02.2025"); // null (not a leap year)
```

## 3. CLI Pipeline for Spatial Exports

```bash
# Export duty pharmacies as compact JSON or NDJSON for downstream GIS scripts
izmir-cli --compact get nobetcieczaneler --format json > pharmacies.json
izmir-cli get cbs/kutuphaneler --format ndjson > kutuphaneler.ndjson
```
