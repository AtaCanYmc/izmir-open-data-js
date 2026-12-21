import json, csv, collections, os, shutil
A = os.environ.get("AUDIT_WORKDIR", ".") + "/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..") + "/"
os.makedirs(OUT + "evidence", exist_ok=True)
m = json.load(open(A + "matched.json"))
D, RS = m["datasets"], m["resources"]
retrieved = open(A + "retrieved_at.txt").read().strip()
probed = open(A + "probed_at.txt").read().strip()
sdkp = {o["url"]: o for o in json.load(open(A + "sdk_url_probes.json"))}
def st(u):
    o = sdkp.get(u); return f"HTTP {o['status']}" if o and o["status"] else "not probed"

RELATED = {
 "barajlarin-doluluk-oranlari": ("izsu.getBarajDolulukOranlari", "https://openapi.izmir.bel.tr/api/izsu/barajdurum"),
 "baraj-su-kalite-raporlari": ("izsu.getBarajSuKaliteRaporlari", "https://openapi.izmir.bel.tr/api/izsu/barajsukaliteraporlari"),
 "baraj-ve-kuyular": ("izsu.getBarajVeKuyuList", "https://openapi.izmir.bel.tr/api/izsu/barajvekuyular"),
 "haftalik-analiz-sonuclari": ("izsu.getHaftalikSuAnalizi", "https://openapi.izmir.bel.tr/api/izsu/haftaliksuanalizleri"),
 "su-uretiminin-aylara-ve-kaynaklara-gore-dagilimi": ("izsu.getSuUretimiDagilimi", "https://openapi.izmir.bel.tr/api/izsu/suuretiminindagilimi/{yil} (HTTP 200 for 2024; catalog lists the route without {yil})"),
 "eshot-otobus-hat-listesi": ("eshot.getHatlar", "https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hatlari.csv"),
 "eshot-otobus-duraklari": ("eshot.getDuraklar", "https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-duraklari.csv"),
 "otobus-hareket-saatleri": ("eshot.getHareketSaatleri", "https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hareketsaatleri.csv"),
 "duraga-yaklasan-otobusler": ("eshot.getDuragaYaklasanOtobusList", "https://openapi.izmir.bel.tr/api/iztek/duragayaklasanotobusler/{durakId} (HTTP 200 for 41154)"),
 "kultur-sanat-etkinlikleri": ("etkinlikler.getList; etkinlikler.getEtkinlikById", "https://openapi.izmir.bel.tr/api/ibb/kultursanat/etkinlikler"),
 "turuncu-cember-sertifikasi-alan-isletmeler-listesi": ("turuncucember.getIsletmeler; turuncucember.getIsletme; turuncucember.getSayilar", "https://openapi.izmir.bel.tr/api/ibb/turuncucember/isletmeler"),
}
for d in D:
    rel = RELATED.get(d["slug"])
    d["unverified_name_related_methods"] = (f"{rel[0]} -> {rel[1]}" + (f" [{st(rel[1])}]" if rel[1] in sdkp else "")) if rel else ""

ORDER = ["Dedicated SDK method", "Supported through generic CKAN client",
         "Accessible through generic CSV/resource download only", "Not currently supported",
         "Ambiguous / requires manual verification", "Showcase (catalog metadata only)"]
