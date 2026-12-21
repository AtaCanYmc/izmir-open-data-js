# Datasets with no access through a supported package interface

Catalog retrieved 2026-12-21T01:48:24Z. Scope: 249 datasets. Every package keeps catalog metadata access through `api.ckan.getPackage`.

## Not currently supported (0)

No dataset falls in this category. Every dataset has at least one resource that answered through a dedicated method, the generic CKAN Datastore client, or generic CSV/JSON/raw download.

## Ambiguous / requires manual verification (1)

- **Yıllık/Aylık Mahalle Bazlı Su Tüketim Listesi** (`yillik-aylik-mahalle-bazli-su-tuketim-listesi`, package `93ec37c1-42c8-4774-84a3-fd2c5505f2b0`, resource `d369283b-072a-4515-b415-e2a681295911`). Sole resource: `https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/{yyyy}/{MM}`. Live: templated URL; not probed without parameters \| follow-up: not reachable: GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/2024/1?$top=1 -> None in 120.1s 'The read operation timed out' ; GET https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/2025/1?$top=1 -> None in 121.8s 'The read operation timed out'. The publisher's OpenAPI document lists the route with required `yil`/`ay` path parameters. If it answers, `new IzmirClient({ baseUrl: "https://acikveriwapi.izmir.bel.tr/" }).get("AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/<yil>/<ay>")` would reach it; no response was obtained, so access is unverified.

## Datasets reachable only as raw bytes

These datasets have no dedicated method, no Datastore resource and no CSV/JSON resource. The only interface is `IzmirClient.fetchRaw(url)`, which returns the HTTP response without parsing. Callers must parse PDF, XLSX, ZIP (GTFS) or HTML themselves. The İZDENİZ GTFS link serves an HTML page instead of a ZIP.

- İzmir Büyükşehir Belediyesi Mali Yılı Bütçeleri (`izmir-buyuksehir-belediyesi-mali-yili-butceleri`): PDF
- İzmir Büyükşehir Belediyesi Mali Yılı Kesin Hesapları (`izmir-buyuksehir-belediyesi-mali-yili-kesin-hesaplari`): PDF
- İzmir Deprem Senaryosu Ve Deprem Master Planı (`izmir-deprem-senaryosu-ve-deprem-master-plani`): HTML
- İzmir Depremi Ortak Akıl Buluşması (`izmir-depremi-ortak-akil-bulusmasi`): PDF
- İzmir Stratejik Gürültü Haritası (`izmir-stratejik-gurultu-haritasi`): PDF
- İzmir Ulaşım Rehberi (`izmir-ulasim-rehberi`): HTML
- Toplu Ulaşım GTFS Verileri (`toplu-ulasim-gtfs-verileri`): ZIP
- Toplu Ulaşım Ücret Tarifeleri (`ulasim-ucret-tarifeleri`): HTML
