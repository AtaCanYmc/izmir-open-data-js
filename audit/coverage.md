# İzmir Open Data CKAN coverage audit

- Catalog retrieval: 2026-12-21T01:48:24Z (`package_list`, paginated `package_search` rows=100, `package_show` for every slug).
- Live resource probes: started 2026-12-21T01:50:45Z; follow-up probes completed before report generation.
- Repository revision: `95e39eb` (`origin/main`, package 2.5.0). `src/` at the audited checkout is identical to this revision.
- `package_list`: **262** packages. `package_show`: **249** `dataset` + **13** `showcase`. `package_search` count: 249 (showcases are not indexed by search).
- Resources: **632** across 249 datasets. Datastore-active: **401**; every one answered `datastore_search?limit=0` successfully.
- Formats as published: CSV 263, XLSX 158, API 136, PDF 54, GEOJSON 5, HTML 5, ZIP 5, XLS 4, JSON 2.

## Results for 249 datasets

| Classification | Datasets |
| --- | ---: |
| Dedicated SDK method | 71 |
| Supported through generic CKAN client | 149 |
| Accessible through generic CSV/resource download only | 28 |
| Not currently supported | 0 |
| Ambiguous / requires manual verification | 1 |
| Total | 249 |

13 showcase packages (external apps and articles) have zero resources. Their catalog metadata is available through `api.ckan.getPackage(id)`; they are listed at the end and excluded from the counts above.

Resource-level results (632 resources):

| Resource classification | Resources |
| --- | ---: |
| Dedicated SDK method | 132 |
| Supported through generic CKAN client | 379 |
| Accessible through generic CSV/resource download only | 119 |
| Not currently supported | 1 |
| Ambiguous / requires manual verification | 1 |

Access mode of resources: `ckan-datastore` 379, `dedicated` 132, `raw-bytes` 69, `parsed` 50, `none` 2. `parsed` means `getCSV` or `get` returns parsed rows or JSON; `raw-bytes` means only `fetchRaw` applies (PDF, XLSX/XLS not in Datastore, ZIP, HTML); GeoJSON and JSON files on acikveri.bizizmir.com count as parsed through `get` with a `baseUrl` override.

## Method

### Evidence sources

1. **Executed SDK code paths.** Every method on every `IzmirAPI` namespace (35 namespaces, 173 methods) was called with a recording `fetch` injected through `IzmirClientOptions.fetch`. No network was used. Enum and date parameters were exercised with real values (`tramvay.getDurakMesafeleri` with all four `TramvayHatTipi` values; date methods with a `Date`). The recorded request URLs are in [evidence/sdk_calls.json](evidence/sdk_calls.json). Script: [evidence/record.mjs](evidence/record.mjs).
2. **Static source scan.** Every URL and UUID literal in `src/**/*.ts` was compared with the recorded URLs. Only JSDoc `Kaynak:` links and the `cigili` map entry were outside the first run; the `cigili` entry was then exercised. JSDoc links are not counted as implementation evidence.
3. **Live checks.** `datastore_search?limit=0` for every Datastore-active resource; a ranged GET with content sniffing for every other resource; concrete-parameter requests for templated APIs; a GET for each non-parameterized URL the SDK requests ([evidence/](evidence/)).

### Matching rules

- **Dedicated SDK method:** a recorded SDK request URL contains the resource UUID, or equals the resource URL after normalization (scheme, `www.`, query string and trailing slash removed; case-insensitive). Catalog path templates such as `{yyyy-MM-dd}` match SDK path parameters segment by segment. Name similarity alone never produces this result.
- **Supported through generic CKAN client:** the resource is Datastore-active and `datastore_search` answered. Interfaces: `api.ckan.searchDatastore`, `api.ckan.query()`, `api.ckan.dumpDatastore`, `paginateDatastore`, `streamDatastoreNDJSON`, CLI `datastore`/`stats`, MCP `query_datastore`/`summarize_datastore` ([src/endpoints/ckan.ts](../src/endpoints/ckan.ts), [src/common/utils/pagination.ts](../src/common/utils/pagination.ts)).
- **Accessible through generic CSV/resource download only:** the resource URL answered (directly or with concrete template parameters) and is not Datastore-active. Parsed access: `IzmirClient.getCSV(url, delimiter)` / `streamCSVRows` for CSV on any host ([src/client.ts:488](../src/client.ts)); `IzmirClient.get(path)` for JSON under `https://openapi.izmir.bel.tr/api/` (CLI `izmir-cli get` for `ibb/*`); `new IzmirClient({ baseUrl }).get(path)` for JSON on other hosts. Raw access: the public `IzmirClient.fetchRaw(url)` returns the `Response` for any URL ([src/client.ts:223](../src/client.ts)). `getCSV`, `fetchRaw` and `get` are SDK-only: they are not exposed by MCP (`client` is a blocked property in `src/mcp/index.ts:12`) and are not documented in `docs/`.
- **Not currently supported:** no published resource is reachable through any interface above.
- **Ambiguous / requires manual verification:** the only candidate resources timed out or could not be confirmed with valid parameters.
- A dataset takes the best result among its resources, in the order listed. Every package also has metadata access through `api.ckan.getPackage` (CLI `inspect`, MCP `inspect_dataset`); metadata alone does not count as data access.

## Findings that need attention

Follow-up in the same change: `izsu.getBarajSuDurumu`, `getBarajTesisleri`, `getSuKaliteRaporu`, `getSuKaliteRaporuGruplu` and `getAskidaFaturaListesi` call the current `acikveriwapi.izmir.bel.tr` routes through the new `IzmirClient.getOpenData`. The failing methods below are marked `@deprecated`. The counts in this report describe revision `95e39eb`, before that change.

### SDK methods whose upstream source fails

These methods request URLs that returned an error during the audit. None of these URLs is published as a resource in the current catalog.

| Method | Request URL | Live result | Catalog status |
| --- | --- | --- | --- |
| `spor.getHipodromList` | https://openapi.izmir.bel.tr/api/ibb/cbs/hipodrom | HTTP 404 | No current catalog resource. |
| `spor.getSporSalonlariList` | https://openapi.izmir.bel.tr/api/ibb/cbs/sporsalonlari | HTTP 404 | No current catalog resource. |
| `spor.getStadyumlarList` | https://openapi.izmir.bel.tr/api/ibb/cbs/stadyumlar | HTTP 404 | No current catalog resource. |
| `izsu.getArizaKaynakliKesintiList` | https://openapi.izmir.bel.tr/api/izsu/arizakaynaklisukesintileri | HTTP 500 | No current catalog dataset found. |
| `izsu.getBarajDolulukOranlari` | https://openapi.izmir.bel.tr/api/izsu/barajdurum | HTTP 410 | Catalog moved to acikveriwapi `DamWaterStatus` and an active Datastore CSV. |
| `izsu.getBarajSuKaliteRaporlari` | https://openapi.izmir.bel.tr/api/izsu/barajsukaliteraporlari | HTTP 410 | Catalog moved to acikveriwapi `WaterQualityAnalysisReport`. |
| `izsu.getBarajVeKuyuList` | https://openapi.izmir.bel.tr/api/izsu/barajvekuyular | HTTP 410 | Catalog moved to acikveriwapi `DamWellFacility`. |
| `izsu.getHaftalikSuAnalizi` | https://openapi.izmir.bel.tr/api/izsu/haftaliksuanalizleri | HTTP 410 | Catalog moved to acikveriwapi `WaterQualityAnalysisReport/WithTypeList`. |
| `bisim.getIstasyonList` | https://openapi.izmir.bel.tr/api/izulas/bisim/istasyonlar | HTTP 503 | No BİSİM station dataset in the current catalog. |
| `tramvay.getSeferList` | https://openapi.izmir.bel.tr/api/tramvay/sefer | HTTP 404 | Catalog lists `tramvay/seferler/{seferId}` (matched to `getSeferSiklikList`). |

### Catalog resources reached through a different route than published

- **Askıdan Alınan Fatura Listesi:** the published URL `AcikVeriIzsu/askidan-alinan-fatura-listesi` returns HTTP 404. The publisher's İZSU OpenAPI document (`https://acikveriwapi.izmir.bel.tr/openapi/izsu.json`) lists `GET /AcikVeriIzsu/askida-fatura-listesi` (summary "Askıda Fatura"), which returned HTTP 200 with `@odata.count` 22483 and fields `faturaAdet`, `ilce`, `mahalle`. Classified as generic access through `new IzmirClient({ baseUrl: "https://acikveriwapi.izmir.bel.tr/" }).get("AcikVeriIzsu/askida-fatura-listesi")`; the catalog link itself is broken.
- **İzmir Deprem Senaryosu ve Deprem Master Planı:** the published `http://` URL timed out twice; the `https://` URL returned HTTP 200 HTML.
- **Afet ve Acil Durum Toplanma Alanları:** the PDF resource `https://www.bizizmir.com/assets/ACIL_DURUM_KITAPCIK.pdf` returns HTTP 404. The dataset remains dedicated through its API resource.
- **Tarımsal Destekler:** one resource labeled CSV serves an XLSX file (content type `application/vnd.openxmlformats…`, ZIP signature).
- **Otopark Doluluk ve Lokasyon Bilgileri:** the resource probe timed out at 45 s and a 90 s retry also timed out; the same URL requested by `otopark.getList` / `izum.getOtoparklar` later returned HTTP 200. The endpoint is intermittent.

### Related SDK methods not counted as dedicated

These datasets have an SDK method for the same subject, but the method requests a URL that the dataset does not publish. They are classified by their published resources. Equivalence of the payloads was not verified.

| Dataset | Classification | Related method and its request URL |
| --- | --- | --- |
| Baraj Su Kalite Raporları (`baraj-su-kalite-raporlari`) | Accessible through generic CSV/resource download only | izsu.getBarajSuKaliteRaporlari -> https://openapi.izmir.bel.tr/api/izsu/barajsukaliteraporlari [HTTP 410] |
| Baraj Listesi (`baraj-ve-kuyular`) | Accessible through generic CSV/resource download only | izsu.getBarajVeKuyuList -> https://openapi.izmir.bel.tr/api/izsu/barajvekuyular [HTTP 410] |
| Barajların Doluluk Oranları (`barajlarin-doluluk-oranlari`) | Supported through generic CKAN client | izsu.getBarajDolulukOranlari -> https://openapi.izmir.bel.tr/api/izsu/barajdurum [HTTP 410] |
| Durağa Yaklaşan Otobüsler (`duraga-yaklasan-otobusler`) | Accessible through generic CSV/resource download only | eshot.getDuragaYaklasanOtobusList -> https://openapi.izmir.bel.tr/api/iztek/duragayaklasanotobusler/{durakId} (HTTP 200 for 41154) |
| Otobüs Durakları (`eshot-otobus-duraklari`) | Accessible through generic CSV/resource download only | eshot.getDuraklar -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-duraklari.csv [HTTP 206] |
| Otobüs Hatları (`eshot-otobus-hat-listesi`) | Accessible through generic CSV/resource download only | eshot.getHatlar -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hatlari.csv [HTTP 206] |
| Haftalık Su Analiz Sonuçları (`haftalik-analiz-sonuclari`) | Accessible through generic CSV/resource download only | izsu.getHaftalikSuAnalizi -> https://openapi.izmir.bel.tr/api/izsu/haftaliksuanalizleri [HTTP 410] |
| Kültür Sanat Etkinlikleri (`kultur-sanat-etkinlikleri`) | Supported through generic CKAN client | etkinlikler.getList; etkinlikler.getEtkinlikById -> https://openapi.izmir.bel.tr/api/ibb/kultursanat/etkinlikler [HTTP 200] |
| Otobüs Hareket Saatleri (`otobus-hareket-saatleri`) | Accessible through generic CSV/resource download only | eshot.getHareketSaatleri -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hareketsaatleri.csv [HTTP 206] |
| Su Üretiminin Aylara ve Kaynaklara Göre Dağılımı (`su-uretiminin-aylara-ve-kaynaklara-gore-dagilimi`) | Supported through generic CKAN client | izsu.getSuUretimiDagilimi -> https://openapi.izmir.bel.tr/api/izsu/suuretiminindagilimi/{yil} (HTTP 200 for 2024; catalog lists the route without {yil}) |
| Turuncu Çember Sertifikası Alan İşletmeler Listesi (`turuncu-cember-sertifikasi-alan-isletmeler-listesi`) | Supported through generic CKAN client | turuncucember.getIsletmeler; turuncucember.getIsletme; turuncucember.getSayilar -> https://openapi.izmir.bel.tr/api/ibb/turuncucember/isletmeler [HTTP 200] |

### SDK methods with no catalog counterpart

`kamu.getMaskematikNoktalariList` (HTTP 200), `iztek.getAskidaIzmirimKartIstatistik` (HTTP 200), `iklim.getGununHavaKalitesi` (HTTP 200; same service family as the dedicated `hava-kalitesi-olcum-degerleri` resource), and `eshot.scrapEshotSiraliDurakListesi` (scrapes `www.eshot.gov.tr`, not probed) request URLs that no catalog resource lists. The failing methods in the first table also belong here.

## All datasets

Resource-level detail for every row is in [resources.csv](resources.csv); dataset rows are in [coverage.csv](coverage.csv).

### Dedicated SDK method (71)

#### Afet ve Acil Durum Toplanma Alanları

`afet-ve-acil-durum-toplanma-alanlari` · package `9f3aac1a-ac71-40e7-ad4b-1566f6d2fb72` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 4 resources · API;CSV;PDF;XLSX