D.sort(key=lambda d: (d["package_type"] != "dataset", d["slug"]))
dcols = ["title","slug","package_id","package_type","organization","classification","resource_count","formats","resource_ids","datastore_active_resource_ids","dedicated_methods","dedicated_resource_coverage","metadata_access","unverified_name_related_methods","evidence"]
with open(OUT + "coverage.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, dcols, extrasaction="ignore"); w.writeheader(); w.writerows(D)
rcols = ["dataset_slug","package_id","resource_id","resource_name","format","url","datastore_active","classification","access_mode","dedicated_methods","match_evidence","dedicated_live_check","generic_interfaces","live_check"]
RS.sort(key=lambda r: (r["dataset_slug"], r["resource_id"]))
with open(OUT + "resources.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, rcols, extrasaction="ignore"); w.writeheader(); w.writerows(RS)

ds = [d for d in D if d["package_type"] == "dataset"]
cnt = collections.Counter(d["classification"] for d in ds)
rcnt = collections.Counter(r["classification"] for r in RS)
mcnt = collections.Counter(r["access_mode"] or "none" for r in RS)
fmt = collections.Counter(r["format"] for r in RS)
byslug = collections.defaultdict(list)
for r in RS: byslug[r["dataset_slug"]].append(r)
def esc(s): return str(s).replace("|", "\\|").replace("\n", " ")

L = []
L += ["# İzmir Open Data CKAN coverage audit", "",
 f"- Catalog retrieval: {retrieved} (`package_list`, paginated `package_search` rows=100, `package_show` for every slug).",
 f"- Live resource probes: started {probed}; follow-up probes completed before report generation.",
 "- Repository revision: `95e39eb` (`origin/main`, package 2.5.0). `src/` at the audited checkout is identical to this revision.",
 f"- `package_list`: **262** packages. `package_show`: **249** `dataset` + **13** `showcase`. `package_search` count: 249 (showcases are not indexed by search).",
 f"- Resources: **{len(RS)}** across 249 datasets. Datastore-active: **{sum(r['datastore_active'] for r in RS)}**; every one answered `datastore_search?limit=0` successfully.",
 "- Formats as published: " + ", ".join(f"{k} {v}" for k, v in fmt.most_common()) + ".", "",
 "## Results for 249 datasets", "", "| Classification | Datasets |", "| --- | ---: |"]
for k in ORDER[:5]: L.append(f"| {k} | {cnt.get(k,0)} |")
L += [f"| Total | {len(ds)} |", "", "13 showcase packages (external apps and articles) have zero resources. Their catalog metadata is available through `api.ckan.getPackage(id)`; they are listed at the end and excluded from the counts above.", "",
 "Resource-level results (632 resources):", "", "| Resource classification | Resources |", "| --- | ---: |"]
for k in ORDER[:5]: L.append(f"| {k} | {rcnt.get(k,0)} |")
L += ["", "Access mode of resources: " + ", ".join(f"`{k}` {v}" for k, v in mcnt.most_common()) + ". `parsed` means `getCSV` or `get` returns parsed rows or JSON; `raw-bytes` means only `fetchRaw` applies (PDF, XLSX/XLS not in Datastore, ZIP, HTML); GeoJSON and JSON files on acikveri.bizizmir.com count as parsed through `get` with a `baseUrl` override.", "",
 "## Method", "",
 "### Evidence sources", "",
 "1. **Executed SDK code paths.** Every method on every `IzmirAPI` namespace (35 namespaces, 173 methods) was called with a recording `fetch` injected through `IzmirClientOptions.fetch`. No network was used. Enum and date parameters were exercised with real values (`tramvay.getDurakMesafeleri` with all four `TramvayHatTipi` values; date methods with a `Date`). The recorded request URLs are in [evidence/sdk_calls.json](evidence/sdk_calls.json). Script: [evidence/record.mjs](evidence/record.mjs).",
 "2. **Static source scan.** Every URL and UUID literal in `src/**/*.ts` was compared with the recorded URLs. Only JSDoc `Kaynak:` links and the `cigili` map entry were outside the first run; the `cigili` entry was then exercised. JSDoc links are not counted as implementation evidence.",
 "3. **Live checks.** `datastore_search?limit=0` for every Datastore-active resource; a ranged GET with content sniffing for every other resource; concrete-parameter requests for templated APIs; a GET for each non-parameterized URL the SDK requests ([evidence/](evidence/)).", "",
 "### Matching rules", "",
 "- **Dedicated SDK method:** a recorded SDK request URL contains the resource UUID, or equals the resource URL after normalization (scheme, `www.`, query string and trailing slash removed; case-insensitive). Catalog path templates such as `{yyyy-MM-dd}` match SDK path parameters segment by segment. Name similarity alone never produces this result.",
 "- **Supported through generic CKAN client:** the resource is Datastore-active and `datastore_search` answered. Interfaces: `api.ckan.searchDatastore`, `api.ckan.query()`, `api.ckan.dumpDatastore`, `paginateDatastore`, `streamDatastoreNDJSON`, CLI `datastore`/`stats`, MCP `query_datastore`/`summarize_datastore` ([src/endpoints/ckan.ts](../src/endpoints/ckan.ts), [src/common/utils/pagination.ts](../src/common/utils/pagination.ts)).",
 "- **Accessible through generic CSV/resource download only:** the resource URL answered (directly or with concrete template parameters) and is not Datastore-active. Parsed access: `IzmirClient.getCSV(url, delimiter)` / `streamCSVRows` for CSV on any host ([src/client.ts:488](../src/client.ts)); `IzmirClient.get(path)` for JSON under `https://openapi.izmir.bel.tr/api/` (CLI `izmir-cli get` for `ibb/*`); `new IzmirClient({ baseUrl }).get(path)` for JSON on other hosts. Raw access: the public `IzmirClient.fetchRaw(url)` returns the `Response` for any URL ([src/client.ts:223](../src/client.ts)). `getCSV`, `fetchRaw` and `get` are SDK-only: they are not exposed by MCP (`client` is a blocked property in `src/mcp/index.ts:12`) and are not documented in `docs/`.",
 "- **Not currently supported:** no published resource is reachable through any interface above.",
 "- **Ambiguous / requires manual verification:** the only candidate resources timed out or could not be confirmed with valid parameters.",
 "- A dataset takes the best result among its resources, in the order listed. Every package also has metadata access through `api.ckan.getPackage` (CLI `inspect`, MCP `inspect_dataset`); metadata alone does not count as data access.", "",
 "## Findings that need attention", "",
 "### SDK methods whose upstream source fails", "",
 "These methods request URLs that returned an error during the audit. None of these URLs is published as a resource in the current catalog.", "",
 "| Method | Request URL | Live result | Catalog status |", "| --- | --- | --- | --- |"]
FAIL_NOTE = {
 "izsu/barajdurum": ("izsu.getBarajDolulukOranlari", "Catalog moved to acikveriwapi `DamWaterStatus` and an active Datastore CSV."),
 "izsu/barajsukaliteraporlari": ("izsu.getBarajSuKaliteRaporlari", "Catalog moved to acikveriwapi `WaterQualityAnalysisReport`."),
 "izsu/barajvekuyular": ("izsu.getBarajVeKuyuList", "Catalog moved to acikveriwapi `DamWellFacility`."),
 "izsu/haftaliksuanalizleri": ("izsu.getHaftalikSuAnalizi", "Catalog moved to acikveriwapi `WaterQualityAnalysisReport/WithTypeList`."),
 "izsu/arizakaynaklisukesintileri": ("izsu.getArizaKaynakliKesintiList", "No current catalog dataset found."),
 "izulas/bisim/istasyonlar": ("bisim.getIstasyonList", "No BİSİM station dataset in the current catalog."),
 "ibb/cbs/hipodrom": ("spor.getHipodromList", "No current catalog resource."),
 "ibb/cbs/sporsalonlari": ("spor.getSporSalonlariList", "No current catalog resource."),
 "ibb/cbs/stadyumlar": ("spor.getStadyumlarList", "No current catalog resource."),
 "tramvay/sefer": ("tramvay.getSeferList", "Catalog lists `tramvay/seferler/{seferId}` (matched to `getSeferSiklikList`)."),
}
for u, o in sorted(sdkp.items()):
    if o["status"] not in (200, 206):
        key = next((k for k in FAIL_NOTE if u.endswith(k)), None)
        meth, note = FAIL_NOTE.get(key, ("?", ""))
        L.append(f"| `{meth}` | {u} | HTTP {o['status']} | {note} |")
L += ["", "### Catalog resources reached through a different route than published", "",
 "- **Askıdan Alınan Fatura Listesi:** the published URL `AcikVeriIzsu/askidan-alinan-fatura-listesi` returns HTTP 404. The publisher's İZSU OpenAPI document (`https://acikveriwapi.izmir.bel.tr/openapi/izsu.json`) lists `GET /AcikVeriIzsu/askida-fatura-listesi` (summary \"Askıda Fatura\"), which returned HTTP 200 with `@odata.count` 22483 and fields `faturaAdet`, `ilce`, `mahalle`. Classified as generic access through `new IzmirClient({ baseUrl: \"https://acikveriwapi.izmir.bel.tr/\" }).get(\"AcikVeriIzsu/askida-fatura-listesi\")`; the catalog link itself is broken.",
 "- **İzmir Deprem Senaryosu ve Deprem Master Planı:** the published `http://` URL timed out twice; the `https://` URL returned HTTP 200 HTML.",
 "- **Afet ve Acil Durum Toplanma Alanları:** the PDF resource `https://www.bizizmir.com/assets/ACIL_DURUM_KITAPCIK.pdf` returns HTTP 404. The dataset remains dedicated through its API resource.",
 "- **Tarımsal Destekler:** one resource labeled CSV serves an XLSX file (content type `application/vnd.openxmlformats…`, ZIP signature).",
 "- **Otopark Doluluk ve Lokasyon Bilgileri:** the resource probe timed out at 45 s and a 90 s retry also timed out; the same URL requested by `otopark.getList` / `izum.getOtoparklar` later returned HTTP 200. The endpoint is intermittent.", "",
 "### Related SDK methods not counted as dedicated", "",
 "These datasets have an SDK method for the same subject, but the method requests a URL that the dataset does not publish. They are classified by their published resources. Equivalence of the payloads was not verified.", "",
 "| Dataset | Classification | Related method and its request URL |", "| --- | --- | --- |"]
for d in ds:
    if d["unverified_name_related_methods"]:
        L.append(f"| {esc(d['title'])} (`{d['slug']}`) | {d['classification']} | {esc(d['unverified_name_related_methods'])} |")
L += ["", "### SDK methods with no catalog counterpart", "",
 "`kamu.getMaskematikNoktalariList` (HTTP 200), `iztek.getAskidaIzmirimKartIstatistik` (HTTP 200), `iklim.getGununHavaKalitesi` (HTTP 200; same service family as the dedicated `hava-kalitesi-olcum-degerleri` resource), and `eshot.scrapEshotSiraliDurakListesi` (scrapes `www.eshot.gov.tr`, not probed) request URLs that no catalog resource lists. The failing methods in the first table also belong here.", "",
 "## All datasets", "",
 "Resource-level detail for every row is in [resources.csv](resources.csv); dataset rows are in [coverage.csv](coverage.csv).", ""]
for k in ORDER:
    grp = [d for d in D if d["classification"] == k]
    if not grp: continue
    L += [f"### {k} ({len(grp)})", ""]
    for d in grp:
        L.append(f"#### {esc(d['title'])}")
        L.append("")
        L.append(f"`{d['slug']}` · package `{d['package_id']}` · {d['organization'] or 'no organization'} · {d['resource_count']} resources · {d['formats'] or '-'}")
        if d["dedicated_methods"]:
            L.append(f"\nDedicated: {esc(d['dedicated_methods'])} (resource coverage {d['dedicated_resource_coverage']})")
        if d["unverified_name_related_methods"]:
            L.append(f"\nRelated, unverified: {esc(d['unverified_name_related_methods'])}")
        L.append("")
        if byslug[d["slug"]]:
            L += ["| Resource ID | Format | Datastore | Result | Evidence |", "| --- | --- | --- | --- | --- |"]
            for r in byslug[d["slug"]]:
                ev = r["match_evidence"] or r["live_check"]
                if r["dedicated_methods"]:
                    ev = r["dedicated_methods"] + "; " + r["match_evidence"] + (("; live: " + r["dedicated_live_check"]) if r["dedicated_live_check"] else "")
                L.append(f"| `{r['resource_id']}` | {r['format'] or '-'} | {'yes' if r['datastore_active'] else 'no'} | {r['classification']} ({r['access_mode'] or '-'}) | {esc(ev)[:400]} |")
            L.append("")
open(OUT + "coverage.md", "w", encoding="utf-8").write("\n".join(L) + "\n")

U = ["# Datasets with no access through a supported package interface", "",
 f"Catalog retrieved {retrieved}. Scope: 249 datasets. Every package keeps catalog metadata access through `api.ckan.getPackage`.", ""]
nos = [d for d in ds if d["classification"] == "Not currently supported"]
amb = [d for d in ds if d["classification"].startswith("Ambiguous")]
U += [f"## Not currently supported ({len(nos)})", ""]
U += ["No dataset falls in this category. Every dataset has at least one resource that answered through a dedicated method, the generic CKAN Datastore client, or generic CSV/JSON/raw download.", ""] if not nos else [f"- {d['title']} (`{d['slug']}`)" for d in nos] + [""]
U += [f"## Ambiguous / requires manual verification ({len(amb)})", ""]
for d in amb:
    r = byslug[d["slug"]][0]
    U += [f"- **{d['title']}** (`{d['slug']}`, package `{d['package_id']}`, resource `{r['resource_id']}`). Sole resource: `{r['url']}`. Live: {esc(r['live_check'])}. The publisher's OpenAPI document lists the route with required `yil`/`ay` path parameters. If it answers, `new IzmirClient({{ baseUrl: \"https://acikveriwapi.izmir.bel.tr/\" }}).get(\"AcikVeriIzsu/yillik-mahalle-bazli-tuketim-oranlari/<yil>/<ay>\")` would reach it; no response was obtained, so access is unverified.", ""]
U += ["## Datasets reachable only as raw bytes", "",
 "These datasets have no dedicated method, no Datastore resource and no CSV/JSON resource. The only interface is `IzmirClient.fetchRaw(url)`, which returns the HTTP response without parsing. Callers must parse PDF, XLSX, ZIP (GTFS) or HTML themselves. The İZDENİZ GTFS link serves an HTML page instead of a ZIP.", ""]
for d in ds:
    rr = byslug[d["slug"]]
    if d["classification"].startswith("Accessible") and all(r["access_mode"] in ("raw-bytes", "") for r in rr):
        U.append(f"- {d['title']} (`{d['slug']}`): {d['formats']}")
open(OUT + "unavailable-datasets.md", "w", encoding="utf-8").write("\n".join(U) + "\n")

for f in ["package_list.json", "sdk_calls.json", "sdk_url_probes.json", "probes.json", "followup.json", "record.mjs", "probe.py", "match.py", "gen.py", "retrieved_at.txt", "izsu-openapi.json"]:
    shutil.copy(A + f, OUT + "evidence/" + f)
cat = {n: json.load(open(f"{A}show/{n}.json"))["result"] for n in open(A + "names.txt").read().split()}
json.dump(cat, open(OUT + "evidence/ckan-catalog.json", "w"), ensure_ascii=False)
print(cnt, len(D), len(RS))
