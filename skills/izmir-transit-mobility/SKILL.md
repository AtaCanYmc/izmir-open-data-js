---
name: izmir-transit-mobility
description: >-
  Query Izmir public transit and urban mobility datasets with izmir-open-data-js, including ESHOT
  bus lines, stops, schedules, approaching buses, nearby stops, Metro, Tramvay, IZBAN, Vapur,
  BISIM bike stations, parking occupancy, IZUM traffic, and Izmirim Kart.
---

# izmir-transit-mobility

Use this skill when building transit lookups, proximity queries, or mobility pipelines on top of İzmir municipal services.

## 1. Choose the Right Namespace

| Mode / Domain | Namespace | Key Methods |
| --- | --- | --- |
| Bus (ESHOT) | `api.eshot` | `getHatlar()`, `getDuraklar()`, `getHareketSaatleri()`, `getHatGuzergahlari()`, `getYakinDurakList(enlem, boylam)`, `getDuragaYaklasanOtobusList(durakId)`, `getHatOtobusKonumlari(hatId)` |
| Rail | `api.metro`, `api.tramvay`, `api.izban` | `getIstasyonList()`, `getSeferSaatleri()`, `getTarife(...)`, `getHareketSaatleri(...)` |
| Ferry | `api.vapur` | `getIskeleList()`, `getDetayList()`, `getVapurSaatleri(...)` |
| Bike Share | `api.bisim` | `getIstasyonList()` |
| Parking & Traffic | `api.otopark`, `api.izum`, `api.trafik` | `otopark.getList()`, `izum.getOtoparklar()`, `izum.getAnaArterHizVeSure()`, `trafik.getKameraList()` |
| Transit Card | `api.izmirimkart` | Card balance and loading point endpoints |

## 2. Nearby Stop and Live Bus Queries

```typescript
import { IzmirAPI } from "izmir-open-data-js";

const api = new IzmirAPI({ timeoutMs: 8000, retry: true });

// Nearest ESHOT stops to Konak Square (latitude, longitude)
const nearby = await api.eshot.getYakinDurakList(38.4192, 27.1287);

// Approaching buses for the closest stop
if (nearby.length > 0) {
    const approaching = await api.eshot.getDuragaYaklasanOtobusList(Number(nearby[0].durakId));
    console.log(approaching);
}
```

## 3. Stream Large ESHOT CSV Datasets Without High Memory Usage

`eshot.getHareketSaatleri()` (100,000+ rows) and `eshot.getHatGuzergahlari()` (560,000+ rows) download full CSV files. Prefer `streamCSVRows` when processing subsets or piping records:

```typescript
import { IzmirClient, streamCSVRows } from "izmir-open-data-js";

const client = new IzmirClient({ timeoutMs: 30_000 });
const url = "https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-duraklari.csv";

for await (const stop of streamCSVRows(client, url, { maxRows: 500 })) {
    console.log(stop.DURAK_ID, stop.DURAK_ADI);
}
```

## 4. Known Upstream Boundary

- `eshot.scrapEshotSiraliDurakListesi(hatNo, yon, requestOptions?)` scrapes HTML from `eshot.gov.tr` via `client.fetchRaw`. It respects custom `fetch`, `timeoutMs`, and `AbortSignal` (rethrows `AbortError` on explicit cancellation), and returns `[]` on upstream HTTP/HTML failures.