Dedicated: afetler.getAcilDurumToplanmaAlanlari (src/endpoints/afetler.ts:13) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `87d2161e-0e62-422a-8bac-99551c75842f` | PDF | no | Not currently supported (-) | HTTP 404 |
| `a6352e08-450d-4225-8a6a-33199d0c74ca` | API | no | Dedicated SDK method (dedicated) | afetler.getAcilDurumToplanmaAlanlari (src/endpoints/afetler.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/afetaciltoplanmaalani matches resource URL; live: afetler.getAcilDurumToplanmaAlanlari: HTTP 200 |
| `d03ecaae-40b5-41db-9e47-cbd0ac0e1237` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2383, fields=11 |
| `e626876b-f121-4101-90c2-b6db03b13d6b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2383, fields=11 |

#### Akıllı Tuvaletler

`akilli-tuvaletler` · package `8e661626-5fcf-4759-9840-fb9ddb18256e` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

Dedicated: tuvalet.dumpAkilliTuvaletler (src/endpoints/tuvalet.ts:75); tuvalet.getAkilliTuvaletler (src/endpoints/tuvalet.ts:45) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d87de3c1-9bc0-4a8c-842a-90cd2a30d03a` | CSV | yes | Dedicated SDK method (dedicated) | tuvalet.dumpAkilliTuvaletler (src/endpoints/tuvalet.ts:75); tuvalet.getAkilliTuvaletler (src/endpoints/tuvalet.ts:45); resource UUID d87de3c1-9bc0-4a8c-842a-90cd2a30d03a in request URL; live: tuvalet.dumpAkilliTuvaletler: HTTP 200 |

#### Ana Arterler Günlük Hız ve Süre Verileri

`ana-arterler-gunluk-hiz-ve-sure-verileri` · package `d1d8be3e-d83c-4f79-9fd1-46652a5b418c` · Ulaşım Dairesi Başkanlığı · 1 resources · XLSX

Dedicated: izum.dumpAnaArterHizVeSure (src/endpoints/izum.ts:115); izum.getAnaArterHizVeSure (src/endpoints/izum.ts:50); trafik.getAnaArterHizVeSure (src/endpoints/trafik.ts:36) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a3bd880f-dfc6-4f65-bbfd-5fcc998268c3` | XLSX | yes | Dedicated SDK method (dedicated) | izum.dumpAnaArterHizVeSure (src/endpoints/izum.ts:115); izum.getAnaArterHizVeSure (src/endpoints/izum.ts:50); trafik.getAnaArterHizVeSure (src/endpoints/trafik.ts:36); resource UUID a3bd880f-dfc6-4f65-bbfd-5fcc998268c3 in request URL; live: izum.dumpAnaArterHizVeSure: HTTP 200 |

#### Antik Kent Konum Verisi

`antik-kent-konum-verisi` · package `84b767f1-0706-4955-bf5c-aee1f5632bbd` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getAntikKentlerList (src/endpoints/tarihi.ts:13) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `531e4032-6d4b-47c4-ac04-f365ee671302` | API | no | Dedicated SDK method (dedicated) | tarihi.getAntikKentlerList (src/endpoints/tarihi.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/antikkentler matches resource URL; live: tarihi.getAntikKentlerList: HTTP 200 |

#### Antik Kent Yapıları Konum Verisi

`antik-kent-yapilari` · package `8a454d34-1d7f-4a39-b91b-80614734da93` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getAntikKentYapilariList (src/endpoints/tarihi.ts:21) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9167f7f0-9eef-4c0e-a758-3c329d611148` | API | no | Dedicated SDK method (dedicated) | tarihi.getAntikKentYapilariList (src/endpoints/tarihi.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/antikkentyapilari matches resource URL; live: tarihi.getAntikKentYapilariList: HTTP 200 |

#### Araç Muayene İstasyonları

`arac-muayene-istasyonlari` · package `9c074fff-7782-4f94-aa55-594edc925910` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: tren.getAracMuayeneIstasyonlariList (src/endpoints/tren.ts:37) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0130ae60-4d46-4535-abc9-e88da36c9d83` | API | no | Dedicated SDK method (dedicated) | tren.getAracMuayeneIstasyonlariList (src/endpoints/tren.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/aracmuayeneistasyonlari matches resource URL; live: tren.getAracMuayeneIstasyonlariList: HTTP 200 |
| `7b57b635-bfa7-4e6e-856c-afcb96cea251` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11, fields=11 |
| `e1ba131f-73d9-4928-b391-3e5b85a147a5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11, fields=11 |

#### Metro, İzban, Vapur, Havaalanı ve Otogar Bağlantılı Otobüs Hatları

`baglanti-noktalarindan-gecen-otobus-hat-listesi` · package `21e6c772-f636-4274-8ee6-508432b4d42f` · ESHOT · 1 resources · CSV

Dedicated: eshot.getBaglantiHatlari (src/endpoints/eshot.ts:233) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `81138188-9e50-476d-a1d0-d069e3ec3878` | CSV | yes | Dedicated SDK method (dedicated) | eshot.getBaglantiHatlari (src/endpoints/eshot.ts:233); request URL https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-baglantili-hatlar.csv matches resource URL; live: eshot.getBaglantiHatlari: HTTP 206 |

#### Balık Hal Fiyatları

`balik-hal-fiyatlari` · package `96a32452-2b91-4120-b9c7-395e0dd0e4b5` · Tarımsal Hizmetler Dairesi Başkanlığı · 20 resources · API;CSV

Dedicated: pazarlar.getBalikHalFiyatlari (src/endpoints/pazarlar.ts:42) (resource coverage 1/20)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `022e9a4d-b184-495f-8dc2-734fb07e350c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23604, fields=8 |
| `14a87034-353c-43f2-b6db-9b0135a771b1` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24270, fields=8 |
| `1cb5555d-6dbb-4b95-88cc-72af90957748` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22706, fields=8 |
| `27832153-b03c-4008-9eb0-e33fa6165de8` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=506, fields=8 |
| `2b65a199-4cdb-4bde-b342-2fb56a402139` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2136, fields=8 |
| `587478c8-584c-4d14-8de3-840130817960` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12528, fields=8 |
| `5a78ae35-a085-4c57-adb1-f6a07b8d7264` | API | no | Dedicated SDK method (dedicated) | pazarlar.getBalikHalFiyatlari (src/endpoints/pazarlar.ts:42); request URL https://openapi.izmir.bel.tr/api/ibb/halfiyatlari/balik/2026-12-20 matches resource URL |
| `68d4c4a9-9db0-4c8a-b964-ef151c91daff` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24251, fields=8 |
| `723ffd91-29dd-4647-a881-562d4fc7cb24` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23049, fields=8 |
| `7556bbc6-5954-41e8-807d-1083e37b9d1b` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `7d69ce36-7327-46d8-987b-7e41326d0024` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=15995, fields=8 |
| `8cda8838-4f90-46ac-b9e7-182d90212a75` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23109, fields=8 |
| `8ef70d0f-cc2d-4df4-872e-b3297da44d0b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22670, fields=8 |
| `b58006b0-f099-457d-ac09-1b0504d95079` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=21733, fields=8 |
| `d8a607e9-8e6b-40fe-b161-dd4d2d36d713` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22921, fields=8 |
| `d967fa8f-e6b7-4d20-bf5c-2ce3b1ed19f3` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23722, fields=8 |
| `e92efbc2-09fc-4e35-84a3-9d75735c7096` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24125, fields=8 |
| `f7f664c3-8589-482b-a21a-36b2b62e0055` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=21507, fields=8 |
| `fc85a6e6-9061-489b-9508-e41b7f6fc67d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22421, fields=8 |
| `fe1841f6-3da5-4b18-aa23-3079e211f755` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22495, fields=8 |

#### Çevre İlçe Merkezlerinin Güncel Analiz Sonuçları

`cevre-ilce-merkezlerinin-analiz-sonuclari` · package `831c5eea-cf3f-4ec7-a2b2-cd9ea1ce06b3` · İZSU · 1 resources · API

Dedicated: izsu.getCevreIlceSuAnalizi (src/endpoints/izsu.ts:198) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3223fc46-5a31-4fd7-9aa0-f8fa186d9a30` | API | no | Dedicated SDK method (dedicated) | izsu.getCevreIlceSuAnalizi (src/endpoints/izsu.ts:198); request URL https://openapi.izmir.bel.tr/api/izsu/cevreilcesuanalizleri matches resource URL; live: izsu.getCevreIlceSuAnalizi: HTTP 200 |

#### Çocuk ve Gençlik Merkezleri Konum Verisi

`cocuk-ve-genclik-merkezleri-konum-verisi` · package `674d72aa-4176-4303-aec2-894a18f09390` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: sosyal.getCocukGenclikMerkezleriList (src/endpoints/sosyal.ts:21) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `ff03f775-a427-4294-a85d-016d5ae9acd3` | API | no | Dedicated SDK method (dedicated) | sosyal.getCocukGenclikMerkezleriList (src/endpoints/sosyal.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/cocukvegenclikmerkezleri matches resource URL; live: sosyal.getCocukGenclikMerkezleriList: HTTP 200 |

#### Coğrafi Yer Şekilleri

`cografi-yer-sekilleri` · package `da53b295-d82d-43af-b251-bd37969ad99a` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 7 resources · API

Dedicated: cografi.getAdaYarimadaList (src/endpoints/cografi.ts:13); cografi.getBurunlarList (src/endpoints/cografi.ts:21); cografi.getDagTepeList (src/endpoints/cografi.ts:29); cografi.getGollerList (src/endpoints/cografi.ts:37); cografi.getKorfezKoylarList (src/endpoints/cografi.ts:45); cografi.getNehirCaylarList (src/endpoints/cografi.ts:53); cografi.getOrmanlarList (src/endpoints/cografi.ts:61) (resource coverage 7/7)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `14a46902-1a1e-4742-b9a9-a0dc2b3b6c03` | API | no | Dedicated SDK method (dedicated) | cografi.getDagTepeList (src/endpoints/cografi.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/dagtepe matches resource URL; live: cografi.getDagTepeList: HTTP 200 |
| `43510ce4-1271-4b55-9b67-551d6b0dabf2` | API | no | Dedicated SDK method (dedicated) | cografi.getKorfezKoylarList (src/endpoints/cografi.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/korfezvekoylar matches resource URL; live: cografi.getKorfezKoylarList: HTTP 200 |
| `4c4e3aa5-2698-4d5e-aef4-5dc1ecb625a6` | API | no | Dedicated SDK method (dedicated) | cografi.getAdaYarimadaList (src/endpoints/cografi.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/adayarimada matches resource URL; live: cografi.getAdaYarimadaList: HTTP 200 |
| `a3213f80-5c67-4e62-9629-8ba7f3cfbb58` | API | no | Dedicated SDK method (dedicated) | cografi.getGollerList (src/endpoints/cografi.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/goller matches resource URL; live: cografi.getGollerList: HTTP 200 |
| `b6afd1ea-711d-42fe-b37d-1e32b34c72cb` | API | no | Dedicated SDK method (dedicated) | cografi.getOrmanlarList (src/endpoints/cografi.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ormanlar matches resource URL; live: cografi.getOrmanlarList: HTTP 200 |
| `e58e14fb-30d5-4a78-91a0-5574c98e04eb` | API | no | Dedicated SDK method (dedicated) | cografi.getBurunlarList (src/endpoints/cografi.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/burunlar matches resource URL; live: cografi.getBurunlarList: HTTP 200 |
| `f7e9cfb5-b4ad-4f05-8268-32d138abbf8f` | API | no | Dedicated SDK method (dedicated) | cografi.getNehirCaylarList (src/endpoints/cografi.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/nehirvecaylar matches resource URL; live: cografi.getNehirCaylarList: HTTP 200 |

#### Eğitim Kurumları

`egitim-kurumlari` · package `2e2fc718-86ea-4aee-873a-9738c40d5f1d` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 11 resources · API

Dedicated: egitim.getAnaokullarList (src/endpoints/egitim.ts:21); egitim.getEngelliOkullariList (src/endpoints/egitim.ts:13); egitim.getEtutMerkezleriList (src/endpoints/egitim.ts:29); egitim.getHalkEgitimList (src/endpoints/egitim.ts:37); egitim.getIlkokullarList (src/endpoints/egitim.ts:45); egitim.getKolejlerList (src/endpoints/egitim.ts:53); egitim.getLiselerList (src/endpoints/egitim.ts:61); egitim.getMeslekLiseleriList (src/endpoints/egitim.ts:69); egitim.getOrtaokullarList (src/endpoints/egitim.ts:77); egitim.getSanatOkullariList (src/endpoints/egitim.ts:85); egitim.getUniversitelerList (src/endpoints/egitim.ts:93) (resource coverage 11/11)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `00cb1495-1fb4-44b4-ae11-c453b021e174` | API | no | Dedicated SDK method (dedicated) | egitim.getKolejlerList (src/endpoints/egitim.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kolejler matches resource URL; live: egitim.getKolejlerList: HTTP 200 |
| `126e2e65-4f87-4a20-bdb6-267a30961f08` | API | no | Dedicated SDK method (dedicated) | egitim.getSanatOkullariList (src/endpoints/egitim.ts:85); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/sanatokullari matches resource URL; live: egitim.getSanatOkullariList: HTTP 200 |
| `253fe7f9-267e-4973-9369-d0db7e39714a` | API | no | Dedicated SDK method (dedicated) | egitim.getUniversitelerList (src/endpoints/egitim.ts:93); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/universiteler matches resource URL; live: egitim.getUniversitelerList: HTTP 200 |
| `52898f21-2867-40a4-b202-edfcf9ee9da3` | API | no | Dedicated SDK method (dedicated) | egitim.getIlkokullarList (src/endpoints/egitim.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ilkokullar matches resource URL; live: egitim.getIlkokullarList: HTTP 200 |
| `59a8fbc4-c7c2-4fa3-840e-8fc026b07a11` | API | no | Dedicated SDK method (dedicated) | egitim.getLiselerList (src/endpoints/egitim.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/liseler matches resource URL; live: egitim.getLiselerList: HTTP 200 |
| `64233e66-4106-4b26-b8e1-48671fe9533e` | API | no | Dedicated SDK method (dedicated) | egitim.getEngelliOkullariList (src/endpoints/egitim.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/engelliokullari matches resource URL; live: egitim.getEngelliOkullariList: HTTP 200 |
| `7294cede-5214-4389-af8c-c4db5ceb3e59` | API | no | Dedicated SDK method (dedicated) | egitim.getOrtaokullarList (src/endpoints/egitim.ts:77); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ortaokullar matches resource URL; live: egitim.getOrtaokullarList: HTTP 200 |
| `83e65567-0bc5-43c3-a797-38dc504d7c64` | API | no | Dedicated SDK method (dedicated) | egitim.getEtutMerkezleriList (src/endpoints/egitim.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/etutmerkezleri matches resource URL; live: egitim.getEtutMerkezleriList: HTTP 200 |
| `c2fa327b-3400-4088-a9c3-81908933deae` | API | no | Dedicated SDK method (dedicated) | egitim.getMeslekLiseleriList (src/endpoints/egitim.ts:69); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/meslekliseleri matches resource URL; live: egitim.getMeslekLiseleriList: HTTP 200 |
| `d9795ce1-a84d-4198-b1bf-6065174debfe` | API | no | Dedicated SDK method (dedicated) | egitim.getAnaokullarList (src/endpoints/egitim.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/anaokullari matches resource URL; live: egitim.getAnaokullarList: HTTP 200 |
| `f2c17c89-4445-4edc-bd3d-847dd5c27aaa` | API | no | Dedicated SDK method (dedicated) | egitim.getHalkEgitimList (src/endpoints/egitim.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/halkegitim matches resource URL; live: egitim.getHalkEgitimList: HTTP 200 |

#### Fuarlar Konum  Verisi

`fuarlar-konum-verisi` · package `7da45d43-16b3-47eb-9ab6-b020ab9d08f1` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: plaj.getFuarList (src/endpoints/plaj.ts:37) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `52b3b2e1-fa12-4d04-b813-50c40422dae6` | API | no | Dedicated SDK method (dedicated) | plaj.getFuarList (src/endpoints/plaj.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/fuar matches resource URL; live: plaj.getFuarList: HTTP 200 |

#### Günlük Su Üretimi

`gunluk-su-uretimi` · package `0954a8b3-ee8e-4eef-b91a-eefe932f6245` · İZSU · 2 resources · API;CSV

Dedicated: izsu.getGunlukSuUretimi (src/endpoints/izsu.ts:171) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0eca9087-41de-4beb-93a2-d7129faede40` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=5 |
| `3478be7c-349c-42d9-8079-d386bca45d3f` | API | no | Dedicated SDK method (dedicated) | izsu.getGunlukSuUretimi (src/endpoints/izsu.ts:171); request URL https://openapi.izmir.bel.tr/api/izsu/gunluksuuretimi matches resource URL; live: izsu.getGunlukSuUretimi: HTTP 200 |

#### Hamamlar Konum Verisi

`hamamlar-konum-verisi` · package `152a73a9-8afd-4fc2-bf90-0a8fb87fa6b5` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: plaj.getHamamlarList (src/endpoints/plaj.ts:21) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7ee37e7c-8f7f-4c70-a537-0eedd90ae1b4` | API | no | Dedicated SDK method (dedicated) | plaj.getHamamlarList (src/endpoints/plaj.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/hamamlar matches resource URL; live: plaj.getHamamlarList: HTTP 200 |

#### Hatta Ait Otobüslerin Anlık Konum Bilgileri

`hatta-ait-otobuslerin-anlik-konum-bilgileri` · package `ce585638-a074-4b96-93e6-c47cb3658398` · ESHOT · 1 resources · API

Dedicated: eshot.getHatOtobusKonumlari (src/endpoints/eshot.ts:279) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `415c42c7-6db7-4336-a3aa-eb5a30a32146` | API | no | Dedicated SDK method (dedicated) | eshot.getHatOtobusKonumlari (src/endpoints/eshot.ts:279); request URL https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/ARG0 matches resource URL |

#### Hattın Durağa Yaklaşan Otobüsleri

`hattin-duraga-yaklasan-otobusleri` · package `2025ccd6-e7da-4a35-a391-8d1492c331c9` · ESHOT · 1 resources · API

Dedicated: eshot.getHattinYaklasanOtobusleri (src/endpoints/eshot.ts:269) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `bf197dda-636e-4c3b-a392-98eba72dd2af` | API | no | Dedicated SDK method (dedicated) | eshot.getHattinYaklasanOtobusleri (src/endpoints/eshot.ts:269); request URL https://openapi.izmir.bel.tr/api/iztek/hattinyaklasanotobusleri/ARG0/ARG1 matches resource URL |

#### Hava Kalitesi Ölçüm Değerleri

`hava-kalitesi-olcum-degerleri` · package `9e4105fa-858f-4435-ae1f-fedca6be07dc` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 4 resources · API;CSV

Dedicated: iklim.getGunlukHavaKalitesiOlcumleri (src/endpoints/iklim.ts:45) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5bf29b2d-06ca-4fa1-95a9-5fdd3bd81ffb` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=46452, fields=7 |
| `6504d871-441f-4402-9279-975fe87fe5dc` | API | no | Dedicated SDK method (dedicated) | iklim.getGunlukHavaKalitesiOlcumleri (src/endpoints/iklim.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cevre/havadegerleri/2026-12-20 matches resource URL |
| `76e68790-d650-4928-9d33-a01eb6525d83` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=74285, fields=7 |
| `fd7dbd83-9142-476e-9c07-0347b97c6271` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=95340, fields=7 |

#### Hava Kalitesi Ölçüm İstasyonları Konum Verisi

`hava-kalitesi-olcum-istasyonlari-konum-verisi` · package `3712094a-ded4-40cf-ac94-2102eeb73cbc` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 1 resources · CSV

Dedicated: iklim.getHavaKalitesiIstasyonlari (src/endpoints/iklim.ts:54) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7b0edbda-350a-4240-b2c5-a4deb1b4bdfc` | CSV | no | Dedicated SDK method (dedicated) | iklim.getHavaKalitesiIstasyonlari (src/endpoints/iklim.ts:54); resource UUID 7b0edbda-350a-4240-b2c5-a4deb1b4bdfc in request URL; live: iklim.getHavaKalitesiIstasyonlari: HTTP 200 |

#### Havaalanları (İç ve Dış Hat)

`havaalanlari` · package `85f55730-0371-4389-a43a-383b55fd32a7` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tren.getHavaalaniList (src/endpoints/tren.ts:21) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `59e60154-9b1c-4bfb-9626-2cc96f12e095` | API | no | Dedicated SDK method (dedicated) | tren.getHavaalaniList (src/endpoints/tren.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/havaalani matches resource URL; live: tren.getHavaalaniList: HTTP 200 |

#### Işıklı Şehir Yönlendirme Panoları

`isikli-sehir-yonlendirme-panolari` · package `79742f01-18dc-451e-bfdf-c82cc2bb3cc0` · Ulaşım Dairesi Başkanlığı · 2 resources · CSV;XLSX

Dedicated: izum.getVmsPanolari (src/endpoints/izum.ts:66); trafik.getIsikliYonlendirmePanolari (src/endpoints/trafik.ts:51) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `418cb635-7f6b-4718-8143-8e26865634b0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=167, fields=5 |
| `c1bcea54-bdf6-417f-b807-6d695afed56f` | XLSX | yes | Dedicated SDK method (dedicated) | izum.getVmsPanolari (src/endpoints/izum.ts:66); trafik.getIsikliYonlendirmePanolari (src/endpoints/trafik.ts:51); resource UUID c1bcea54-bdf6-417f-b807-6d695afed56f in request URL |

#### İtfaiye Acil Müdahale Sayıları

`itfaiye-acil-mudahale-sayilari` · package `aefc92b5-53b1-4013-97ba-6714886a31d0` · İtfaiye Dairesi Başkanlığı · 2 resources · CSV;XLSX

Dedicated: itfaiye.dumpAcilMudahale (src/endpoints/itfaiye.ts:81); itfaiye.getAcilMudahaleIstatistigi (src/endpoints/itfaiye.ts:52) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4b7a8da1-94ed-487f-8b7a-e13d40a5cd33` | CSV | yes | Dedicated SDK method (dedicated) | itfaiye.dumpAcilMudahale (src/endpoints/itfaiye.ts:81); itfaiye.getAcilMudahaleIstatistigi (src/endpoints/itfaiye.ts:52); resource UUID 4b7a8da1-94ed-487f-8b7a-e13d40a5cd33 in request URL; live: itfaiye.dumpAcilMudahale: HTTP 200 |
| `9bead673-1c1d-458a-b099-347e32e0c12b` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=145031, fields=9 |

#### İtfaiye Eğitim Hizmetleri

`itfaiye-egitim-hizmetleri` · package `b828ec1e-c8c8-4746-aa6d-3b960c3be7f5` · İtfaiye Dairesi Başkanlığı · 2 resources · CSV;XLSX

Dedicated: itfaiye.dumpEgitimHizmetleri (src/endpoints/itfaiye.ts:88); itfaiye.getEgitimHizmetleri (src/endpoints/itfaiye.ts:68) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `673be4f1-0f7c-4083-9616-1b14bf52bd71` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2423, fields=8 |
| `db592f6e-4694-470f-be03-64444fc0bb88` | CSV | yes | Dedicated SDK method (dedicated) | itfaiye.dumpEgitimHizmetleri (src/endpoints/itfaiye.ts:88); itfaiye.getEgitimHizmetleri (src/endpoints/itfaiye.ts:68); resource UUID db592f6e-4694-470f-be03-64444fc0bb88 in request URL; live: itfaiye.dumpEgitimHizmetleri: HTTP 200 |

#### İtfaiye Grupları

`itfaiye-gruplari` · package `39367d8b-eaf7-46cb-a507-58e2c566aa4b` · İtfaiye Dairesi Başkanlığı · 1 resources · API

Dedicated: itfaiye.getGruplar (src/endpoints/itfaiye.ts:42); kamu.getItfaiyeGruplariList (src/endpoints/kamu.ts:69) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c2962e72-cb64-45e9-8ca2-7d753dc64f8f` | API | no | Dedicated SDK method (dedicated) | itfaiye.getGruplar (src/endpoints/itfaiye.ts:42); kamu.getItfaiyeGruplariList (src/endpoints/kamu.ts:69); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/itfaiyegruplari matches resource URL; live: itfaiye.getGruplar: HTTP 200; kamu.getItfaiyeGruplariList: HTTP 200 |

#### İZBAN(Banliyö) Fiyat Tarifesi

`izban-banliyo-fiyat-tarifesi-servisi` · package `7067da5c-54cf-4c42-857d-9f9597508085` · İzmir Banliyö Taşımacılığı Sistemi Ticaret A.Ş. · 1 resources · API

Dedicated: izban.getTarife (src/endpoints/izban.ts:70) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `401e785e-2220-4e5e-9a82-2a11818d93d0` | API | no | Dedicated SDK method (dedicated) | izban.getTarife (src/endpoints/izban.ts:70); request URL https://openapi.izmir.bel.tr/api/izban/tutarhesaplama/ARG0/ARG1/ARG2/ARG2 matches resource URL |

#### İZBAN(Banliyö) Hareket Saatleri

`izban-banliyo-hareket-saatleri` · package `6c584d21-b813-43f5-a6a6-9872b754ca5e` · İzmir Banliyö Taşımacılığı Sistemi Ticaret A.Ş. · 1 resources · API

Dedicated: izban.getHareketSaatleri (src/endpoints/izban.ts:92) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `b27fa22f-4d67-407e-81b2-6e1e96baf2a0` | API | no | Dedicated SDK method (dedicated) | izban.getHareketSaatleri (src/endpoints/izban.ts:92); request URL https://openapi.izmir.bel.tr/api/izban/sefersaatleri/ARG0/ARG1 matches resource URL |

#### İZBAN (Banliyö) İstasyonları

`izban-istasyonlari` · package `e3854620-a776-47d4-a63c-9180fc1d4e9e` · İzmir Banliyö Taşımacılığı Sistemi Ticaret A.Ş. · 4 resources · API;CSV;GEOJSON;JSON

Dedicated: izban.getIstasyonList (src/endpoints/izban.ts:81) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0187172e-45e1-465f-bb0c-1c4f2c75eed3` | JSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; content sniff=json |
| `5d8f0495-e7ff-42cd-91bd-ff127c980bd0` | GEOJSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/octet-stream; content sniff=json |
| `5f16bc81-972c-4be3-ae8f-1c5e95834c8d` | API | no | Dedicated SDK method (dedicated) | izban.getIstasyonList (src/endpoints/izban.ts:81); request URL https://openapi.izmir.bel.tr/api/izban/istasyonlar matches resource URL; live: izban.getIstasyonList: HTTP 200 |
| `df6ec7bf-5e75-4f89-9d60-e8da7319517c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=41, fields=6 |

#### İzmir Büyükşehir Belediyesi Hizmet Noktaları

`izbb-hizmet-noktalari` · package `101cfd8c-1ec4-41e8-9791-eb9c9c4520cb` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: hizmet.getHizmetNoktaList (src/endpoints/hizmet.ts:13) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `bd105d40-b960-4795-8d66-5a06a849308a` | API | no | Dedicated SDK method (dedicated) | hizmet.getHizmetNoktaList (src/endpoints/hizmet.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/izbbhizmetnoktalari matches resource URL; live: hizmet.getHizmetNoktaList: HTTP 200 |

#### Vapur İskeleleri

`izdeniz-vapur-iskeleleri` · package `4eefe2dd-2d67-4e78-889e-61b4d6258e9f` · İZDENİZ A.Ş. · 4 resources · API;CSV;XLS

Dedicated: vapur.getIskeleList (src/endpoints/vapur.ts:124) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0bacfaae-6ce7-4055-a48a-adcbc37cfaf8` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12, fields=17 |
| `3d6a72b9-0053-4049-9630-f5acf64f1fbb` | API | no | Dedicated SDK method (dedicated) | vapur.getIskeleList (src/endpoints/vapur.ts:124); request URL https://openapi.izmir.bel.tr/api/izdeniz/iskeleler matches resource URL; live: vapur.getIskeleList: HTTP 200 |
| `9e4097db-40a3-434f-adb3-ddbba72a931c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=7 |
| `ca8667cb-3d73-4a7f-bbbc-3da1ad47419a` | XLS | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12, fields=17 |

#### Vapur Teknik ve Kullanım Özellikleri

`izdeniz-vapurlari` · package `87b38b23-4f73-4650-9d96-c72ad6ee73e3` · Ulaşım Dairesi Başkanlığı · 2 resources · CSV;XLS

Dedicated: vapur.getDetayList (src/endpoints/vapur.ts:134) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `646fb9ea-3e34-40b8-bbef-fa727b527960` | XLS | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=20, fields=15 |
| `e6d7425a-694c-4f39-b452-4aade132635c` | CSV | yes | Dedicated SDK method (dedicated) | vapur.getDetayList (src/endpoints/vapur.ts:134); request URL https://acikveri.bizizmir.com/dataset/87b38b23-4f73-4650-9d96-c72ad6ee73e3/resource/e6d7425a-694c-4f39-b452-4aade132635c/download/vapurdetay.csv matches resource URL; resource UUID e6d7425a-694c-4f39-b452-4aade132635c in request URL; live: vapur.getDetayList: HTTP 200 |

#### İZBAN(Banliyö) Duraklar Arası Mesafeler

`izmir-banliyo-izban-duraklar-arasi-mesafeler` · package `c40b5759-9394-41b0-a479-0e7c53e18072` · İzmir Banliyö Taşımacılığı Sistemi Ticaret A.Ş. · 1 resources · CSV

Dedicated: izban.getDurakMesafeleri (src/endpoints/izban.ts:102) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `53ff5f4b-c514-43aa-a4cd-4a12e03976e1` | CSV | yes | Dedicated SDK method (dedicated) | izban.getDurakMesafeleri (src/endpoints/izban.ts:102); request URL https://acikveri.bizizmir.com/dataset/c40b5759-9394-41b0-a479-0e7c53e18072/resource/53ff5f4b-c514-43aa-a4cd-4a12e03976e1/download/izban-duraklar-arasi-mesafe.csv matches resource URL; resource UUID 53ff5f4b-c514-43aa-a4cd-4a12e03976e1 in request URL; live: izban.getDurakMesafeleri: HTTP 200 |

#### İzmir İli Araç Sayım Verileri

`izmir-ili-arac-sayim-verileri` · package `7c914c70-d2e7-4d03-b937-8b531134588a` · Ulaşım Dairesi Başkanlığı · 1 resources · XLSX

Dedicated: izum.dumpAracSayimVerileri (src/endpoints/izum.ts:122); izum.getAracSayimVerileri (src/endpoints/izum.ts:82); trafik.getAracSayimVerileri (src/endpoints/trafik.ts:66) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `25866cc4-298a-4ee7-bfd3-719ea7f530b2` | XLSX | yes | Dedicated SDK method (dedicated) | izum.dumpAracSayimVerileri (src/endpoints/izum.ts:122); izum.getAracSayimVerileri (src/endpoints/izum.ts:82); trafik.getAracSayimVerileri (src/endpoints/trafik.ts:66); resource UUID 25866cc4-298a-4ee7-bfd3-719ea7f530b2 in request URL; live: izum.dumpAracSayimVerileri: HTTP 200 |

#### İzmir Metrosu ve İzmir Tramvayı Duraklar Arası Mesafeler

`izmir-metro-tramvay-durak-mesafeleri` · package `b43d973e-8b98-4572-a944-dc39373ab7cb` · İZMİR METRO A.Ş. · 5 resources · CSV

Dedicated: metro.getDurakMesafeleri (src/endpoints/metro.ts:62); tramvay.getDurakMesafeleri (src/endpoints/tramvay.ts:160) (resource coverage 5/5)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `32930780-fd3a-4b9d-a1b5-a299440a1d6c` | CSV | yes | Dedicated SDK method (dedicated) | tramvay.getDurakMesafeleri (src/endpoints/tramvay.ts:160); request URL https://acikveri.bizizmir.com/dataset/b43d973e-8b98-4572-a944-dc39373ab7cb/resource/32930780-fd3a-4b9d-a1b5-a299440a1d6c/download/tramvay-konak-durak-mesafeleri-sag.csv matches resource URL; resource UUID 32930780-fd3a-4b9d-a1b5-a299440a1d6c in request URL; live: tramvay.getDurakMesafeleri: HTTP 200 |
| `33480acc-873b-43e5-aa3d-2bd6d5fb2134` | CSV | yes | Dedicated SDK method (dedicated) | tramvay.getDurakMesafeleri (src/endpoints/tramvay.ts:160); request URL https://acikveri.bizizmir.com/dataset/b43d973e-8b98-4572-a944-dc39373ab7cb/resource/33480acc-873b-43e5-aa3d-2bd6d5fb2134/download/tramvay-konak-durak-mesafeleri-sol.csv matches resource URL; resource UUID 33480acc-873b-43e5-aa3d-2bd6d5fb2134 in request URL; live: tramvay.getDurakMesafeleri: HTTP 200 |
| `45d03ae3-f928-441f-bed3-e26c5edd9f42` | CSV | yes | Dedicated SDK method (dedicated) | tramvay.getDurakMesafeleri (src/endpoints/tramvay.ts:160); request URL https://acikveri.bizizmir.com/dataset/b43d973e-8b98-4572-a944-dc39373ab7cb/resource/45d03ae3-f928-441f-bed3-e26c5edd9f42/download/tramvay-karsiyaka-durak-mesafeleri.csv matches resource URL; resource UUID 45d03ae3-f928-441f-bed3-e26c5edd9f42 in request URL; live: tramvay.getDurakMesafeleri: HTTP 200 |
| `9a503344-25d5-4f34-8811-65e3108303ca` | CSV | yes | Dedicated SDK method (dedicated) | metro.getDurakMesafeleri (src/endpoints/metro.ts:62); request URL https://acikveri.bizizmir.com/dataset/b43d973e-8b98-4572-a944-dc39373ab7cb/resource/9a503344-25d5-4f34-8811-65e3108303ca/download/metro-durak-mesafeleri.csv matches resource URL; resource UUID 9a503344-25d5-4f34-8811-65e3108303ca in request URL; live: metro.getDurakMesafeleri: HTTP 200 |
| `b29426e4-39ae-4b89-8bbd-be6104161fb7` | CSV | yes | Dedicated SDK method (dedicated) | tramvay.getDurakMesafeleri (src/endpoints/tramvay.ts:160); request URL https://acikveri.bizizmir.com/dataset/b43d973e-8b98-4572-a944-dc39373ab7cb/resource/b29426e4-39ae-4b89-8bbd-be6104161fb7/download/tramvay-cigili-durak-mesafeleri.csv matches resource URL; resource UUID b29426e4-39ae-4b89-8bbd-be6104161fb7 in request URL; live: tramvay.getDurakMesafeleri: HTTP 200 |

#### Tramvay Hatları ve Bağlı İstasyonların Bilgileri

`izmir-tramvay-hatlari-ve-istasyonlari` · package `9447be73-ecc1-4715-b6be-f0cbe915aed9` · İZMİR METRO A.Ş. · 7 resources · API;CSV;GEOJSON

Dedicated: tramvay.getHatList (src/endpoints/tramvay.ts:97); tramvay.getIstasyonList (src/endpoints/tramvay.ts:118) (resource coverage 2/7)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0385dc35-9b9f-4f95-9369-5e5af4cf83ed` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24, fields=4 |
| `0ed1ecba-8d75-46b5-8cd8-cdd6e0aa91cd` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=15, fields=4 |
| `1fd616ba-24b5-48fc-8ff1-4dc8a2149c00` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=6 |
| `3bb87281-7aa2-403d-8ca9-c9a61a717316` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=4 |
| `888bde9e-e576-4394-9fae-90e5a91af648` | API | no | Dedicated SDK method (dedicated) | tramvay.getHatList (src/endpoints/tramvay.ts:97); request URL https://openapi.izmir.bel.tr/api/tramvay/hatlar matches resource URL; live: tramvay.getHatList: HTTP 200 |
| `97905570-23b5-4066-80e1-37d611d2962c` | GEOJSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/octet-stream; content sniff=json |
| `ce9ae813-c07c-4d05-b6b6-25fe86327363` | API | no | Dedicated SDK method (dedicated) | tramvay.getIstasyonList (src/endpoints/tramvay.ts:118); request URL https://openapi.izmir.bel.tr/api/tramvay/istasyonlar/ARG0 matches resource URL |

#### İzmirim Kart Dolum Noktaları

`izmirim-kart-dolum-noktalari` · package `a0bb148a-f1f0-4a68-a534-4a273573d132` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · CSV

Dedicated: izmirimkart.getDolumNoktalari (src/endpoints/izmirimkart.ts:23) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7a3efbec-fa4f-4b1e-9f9a-ac28f3608b40` | CSV | yes | Dedicated SDK method (dedicated) | izmirimkart.getDolumNoktalari (src/endpoints/izmirimkart.ts:23); request URL https://acikveri.bizizmir.com/dataset/a0bb148a-f1f0-4a68-a534-4a273573d132/resource/7a3efbec-fa4f-4b1e-9f9a-ac28f3608b40/download/izmirimkart-dolum-noktalari.csv matches resource URL; resource UUID 7a3efbec-fa4f-4b1e-9f9a-ac28f3608b40 in request URL; live: izmirimkart.getDolumNoktalari: HTTP 200 |

#### İZSU Şube ve Vezne Bilgileri

`izsu-sube-ve-vezne-bilgileri` · package `80b9b0cc-10ce-456d-8630-b2a9512b92f7` · İZSU · 6 resources · API;CSV;XLSX

Dedicated: izsu.getIzsuSubeList (src/endpoints/izsu.ts:234); izsu.getIzsuVezneList (src/endpoints/izsu.ts:243) (resource coverage 2/6)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1691b759-60b2-4f20-a74b-4e7b54426e88` | API | no | Dedicated SDK method (dedicated) | izsu.getIzsuVezneList (src/endpoints/izsu.ts:243); request URL https://openapi.izmir.bel.tr/api/izsu/vezneler matches resource URL; live: izsu.getIzsuVezneList: HTTP 200 |
| `2bd9d58d-1106-49e2-b45b-b619fb202df4` | API | no | Dedicated SDK method (dedicated) | izsu.getIzsuSubeList (src/endpoints/izsu.ts:234); request URL https://openapi.izmir.bel.tr/api/izsu/subeler matches resource URL; live: izsu.getIzsuSubeList: HTTP 200 |
| `ab24a4aa-203f-49fc-9ee6-6f08ae51ed23` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=34, fields=18 |
| `ea75864e-6179-426f-a490-3763fc1a13a5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=80, fields=15 |
| `fb9b9f66-69b3-4fb1-abcf-0c2e2ce2fc43` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=34, fields=18 |
| `fc0bc0e7-2684-48a4-970d-18bbf11ebbcd` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=80, fields=15 |

#### Ücretsiz-Kablosuz İnternet (WizmirNET) Bağlantı Noktaları

`kablosuz-internet-baglanti-noktalari` · package `f91f98bd-bbd0-4333-85d3-9de8beb4f09c` · Bilgi İşlem Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: wizmirnet.getList (src/endpoints/wizmirnet.ts:13) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `60ca8451-d6d2-419f-b533-ab92bd5955b2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=857, fields=8 |
| `982875a4-2bb6-4178-8ee2-3f07641156bb` | API | no | Dedicated SDK method (dedicated) | wizmirnet.getList (src/endpoints/wizmirnet.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/wizmirnetnoktalari matches resource URL; live: wizmirnet.getList: HTTP 200 |
| `a095c3ef-9e91-43b5-9c79-b9cc4937051e` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=857, fields=8 |

#### Kamu Kurum ve Kuruluşları

`kamu-kurum-ve-kuruluslari` · package `d6323c0a-5427-4680-ac33-3e53e4db0c06` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 16 resources · API

Dedicated: egitim.getHalkEgitimList (src/endpoints/egitim.ts:37); egitim.getMilliEgitimList (src/endpoints/egitim.ts:101); kamu.getBankalarList (src/endpoints/kamu.ts:13); kamu.getBelediyelerList (src/endpoints/kamu.ts:21); kamu.getBolgeMudurlukleriList (src/endpoints/kamu.ts:29); kamu.getDefterdarliklarList (src/endpoints/kamu.ts:37); kamu.getDerneklerList (src/endpoints/kamu.ts:45); kamu.getEvlendirmeDaireleriList (src/endpoints/kamu.ts:53); kamu.getIlIlceMudurlukleriList (src/endpoints/kamu.ts:61); kamu.getKonsolosluklarList (src/endpoints/kamu.ts:77); kamu.getMeslekOdalariList (src/endpoints/kamu.ts:85); kamu.getNoterlerList (src/endpoints/kamu.ts:93); kamu.getNufusMudurlukleriList (src/endpoints/kamu.ts:101); kamu.getPttList (src/endpoints/kamu.ts:109); kamu.getTurizmDanismaList (src/endpoints/kamu.ts:117); kamu.getVergiDaireleriList (src/endpoints/kamu.ts:125) (resource coverage 16/16)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `057b4c1a-0957-417a-b4b3-c7ba7842e55e` | API | no | Dedicated SDK method (dedicated) | egitim.getHalkEgitimList (src/endpoints/egitim.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/halkegitim matches resource URL; live: egitim.getHalkEgitimList: HTTP 200 |
| `0c6ef50b-1fe6-4fc8-aede-036d77025edb` | API | no | Dedicated SDK method (dedicated) | kamu.getKonsolosluklarList (src/endpoints/kamu.ts:77); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/konsolosluklar matches resource URL; live: kamu.getKonsolosluklarList: HTTP 200 |
| `187c9a41-56cf-412d-a993-6671344236ab` | API | no | Dedicated SDK method (dedicated) | kamu.getDefterdarliklarList (src/endpoints/kamu.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/defterdarliklar matches resource URL; live: kamu.getDefterdarliklarList: HTTP 200 |
| `31c34527-1a4c-43d4-b0b4-14221cc2e109` | API | no | Dedicated SDK method (dedicated) | kamu.getPttList (src/endpoints/kamu.ts:109); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ptt matches resource URL; live: kamu.getPttList: HTTP 200 |
| `39f8068f-f60b-440f-a6dd-231e01e8ef5d` | API | no | Dedicated SDK method (dedicated) | kamu.getTurizmDanismaList (src/endpoints/kamu.ts:117); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/turizmdanisma matches resource URL; live: kamu.getTurizmDanismaList: HTTP 200 |
| `460a7100-aa74-41ba-bbee-e1c122575f3b` | API | no | Dedicated SDK method (dedicated) | kamu.getEvlendirmeDaireleriList (src/endpoints/kamu.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/evlendirmedaireleri matches resource URL; live: kamu.getEvlendirmeDaireleriList: HTTP 200 |
| `84b494fd-b056-49ea-b43d-e348de46d541` | API | no | Dedicated SDK method (dedicated) | kamu.getBankalarList (src/endpoints/kamu.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/bankalar matches resource URL; live: kamu.getBankalarList: HTTP 200 |
| `9876511c-243c-49d9-9831-631ba15e3895` | API | no | Dedicated SDK method (dedicated) | kamu.getVergiDaireleriList (src/endpoints/kamu.ts:125); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/vergidaireleri matches resource URL; live: kamu.getVergiDaireleriList: HTTP 200 |
| `98d32787-0e03-4867-943d-51a427f880d2` | API | no | Dedicated SDK method (dedicated) | kamu.getBolgeMudurlukleriList (src/endpoints/kamu.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/bolgemudurlukleri matches resource URL; live: kamu.getBolgeMudurlukleriList: HTTP 200 |
| `9b8493b0-d0df-449e-8f4b-a11aaf537687` | API | no | Dedicated SDK method (dedicated) | kamu.getBelediyelerList (src/endpoints/kamu.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/belediyeler matches resource URL; live: kamu.getBelediyelerList: HTTP 200 |
| `a1fb2234-bb64-47af-a4d6-98149903e5b4` | API | no | Dedicated SDK method (dedicated) | kamu.getNufusMudurlukleriList (src/endpoints/kamu.ts:101); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/nufusmudurlukleri matches resource URL; live: kamu.getNufusMudurlukleriList: HTTP 200 |
| `d6cdc359-d05e-4d4d-a922-5645e6264cf3` | API | no | Dedicated SDK method (dedicated) | egitim.getMilliEgitimList (src/endpoints/egitim.ts:101); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/milliegitim matches resource URL; live: egitim.getMilliEgitimList: HTTP 200 |
| `e4d06dc6-a7d2-47e2-8d84-280d627018bf` | API | no | Dedicated SDK method (dedicated) | kamu.getIlIlceMudurlukleriList (src/endpoints/kamu.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ilveilcemudurlukleri matches resource URL; live: kamu.getIlIlceMudurlukleriList: HTTP 200 |
| `f51a119f-b585-4260-b424-d63e6ec761c2` | API | no | Dedicated SDK method (dedicated) | kamu.getMeslekOdalariList (src/endpoints/kamu.ts:85); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/meslekodalari matches resource URL; live: kamu.getMeslekOdalariList: HTTP 200 |
| `febc9432-5f49-4317-ae4c-a182b895e767` | API | no | Dedicated SDK method (dedicated) | kamu.getDerneklerList (src/endpoints/kamu.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/dernekler matches resource URL; live: kamu.getDerneklerList: HTTP 200 |
| `ff5bac9e-cf0e-434f-b0fe-03094817a208` | API | no | Dedicated SDK method (dedicated) | kamu.getNoterlerList (src/endpoints/kamu.ts:93); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/noterler matches resource URL; live: kamu.getNoterlerList: HTTP 200 |

#### Kaplıcalar Konum Verisi

`kaplicalar-konum-verisi` · package `15701da8-fda9-43f8-95f4-f1dcbfff7879` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: plaj.getKaplicalarList (src/endpoints/plaj.ts:29) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9240e109-5805-44ed-b9ed-83269a9575f5` | API | no | Dedicated SDK method (dedicated) | plaj.getKaplicalarList (src/endpoints/plaj.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kaplicalar matches resource URL; live: plaj.getKaplicalarList: HTTP 200 |

#### Köşk ve Konaklar Konum Verisi

`kosk-ve-konaklar-konum-verisi` · package `48cc0e8d-0d08-47a6-a077-33d382355025` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getKoskVeKonaklarList (src/endpoints/tarihi.ts:29) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `e14f35d5-38b9-4613-8098-c39193e52384` | API | no | Dedicated SDK method (dedicated) | tarihi.getKoskVeKonaklarList (src/endpoints/tarihi.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/koskvekonaklar matches resource URL; live: tarihi.getKoskVeKonaklarList: HTTP 200 |

#### Kule, Anıt ve Heykeller Konum Verisi

`kule-anit-ve-heykeller-konum-verisi` · package `84313005-1576-432c-aa26-616e9f824dbc` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getKuleAnitHeykellerList (src/endpoints/tarihi.ts:37) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `dd445a8c-fc52-4c67-8170-a3adeaa31c74` | API | no | Dedicated SDK method (dedicated) | tarihi.getKuleAnitHeykellerList (src/endpoints/tarihi.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kuleanitveheykeller matches resource URL; live: tarihi.getKuleAnitHeykellerList: HTTP 200 |

#### Kültür ve Sanat Merkezleri

`kultur-ve-sanat-merkezleri` · package `a650ab9d-089b-4e6d-955a-136f68241fb6` · Kültür , Sanat  ve Sosyal İşler Dairesi Başkanlığı · 6 resources · API

Dedicated: kutuphane.getGaleriVeSalonlarList (src/endpoints/kutuphane.ts:37); kutuphane.getKulturMerkezleriList (src/endpoints/kutuphane.ts:21); kutuphane.getOperaVeBaleList (src/endpoints/kutuphane.ts:29); kutuphane.getSenfoniOrkestrasiList (src/endpoints/kutuphane.ts:45); kutuphane.getSinemalarList (src/endpoints/kutuphane.ts:53); kutuphane.getTiyatrolarList (src/endpoints/kutuphane.ts:61) (resource coverage 6/6)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `25bfd614-0efa-47e9-b973-5b1f2b95cb40` | API | no | Dedicated SDK method (dedicated) | kutuphane.getKulturMerkezleriList (src/endpoints/kutuphane.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kulturmerkezleri matches resource URL; live: kutuphane.getKulturMerkezleriList: HTTP 200 |
| `40b92971-052d-4f9e-b456-6b0c88cfa695` | API | no | Dedicated SDK method (dedicated) | kutuphane.getSenfoniOrkestrasiList (src/endpoints/kutuphane.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/senfoniorkestrasi matches resource URL; live: kutuphane.getSenfoniOrkestrasiList: HTTP 200 |
| `53a0c5fb-ee3c-4927-9f18-1767fb17d144` | API | no | Dedicated SDK method (dedicated) | kutuphane.getTiyatrolarList (src/endpoints/kutuphane.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/tiyatrolar matches resource URL; live: kutuphane.getTiyatrolarList: HTTP 200 |
| `cc2550be-a459-43df-8b7c-257b3749f572` | API | no | Dedicated SDK method (dedicated) | kutuphane.getSinemalarList (src/endpoints/kutuphane.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/sinemalar matches resource URL; live: kutuphane.getSinemalarList: HTTP 200 |
| `d2e1bd4e-03f0-4073-bb26-9a987020c90f` | API | no | Dedicated SDK method (dedicated) | kutuphane.getGaleriVeSalonlarList (src/endpoints/kutuphane.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/galerivesalonlar matches resource URL; live: kutuphane.getGaleriVeSalonlarList: HTTP 200 |
| `f72dc365-f397-4d49-9dd0-94607dddbe4e` | API | no | Dedicated SDK method (dedicated) | kutuphane.getOperaVeBaleList (src/endpoints/kutuphane.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/operavebale matches resource URL; live: kutuphane.getOperaVeBaleList: HTTP 200 |

#### Kütüphaneler

`kutuphaneler` · package `81417b2d-1b43-42ee-9f3d-a49b5b7b28f9` · Kültür , Sanat  ve Sosyal İşler Dairesi Başkanlığı · 1 resources · API

Dedicated: kutuphane.getKutuphanelerList (src/endpoints/kutuphane.ts:13) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `36ca40ea-e3af-4e77-8884-e97ab1a29016` | API | no | Dedicated SDK method (dedicated) | kutuphane.getKutuphanelerList (src/endpoints/kutuphane.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kutuphaneler matches resource URL; live: kutuphane.getKutuphanelerList: HTTP 200 |

#### Metro Hareket Saatleri (Sefer Sıklıkları)

`metro-hareket-saatleri-sefer-sikliklari` · package `6e1bb8bf-c59a-4b05-9c41-85f090ee4a45` · İZMİR METRO A.Ş. · 1 resources · API

Dedicated: metro.getSeferSaatleri (src/endpoints/metro.ts:52) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `f7bfa20d-3599-4e5c-976a-a24313416cc4` | API | no | Dedicated SDK method (dedicated) | metro.getSeferSaatleri (src/endpoints/metro.ts:52); request URL https://openapi.izmir.bel.tr/api/metro/sefersaatleri matches resource URL; live: metro.getSeferSaatleri: HTTP 200 |

#### Metro İstasyonları

`metro-istayonlari` · package `d5c5522a-d6f6-4758-a2ec-0dd520e06f55` · İZMİR METRO A.Ş. · 4 resources · API;CSV;GEOJSON;JSON

Dedicated: metro.getIstasyonList (src/endpoints/metro.ts:43) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `510311c8-4a0d-4f06-a6ac-e8a321298c66` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24, fields=7 |
| `7424cbc7-fa12-417f-9770-a0c104fc9475` | GEOJSON | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=2 |
| `dde375c4-7b07-4339-a986-016b6f306faa` | API | no | Dedicated SDK method (dedicated) | metro.getIstasyonList (src/endpoints/metro.ts:43); request URL https://openapi.izmir.bel.tr/api/metro/istasyonlar matches resource URL; live: metro.getIstasyonList: HTTP 200 |
| `e34f03e4-610e-4260-8e5b-8cffd2233310` | JSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; content sniff=json |

#### Metro ve Tramvay Sefer Planlama

`metro-ve-tramvay-sefer-planlama` · package `ace45290-413e-4786-82e4-d23fd56591b1` · İZMİR METRO A.Ş. · 4 resources · CSV

Dedicated: tramvay.getPlanlananiSeferSayilari (src/endpoints/tramvay.ts:139) (resource coverage 1/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2fc4d0cf-9628-43b7-95d3-df5742a95f02` | CSV | yes | Dedicated SDK method (dedicated) | tramvay.getPlanlananiSeferSayilari (src/endpoints/tramvay.ts:139); request URL https://acikveri.bizizmir.com/dataset/ace45290-413e-4786-82e4-d23fd56591b1/resource/2fc4d0cf-9628-43b7-95d3-df5742a95f02/download/planlanan_sefer_sayilari.csv matches resource URL; resource UUID 2fc4d0cf-9628-43b7-95d3-df5742a95f02 in request URL; live: tramvay.getPlanlananiSeferSayilari: HTTP 200 |
| `4333c8e7-ef97-48f8-977d-587fd9718b9b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |
| `59037f9f-8f34-469a-bd3e-565e0cb87fe4` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |
| `b2d4e822-7f23-41f6-8b31-482e5073599e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |

#### Meydanlar Konum Verisi

`meydanlar-konum-verisi` · package `ea475ad5-926b-4d58-9fc1-bbab573b5560` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: cografi.getMeydanlarList (src/endpoints/cografi.ts:69) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `58641d5b-f2f2-48cd-b039-5388b8aa6dd1` | API | no | Dedicated SDK method (dedicated) | cografi.getMeydanlarList (src/endpoints/cografi.ts:69); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/meydanlar matches resource URL; live: cografi.getMeydanlarList: HTTP 200 |

#### Modüler Tuvaletler

`moduler-tuvaletler` · package `7e30e4b2-7d6f-4b07-b995-539b39b8e772` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

Dedicated: tuvalet.dumpModulerTuvaletler (src/endpoints/tuvalet.ts:82); tuvalet.getModulerTuvaletler (src/endpoints/tuvalet.ts:62) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `8f6e905d-3f76-45e5-b52a-b89be7d4631b` | CSV | yes | Dedicated SDK method (dedicated) | tuvalet.dumpModulerTuvaletler (src/endpoints/tuvalet.ts:82); tuvalet.getModulerTuvaletler (src/endpoints/tuvalet.ts:62); resource UUID 8f6e905d-3f76-45e5-b52a-b89be7d4631b in request URL; live: tuvalet.dumpModulerTuvaletler: HTTP 200 |

#### Muhtarlıklar

`muhtarliklar` · package `e1616f3c-51c0-4176-ba40-d5d8647c094e` · Muhtarlık İşleri Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: muhtarliklar.getList (src/endpoints/muhtarliklar.ts:13) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `16eb86c6-9ae0-43dd-9bc9-e7da6999e16f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1292, fields=10 |
| `7d0b7f55-9ec2-4e35-91f8-0fd0aceefa18` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1292, fields=10 |
| `7d3ad152-f896-4731-b8b2-f638ba37d29c` | API | no | Dedicated SDK method (dedicated) | muhtarliklar.getList (src/endpoints/muhtarliklar.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/muhtarliklar matches resource URL; live: muhtarliklar.getList: HTTP 200 |

#### Müzeler Konum Verisi

`muzeler-konum-verisi` · package `677ef9ad-ee2f-4f77-8853-eb8d9ce248ae` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: kutuphane.getMuzelerList (src/endpoints/kutuphane.ts:69) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c6e64e2c-1da1-4df9-9667-a16904c8efa9` | API | no | Dedicated SDK method (dedicated) | kutuphane.getMuzelerList (src/endpoints/kutuphane.ts:69); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/muzeler matches resource URL; live: kutuphane.getMuzelerList: HTTP 200 |

#### Nöbetçi Eczaneler ve Eczane Listesi

`nobetci-eczaneler-ve-eczane-listesi` · package `1b9712e3-cfd2-45d4-b0f7-888438551327` · Bilgi İşlem Dairesi Başkanlığı · 4 resources · API;CSV;XLSX

Dedicated: eczaneler.getList (src/endpoints/eczaneler.ts:34); eczaneler.getNobetciList (src/endpoints/eczaneler.ts:25) (resource coverage 2/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1a210248-ec8c-4a2f-86dd-08026e13cee0` | API | no | Dedicated SDK method (dedicated) | eczaneler.getList (src/endpoints/eczaneler.ts:34); request URL https://openapi.izmir.bel.tr/api/ibb/eczaneler matches resource URL; live: eczaneler.getList: HTTP 200 |
| `3eefbd54-b3c5-4a33-9dcc-52e9fc7d706e` | API | no | Dedicated SDK method (dedicated) | eczaneler.getNobetciList (src/endpoints/eczaneler.ts:25); request URL https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler matches resource URL; live: eczaneler.getNobetciList: HTTP 200 |
| `8953fea7-98f7-45f9-8f56-b858bd940447` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2067, fields=10 |
| `b684edd1-f514-4c4d-af25-8062b6e00c31` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2067, fields=10 |

#### Noktaya Yakın Otobüs Durakları

`noktaya-yakin-duraklar` · package `4974d3ca-cac3-4c14-85f1-8fc8fa900ce9` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: eshot.getYakinDurakList (src/endpoints/eshot.ts:246) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c85730f0-b28b-4b59-a9c5-a4a30ae80b43` | API | no | Dedicated SDK method (dedicated) | eshot.getYakinDurakList (src/endpoints/eshot.ts:246); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/noktayayakinduraklar matches resource URL |

#### Otobüs Hat Güzergahları

`otobus-hat-guzergahlari` · package `cca5ee5e-01c4-400e-8937-2f241214999f` · ESHOT · 1 resources · CSV

Dedicated: eshot.getHatGuzergahlari (src/endpoints/eshot.ts:194) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `543f2249-c734-48e4-8739-72efbbfc843c` | CSV | yes | Dedicated SDK method (dedicated) | eshot.getHatGuzergahlari (src/endpoints/eshot.ts:194); request URL https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hat-guzergahlari.csv matches resource URL; live: eshot.getHatGuzergahlari: HTTP 206 |

#### Otobüs Hatlarının Bağlantı Tipleri

`otobus-hatlarinin-diger-ulasim-araclari-ile-baglanti-tipleri` · package `f0964595-53e0-4b94-bf11-9423f8bb595e` · ESHOT · 1 resources · API

Dedicated: eshot.getBaglantiTipleri (src/endpoints/eshot.ts:206) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c228da75-adfd-422a-a480-2a4c7ffa7586` | API | yes | Dedicated SDK method (dedicated) | eshot.getBaglantiTipleri (src/endpoints/eshot.ts:206); resource UUID c228da75-adfd-422a-a480-2a4c7ffa7586 in request URL; live: eshot.getBaglantiTipleri: HTTP 200 |

#### Otopark Doluluk ve Lokasyon Bilgileri

`otopark-doluluk-ve-lokasyon-bilgileri` · package `4416853d-8c36-4661-8fe4-e801c75fa6b1` · Ulaşım Dairesi Başkanlığı · 1 resources · API

Dedicated: izum.getOtoparklar (src/endpoints/izum.ts:97); otopark.getList (src/endpoints/otopark.ts:104) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `273e5c89-9eca-4ba2-a267-c722e309b18d` | API | no | Dedicated SDK method (dedicated) | izum.getOtoparklar (src/endpoints/izum.ts:97); otopark.getList (src/endpoints/otopark.ts:104); request URL https://openapi.izmir.bel.tr/api/ibb/izum/otoparklar matches resource URL; live: izum.getOtoparklar: HTTP 200; otopark.getList: HTTP 200 |

#### Otopark Ücretleri

`otopark-ucretleri` · package `8863674c-c082-4f55-ab1d-dc75219aca4f` · İZELMAN A.Ş. · 2 resources · CSV;XLSX

Dedicated: otopark.getUcretler (src/endpoints/otopark.ts:116) (resource coverage 1/2)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `8dca3fb5-b7fe-4f16-91af-d8248da59f87` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=39, fields=21 |
| `b45d2e9f-f258-476e-a12d-d0ff62471ee0` | XLSX | yes | Dedicated SDK method (dedicated) | otopark.getUcretler (src/endpoints/otopark.ts:116); resource UUID b45d2e9f-f258-476e-a12d-d0ff62471ee0 in request URL; live: otopark.getUcretler: HTTP 200 |

#### Plajlar Konum Verisi

`plajlar-konum-verisi` · package `656bc4b7-20d7-404a-87ef-2e43c8c6f7c9` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: plaj.getPlajlarList (src/endpoints/plaj.ts:13) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `fe04f530-7a54-4ec8-be47-8ed5f29943bf` | API | no | Dedicated SDK method (dedicated) | plaj.getPlajlarList (src/endpoints/plaj.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/plajlar matches resource URL; live: plaj.getPlajlarList: HTTP 200 |

#### Sağlık Kurumları

`saglik-kurumlari` · package `31d64240-1d80-4b19-802e-489ebbcf61f0` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 13 resources · API

Dedicated: saglik.getAcilYardimIstasyonlariList (src/endpoints/saglik.ts:13); saglik.getAgizDisSagligiMerkezleriList (src/endpoints/saglik.ts:29); saglik.getAileSagligiMerkezleriList (src/endpoints/saglik.ts:21); saglik.getAnaCocukSagligiMerkezleriList (src/endpoints/saglik.ts:37); saglik.getDalMerkezleriList (src/endpoints/saglik.ts:45); saglik.getHastanelerList (src/endpoints/saglik.ts:53); saglik.getKanMerkezleriList (src/endpoints/saglik.ts:61); saglik.getLaboratuvarlarList (src/endpoints/saglik.ts:69); saglik.getPolikliniklerList (src/endpoints/saglik.ts:77); saglik.getTipMerkezleriList (src/endpoints/saglik.ts:85); saglik.getToplumSagligiMerkezleriList (src/endpoints/saglik.ts:93); saglik.getVeremSavasDispanserleriList (src/endpoints/saglik.ts:101); saglik.getVeterinerliklerList (src/endpoints/saglik.ts:109) (resource coverage 13/13)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `226804eb-c700-4016-b4d0-933d07b0dbb8` | API | no | Dedicated SDK method (dedicated) | saglik.getPolikliniklerList (src/endpoints/saglik.ts:77); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/poliklinikler matches resource URL; live: saglik.getPolikliniklerList: HTTP 200 |
| `3a1a480e-bfba-4b1a-9074-f3c15ff06009` | API | no | Dedicated SDK method (dedicated) | saglik.getVeterinerliklerList (src/endpoints/saglik.ts:109); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/veterinerlikler matches resource URL; live: saglik.getVeterinerliklerList: HTTP 200 |
| `3f587f74-457b-4b14-9307-7f3d44878d68` | API | no | Dedicated SDK method (dedicated) | saglik.getAgizDisSagligiMerkezleriList (src/endpoints/saglik.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/agizvedissagligimerkezleri matches resource URL; live: saglik.getAgizDisSagligiMerkezleriList: HTTP 200 |
| `457d19b1-7724-480d-8e86-31c56e2f1216` | API | no | Dedicated SDK method (dedicated) | saglik.getToplumSagligiMerkezleriList (src/endpoints/saglik.ts:93); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/toplumsagligimerkezleri matches resource URL; live: saglik.getToplumSagligiMerkezleriList: HTTP 200 |
| `45a3882a-7635-427d-a8cf-898dc6d6d57f` | API | no | Dedicated SDK method (dedicated) | saglik.getAileSagligiMerkezleriList (src/endpoints/saglik.ts:21); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ailesagligimerkezleri matches resource URL; live: saglik.getAileSagligiMerkezleriList: HTTP 200 |
| `4b59a83c-df1f-40e2-af0b-329d789fb368` | API | no | Dedicated SDK method (dedicated) | saglik.getAnaCocukSagligiMerkezleriList (src/endpoints/saglik.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/anacocuksagligimerkezleri matches resource URL; live: saglik.getAnaCocukSagligiMerkezleriList: HTTP 200 |
| `4f687058-4d53-48c2-b67d-7c11103dda5c` | API | no | Dedicated SDK method (dedicated) | saglik.getVeremSavasDispanserleriList (src/endpoints/saglik.ts:101); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/veremsavasdispanserleri matches resource URL; live: saglik.getVeremSavasDispanserleriList: HTTP 200 |
| `58df42c5-22b0-40a9-b0fc-79577e628720` | API | no | Dedicated SDK method (dedicated) | saglik.getAcilYardimIstasyonlariList (src/endpoints/saglik.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/acilyardimistasyonu matches resource URL; live: saglik.getAcilYardimIstasyonlariList: HTTP 200 |
| `69564c52-690f-421e-a15a-879c31158ba0` | API | no | Dedicated SDK method (dedicated) | saglik.getLaboratuvarlarList (src/endpoints/saglik.ts:69); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/laboratuvarlar matches resource URL; live: saglik.getLaboratuvarlarList: HTTP 200 |
| `7f795d3e-be42-4c35-8e0a-e8d0548bc364` | API | no | Dedicated SDK method (dedicated) | saglik.getTipMerkezleriList (src/endpoints/saglik.ts:85); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/tipmerkezleri matches resource URL; live: saglik.getTipMerkezleriList: HTTP 200 |
| `ba046ebd-01ec-4d77-b276-190abfe1e7cd` | API | no | Dedicated SDK method (dedicated) | saglik.getKanMerkezleriList (src/endpoints/saglik.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/kanmerkezleri matches resource URL; live: saglik.getKanMerkezleriList: HTTP 200 |
| `c1b517b5-ece7-4602-aab0-1d12dc8a5005` | API | no | Dedicated SDK method (dedicated) | saglik.getDalMerkezleriList (src/endpoints/saglik.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/dalmerkezleri matches resource URL; live: saglik.getDalMerkezleriList: HTTP 200 |
| `d84eeff5-b92d-426c-8f5b-5d335ebcaa77` | API | no | Dedicated SDK method (dedicated) | saglik.getHastanelerList (src/endpoints/saglik.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/hastaneler matches resource URL; live: saglik.getHastanelerList: HTTP 200 |

#### Sebze ve Meyve Hal Fiyatları

`sebze-ve-meyve-hal-fiyatlari` · package `39f883f1-5627-4ec0-b424-8f65baf01969` · Tarımsal Hizmetler Dairesi Başkanlığı · 21 resources · API;CSV

Dedicated: pazarlar.getSebzeMeyveHalFiyatlari (src/endpoints/pazarlar.ts:51) (resource coverage 1/21)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1e5fd494-5425-4011-bdda-3c2c25f62314` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `244681aa-f233-41c6-8c3e-342950335364` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23748, fields=8 |
| `32a0bd10-219b-4956-81c3-c0cb685a4a40` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19468, fields=8 |
| `3636e47f-0a36-4289-8040-ca7ed379d8b4` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19519, fields=8 |
| `38148e33-6d8c-4a14-a41c-f80313e9b787` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=27299, fields=8 |
| `6457c22a-7eb5-47ec-959f-ae23eb29d502` | API | no | Dedicated SDK method (dedicated) | pazarlar.getSebzeMeyveHalFiyatlari (src/endpoints/pazarlar.ts:51); request URL https://openapi.izmir.bel.tr/api/ibb/halfiyatlari/sebzemeyve/2026-12-20 matches resource URL |
| `64f5a293-9899-41de-9662-06af483a21de` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26879, fields=8 |
| `6776dba0-7299-47d6-b301-db3e2f88bb53` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26759, fields=8 |
| `71ab2fea-f2f5-4401-85cf-dba09baf5135` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=34001, fields=8 |
| `77bbb16c-6bb9-4170-b372-df8c0301aeb0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19016, fields=8 |
| `7d5e0201-ded3-419a-9921-23842ab0d036` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=20381, fields=8 |
| `7f52e6bd-5703-44dc-a6eb-5c75c5b320c9` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19097, fields=8 |
| `86e95268-d3ba-49a8-aabb-a65c34196ca0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=18761, fields=8 |
| `acc05e47-91ba-47ce-8f09-0aa07eaad400` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=27063, fields=8 |
| `baead829-03bc-4fa7-957f-ee67071bffe5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19613, fields=8 |
| `bcfea2e8-5032-417e-9374-21370694fd32` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26161, fields=8 |
| `beb5a4b9-32fe-49e8-843f-59c1aff9e362` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=32000, fields=8 |
| `cc50986f-6c8c-4675-b9ae-e00c2651d99b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19580, fields=8 |
| `d8830ad5-8e33-4fa1-b14f-596b17ac33ed` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=30334, fields=8 |
| `e835ebff-854e-44fd-aa86-1c848667b0bf` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=18066, fields=8 |
| `f2d0e815-d460-4dc2-94c6-2e32019875d5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26417, fields=8 |

#### Şehir İçi ve Şehirler Arası Terminaller

`sehirlerarasi-terminaller` · package `2562b278-03c0-4ed4-88a1-e819d512ce92` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tren.getOtobusTerminalleriList (src/endpoints/tren.ts:29) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `f33d263f-3cd9-4242-a3e7-484b52bc3b4e` | API | no | Dedicated SDK method (dedicated) | tren.getOtobusTerminalleriList (src/endpoints/tren.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/otobusterminalleri matches resource URL; live: tren.getOtobusTerminalleriList: HTTP 200 |

#### Semt Pazar Yerleri

`semt-pazar-yerleri` · package `919d327a-9023-42b4-989c-124945bff7f0` · Bilgi İşlem Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: pazarlar.getList (src/endpoints/pazarlar.ts:33) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1027e40b-3f9c-49b4-bea5-abc2fd5b4a24` | API | no | Dedicated SDK method (dedicated) | pazarlar.getList (src/endpoints/pazarlar.ts:33); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/pazaryerleri matches resource URL; live: pazarlar.getList: HTTP 200 |
| `23e2473a-737c-458a-8068-f060aa32e0e1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=186, fields=10 |
| `3e63e16e-74a9-40f6-8ad3-043ad4fa4a16` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=186, fields=10 |

#### Sosyal Hizmet Merkezleri

`sosyal-hizmet-merkezleri` · package `591f0849-ff13-4152-9124-ae975af85516` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 5 resources · API

Dedicated: sosyal.getAileDayanismaMerkezleriList (src/endpoints/sosyal.ts:13); sosyal.getCocukYuvalariList (src/endpoints/sosyal.ts:29); sosyal.getHuzurevleriList (src/endpoints/sosyal.ts:37); sosyal.getToplumMerkezleriList (src/endpoints/sosyal.ts:45); sosyal.getYetistirmeYurtlariList (src/endpoints/sosyal.ts:53) (resource coverage 5/5)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2edb3b96-bacb-4201-bf56-452e7b421bbe` | API | no | Dedicated SDK method (dedicated) | sosyal.getYetistirmeYurtlariList (src/endpoints/sosyal.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/yetistirmeyurtlari matches resource URL; live: sosyal.getYetistirmeYurtlariList: HTTP 200 |
| `6ed0aa58-79fc-4296-987d-99733a63ceeb` | API | no | Dedicated SDK method (dedicated) | sosyal.getHuzurevleriList (src/endpoints/sosyal.ts:37); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/huzurevleri matches resource URL; live: sosyal.getHuzurevleriList: HTTP 200 |
| `a3e5d415-dee9-424a-83a7-063d21fce811` | API | no | Dedicated SDK method (dedicated) | sosyal.getAileDayanismaMerkezleriList (src/endpoints/sosyal.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/ailedayanismamerkezleri matches resource URL; live: sosyal.getAileDayanismaMerkezleriList: HTTP 200 |
| `cde1c4a6-656d-44c0-83f6-cb70b0b882c7` | API | no | Dedicated SDK method (dedicated) | sosyal.getCocukYuvalariList (src/endpoints/sosyal.ts:29); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/cocukyuvalari matches resource URL; live: sosyal.getCocukYuvalariList: HTTP 200 |
| `d77f47ac-abd0-48fa-ac26-777f9c34ea46` | API | no | Dedicated SDK method (dedicated) | sosyal.getToplumMerkezleriList (src/endpoints/sosyal.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/toplummerkezleri matches resource URL; live: sosyal.getToplumMerkezleriList: HTTP 200 |

#### Taksi Durak Bilgileri

`taksi-durak-bilgileri` · package `05a570b5-ff3c-4547-b02f-292f6308398d` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: taksi.getDurakList (src/endpoints/taksi.ts:13) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `264061d3-ca30-440e-ba92-7f14865188e8` | API | no | Dedicated SDK method (dedicated) | taksi.getDurakList (src/endpoints/taksi.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/taksiduraklari matches resource URL; live: taksi.getDurakList: HTTP 200 |
| `54ef9e93-939d-4f27-96fc-fe082b018a7a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=472, fields=11 |
| `64a72577-5f4c-404c-8842-780d88f351df` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=472, fields=11 |

#### Tarihi Çarşı ve Hanlar konum Verisi

`tarihi-carsi-ve-hanlar-konum-verisi` · package `de403271-3818-478e-90bd-b0492a2e6bb8` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getTarihiCarsiHanlarList (src/endpoints/tarihi.ts:45) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5e0e40da-9471-47c2-9cdb-0970b19055f1` | API | no | Dedicated SDK method (dedicated) | tarihi.getTarihiCarsiHanlarList (src/endpoints/tarihi.ts:45); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/tarihicarsivehanlar matches resource URL; live: tarihi.getTarihiCarsiHanlarList: HTTP 200 |

#### Tarihi Su Yapıları Konum Verisi

`tarihi-su-yapilari-konum-verisi` · package `0800f768-a9d3-4351-b252-26c11383289f` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getTarihiSuYapilariList (src/endpoints/tarihi.ts:53) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `ce249f8c-f599-4a4f-9baf-864578ebd1e0` | API | no | Dedicated SDK method (dedicated) | tarihi.getTarihiSuYapilariList (src/endpoints/tarihi.ts:53); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/tarihisuyapilari matches resource URL; live: tarihi.getTarihiSuYapilariList: HTTP 200 |

#### Tarihi Yapılar Konum Verisi

`tarihi-yapilar-konum-verisi` · package `a64948c2-350d-4acc-b7b4-fcd871e55417` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · API

Dedicated: tarihi.getTarihiYapilarList (src/endpoints/tarihi.ts:61) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `827e5e7f-0610-4ee4-ab7a-30db148f42c9` | API | no | Dedicated SDK method (dedicated) | tarihi.getTarihiYapilarList (src/endpoints/tarihi.ts:61); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/tarihiyapilar matches resource URL; live: tarihi.getTarihiYapilarList: HTTP 200 |

#### Trafik Kameraları

`trafik-kameralari` · package `a5cda2f2-ccbd-4fac-a4bb-c691abff28f1` · Ulaşım Dairesi Başkanlığı · 1 resources · CSV

Dedicated: izum.getKameralar (src/endpoints/izum.ts:106); trafik.getKameraList (src/endpoints/trafik.ts:25) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `b91cb15d-05c6-45b7-8a75-48e030aad368` | CSV | yes | Dedicated SDK method (dedicated) | izum.getKameralar (src/endpoints/izum.ts:106); trafik.getKameraList (src/endpoints/trafik.ts:25); request URL https://acikveri.bizizmir.com/dataset/a5cda2f2-ccbd-4fac-a4bb-c691abff28f1/resource/b91cb15d-05c6-45b7-8a75-48e030aad368/download/trafikkameralari.csv matches resource URL; resource UUID b91cb15d-05c6-45b7-8a75-48e030aad368 in request URL; live: izum.getKameralar: HTTP 200; trafik.getKamer |

#### Tramvay Seferleri

`tramvay-seferleri` · package `45b6053a-9f77-4eaa-ae10-e195d704ba1f` · İZMİR METRO A.Ş. · 1 resources · API

Dedicated: tramvay.getSeferSiklikList (src/endpoints/tramvay.ts:129) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a00469d8-040c-45a0-a088-c65c63a68ff6` | API | no | Dedicated SDK method (dedicated) | tramvay.getSeferSiklikList (src/endpoints/tramvay.ts:129); request URL https://openapi.izmir.bel.tr/api/tramvay/seferler/ARG0 matches resource URL |

#### Tren Garları

`tren-garlari` · package `3d374d18-2018-423f-90b0-3ba19834929a` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Dedicated: tren.getTrenGarlariList (src/endpoints/tren.ts:13) (resource coverage 1/3)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a494ff24-6d85-4191-be06-b42ad1fb5384` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=10 |
| `bfd5bebd-990d-47d3-8060-f0a97a286317` | API | no | Dedicated SDK method (dedicated) | tren.getTrenGarlariList (src/endpoints/tren.ts:13); request URL https://openapi.izmir.bel.tr/api/ibb/cbs/trengarlari matches resource URL; live: tren.getTrenGarlariList: HTTP 200 |
| `e23de746-de22-4ceb-a67f-b470171fe92b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=10 |

#### Vapur Hareket Saatleri

`vapur-hareket-saatleri` · package `097bd0e9-985b-4d5a-99d0-a6b017d4e26e` · İZDENİZ A.Ş. · 4 resources · API;CSV

Dedicated: vapur.getCalismaGunleri (src/endpoints/vapur.ts:104); vapur.getHareketSaatleri (src/endpoints/vapur.ts:95); vapur.getHareketSaatleriByHat (src/endpoints/vapur.ts:115) (resource coverage 3/4)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4be2ecc6-f111-490a-bd0f-72e0fa573739` | API | no | Dedicated SDK method (dedicated) | vapur.getCalismaGunleri (src/endpoints/vapur.ts:104); request URL https://openapi.izmir.bel.tr/api/izdeniz/gunler matches resource URL; live: vapur.getCalismaGunleri: HTTP 200 |
| `8fdaf7c1-17cb-46b9-8853-459f7be0388a` | API | no | Dedicated SDK method (dedicated) | vapur.getHareketSaatleriByHat (src/endpoints/vapur.ts:115); request URL https://openapi.izmir.bel.tr/api/izdeniz/iskelesefersaatleri/ARG0/ARG1 matches resource URL |
| `aaf102da-5058-46c7-8533-66262b55f1e1` | API | no | Dedicated SDK method (dedicated) | vapur.getHareketSaatleri (src/endpoints/vapur.ts:95); request URL https://openapi.izmir.bel.tr/api/izdeniz/vapursaatleri/ARG0/ARG1/ARG2/0 matches resource URL |
| `b5e67705-4467-403b-9a25-87daf5cd9192` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=7, fields=3 |

#### Yarımada Yürüyüş ve Bisiklet Yolu Gezi Rotaları

`yarimada-yuruyus-ve-bisiklet-yolu-gezi-rotalari` · package `48fa21a3-b286-40f2-a286-28aa9dc328df` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

Dedicated: spor.getYuruyusYollari (src/endpoints/spor.ts:69) (resource coverage 1/1)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4896beb8-0139-4135-9475-d790c18bbb19` | CSV | yes | Dedicated SDK method (dedicated) | spor.getYuruyusYollari (src/endpoints/spor.ts:69); request URL https://acikveri.bizizmir.com/dataset/48fa21a3-b286-40f2-a286-28aa9dc328df/resource/4896beb8-0139-4135-9475-d790c18bbb19/download/yuruyus-yollar.csv matches resource URL; resource UUID 4896beb8-0139-4135-9475-d790c18bbb19 in request URL; live: spor.getYuruyusYollari: HTTP 200 |

### Supported through generic CKAN client (149)

#### Eğitim Hizmetleri

`afete-hazirlik-egitim-hizmetleri` · package `434a0026-b78e-4068-b4ec-c6aa2a875351` · Afet İşleri ve Risk Yönetimi Dairesi Başkanlığı · 2 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6e10ef7e-ad2f-4545-b5dd-7b6d604bc54d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=40, fields=8 |
| `dbb90e79-1387-479a-9974-baa5bacc412c` | XLSX | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |

#### 1.Sınıf Gayri Müessese Kapsamındaki İşletme Sayısı İle Akaryakıt Ve/Veya Otogaz Satış İstasyonu Sayısı

`akaryakit-ve-veya-otogaz-satis-istasyonu-sayisi` · package `93015a8c-dcd2-49af-aeba-e5a0e35389d5` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `950314d2-50b8-463b-8ded-d27e0319ed09` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=30, fields=4 |
| `c2720938-7c73-4bc7-b47e-26e4bb375c4d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=30, fields=4 |

#### Arıcılık Desteği

`aricilik-desteginin-yillara-gore-ilce-ve-mahallere-dagilimi` · package `3b23a65e-df24-40d6-912d-a61d7976d82c` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `f6b56d38-2d52-4ca9-b58d-79aca7937b68` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=55, fields=15 |

#### Aşık Veysel Rekreasyon Alanı Buz Pisti Kullanıcı Verileri

`asik-veysel-rekreasyon-alani-buz-pisti-kullanici-verileri` · package `de7059b3-3a1c-405b-aca1-985d164a3236` · Gençlik Ve Spor Hizmetleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5898f652-6eff-423e-b320-48bf8dd57aa2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2475, fields=4 |
| `d41f258e-7f01-4ebc-b6a1-05a43ce48374` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2475, fields=4 |

#### Askıda Fatura Rakamları ve Başvurular

`askida-fatura-rakamlari` · package `57227193-7b02-44d9-a879-e4b8f594b8d3` · İZSU · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6db088a9-0feb-47cd-b711-f68675a83804` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22479, fields=6 |
| `7084adda-e144-4d8b-b1d0-b9ab12dcc334` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22479, fields=6 |
| `cbe6232a-bc4e-420d-8641-8ed2ddbef61a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5765, fields=5 |
| `e1116a54-6681-4359-b67c-6785257d0ceb` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5765, fields=5 |

#### Bademsu Fabrikası Üretim Verileri

`bademsu-fabrikasi-uretim-verileri` · package `f372e933-ba2a-41f4-b089-26e087710e67` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `213cf3bd-5b6b-49c8-bceb-8788e32f142d` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `dfc56e0f-411d-4044-9a91-0c590dcd2a1c` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1609, fields=5 |

#### Barajların Doluluk Oranları

`barajlarin-doluluk-oranlari` · package `b5bec515-238b-4bc1-bf4a-57b48ec99d77` · İZSU · 2 resources · API;CSV

Related, unverified: izsu.getBarajDolulukOranlari -> https://openapi.izmir.bel.tr/api/izsu/barajdurum [HTTP 410]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5c2ad5b0-f681-45a6-b72c-170791ea8f50` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5, fields=17 |
| `82aea8ad-d6db-4962-b36a-13d908686b1e` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Bergama Elektrik Üretim Verileri

`bergama-elektrik-uretim-verileri` · package `e40f1c37-c3f9-4b21-9188-620c8fbc256d` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4634db61-2460-4b45-88ef-d7ca86c7c97c` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2131, fields=4 |
| `53945d0c-3d3e-4f60-a3ce-7399917ba450` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### Bina Kimlik Belgesi

`bina-kimlik-belgesi` · package `4fad0995-fa18-467c-89f6-163cc4062904` · Afet İşleri ve Risk Yönetimi Dairesi Başkanlığı · 2 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0fdfe219-3bec-49a9-bac4-56e0e0156e7e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=87117, fields=25 |
| `a596d09a-8e1a-46b4-9b4d-46cbce08123e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=55972, fields=25 |

#### Bisikletli Giriş Sayıları

`bisikletli-giris-sayilari` · package `1e18a436-b639-4678-abc0-1cc6276f7c15` · İZMİR METRO A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c774b611-0be0-4021-ba4c-8bec8cc7201d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |

#### Bisiklet ve Yaya Sayım İstasyonları

`bisikletli-yaya-sayim-istasyonlari` · package `f96adb92-1b98-40c6-92aa-5207e7b519bb` · Ulaşım Dairesi Başkanlığı · 4 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `283c0f13-7fad-4637-9628-9c1b2b786584` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=7, fields=4 |
| `60459c57-42d5-4c48-9c4d-80e0b1ee9796` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=366, fields=44 |
| `7ee6cb63-c315-48bf-a375-2b0b0dcbe660` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=365, fields=44 |
| `a5627bda-b739-4b05-a47e-4c6e5ff0ce84` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=307, fields=38 |

#### Bizizmir Dayanışma Noktaları

`bizizmir-dayanisma-noktalari` · package `03f37fbb-d69d-4a24-8149-b74763d6c8ca` · Sosyal Hizmetler Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6f9f1a9c-f438-4b96-809e-b88753b4d3b3` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=7 |

#### Bölge Bazlı Aboneden Alınan Dilekçelerin Kapanma Süreleri

`bolge-bazli-aboneden-alinan-dilekcelerin-kapanma-sureleri` · package `92aa2bb9-57e4-433e-b8cc-c5e8a246b537` · İZSU · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1608b37b-63ec-4360-aecf-9023189a3d99` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=36756, fields=7 |
| `427a1c48-cced-415e-b16f-12907044e34b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=36756, fields=7 |

#### Cinsiyete Göre Mahalle Nüfus Bilgileri

`cinsiyete-gore-mahalle-nufus-bilgileri` · package `133f2cf5-4202-4da7-97cc-7fbfd6365abe` · TÜİK · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `122d7302-aa3e-47a1-bf93-f90995c17717` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1295, fields=5 |
| `52e06fbb-6434-4fd8-bddb-ac9b7bff1e94` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1295, fields=5 |
| `5b0761ce-e97d-4f0d-bcbe-99ff6b8afc91` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1297, fields=5 |
| `7ef10678-8a84-4e43-9122-3ac15c818b51` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1297, fields=5 |

#### CO2 Emisyon Değerleri ve Bir Milyon Yolcu Başına CO2 Miktarı

`co2-emisyon-degerleri-ton-ve-bir-milyon-yolcu-basina-co2-miktari` · package `89785392-da99-4d7b-a01e-6601691ac731` · İZMİR METRO A.Ş. · 2 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `987be479-6d1e-4016-8c74-9a340f07b577` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |
| `d2ec448e-f225-430e-9e26-2a7b51e539b6` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=83, fields=6 |

#### Değişen Yol Sokak İsimleri

`degisen-yol-sokak-isimleri` · package `7658d098-0307-46a9-a42b-5d440beda68a` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `8b805910-e2f5-4675-9622-a30618ed0218` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3278, fields=11 |
| `eace0132-0ab8-49b1-bc06-e369fd92d894` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### Atık Depolama Sahaları

`depolama-sahalari` · package `c8da7c84-aa17-4383-b39e-12ff9d3ec7db` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `14d88274-efcc-4f36-95f2-bb77b8e35cff` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=6, fields=6 |

#### Harmandalı Elektrik Üretim Verileri

`elektrik-uretim-verileri` · package `6331e364-8128-4f40-b836-1cc57c80adfe` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5a23015b-a8fa-465a-ac75-082901e7c718` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `ab179d93-9d2f-4fe1-af64-5c73851c99f6` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2429, fields=4 |

#### Engelli Şarj İstasyonları Konum Verisi

`engelli-sarj-istasyonlari-konum-verisi` · package `50b83034-214c-4a17-a32d-327cb500c6fc` · Sosyal Hizmetler Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `028f2692-d930-481f-ab27-17a321bd1283` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=48, fields=6 |

#### Eşrefpaşa Hastanesi Acil Başvuru Bilgileri

`esrefpasa-hastanesi-acil-basvuru-bilgileri` · package `7c49f9fb-95fd-406f-adac-bd0fb693461b` · Eşrefpaşa Hastanesi Başhekimliği · 7 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0f800a0b-9d71-4d9e-a562-9e4123bfc4a7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=199004, fields=8 |
| `28163ae9-64e7-42c6-9f32-9552a882a818` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=64004, fields=8 |
| `337e8e3b-e342-4636-bef7-d1770d53cd3d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=69237, fields=8 |
| `6c329464-7843-436c-b8cb-b02c72cc92db` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=55920, fields=8 |
| `8d7b4448-9281-4d69-bc3e-30b3d16ef536` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=149990, fields=8 |
| `a2a63fb2-17dc-4a28-9b28-a553712d3809` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=112641, fields=8 |
| `e9b67276-a675-4726-93f2-d37d3741572f` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=52185, fields=8 |

#### Eşrefpaşa Hastanesi Branş Bazlı Başvuru Bilgileri

`esrefpasa-hastanesi-brans-bazli-basvuru-bilgileri` · package `481ba796-ad77-4479-a20d-242de5e5ad10` · Eşrefpaşa Hastanesi Başhekimliği · 9 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1d39c436-57e5-4dda-bd93-aa26f7822a1d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=703970, fields=10 |
| `20aaa2ab-96c8-4628-a4ab-48a85dd03b77` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=713320, fields=10 |
| `3d3d7847-6fdf-4c07-bbac-531898349b11` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=436095, fields=10 |
| `58587b36-d48e-48e3-bfeb-65e284fe4485` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=225250, fields=10 |
| `71619e82-498b-4bba-acb9-99d7a920dd1a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=637573, fields=10 |
| `886a3572-e162-456e-9a1b-79b9624b7342` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=473513, fields=10 |
| `9f9bca21-e1b0-4b5e-8f53-00937e9ecd3b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1010336, fields=10 |
| `e261d974-9fba-4222-a516-e2354d40db34` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=886583, fields=10 |
| `ec04fb3e-0ac9-4246-b5c4-3b0d1bf008c0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=840055, fields=10 |

#### Eşrefpaşa Hastanesi Radyoloji Birimi Başvuru Bilgileri

`esrefpasa-hastanesi-radyoloji-birimi-basvuru-bilgileri` · package `311d1872-ce87-4b21-96d6-e6536931a663` · Eşrefpaşa Hastanesi Başhekimliği · 6 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `03d1177f-20fa-4557-b653-0dd1f9cab1ef` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=139735, fields=6 |
| `3bdf3c32-b4ad-444f-98fe-8beebc7cfe4b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=164799, fields=6 |
| `7a720f22-c802-449b-923d-b9cc8eb62c3d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=537714, fields=6 |
| `8c4ab9f1-6f03-45ed-81d5-3c97e2223227` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=266500, fields=6 |
| `edc4ed68-d926-499a-90c3-1131affd0074` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=323740, fields=6 |
| `fa0a9fea-561c-455b-9af2-4b1562c1a446` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=132313, fields=6 |

#### Eşrefpaşa Hastanesi Randevu Bilgileri

`esrefpasa-hastanesi-randevu-bilgileri` · package `8fe58b32-7d9a-4d65-8485-bcaab820b7a9` · Eşrefpaşa Hastanesi Başhekimliği · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1f3e2c49-2fdd-4d39-a2ab-79813d2a2add` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3617, fields=8 |

#### Eşrefpaşa Hastanesi Uyku Polikliniği Başvuru Bilgileri

`esrefpasa-hastanesi-uyku-poliklinigi-basvuru-bilgileri` · package `963d4108-69bb-447d-ab22-55a2efb61b78` · Eşrefpaşa Hastanesi Başhekimliği · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a54753d4-fcae-4825-96ea-1b71b23989ff` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8762, fields=4 |

#### Eşrefpaşa Hastanesi Evde Bakım Muayene Bilgileri

`evde-bakim-muayene-bilgileri` · package `192b2089-fbf1-4019-92c4-4a3b9e51425b` · Eşrefpaşa Hastanesi Başhekimliği · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `cd31d50f-42b9-41d2-8497-edf4b9ee4b84` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=104141, fields=6 |

#### Eşrefpaşa Hastanesi Evde Bakım Hizmeti Talepleri

`evde-saglik-ve-bakim-hizmeti-sayilari` · package `ba4845f8-0611-46de-83b4-f728e352406f` · Eşrefpaşa Hastanesi Başhekimliği · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `16a83c54-c513-47b3-93bb-c890d2244dd6` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1500, fields=27 |

#### Gezici Bakkal Konum Verisi

`gezici-bakkal-konum-verisi` · package `9b01c8fc-8adb-4e89-9292-7cac8f86431e` · İZTARIM A.Ş · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `97bf68c7-ba48-49f3-a62c-686dfe3ee3f7` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=58, fields=9 |

#### Güneş Enerjisi Santrali(GES) Projesi Kapsamında Elde Edilen Sonuçlar

`gunes-enerjisi-santrali-ges-projesi-kapsaminda-elde-edilen-sonuclar` · package `53eb3531-225f-4740-aa99-de7081b346f4` · ESHOT · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `ae27659a-f858-4cc5-a4d2-03b5296aae82` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=5 |

#### Günübirlik Gezi Tekneleri Bilgileri

`gunubirlik-gezi-tekneleri-bilgileri` · package `5a06c6f0-52d9-472e-a7af-2a9862841356` · İZMİR İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a5c44050-c894-4c48-9426-6d2ab1bd4108` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=202, fields=4 |
| `c9517949-9390-4f0c-9581-57fbf597c1de` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=202, fields=4 |

#### Halk Ekmek Büfeleri Satış Noktaları

`halk-ekmek-bufeleri-satis-noktalari` · package `d5d7b9de-70af-442c-b5b2-e3a37b42c3d8` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `e85464e3-56ef-49f8-bec2-4d376dcf9593` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=95, fields=7 |
| `ebeb3ad6-24a1-4b94-a3a3-25a5b4dec31f` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=94, fields=7 |

#### Halk Ekmek Fabrikası Üretim Verileri

`halk-ekmek-fabrikasi-uretim-verileri` · package `161e0659-3798-46e1-9091-6a5e4b4b9d39` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 2 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c045bdde-5911-43a6-ba3e-64aff1729211` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=342, fields=5 |
| `c60103ab-7257-479a-aa33-a960f3accfd2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=84, fields=7 |

#### Halkın Bakkalı Siparişi Alınan Paket Tür ve Miktarları

`halkin-bakkali-siparisi-alinan-paket-miktarlari` · package `2b622de3-e560-4114-82c2-7f2f2b40ca58` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a934941c-08eb-47ee-90dd-f71a8c526ca5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=25, fields=5 |

#### Halkın Bakkalı Ürünler ve Fiyat Bilgileri

`halkin-bakkali-urunleri` · package `e55d2b2d-1798-45df-befb-47d8e508f55b` · İZTARIM A.Ş · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `44855909-9060-4e8b-8de2-a878697760a2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=391, fields=5 |

#### Halkın Bakkalı Konum Verisi

`halkin-kasabi-halkin-bakkali-konum-verisi` · package `bd72769e-22d9-4c6e-8a4e-45ba1a2abc4c` · İZTARIM A.Ş · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `b24f9c34-85cd-4d0f-aac1-cf2aa1e07dc5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=7 |

#### Hanehalkı Büyüklüğüne Göre Hanehalkı Sayıları

`hanehalki-buyuklugune-gore-hanehalki-sayilari` · package `21eb7e59-be63-4cae-a74d-d9d39ea32eda` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `880fe3d1-e343-4241-aa5e-ee41aff72aa9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=420, fields=5 |
| `c0caa21d-9150-4042-8359-1d936f7b3b27` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=420, fields=5 |

#### Hayvan İçme Suyu (HİS) Göletleri

`hayvan-icme-suyu-his-goletleri-calismalari-ve-projeleri` · package `b4597b61-abba-4c5f-9314-30284305d746` · Tarımsal Hizmetler Dairesi Başkanlığı · 2 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `277a1881-1af9-4cc0-a2ca-b809e8c2d6bb` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=75, fields=7 |
| `61c9e052-5210-452f-82a0-03c05feb08d1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=130, fields=7 |

#### Hoş Geldin Bebek

`hos-geldin-bebek-basvuru-listesi` · package `0f05ed54-3430-4c07-808b-842b42100a46` · Sağlık İşleri Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d4391b3e-5f37-469e-8520-a5f5b9924451` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=576, fields=9 |

#### İhtiyaç Sahiplerine Günlük Sıcak Yemek, Çorba, Pide, Kumanya ve İkramlık-Kahvaltılık Desteği

`ihtiyac-sahiplerine-gunluk-sicak-yemek-corba-pide-kumanya-ve-ikramlik-kahvaltilik-destegi` · package `b62fedd8-61ce-42f4-b909-bf0d8f3b7e87` · Sosyal Hizmetler Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `139e7761-e9e0-4400-b866-8185d07316c7` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5750, fields=8 |

#### İlçe Ve Mahallelere Ait Yol Sayıları

`ilce-ve-mahallelere-ait-yol-sayilari` · package `e90ad12e-53f5-4c56-b219-89ea43fe1144` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9bfbf3cd-ab9d-4fdc-8da8-3537467138ae` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3043, fields=5 |

#### İlçelerde Yaşayan T.C. Vatandaşı ve Yabancı Uyruklu Nüfus  Bilgileri

`ilcelerde-yasayan-t-c-vatandasi-ve-yabanci-uyruklu-nufus-bilgileri` · package `d21d1fea-8094-43dd-9a96-c0ad2da58a37` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0b62e11b-e6d7-4963-b3d7-9cd415c4b448` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |
| `c6fb61b5-7a71-4157-b769-be7efa0f4f2f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |

#### İlçelere ait Bina Kat Sayıları

`ilcelere-ait-bina-kat-sayilari` · package `92eab20d-234a-4aba-aec6-f8f6925568d9` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · XLS

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `add93bea-aa93-4f95-8e0f-2428efea5196` | XLS | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=472, fields=4 |

#### İlçelere Ait Mahalle Bazlı Bina Sayıları

`ilcelere-ait-mahalle-bazli-bina-sayilari` · package `0b01d2a8-47de-40bf-8a48-17d33adbe2a6` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `54af6862-2d36-48d0-838f-a42133e8b943` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1295, fields=5 |

#### İlçelere Göre Okuma Yazma Oranları

`ilcelere-gore-okuma-yazma-oranlari` · package `2f47cc3d-fd05-404f-86d0-806d1ac1ec78` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `311f5197-bb50-4cf0-bcc9-c5e15b1d776e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=90, fields=7 |
| `d488da91-de98-4497-8dde-65e351178c89` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=90, fields=7 |

#### İlk Abonelik Su ve Kanal Bağlama Gerçekleşme Süreleri

`ilk-abonelik-su-ve-kanal-baglama-gerceklesme-sureleri` · package `b49057a0-92ea-445f-8013-280ee86c218a` · İZSU · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `03e0e689-e9c0-4c7f-a42a-a95f38941741` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=198, fields=8 |
| `2801d8d7-cf42-43bb-b1b5-7727b700ef8d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=198, fields=8 |
| `56ff9ac3-cddd-407c-8794-bb0c541bfdf4` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=198, fields=8 |
| `9d20e2da-ec83-4156-9a76-275447b803c5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=198, fields=8 |

#### İlköğretim Öğrencilerine Yapılan Yardımlar

`ilkogretim-ogrencilerine-yapilan-yardimlar` · package `8623df3c-cf50-4d19-8c49-8e2a9d031ee8` · Sosyal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `30038079-383d-485f-9bdc-2a154b90e105` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14041, fields=8 |
| `c375393e-9504-4548-b6f8-7f8b2eed4a53` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=13247, fields=8 |

#### İmalat Sanayi İhracatı

`imalat-sanayi-ihracati` · package `d5d70f9e-6866-492f-a30d-ebf74b2fea91` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6b004db6-62d9-41f9-b51d-6f0d961e80a2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=6 |
| `70e6a720-6467-42c6-bd6e-5b558f4f21e2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=6 |

#### İmalat Sanayi İthalatı

`imalat-sanayi-ithalati` · package `f508ace1-0dc6-4077-bcf5-f62ec5f619bd` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `245c1516-c342-4e75-a199-cd0624f10cdd` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=6 |
| `76ee91fb-3f3a-4a83-b24a-6c41a7fbeb56` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14, fields=6 |

#### İnşaat Atıkları Depolama Tesisleri

`insaat-atiklari-depolama-tesisleri` · package `5d01cce3-548d-4e6a-bbee-21dbd11fdfd7` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a9c299dd-1cea-4ef4-ae49-4d5c18ad357a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=16, fields=5 |

#### İstihdam Edilenlerin Sektörel Dağılımları

`istihdam-edilenlerin-sektorel-dagilimlari` · package `cc6bfbc6-e749-46e6-bb69-24b894a5e457` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `63520d08-9ac4-409c-8e39-5282d060aa30` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=15, fields=4 |
| `c286644c-914c-4438-a449-ff60823383b0` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=15, fields=4 |

#### İZBAN(Banliyö) Elektrik Tüketimi

`izban-elektrik-tuketimi` · package `363505bb-59cf-402c-b075-ed4fff917994` · İzmir Banliyö Taşımacılığı Sistemi Ticaret A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `699d5c26-93e7-499f-b528-3da630a3965b` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=101, fields=7 |
| `c948716e-368a-4c68-a325-d59c13c74e8e` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### İzelman Anaokulları Konum Verisi

`izelman-anaokullari-konum-verisi` · package `4e1cc3b7-03f8-4c7c-a09b-6e6e4633c78e` · İZELMAN A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7819245d-13b4-4b7d-bf36-43c0d37a9942` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12, fields=9 |
| `e4662b9c-f530-43f9-a239-e9d40bf3c560` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12, fields=9 |

#### İzelman Kitap Kafe Konum Verisi

`izelman-kitap-kafe-konum-verisi` · package `f6392878-b63a-40b3-849c-8ca6895eb3ac` · İZELMAN A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2dab4500-fa5f-4f51-bc06-0968c12daeec` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=8 |
| `abdba65e-b858-469f-91ea-6ecfc567e1a1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=8 |

#### İzelman Otoparkları Lokasyon, Kapasite ve Çalışma Saati Verisi

`izelman-otopark-lokasyon-kapasite-ve-calisma-saati-verisi` · package `bbd99177-529e-401a-85b1-9d369dae0148` · İZELMAN A.Ş. · 4 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `22cf1829-b59b-4366-9169-8542f39de992` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=17, fields=10 |
| `6ad4ad67-5923-49ec-8725-3f44f6f72aec` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23, fields=11 |
| `959c08c4-3e62-4e20-9e45-c334b0df31b1` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11, fields=11 |
| `a982c5d9-931d-4a75-a61d-23127d8ddad2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=48, fields=10 |

#### İZMAR Ürünler ve Fiyat Bilgileri

`izmar-urunler-ve-fiyat-bilgileri` · package `e30e6587-6abf-4275-a3d8-a5e1e32275be` · İZTARIM A.Ş · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d243f67a-73bb-4915-a6a4-355c294fc38d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1295, fields=5 |

#### İzmir Büyükşehir Belediye Başkanlığının Hissedarı Olduğu Şirketlerin Bilgileri

`izmir-buyuksehir-belediye-baskanliginin-hissedari-oldugu-sirketlerin-bilgileri` · package `5e29bc9b-cd3c-4e86-b2f7-b90a766b4b6f` · Destek Hizmetleri Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `8b334946-7fcd-4950-9b7a-c84feb87c96b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=16, fields=11 |

#### İzmir Büyükşehir Belediyesi Kütüphaneleri Bilgileri

`izmir-buyuksehir-belediyesi-kutuphaneleri-bilgileri` · package `bae6c5ba-1112-470b-9bd5-b3f0eb623b38` · Kültür , Sanat  ve Sosyal İşler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0c1b15b9-3f52-4437-bc16-56d366045ef5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=8 |
| `f0099729-b16d-486a-ab82-024b6832a808` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### İzmir Büyükşehir Belediyesi Yetki Alanı Nüfusu

`izmir-buyuksehir-belediyesi-yetki-alani-nufusu` · package `77526825-0479-46be-92de-098d7e370e1d` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `84dbb4e0-68e2-4ff1-a9cf-2a24edd196cc` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=600, fields=4 |
| `d1fca272-1bdd-43ee-a50d-27b73cca966d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=600, fields=4 |

#### İzmir Büyükşehir Belediyesi Yıllık Resmi Gün Ve  Haftalık Kutlama Programları

`izmir-buyuksehir-belediyesi-yillik-resmi-gun-ve-haftalik-kutlama-programlari` · package `6cd985cb-742d-40e2-aac4-e2b5e5a67e90` · Basın Yayın Ve Halkla İlişkiler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0c9f8ee6-97f8-471b-9bc4-746f976dbbdd` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1246, fields=3 |
| `41cf0699-3413-47e1-8ea0-dc14c9d8613f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1246, fields=3 |

#### İzmir Büyükşehir Belediyesine Sosyal Yardım Başvuruları

`izmir-buyuksehir-belediyesine-sosyal-yardim-basvurulari` · package `9e5a897e-3988-4cc1-9f16-de35adc97431` · Sosyal Hizmetler Dairesi Başkanlığı · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `04ad0a96-4931-4491-ba85-a700ac50a7df` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22968, fields=8 |
| `a4caa45c-a062-4d77-a74b-0bf0e7cb9b5a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=16183, fields=7 |
| `f02ebd31-de8d-407f-a99b-6c3ddcbb0ada` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=22968, fields=8 |
| `f76cd608-5bfe-4bed-8365-d998536ed260` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=25346, fields=7 |

#### İzmir Büyükşehir Belediyesine Yapılan Staj Başvuruları

`izmir-buyuksehir-belediyesine-yapilan-staj-basvurulari` · package `c3ef8e1c-09b1-43cf-a789-7783d44f6e18` · İnsan Kaynakları Ve Eğitim Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `08d598bc-0ca1-42be-bbc3-be5a816528a7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5327, fields=11 |
| `6bf258e9-6a65-4a0e-b954-f202e3570ee4` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5327, fields=11 |
| `95e60343-a4ec-47ce-b474-7d932660107a` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### İzmir Cinsiyete Göre Eğitim Düzeyleri

`izmir-cinsiyete-gore-egitim-duzeyleri` · package `85205a0a-17e6-4d10-bdee-d318da7994f4` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4c4ecf6a-126f-46e5-95f6-0a5ef3c56e40` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=80, fields=5 |
| `cba952ee-0c26-4c4b-b832-7eaf71b34ab5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=80, fields=5 |

#### İzmir Dış Ticaret Hacmi

`izmir-dis-ticaret-hacmi` · package `fd34872e-1819-4018-92a2-0fa680d66121` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4d800926-a238-4cdd-b4b7-80fe78eb96f1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=21, fields=4 |
| `d2e97280-5120-420a-a114-b38d3bbe1f8f` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=21, fields=4 |

#### İzmir Elektrikli Otobüs Projesinin Ürettiği Çevresel Değerler

`izmir-elektrikli-otobus-projesinin-urettigi-cevresel-degerler` · package `b9eae795-92b6-48ae-8448-32303847bf7c` · ESHOT · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c57403dd-adba-4b2a-8573-cfb63f09946b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=5 |

#### İzmir İlçeleri Geniş Yaş Grubu Yabancı Nüfus Bilgileri

`izmir-ilceleri-genis-yas-grubu-yabanci-nufus-bilgileri` · package `1a9e8b90-7885-4e9f-9350-b1c9364c50d2` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4e53a36c-5541-47cb-b3ad-a04536e60d83` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=52, fields=9 |
| `526bc912-3cb0-4b98-81be-68a929a660f7` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=52, fields=9 |

#### İzmir İlçeleri Yaş Grubuna Göre Nüfus Bilgileri

`izmir-ilceleri-yas-grubuna-gore-nufus-bilgileri` · package `6014c8d3-1b53-47f0-b3bd-eeaf7d4949e5` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4997334a-7f03-42c4-b924-a4607a05ee98` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=570, fields=5 |
| `f64e6b3c-beb4-4139-aefb-16971ea11b75` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=570, fields=5 |

#### İzmir İlçeleri Yaş Gruplarına Göre Yabancı Nüfus Bilgileri

`izmir-ilceleri-yas-gruplarina-gore-yabanci-nufus-bilgileri` · package `73d99f81-857b-4269-83b0-7ac021edcdb5` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5782e1ae-9aba-4a85-9ffc-3c92e6e0e37d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=51, fields=20 |
| `d4ff7474-4ae4-4c68-a436-a35da2742781` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=51, fields=20 |

#### İzmir İlçelerine Ait Konut ve Özel İş Yeri İstatistikleri

`izmir-ilcelerine-ait-konut-ve-ozel-is-yeri-istatistikleri` · package `0dd78f1a-091a-4711-b393-90a50a7ae4e2` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `03a8c6be-b9c6-4cf8-944f-db46711ef220` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3924, fields=6 |
| `ab009a57-0fdd-40cd-8cd3-7cdd3e23aaaa` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3924, fields=6 |

#### İzmir İlçelerine Göre Ortalama Hane Büyüklüğü Sayıları

`izmir-ilcelerine-gore-ortalama-hane-buyuklugu-sayilari` · package `0bc20c07-7863-4828-84ed-fc2686703e07` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `48889fc5-312b-464b-a97a-4124979880b8` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |
| `b249a4d8-8d94-484e-8b7b-6bf0c682d769` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |

#### İzmir İlçelerinin Cinsiyet ve Medeni Durumuna Göre Nüfus Bilgileri

`izmir-ilcelerinin-cinsiyet-ve-medeni-durumuna-gore-nufus-bilgileri` · package `71d17a18-5aa2-4d70-9ba2-1edaf8c29379` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7239010d-3f46-497d-bb4c-b27a01a66e18` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=300, fields=6 |
| `c5cd6402-d931-453c-9d61-df87d2123d20` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=300, fields=6 |

#### İzmir İlçelerinin Cinsiyete Göre Nüfus Bilgileri

`izmir-ilcelerinin-cinsiyete-gore-nufus-bilgileri` · package `3496ba77-614c-4688-b2f9-b0cbfe0e2801` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `262b8404-3401-4fbb-8438-4a6323976aa7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=5 |
| `cceff462-2b95-41cb-b5ac-9bc4f7a441b5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=5 |

#### İzmir İlçelerinin Hanehalkı Sayıları

`izmir-ilcelerinin-hanehalki-sayilari` · package `c3496c23-ddb8-4b4a-bcb3-1d7c0cadc91c` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6f71b560-98f9-4715-93f4-3633eeabf8f2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |
| `c6555ea7-1b14-4b09-b7d7-befb331bef58` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=6 |

#### İzmir İlçelerinin Nüfus Artış Hızları

`izmir-ilcelerinin-nufus-artis-hizlari` · package `036f4103-cb8e-4ca5-9879-dc2545156ce6` · TÜİK · 3 resources · API;CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `649a3742-0005-42fa-ad46-e7dd560dee63` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |
| `972002fa-8720-4c73-bd38-50119932d15e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=5 |
| `994ef35f-d59d-422a-a943-876d2e04836b` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=5 |

#### İzmir İli Arızalı, Kazalı Araç Verileri

`izmir-ili-arizali-kazali-arac-verileri` · package `7373e9b2-bdbe-4957-b980-b81329974bb2` · Ulaşım Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `e4832801-ccfe-4e29-8a14-5c7d63545984` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=23934, fields=9 |

#### İzmir İli İkamet Durumuna Göre Nüfus Bilgileri

`izmir-ili-ikamet-durumuna-gore-nufus-bilgileri` · package `36b3de4e-7af2-4eae-a355-604af717c340` · Strateji Geliştirme Dairesi Başkanlığı · 6 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `079e57c1-bbb0-459c-8e12-e7e4b576e8b9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |
| `0fc0180c-4cb1-48c4-ab32-1c60063be75d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |
| `44cad87e-018a-4306-99c8-7b6c21be300d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |
| `ab011bd4-3918-479c-bd3d-c274609f2915` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |
| `c61423f2-78dc-4057-b2bb-48e1d6de6e3c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |
| `e6c9c7dd-8396-4d28-8278-9e24917dade7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2430, fields=4 |

#### İzmir İli Müze ve Ören Yerleri Ziyaret Saatleri

`izmir-ili-muze-ve-oren-yerleri-ziyaret-saatleri` · package `48db5edc-5712-40e4-a8b8-f4868ec28d14` · İZMİR İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `466df7f9-45f7-4a82-9f00-111693d5f06a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24, fields=5 |
| `85876579-cb57-4739-8ccf-72dd9c36a145` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24, fields=5 |

#### İzmir İtfaiyesi AKS112 Arama Kurtarma Vakaları Müdahale İstatistiği

`izmir-itfaiyesi-aks112-arama-kurtarma-vakalari-mudahale-istatistigi` · package `aadaf0b9-7354-491c-b9a0-5747910c4812` · İtfaiye Dairesi Başkanlığı · 8 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `45501f80-5f8f-49ca-bd4b-169c0dabbd9d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10049, fields=18 |
| `73cc2266-30f5-48d9-b34b-cb90cf75bfc3` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=7633, fields=18 |
| `82fecb79-a244-4f73-80b3-6b5f4dec3d5d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11743, fields=19 |
| `8a148b69-f8ce-44ce-aa93-80400eea244d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10296, fields=19 |
| `ae8feb0e-0e41-4939-b9e8-529253762023` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10378, fields=19 |
| `cc618ede-40eb-4a79-b7e6-91020757926c` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12828, fields=19 |
| `f38a8f36-5e6a-488b-85f5-7c20ae44f53c` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11295, fields=19 |
| `fce52f2f-bf20-460c-b09d-ce373d966716` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4293, fields=18 |

#### İzmir İtfaiyesi Kontrol, Emniyet, Tedbir ve Vatandaşa Verilen Hizmetlerin İstatistiği

`izmir-itfaiyesi-kontrol-emniyet-tedbir-ve-vatandasa-verilen-hizmetlerin-istatistigi` · package `b27e43d0-f044-4980-8ea1-f11d7cc40e77` · İtfaiye Dairesi Başkanlığı · 8 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5c1008fe-9b74-4628-a25f-ac53bbb06bf2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2500, fields=9 |
| `65c6c00d-fa64-4735-b17e-aebc200b32e7` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=6138, fields=9 |
| `6e388658-987d-4cd7-9a29-52dbdb43715f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5573, fields=8 |
| `a57863ff-8bad-43bc-8151-0d6c5305fb06` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8556, fields=9 |
| `baa812e1-45d6-4e35-9f64-0e2c1481678e` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=6233, fields=9 |
| `ca5b1ccc-c846-46f0-b0ed-d3b91ac24c9f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3757, fields=8 |
| `cd433878-2a6e-45b3-ac9c-4219267b305a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10946, fields=8 |
| `e7b837ba-9435-4de9-8f6e-3b37807a9743` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=9506, fields=9 |

#### İzmir İtfaiyesi Yangın Müdahale İstatistiği

`izmir-itfaiyesi-yangin-mudahale-istatistigi` · package `95bec47b-a29c-4ab0-a070-434334588da8` · İtfaiye Dairesi Başkanlığı · 8 resources · XLS;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1c2a8509-1072-4998-a3a2-ed288bff1e92` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11500, fields=24 |
| `224e722f-d8ef-4452-9f03-abc7135e23c1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12071, fields=23 |
| `23bfeebe-1370-49da-aed0-5573cf3dd612` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=16094, fields=24 |
| `394ae1fb-44ef-4dad-b6c2-f5cb33bbaafd` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1750, fields=23 |
| `57258332-bb35-46fb-a34d-5e7f59054e3a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=13045, fields=24 |
| `bb53e102-882c-4231-a8d0-2910b9c7882d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11718, fields=23 |
| `d9bfb046-f67b-4fb3-bc62-43068895c19f` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=15767, fields=24 |
| `f718e29e-0e3f-4b63-8019-e1920ca94330` | XLS | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12250, fields=24 |

#### İzmir Konut Satış Sayılarına Göre Dağılımı

`izmir-konut-satis-sayilarina-gore-dagilimi` · package `a17c779f-8e5b-40eb-8577-0ae26e2d609a` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9cf1ef86-1a63-4a72-b027-e9fa301144ee` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=4 |
| `b660df10-ad8d-4713-a100-2d6ceb38b824` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=10, fields=4 |

#### İzmir Su Fabrikası Üretim Verileri

`izmir-su-fabrikasi-uretim-verileri` · package `bb2443f2-3cf2-43eb-b40a-4cdc04858350` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `dcf00984-e155-4aba-9b28-c5b1ca8273e9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3378, fields=4 |

#### İzmir Ulaşım Merkezi Tarafından Gerçekleştirilen Çekici Hizmeti Verileri

`izmir-ulasim-merkezi-tarafindan-gerceklestirilen-cekici-hizmeti-verileri` · package `f35a9255-1018-45e9-ad95-2ad6ae439714` · Ulaşım Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `836b1bea-4315-4abf-8685-47ed6e020c68` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2000, fields=10 |

#### Yıllara Göre İzmir Yabancı Nüfus Sayıları

`izmir-yabanci-nufus-sayilari` · package `d4fe0072-f6fa-483d-bd04-0c18583c6781` · TÜİK · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `48a63f7c-b0fe-4d3e-b1f2-e7d2c919dbcf` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=17, fields=4 |
| `75d0f083-6610-4cb4-acc7-5c2f65fd933a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=17, fields=4 |

#### İzmir Yıllara Göre İşsizlik Oranı

`izmir-yillara-gore-issizlik-orani` · package `7d503b72-92f9-407b-9fec-88ed99221a25` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `ba115dd3-780f-41ed-8f9f-da5c4c8c4188` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19, fields=3 |
| `eee13f37-d4d2-4a0d-b380-0449dbfd26f6` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19, fields=3 |

#### İzmir95 Erken Çocukluk Gelişim Programı

`izmir95-erken-cocukluk-gelisim-programi` · package `54dee613-d93a-438b-93a1-dc04934910c4` · Sağlık İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3071431d-d514-4cfb-b8c8-d8c31617c910` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=173, fields=18 |
| `40410c6a-93af-4e9c-9532-3ce6bc816b24` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=173, fields=18 |

#### İzmirim Kart Aktarmalı Biniş Bilgileri

`izmirim-kart-aktarmali-binis-bilgileri` · package `47191df8-df07-4d05-b13c-47f3ee83927c` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `825141af-975f-499b-9540-f1cfb38346f2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=137585, fields=11 |

#### İzmirim Kart Başvuru Merkezleri

`izmirim-kart-basvuru-merkezleri` · package `50be79f3-d55a-49a2-9b61-ddf61f1eff0e` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a8ba3700-92f6-4f8c-8931-41086ad6fa40` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11, fields=6 |

#### İzmirim Kart Kullanım İstatistikleri

`izmirim-kart-kullanim-istatistikleri` · package `e47fc1d2-4aa0-4bae-a69e-7a8de1cd9430` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `fb89e667-e5a3-4be2-8ab2-cce4abfbdbe5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19103, fields=12 |

#### İzmirin Göç Aldığı İllere Göre Nüfus Dağılımı

`izmirin-goc-aldigi-illere-gore-nufus-dagilimi` · package `2eff267f-809b-462e-92c3-9ead3cbddee6` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2821befc-ee8b-43d3-acba-eb702aecf18d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1134, fields=4 |
| `a2d8e398-a77c-47ce-8b85-913c942b7867` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1134, fields=4 |

#### İzmirin Göç Verdiği İllere Göre Nüfus Dağılımı

`izmirin-goc-verdigi-illere-gore-nufus-dagilimi` · package `93c9248f-000f-4539-b79e-d775ed50d7fc` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `27a097b3-bd19-4f50-b2ab-628d14576870` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1134, fields=4 |
| `e84ce896-0f58-4de8-b7a6-6468b9bd9e9c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1135, fields=4 |

#### Kablosuz İnternet (WizmirNet) Lokasyon Bazlı Günlük Oturum Sayısı

`kablosuz-internet-wizmirnet` · package `9d1878e2-1dfd-4a32-8de2-210b056a0647` · Bilgi İşlem Dairesi Başkanlığı · 7 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `07f70db0-0852-4d1b-b858-8c34611b9559` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=81430, fields=4 |
| `1667beee-6516-4b67-aa1e-d8b2e8755a52` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1897, fields=4 |
| `571eba4d-fb8a-436f-9209-9d07831f5146` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=108514, fields=4 |
| `68a5da19-edd6-4e55-835b-018af41f2918` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=41712, fields=4 |
| `a75de1ca-296c-454f-baa6-7aa5f7bd0f0b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=88040, fields=4 |
| `b534fbfd-39ab-4cce-aba2-e1dd60238681` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=16974, fields=4 |
| `f883883b-b646-429e-b0d4-96d89a79e12d` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=68000, fields=4 |

#### Kadın Dayanışma Merkezi

`kadin-danisma-merkezi-verilen-hizmet-detay-verisi` · package `8cd992d5-1aed-4cdf-8c56-a163347b7aa8` · Kadın ve Aile Hizmetleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `67027a58-9563-4dff-bd3f-e12a1104e04f` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `b7c6062b-27e5-44e1-89f2-121628748311` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1793, fields=12 |

#### Kadın Dayanışma Merkezinde Verilen Destek Hizmetleri

`kadin-danisma-merkezinde-verilen-destekler` · package `5d9f1fd3-264d-45c2-aaaa-c11928544084` · Kadın ve Aile Hizmetleri Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5104632a-f3ae-450e-8082-59b4916a8a95` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1750, fields=9 |

#### Kadın Sığınmaevi

`kadin-siginmaevi-istatistikleri` · package `22292ed1-7eeb-47d6-9136-8f4321b438c2` · Kadın ve Aile Hizmetleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d0b83fe2-fa1e-497d-9257-0c628ca52c7d` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `efe5b775-2e36-4995-9a27-e79ecce110d4` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=589, fields=12 |

#### Kardeş Kentler

`kardes-kentler` · package `cce936fb-9746-4e06-92a7-68ac0c445128` · Yazı İşleri ve Kararlar Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `165358a6-a4fe-48df-9e3b-e6a310329d96` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=64, fields=7 |
| `c351510c-107c-4ab5-bc62-dc6b27834ca7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=51, fields=7 |

#### Kestane Kanseri İle Mücadele Desteği

`kestane-kanseri-ile-mucadele-destegi` · package `af143ed9-1f94-46e5-9060-4c30db27ed86` · Tarımsal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `78a7e48a-18c2-4d0d-93e1-96d76c55433c` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `8c495959-c39a-4495-a7c3-20a7b7537af5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=168, fields=10 |

#### Kısırlaştırılan Sahipsiz Hayvanlara Ait Veriler

`kisirlastirilan-sokak-hayvanlari` · package `a7120f64-e2d3-4a13-99d2-112ba4a70785` · Veteriner İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0c8b2359-b6dd-4f9d-b337-0b71becbd626` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=370, fields=8 |
| `bcc9e289-1a47-4f2c-ad81-5d777eb82dd6` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### Körfez Değerleri İzleme

`korfez-degerleri-izleme` · package `f0d0fea4-6580-4b16-9aca-5875f4c6a0db` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c7edfdc6-3f0a-43f4-bdda-c136e32d3658` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=12098, fields=7 |

#### Körfez Değerleri İzleme İstasyonları Konum Verisi

`korfez-degerleri-izleme-istasyonlari-konum-verisi` · package `01f8b289-159f-4234-964e-cc483ff4c5ba` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `48025ac5-310c-49dc-aa5c-2a82ce26485e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=11, fields=5 |

#### Kruvaziyer Gemi Bilgileri

`kruvaziyer-gemi-bilgileri` · package `f51fae86-2d9e-4279-acca-853b37e543a2` · Dış İlişkiler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `15a07113-80dd-4e28-9ff3-5284a1512a9e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=7 |
| `bc35acd2-1b20-4a76-81cd-6f29f1a01612` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=60, fields=7 |

#### Küçükbaş Hayvan Desteği

`kucukbas-hayvan-dagitimi` · package `7de870af-81ff-4dd4-af68-2c41e0aeecf9` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3a5e54ad-5b71-44e0-82de-1441ca4b94e0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=29, fields=21 |

#### Kültür Sanat Etkinlikleri

`kultur-sanat-etkinlikleri` · package `1674e5da-1ad1-47d4-80ef-cd3ac88cc697` · Kültür , Sanat  ve Sosyal İşler Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

Related, unverified: etkinlikler.getList; etkinlikler.getEtkinlikById -> https://openapi.izmir.bel.tr/api/ibb/kultursanat/etkinlikler [HTTP 200]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6ab2ee1b-acac-498e-a053-d368edb1f51a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5317, fields=9 |
| `8029d138-1670-4f05-8f07-b2d13dc11eb5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5317, fields=9 |
| `dc8bb373-5154-444b-8289-e7d5f309672b` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Kuzey ve Güney Alanları Bakım Şube Müdürlükleri Sorumluluğunda Bulunan Park Sayısı

`kuzey-guney-alani-park-sayilari` · package `72a1e584-ac48-41b1-b993-12c6f1cd1a63` · Park ve Bahçeler Dairesi Başkanlığı · 5 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `63962b2c-b58a-4694-b289-76e0e9590472` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=113, fields=9 |
| `8c923c96-d23f-46a9-b8c3-668150d993cd` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=139, fields=9 |
| `ab95e4b0-8db3-40b3-8de8-494d57a3135e` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `af198e58-d147-4ad5-95e2-a5525006c7de` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=113, fields=9 |
| `ce856a4d-b898-4876-afe5-ecfaba74bdcf` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### Lisanssız Güneş Enerji Santralleri Listesi

`lisanssiz-gunes-enerji-santralleri-listesi` · package `82e1aa7d-19a3-4d8e-a657-3ecbef536b83` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7b32c697-d973-425d-8613-d675bafc99e7` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26, fields=7 |
| `b7db1a8b-5731-460d-839d-92febd157b15` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=25, fields=7 |

#### Masalevleri

`masalevleri` · package `ab93c8bc-9e90-472c-bff0-724cc12c8dc6` · Sosyal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `72c93bd2-d0c6-4f1e-a90b-0412fca21f04` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=45, fields=17 |
| `a59f40b6-e0db-495e-b7f6-db53e246e98a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=45, fields=17 |

#### Maskematik Satış Adetleri

`maskematik-satis-adetleri` · package `ff8187a7-f855-42e6-91b9-0100cb6e93f3` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `bafa3ad3-d466-49da-8e19-94b1466c679b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=14440, fields=8 |

#### Medeni Durum ve Cinsiyete Göre Mahalle Nüfusları

`medeni-durum-ve-cinsiyete-gore-mahalle-nufuslari` · package `6a5d10cd-609e-4c68-8293-e9c0d8a1a126` · TÜİK · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `35d05a38-66fe-45f4-9c2d-4da1ca1b736c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5072, fields=6 |
| `61cf5be2-2ce9-41b4-9f07-b65db464f861` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5110, fields=6 |
| `7d6bc208-1225-4816-a8ef-62d0f4475e48` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5110, fields=6 |
| `826a1022-0d62-40a4-a3f6-4ab1b5dac11b` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5072, fields=6 |

#### Meslek Fabrikası Kurs Merkezleri

`meslek-fabrikasi-kurs-merkezleri` · package `2dc6ce88-b13b-4fd2-b6ef-d840c40d7770` · Kadın ve Aile Hizmetleri Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2955ac59-aeac-425a-bb3e-b975cd5d3df1` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=63, fields=5 |
| `53f0adee-89f7-43ba-ab84-b9087fc6a00a` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |
| `ad27f41e-6fc3-4d6c-b8ba-d8f47b9bae0f` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=63, fields=5 |

#### Metro ve Tramvay Enerji Tüketimi

`metro-ve-tramvay-enerji-tuketimi` · package `8c7e0e1a-c24c-4ec1-a723-379612facd22` · İZMİR METRO A.Ş. · 3 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3984882c-d611-4a4a-ad97-39ed2af52dcb` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=119, fields=6 |
| `45f1ad87-900b-4519-911d-5dc1cc4c917f` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=215, fields=6 |
| `6332d638-2cfc-4968-84fe-76b101189493` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=119, fields=6 |

#### Mezbaha Adres, Konum Ve Kapasite Verileri

`mezbaha-adres-ve-konum-verileri` · package `c28997fa-72b0-457f-a3d9-10e51561c891` · Tarımsal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `59c5648c-c9d7-4b45-aeba-11ccda0441d1` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=9 |
| `d38d4a35-3007-4dba-9825-e8d9edd30fa8` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=4, fields=9 |

#### Mezbaha Kesim Adetleri

`mezbaha-kesim-adetleri` · package `3adb0c0e-2132-4799-8c2d-9da04c33bae8` · Tarımsal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `36a20c09-e0fe-4459-aa44-2f0e6d6a8fbb` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=116, fields=13 |
| `c4f2bf14-20b2-403c-b3fd-803bdfa4bda2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=116, fields=13 |

#### Motorlu Kara Taşıt Sayıları

`motolu-kara-tasit-sayilari` · package `3d8868ef-ad3d-4d76-826c-b62544bc74f4` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7f5b433c-a29e-41fd-9354-bcedaa36f57e` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=152, fields=4 |
| `f6288ba5-8641-4f75-a2ef-6408f6ff0b42` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=152, fields=4 |

#### Muayene Edilen Sahipsiz Hayvanlara Ait Veriler

`muayene-edilen-sokak-hayvanlarina-ait-veriler` · package `247a7944-2622-41d3-ba75-a7a63e7f25b8` · Veteriner İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1701922c-71cd-4a03-a5a2-463ce07fd90d` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `61239c80-401a-49c2-8858-d43dcb84676a` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=79, fields=6 |

#### Müdahale Edilen Sokak Hayvanlarına Ait Veriler

`mudahale-edilen-sokak-hayvanlarina-ait-veriler` · package `3edbc5e2-16cb-4683-945b-82937266c989` · Veteriner İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0992c360-1188-4135-a585-4f861727de40` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=79, fields=5 |
| `1ee7a9cd-d58c-4246-bd65-7d352d97d6d4` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |

#### Müze Ziyaretçi İstatistikleri

`muze-ziyaretci-istatistikleri` · package `3694fd94-478d-4e1a-a6fd-55e59ad639c0` · İZMİR İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ · 3 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3298b079-7f53-44ed-a420-8d0579863725` | XLSX | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |
| `7c2f6301-baef-422f-9f00-3fd950ba5bcc` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=40, fields=6 |
| `c7bd571e-9b80-42bd-9013-41c99382f50e` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=40, fields=6 |

#### Önemli Yerler Listesi

`onemli-yerler-listesi` · package `e216209d-84dd-44d5-a22b-f4e5d2b9546a` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d1484773-3538-4937-b033-7db46c062064` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=131, fields=4 |

#### Ören Yerleri İstatikleri

`oren-yerleri-istatikleri` · package `a1b9bb01-e2dd-43a1-b9a9-c83b75bc5364` · İZMİR İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4893b177-8129-469e-a86c-0ec943f0d6cc` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=44, fields=6 |
| `6222ec2b-ff31-49b1-a8ab-773669819c1c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=44, fields=6 |

#### Otobüs Hattına ait Duyurular

`otobus-hattina-ait-duyurular` · package `e67c1c9b-d8bb-4311-9c5c-ec32ef828efa` · ESHOT · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `aeafda53-3db8-46fa-abe3-47b773fc8b90` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=108, fields=5 |

#### Sahiplendirilen Sahipsiz Hayvanlara Ait Veriler

`sahiplendirilen-sokak-hayvanlarina-ait-veriler` · package `5db2ae6b-b45d-4907-993d-26b2f2573a71` · Veteriner İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9d566f52-c543-40dd-936e-a82beffb8f67` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `e7f561ba-42ad-41f5-b8dd-16223deabcc9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=79, fields=5 |

#### Sahipsiz Hayvanlara Dağıtılan Mama Miktarı

`sokak-hayvanlarina-dagitilan-mama-miktari` · package `acf781a8-b430-4b6e-acdb-2e61c6e2ede3` · Veteriner İşleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `75a13156-9c77-4ccf-bcec-5df0f3e4efc9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=656, fields=9 |
| `90cbd8fc-6cd9-4183-9ab2-e2b5a17c6636` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=656, fields=9 |

#### Spor Ekipmanı Desteği Verilen Okul Sayısı

`spor-ekipmani-destegi-verilen-okul-sayisi` · package `3b045667-026b-4067-8569-1c55d65acbc8` · Gençlik Ve Spor Hizmetleri Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `87e3fa26-a134-4386-bee1-7db1707567ad` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=239, fields=8 |
| `fcd670f0-713d-45f8-9eec-9d032233b08d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=239, fields=8 |

#### Spor Organizasyonları Veri Seti

`spor-organizasyonlari` · package `5ff99e53-dd10-4bb6-afdd-5b779fdba5c1` · Gençlik Ve Spor Hizmetleri Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `37c7b3bc-0463-489e-92ed-816475109156` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=70, fields=5 |

#### Spor Tesisleri Verileri

`spor-tesisleri-verileri` · package `bbe24378-f080-40ff-a431-a946dd3930cf` · Gençlik Ve Spor Hizmetleri Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `eb597f2f-36d5-430d-8fed-544913da5b42` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=28, fields=7 |

#### Su Kayıpları Yıllık Raporları

`su-kayiplari-yillik-raporlari` · package `3e30b1dd-af1b-4022-8746-87ef90c73b3c` · İZSU · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0c70a23a-b293-4906-a348-2cbd5be65d86` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=20, fields=20 |
| `45614495-496c-48a1-93c5-e928dbf743cf` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=102, fields=20 |

#### Su Üretiminin Aylara ve Kaynaklara Göre Dağılımı

`su-uretiminin-aylara-ve-kaynaklara-gore-dagilimi` · package `1bce8c36-b100-4e6d-b508-130ec45c82f7` · İZSU · 3 resources · API;CSV;XLSX

Related, unverified: izsu.getSuUretimiDagilimi -> https://openapi.izmir.bel.tr/api/izsu/suuretiminindagilimi/{yil} (HTTP 200 for 2024; catalog lists the route without {yil})

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `799f8144-0cef-4783-bc8b-4727afd5ad3d` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=2 |
| `c6dc395e-ea49-49ed-bd67-0521cee11db4` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |
| `e3f93f98-38a3-41d9-b89e-a7d1d378475b` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=2 |

#### Tabiiyete Göre Yabancı Uyruklu Nüfus

`taabiyete-gore-yabanci-uyruklu-nufus` · package `f6a5ce94-e9dc-4990-8f0f-646934a27efd` · TÜİK · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6e06d879-ce0e-4016-bc81-f9bf002e793b` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2601, fields=4 |
| `80bf77e5-5b42-4601-81c2-57cb9e027bca` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2601, fields=4 |
| `8959015d-c4a3-452e-b5f9-25459ed131e9` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2525, fields=4 |
| `e3b38ff0-6deb-4134-ab9c-83423d59c5c8` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=2525, fields=4 |

#### Tarımsal Destekler

`tarimsal-destekler` · package `3a195399-373d-4294-bb55-64e64b42a2de` · Tarımsal Hizmetler Dairesi Başkanlığı · 4 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `63bd18c8-7cc0-4de8-810b-c37cc5881826` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 text/csv; content sniff=csv-like |
| `792b9053-3d04-444b-8bfb-c32eada75ea0` | CSV | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |
| `91f501b0-34ad-44f5-8f83-8430fc96255c` | XLSX | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |
| `d2f7eb8e-6f84-4cef-ab11-a99c2ef8c969` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=351, fields=5 |

#### Tesisler ve Atıksu Miktarları

`tesisler-ve-atiksu-miktarlari` · package `d3620158-0814-489c-ace6-a8a5c0d4b42f` · İZSU · 2 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1427ee01-1b38-4a2b-a1b8-ce13cd9140bd` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=69, fields=8 |
| `7ef2a2de-447e-4bc7-9255-9012e6f0b4c2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=279, fields=8 |

#### Tıbbi Atık Tesisleri

`tibbi-atik-tesisleri` · package `f08cb569-8686-4fd9-bc73-9b67ad80c102` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `cbd79974-99c4-4f7c-9370-38b5093cfaef` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1, fields=5 |

#### Toplu Ulaşım Genel Biniş Adetleri

`toplu-ulasim-genel-binis-raporu` · package `eb51e44a-da68-4cbd-b441-198a6958de9b` · İzmir İnovasyon ve Teknoloji A.Ş. · 2 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `b70601fa-5c8b-48e3-8b0d-93b5927387f8` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24852, fields=11 |
| `ecde7ddc-ccee-46c9-a6c1-f533c9edd3ba` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=25775, fields=12 |

#### Toplum Sağlığı Eğitimleri

`toplum-sagligi-egitimleri` · package `8da5310d-b94a-4e40-ae93-d983ca82c3a0` · Sağlık İşleri Dairesi Başkanlığı · 1 resources · XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `a273b34a-0bb4-4aef-afa2-1c12d0271dee` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=3000, fields=5 |

#### Atık Transfer İstasyonları

`transfer-istasyonlari` · package `a31477a9-8fd8-44dd-bee0-1af8cbca9364` · İklim Değişikliği Ve Sıfır Atık Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `12a402d5-0166-441b-9cd4-9e14ee77329a` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=24, fields=4 |

#### Turizm Amaçlı Sportif Faaliyetler

`turizm-amacli-sportif-faaliyetler` · package `d6f81619-bc64-437a-b026-6c7db93e4c66` · İZMİR İL KÜLTÜR VE TURİZM MÜDÜRLÜĞÜ · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5a31820a-8807-40e5-8a63-9fb0412b9f3c` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=85, fields=4 |
| `7c1290aa-7c6b-4e21-8a32-4fa7ab3e59d2` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=85, fields=4 |

#### Turizm Bilgilendirme Ofisleri Konum Verisi

`turizm-bilgilendirme-ofisleri-konum-verisi` · package `b8497cf8-9448-4d1a-81cd-93aa72a8b4b4` · Dış İlişkiler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `3f28cf85-4d8b-44c1-abd8-a7ea27df47a7` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=7, fields=8 |
| `4b071eb4-bd82-4562-af30-b7ac330780df` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=7, fields=8 |

#### Turizm Tesisleri

`turizm-tesisleri` · package `fd36f3c4-3dfb-4477-ada0-8b6e608d7a10` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2c66fad9-3b2a-40c1-96c9-bf47d4126ff0` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8, fields=6 |
| `8a4aaa3e-0a0c-4c1d-8988-dcfd6296f869` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8, fields=6 |

#### Turuncu Çember Sertifikası Alan İşletmeler Listesi

`turuncu-cember-sertifikasi-alan-isletmeler-listesi` · package `323d4230-ee85-45db-97e9-aca2c315d2da` · Dış İlişkiler Dairesi Başkanlığı · 1 resources · XLSX

Related, unverified: turuncucember.getIsletmeler; turuncucember.getIsletme; turuncucember.getSayilar -> https://openapi.izmir.bel.tr/api/ibb/turuncucember/isletmeler [HTTP 200]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4fae2868-9cf0-4379-b7c7-b93420c65534` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=453, fields=7 |

#### Ücretsiz-Kablosuz İnternet (WizmirNET) Hizmeti Verileri

`ucretsiz-kablosuz-internet-wizmirnet-hizmeti-verileri` · package `930cf6ae-fa1c-459f-9ef7-5001fed8d936` · Bilgi İşlem Dairesi Başkanlığı · 4 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0cd6149b-5965-4a28-ad6d-209ad08e20ae` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1374, fields=6 |
| `1e6f54bc-2f80-4ebf-8936-8ddd2ac6d1e4` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=496, fields=6 |
| `51dae3ef-cb49-4b8a-8b2a-5bf409bd1bf5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1372, fields=6 |
| `535b7b93-8514-4da4-8348-c711a2c381b5` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1329, fields=6 |

#### Yabancı Turist İstatistikleri

`yabanci-turist-istatistikleri` · package `f8c78580-67b5-4329-8856-9852cdf4669e` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `77d05214-018e-46f3-a049-b4326ecb4fac` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=651, fields=4 |
| `eb033c80-a695-42b6-bf23-8d420c30ebf2` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=651, fields=4 |

#### Sosyal Yardım Talebinde Bulunan Hemşehrilerimize Yapılan Yardımlar

`yapilan-sosyal-yardimlar` · package `42afbfc8-3df6-4225-86b9-330c0e10af3b` · Sosyal Hizmetler Dairesi Başkanlığı · 3 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5a3df983-cf0b-453f-b811-74b5d3e700c5` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=844000, fields=12 |
| `683857fd-c8ed-4b78-a773-94812d444604` | XLSX | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |
| `9f36cc61-540f-49b9-a795-9eb604f88281` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1406166, fields=12 |

#### Yarımada Bağ Yolu Gezi Rotaları

`yarimada-bag-yolu-gezi-rotalari` · package `ad22762f-d846-4979-b4aa-d7935f4c81d7` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `e611a277-a04b-4d2e-abcf-e14c1feaec00` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=6, fields=8 |

#### Yarımada Zeytin Yolu Gezi Rotaları

`yarimada-zeytin-yolu-gezi-rotalari` · package `53cd13fe-46c7-4527-b61f-2a64fa6e896a` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `903ba502-b25d-4d1b-a822-b6535c263c82` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19, fields=8 |

#### Sıcak Yemek, Çorba, Pide, Kumanya, İkramlık ve Kahvaltılık Desteği

`yemek-corba-pide-kumanya-destegi` · package `b656f869-b9c6-4305-895a-1047350afe63` · Sosyal Hizmetler Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `86ec770d-b4ec-470b-aeda-f1d7717c7db0` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=197, fields=8 |
| `98c11b1c-095f-4135-b7a2-ca0e72a7489c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=5750, fields=8 |

#### Yıllara Göre İstihdam Sayıları

`yillara-gore-istihdam-sayilari` · package `ac29fd33-446c-414e-afaf-f8c4d641fc8f` · Strateji Geliştirme Dairesi Başkanlığı · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `9f3f8ea8-bfdb-4fc1-a0fd-d607341c4ebf` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19, fields=3 |
| `b03c1ee1-3335-49ab-ac60-ee1bc2faff20` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=19, fields=3 |

#### Vapurların Yıllara Göre Yolcu ve Araç Taşıma Sayıları

`yillara-gore-yolcu-ve-arac-tasima-sayilari` · package `40918af7-dd85-4ac7-88a4-31b46ed05250` · İZDENİZ A.Ş. · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `002074cf-4877-4885-98a8-ba8666e8f392` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=26, fields=5 |
| `65c6d14b-5b7b-475d-89ac-1c9ed65a4042` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=25, fields=5 |

#### Yıllık İlçe Bazında Abone Sayıları

`yillik-ilce-bazinda-abone-sayilari` · package `ad72206b-dfac-4d91-a106-429a862f2ba1` · İZSU · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1d981da9-cff7-43ed-8794-6a2753fe40a8` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=184731, fields=5 |
| `62f4cf31-9ca8-4713-9967-6f1d719e22ad` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=184557, fields=5 |

#### Yıllık İlçe ve Mahalle Bazlı Su Tüketim Miktarları

`yillik-ilce-ve-mahalle-bazli-su-tuketim-miktarlari` · package `98fe31a5-3d2f-46b5-b548-0102a4648e6a` · İZSU · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `7a7485e5-2f04-4daf-9cc0-75ef1c24bc23` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1143347, fields=10 |
| `f97d83ca-9504-43f9-8373-f9f9d2455520` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1048575, fields=10 |

#### Yıllık Su, Atık Su ve K.Ö.P. Tarifeleri

`yillik-tarife-bilgileri-artislari` · package `0cac8e06-2fa3-49f3-af2b-2e203c891b33` · İZSU · 2 resources · CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4fb208b2-6af3-4158-a9b4-a15ecabcd073` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1876, fields=7 |
| `a523da27-7756-439b-83ed-1da073d8dc86` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=1876, fields=7 |

#### Yiyecek, İçecek Büfeleri

`yiyecek-icecek-bufeleri` · package `e47cb0fb-0c14-413e-9a3b-905064e49365` · Grand Plaza Gıda Otelcilik ve Turizm İşletmeleri A.Ş. · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `de21385e-e20a-468b-b7ea-9bd9ac286570` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=9, fields=7 |

#### Zirai Ambalaj Atıklarının Toplanması

`zirai-ambalaj-atiklarinin-toplanmasi` · package `9607dcdf-4d70-4ef3-801f-c0d9d78d06c7` · Tarımsal Hizmetler Dairesi Başkanlığı · 1 resources · CSV

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c48b323c-c863-4e66-9081-0d0d1e67c87c` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=41, fields=10 |

#### Zübeyde Hanım Huzurevi,Bakımevi ve Rehabilitasyon Merkezi İstatistikleri

`zubeyde-hanim-huzurevi-istatistikleri` · package `7647f4d2-cf49-4897-98e7-3687ecd01768` · Sosyal Hizmetler Dairesi Başkanlığı · 3 resources · API;CSV;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4638caa9-d2e6-4150-a570-c73731f366bc` | CSV | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8082, fields=13 |
| `55351cfa-d3fb-4b08-9174-fbc0999d43fc` | XLSX | yes | Supported through generic CKAN client (ckan-datastore) | datastore_search OK, total=8200, fields=13 |
| `e33ceaf8-1647-4ac9-917c-b93b0d200829` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

### Accessible through generic CSV/resource download only (28)

#### Askıdan Alınan Fatura Listesi

`askidan-alinan-fatura-listesi` · package `3253803d-1caa-40f7-94e4-6ee4b47d97ac` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5d38b964-8990-4884-93e4-8f7ed89a531c` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 404 \| follow-up: reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/askidan-alinan-fatura-listesi -> 404 in 0.2s '' ; GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/askida-fatura-listesi?$top=1&$count=true -> 200 in 0.1s JSON '{"@odata.count":22483,"value":[{"faturaAdet":37,"ilce":"KARABAĞLAR","mahalle":"GÜNALTAY"' |

#### Baraj Su Kalite Raporları

`baraj-su-kalite-raporlari` · package `a0c0852d-6e57-437c-9fc9-199d509a2162` · İZSU · 1 resources · API

Related, unverified: izsu.getBarajSuKaliteRaporlari -> https://openapi.izmir.bel.tr/api/izsu/barajsukaliteraporlari [HTTP 410]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d1b2d88f-8976-45a5-9cc5-af6e18dfadb4` | API | no | Accessible through generic CSV/resource download only (parsed) | templated URL; not probed without parameters \| follow-up: reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsuApi/WaterQualityAnalysisReport?damFellFacilityId=c7623aa5-5e0d-4fa5-5f6e-08de4e88add2&analysisDate=2024-01-01 -> 200 in 0.4s JSON '{"data":[],"statusCode":200,"ok":true,"errorMessage":null}' ; GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsuApi/WaterQualityAnalysisReport?damFel |

#### Baraj Listesi

`baraj-ve-kuyular` · package `805647d1-997e-478a-abff-671902f7003a` · İZSU · 1 resources · API

Related, unverified: izsu.getBarajVeKuyuList -> https://openapi.izmir.bel.tr/api/izsu/barajvekuyular [HTTP 410]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `906b36cd-ad8b-4113-8155-525fe84c4ff0` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Bisiklet Altyapı Haritası

`bisiklet-altyapi-haritasi` · package `e3553de7-c06d-4082-892b-974d2187a234` · Ulaşım Dairesi Başkanlığı · 2 resources · GEOJSON;HTML

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `966cffaa-ccf1-4306-8da9-ac0cffbebb88` | GEOJSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/octet-stream; content sniff=json |
| `f98e23c5-2c5d-4f1c-ad7d-01507e877792` | HTML | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 text/html; charset=utf-8; content sniff=html/xml |

#### Dilekçe Sayıları ve Kapanma Süreleri

`dilekce-sayilari-ve-kapanma-sureleri` · package `711e6e72-f98c-4130-94e2-52bcb235a9a2` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `2b227abf-1fb2-434f-8725-dc4bd1beebe2` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Durağa Yaklaşan Otobüsler

`duraga-yaklasan-otobusler` · package `e44a41e6-13e9-4f81-b821-ccbdeb43b88f` · ESHOT · 1 resources · API

Related, unverified: eshot.getDuragaYaklasanOtobusList -> https://openapi.izmir.bel.tr/api/iztek/duragayaklasanotobusler/{durakId} (HTTP 200 for 41154)

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0f26d368-0ba3-493c-a7dc-d56bfd17d5ec` | API | no | Accessible through generic CSV/resource download only (parsed) | templated URL; not probed without parameters \| follow-up: reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriEshot/Araclar/DuragaYaklasanOtobusler?durakKodu=41154 -> 200 in 0.2s JSON '{"Kod":0,"DataId":null,"Mesaj":"Veriler hazırlandı","Data":{"data":[{"angle":259.9,"line' |

#### Otobüs Durakları

`eshot-otobus-duraklari` · package `297ae894-3318-418b-ab1a-4825f959b72d` · ESHOT · 1 resources · API

Related, unverified: eshot.getDuraklar -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-duraklari.csv [HTTP 206]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `6c1bc17e-676b-4553-958f-d42cb27f6680` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Otobüs Hatları

`eshot-otobus-hat-listesi` · package `2849e560-affa-4e50-bf84-f3de5e65da83` · ESHOT · 2 resources · API

Related, unverified: eshot.getHatlar -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hatlari.csv [HTTP 206]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `b6805c88-d39b-4278-b5f5-1d81f9a56b48` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |
| `bd6c84f8-49ba-4cf4-81f8-81a0fbb5caa3` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Haftalık Su Analiz Sonuçları

`haftalik-analiz-sonuclari` · package `e0366572-064b-4d46-9117-b73bfc91e333` · İZSU · 1 resources · API

Related, unverified: izsu.getHaftalikSuAnalizi -> https://openapi.izmir.bel.tr/api/izsu/haftaliksuanalizleri [HTTP 410]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `50e6226c-7655-4e8f-84f8-7e004af7d64b` | API | no | Accessible through generic CSV/resource download only (parsed) | templated URL; not probed without parameters \| follow-up: reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsuApi/WaterQualityAnalysisReport/WithTypeList?damFellFacilityId=c7623aa5-5e0d-4fa5-5f6e-08de4e88add2 -> 200 in 0.1s JSON '{"analysisDate":"2026-03-02","data":{"analysisDate":"2026-03-02","damWellFacility":{"id":"' |

#### İlk Abonelik Gerçekleşme Süreleri

`ilk-abonelik-gerceklesme-sureleri` · package `52e081e2-1f25-461c-b958-06d5fc0f93aa` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `da962f89-0ce3-4527-af1b-e99cf56b2826` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### İlk Kanal Abonelik Gerçekleşme Süreleri

`ilk-kanal-abonelik-gerceklesme-sureleri` · package `087d1ef3-b330-4052-9ab9-ed71c49349b9` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `4716be63-88e9-4511-983d-2c966d389b1f` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### İzmir Büyükşehir Belediyesi Mali Yılı Bütçeleri

`izmir-buyuksehir-belediyesi-mali-yili-butceleri` · package `b80a9859-fbcd-4f08-905a-712c47f6e1d7` · Mali Hizmetler Dairesi Başkanlığı · 17 resources · PDF

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `030708b3-0153-4585-a1c5-8224629e5425` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `323009a2-ec7a-4a45-953d-1ef5fe6e46fa` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `43a1ab62-fe5c-4821-9276-9b7764008987` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `4637a8cb-385e-478c-936d-42036166de51` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `47e6a903-27f9-46f9-a12b-0bb69b820bb4` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `4ad439ab-f0a0-4407-b8b6-41b7ef46455c` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `6a48cef7-5dbc-415e-a26e-f31ef615c3c4` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `7daef455-2d50-4fdc-acde-0156df8b20eb` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `9cb391a8-89cb-4900-b626-8d4903649a00` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `c64cfd5a-ea7e-4136-958f-28d048ee438c` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `c7c20679-824c-4a26-865e-4173b466cb2f` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `d0e4a533-982e-4863-901e-3adec584cabc` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `d4769071-339b-4185-a895-60ee0c79f660` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `dfa3afb1-1382-463e-80c2-771508da9cdf` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `e4adbefe-78d6-427e-81f4-c4545d697d2a` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `e71fe878-f4fd-418c-86ff-c0c188514cf5` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `f8e9a644-8c27-40d1-b628-250639178a16` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |

#### İzmir Büyükşehir Belediyesi Mali Yılı Kesin Hesapları

`izmir-buyuksehir-belediyesi-mali-yili-kesin-hesaplari` · package `21777d99-ad60-4088-a59a-ed1b3e119e1c` · Mali Hizmetler Dairesi Başkanlığı · 16 resources · PDF

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `05acb246-dcbc-4b2e-b610-5dca9fe354a2` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `2abeaa4c-97b2-4e9c-a52e-6d3041ce5b55` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `36cbeaa1-0da7-4e1d-8b2e-cc1d12a39d6e` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `4c76d6ce-1c2a-40f6-9584-e88982961d58` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `5d654203-5bf2-4903-9922-738a6a11695b` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `63b7aa82-4849-483c-932e-96c4ee470908` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `64fc06bd-960d-4bcc-b357-21545ec7e7fa` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `77796093-aaa7-4ff2-a61f-070bdef0e43e` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `991830f5-33fc-4fde-a6ff-113bd59e1140` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `b5acfd46-32d9-45a9-bd8f-150b72f8e75c` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `cd4e6d0f-9815-497d-8a39-d822849cad33` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `cf71f274-7ea0-4f74-914e-0d5f3216be8e` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `d17cfd03-c21f-49f2-af99-9eef6bf03f2d` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `daba9db9-b250-4154-a219-f50968dffd16` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `e018f596-69eb-4f60-8bb9-c71941ba4e6a` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `f0cc2631-4132-4a4a-b1af-d28090a186ee` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 application/pdf; content sniff=pdf |

#### İzmir Deprem Senaryosu Ve Deprem Master Planı

`izmir-deprem-senaryosu-ve-deprem-master-plani` · package `d64bd7bb-7334-44c5-856b-6705b75e81ad` · Afet İşleri ve Risk Yönetimi Dairesi Başkanlığı · 1 resources · HTML

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `55e1be70-6dea-495b-89e9-c56190e44f77` | HTML | no | Accessible through generic CSV/resource download only (raw-bytes) | request failed: <urlopen error timed out> \| follow-up: reachable: GET https://www.izmir.bel.tr/izmirdeprem/index.html -> 200 in 3.8s '<!DOCTYPE html>\r\n<html lang="tr">\r\n<head>\r\n  <meta charset="utf-8">\r\n  <title>İzmir Depre' ; GET http://www.izmir.bel.tr/izmirdeprem/index.html -> None in 75.0s '<urlopen error [Errno 60] Operation timed out>' |

#### İzmir Depremi Ortak Akıl Buluşması

`izmir-depremi-ortak-akil-bulusmasi` · package `dff6c2ac-8ac9-4609-9dde-a30ec012acd4` · Afet İşleri ve Risk Yönetimi Dairesi Başkanlığı · 1 resources · PDF

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `075eb45a-5829-4bc9-bcfb-9abe5bbc8c5f` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |

#### İzmir Şehir Haritası

`izmir-sehir-haritasi` · package `9292e9ab-3832-45a7-99e6-b1c5c6e35264` · Akıllı Şehir ve Kent Bilgi Sistemleri Dairesi Başkanlığı · 1 resources · GEOJSON

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `c4b1da96-c547-4cca-a9a7-4053d0fee54f` | GEOJSON | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/octet-stream; content sniff=json |

#### İzmir Stratejik Gürültü Haritası

`izmir-stratejik-gurultu-haritasi` · package `11afe69f-fac1-4b92-b321-a1e448a285f8` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 19 resources · PDF

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `01521d3d-8bf4-46a1-b525-e6b7fe64b27c` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `07f37d60-379c-4797-ba7c-909c6b9ddc00` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `2a510b80-10da-4a03-9d24-459c1030174d` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `334f1211-7570-49ae-88f2-760ef32f026c` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `3d51e291-c76d-49dc-a080-cd9edd67fa25` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `50bb4776-d086-4d4a-8dae-7989c08ee6ee` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `51801635-3b56-4dcc-8f26-41bfd5de254a` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `5853c691-2fec-47e8-80c0-bc71ce6ace27` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `59a562be-0964-41c8-b30c-9c8ca05240cf` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `6e79ed31-b774-441a-8352-41a31857266d` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `73a48a76-6a6b-41c3-8c97-f5610869afb9` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `9573d059-324c-4c0d-868c-b89ef1b5c894` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `9f3ac46a-42af-4240-9949-f92968a0d15e` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `cf3cc160-a4d1-49f2-8caa-b0788a049eae` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `d07d2406-9405-4f64-aa17-5eb5a41ed5a8` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `d250ccc3-5127-47fa-96ac-d0911f2df8ef` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `df1bcc92-39f3-4439-bd94-ece0aa9cdba3` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `f294786d-44c7-4bf5-ba9b-deb275beba9b` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |
| `f8df6d79-a68e-4768-a4c9-ec5e8b421339` | PDF | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/pdf; content sniff=pdf |

#### İzmir Ulaşım Rehberi

`izmir-ulasim-rehberi` · package `faaf4297-3b08-48d5-b4b3-76757f36010e` · Ulaşım Dairesi Başkanlığı · 1 resources · HTML

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `ef6aefc7-b5ba-4d46-87f8-72d0c485d05f` | HTML | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 text/html; charset=utf-8; content sniff=html/xml |

#### İzsu Tarife Listesi

`izsu-tarife-listesi` · package `f1fb8079-e628-482e-b1ef-fdfcea5af542` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0620b2ba-baf2-4431-a4dc-93a6d79d6832` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Mavi Bayraklı Plajlar Konum Verisi

`mavi-bayrakli-plajlar` · package `bfdb8be6-737c-4b07-a1d7-21f7f9cf3ee3` · Çevre Koruma Ve Kontrol Dairesi Başkanlığı · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `95815397-9cb1-4730-b5f3-0826db6fa38c` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Meclis Üyeleri

`meclis-uyeleri` · package `c70ac921-230f-49f4-b39f-cc595f59701b` · Yazı İşleri ve Kararlar Dairesi Başkanlığı · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `5ec4f015-d2ff-4fc7-a91d-dda03961c26b` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Otobüs Hareket Saatleri

`otobus-hareket-saatleri` · package `80671270-ae57-4d7a-a148-c892bab5b34f` · ESHOT · 1 resources · API

Related, unverified: eshot.getHareketSaatleri -> https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hareketsaatleri.csv [HTTP 206]

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d6a65288-9f9c-4fcd-98a1-9da2917188f4` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Sonuçlanan İhale Bilgileri

`sonuclanan-ihale-bilgileri` · package `ac54562c-7496-4234-8771-f3d2feac74da` · Satınalma Dairesi Başkanlığı · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d395bd86-70af-4b23-8278-e6547324ecea` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Su Kayıpları Listesi

`su-kayiplari-listesi` · package `901ea8a2-1090-41ed-8418-d0039dfb1268` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `093a4779-b2bb-4ab7-8b4c-0a868bc81092` | API | no | Accessible through generic CSV/resource download only (parsed) | HTTP 200 application/json; charset=utf-8; content sniff=json |

#### Süt Kuzusu Projesi Kapsamında Çocuklara Süt Yardımı

`sut-yardimi` · package `1b115363-9b33-4f63-a8ed-ae29b76ad637` · Sosyal Hizmetler Dairesi Başkanlığı · 3 resources · CSV;HTML;XLSX

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `1f808f5b-dae8-4891-b856-fd844f5db427` | XLSX | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/vnd.openxmlformats-officedocument.spreadsheetml.sheet; content sniff=zip/xlsx |
| `eeeb0134-cce4-433e-8918-4d12c8b74584` | HTML | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 text/html; charset=utf-8; content sniff=html/xml |
| `f1eb50d8-35d4-4bd4-9094-5ec4c6e53b9f` | CSV | no | Accessible through generic CSV/resource download only (parsed) | HTTP 206 application/octet-stream; content sniff=csv-like |

#### Toplu Ulaşım GTFS Verileri

`toplu-ulasim-gtfs-verileri` · package `c9516345-5599-41b7-b54e-f523ead9d110` · Ulaşım Dairesi Başkanlığı · 5 resources · ZIP

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `0809d6dc-ab87-4690-9aee-28abf64f484c` | ZIP | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/x-zip-compressed; content sniff=zip/xlsx |
| `822f89be-48bf-4b36-8ed8-1912511032c4` | ZIP | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/x-zip-compressed; content sniff=zip/xlsx |
| `87cf8842-8d4b-4b09-b34f-5c8a4c9478e1` | ZIP | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/zip; content sniff=zip/xlsx |
| `89394f9a-635f-42fb-92eb-7f93019e28e4` | ZIP | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 text/html; content sniff=html/xml |
| `c2995cbe-2e89-451b-86e7-2cc2a4f4a94a` | ZIP | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 206 application/zip; content sniff=zip/xlsx |

#### Toplu Ulaşım Ücret Tarifeleri

`ulasim-ucret-tarifeleri` · package `a6934121-cc26-45ef-a933-9c6a009754fb` · İzmir İnovasyon ve Teknoloji A.Ş. · 1 resources · HTML

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `8b9ceb5d-3e96-4b8e-ba34-5353dcdd37c4` | HTML | no | Accessible through generic CSV/resource download only (raw-bytes) | HTTP 200 text/html; charset=utf-8; content sniff=html/xml |

#### Yıllık/Aylık Abone Sayıları

`yillik-aylik-abone-sayilari` · package `eca69bae-142e-4b2f-a6d1-c9cbc76e4698` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `23e35599-f1c8-4537-a5fc-b0f86ce1a610` | API | no | Accessible through generic CSV/resource download only (parsed) | templated URL; not probed without parameters \| follow-up: reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-abone-sayilari/2024/1?$top=1 -> 200 in 3.4s JSON '{"value":[{"yil":2024,"aboneTipiAdi":"BELDE ŞANTİYE ABONELERİ","ilceAdi":"ÇEŞME","abo' |

### Ambiguous / requires manual verification (1)

#### Yıllık/Aylık Mahalle Bazlı Su Tüketim Listesi

`yillik-aylik-mahalle-bazli-su-tuketim-listesi` · package `93ec37c1-42c8-4774-84a3-fd2c5505f2b0` · İZSU · 1 resources · API

| Resource ID | Format | Datastore | Result | Evidence |
| --- | --- | --- | --- | --- |
| `d369283b-072a-4515-b415-e2a681295911` | API | no | Ambiguous / requires manual verification (-) | templated URL; not probed without parameters \| follow-up: not reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/2024/1?$top=1 -> None in 120.1s 'The read operation timed out' ; GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/2025/1?$top=1 -> None in 121.8s 'The read operation timed out' |

### Showcase (catalog metadata only) (13)

#### 2014-2021 Yılları Arası Meyve - Sebze Hal Fiyatları İnceleme Raporu

`2014-2021-yillari-arasi-meyve-sebze-hal-fiyatlari-inceleme-raporu` · package `b4d0f955-5b0c-4c6d-94cb-aa4a8abd0b00` · no organization · 0 resources · -

#### Açık Yönetişim Verisi (Open Government Data) Uygulamaları ve İzmir’de Yerel Fiyatlar

`acik-yonetisim-verisi-open-government-data-uygulamalari-ve-izmir-de-yerel-fiyatlar` · package `e68fed7b-75ea-4da4-81a2-6d74313d98b5` · no organization · 0 resources · -

#### Çevre Teması Uçtan Uca Veri Mühendisliği Projesi

`cevre-temasi-uctan-uca-veri-muhendisligi-projesi` · package `b74a6aa5-2b66-4741-a2bc-8f5241901c12` · no organization · 0 resources · -

#### İzmir Akıllı Ulaşım Rehberi Mobil Uygulaması

`izmir-akilli-ulasim-rehberi-mobil-uygulamasi` · package `fba9c5f4-cf10-412d-af2d-84dfa1b7d8d7` · no organization · 0 resources · -

#### İzmir Otobüsüm Nerede Uygulaması

`izmir-otobusum-nerede-uygulamasi` · package `ff521859-d29e-4a6b-9cd9-5a16e2aac748` · no organization · 0 resources · -

#### İzmir Senin Uygulaması

`izmir-senin-uygulamasi` · package `7e315d1b-427e-4f3a-b486-6217c4455207` · no organization · 0 resources · -

#### İzmir ShinyMobile Ulaşım Uygulaması (ISMU App)

`izmir-shinymobile-ulasim-uygulamasi-ismu-app` · package `307870ca-add2-4be7-bac4-2024d5730614` · no organization · 0 resources · -

#### İzmir Taze Piyasa Uygulaması

`izmir-taze-piyasa-uygulamasi` · package `778c8cd7-896d-4489-bcb7-83b3824a9635` · no organization · 0 resources · -

#### İzmir Yakınımda-15 Dakika İzmir

`izmir-yakinimda-15-dakika-izmir` · package `e4f517b2-3a6d-44a8-9eda-ec380116d95f` · no organization · 0 resources · -

#### Kaç Durak Uygulaması

`kac-durak-uygulamasi` · package `4e7b5f5f-5352-4f9b-8f68-657c9842aeef` · no organization · 0 resources · -

#### NosyAPI-API Platformu

`nosyapi-api-platformu` · package `f666c05d-2d47-4c47-ab16-a9b32ffc2468` · no organization · 0 resources · -

#### Parkera - Yapay Zeka Tabanlı Otopark Mobil Uygulaması

`parkera-yapay-zeka-tabanli-otopark-mobil-uygulamasi` · package `601000c2-40f4-4c7a-8d18-8bec8ca7bbb5` · no organization · 0 resources · -

#### R Studio'da Leaflet kütüphanesi ile İzmir Metro Durakları Haritası

`r-studio-da-leaflet-kutuphanesi-ile-izmir-metro-duraklari-haritasi` · package `9f1c378c-882d-4389-b473-6645cfe75128` · no organization · 0 resources · -

