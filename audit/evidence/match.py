import json, re, csv, collections, urllib.parse as up, sys, unicodedata, os
A = os.environ.get("AUDIT_WORKDIR", ".") + "/"
names = open(A + "names.txt").read().split()
pk = [json.load(open(f"{A}show/{n}.json"))["result"] for n in names]
probes = {o["resource_id"]: o for o in json.load(open(A + "probes.json"))}
calls = json.load(open(A + "sdk_calls.json"))
follow = json.load(open(A + "followup.json")) if len(sys.argv) > 1 else {}

def norm_url(u):
    p = up.urlparse(u.strip())
    host = p.netloc.lower().removeprefix("www.")
    path = up.unquote(p.path).lower().rstrip("/")
    return host, [s for s in path.split("/") if s]

WILD_REC = re.compile(r"^(arg\d|\d{4}-\d{2}-\d{2}|0)$")
WILD_PORTAL = re.compile(r"^\{.*\}$")
rec = []  # (method, host, segs, full_url)
for c in calls:
    for u in c["urls"]:
        h, s = norm_url(u)
        rec.append((c["method"], h, s, u))

def seg_match(a, b, a_wild, b_wild):
    return a == b or a_wild.match(a) or b_wild.match(b)

def dedicated_for(r):
    out = set()
    rid = r["id"]
    u = (r.get("url") or "").strip()
    for m, h, s, full in rec:
        if rid in full:
            out.add((m, "resource UUID " + rid + " in request URL"))
    if u:
        ph, ps = norm_url(u)
        for m, h, s, full in rec:
            if h == ph and len(s) == len(ps) and all(seg_match(x, y, WILD_REC, WILD_PORTAL) for x, y in zip(s, ps)):
                out.add((m, "request URL " + full.split("?")[0] + " matches resource URL"))
    return sorted(out)

def tr_norm(t):
    t = t.lower().translate(str.maketrans("çğıöşüâî", "cgiosuai"))
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", t)

# source line index for evidence
import glob
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..") + "/"
srcmap = {}
for f in glob.glob(SRC + "src/endpoints/*.ts"):
    lines = open(f, encoding="utf-8").read().splitlines()
    ns = f.split("/")[-1][:-3]
    for i, l in enumerate(lines, 1):
        mm = re.match(r"\s{8}(?:async )?([a-zA-Z0-9]+)(?:<[^>]*>)?\(", l)
        if mm:
            srcmap[f"{ns}.{mm.group(1)}"] = f"src/endpoints/{ns}.ts:{i}"
def loc(m):
    return srcmap.get(m, "?")

GENERIC_DS = "api.ckan.searchDatastore / api.ckan.query().execute / api.ckan.dumpDatastore / paginateDatastore (src/endpoints/ckan.ts, src/common/utils/pagination.ts); CLI datastore; MCP query_datastore"
rows_r, rows_d = [], []
sdkp = {}
for o in json.load(open(A + "sdk_url_probes.json")):
    sdkp[o["url"]] = f"HTTP {o['status']}" if o["status"] else f"failed ({o.get('err','')[:40]})"
RANK = {"Dedicated SDK method": 0, "Supported through generic CKAN client": 1,
        "Accessible through generic CSV/resource download only": 2,
        "Ambiguous / requires manual verification": 3, "Not currently supported": 4}

for p in pk:
    res_classes, ded_all, notes = [], set(), []
    rrows = []
    for r in p["resources"]:
        u = (r.get("url") or "").strip()
        pr = probes.get(r["id"], {})
        fu = follow.get(r["id"])
        ded = dedicated_for(r)
        ded_all |= {m for m, _ in ded}
        host = up.urlparse(u).netloc.lower()
        interfaces, live = [], ""
        if r.get("datastore_active"):
            if pr.get("ds_ok"):
                interfaces.append(GENERIC_DS)
                live = f"datastore_search OK, total={pr.get('ds_total')}, fields={pr.get('ds_fields')}"
            else:
                live = "datastore_search failed: " + str(pr.get("ds_error"))
        else:
            st = pr.get("probe")
            if st == "ok":
                live = f"HTTP {pr.get('status')} {pr.get('ctype','')}; content sniff={pr.get('sniff')}"
            elif st == "templated-url":
                live = "templated URL; not probed without parameters"
            elif st == "http-error":
                live = f"HTTP {pr.get('status')}"
            elif st == "error":
                live = "request failed: " + pr.get("err", "")
            else:
                live = st or ""
            if fu:
                live += " | follow-up: " + fu["result"]
        reachable = (r.get("datastore_active") and pr.get("ds_ok")) or pr.get("probe") == "ok" or (fu and fu.get("ok"))
        sniff = pr.get("sniff") or (fu or {}).get("sniff")
        parsed = ""
        if u and not r.get("datastore_active"):
            if sniff == "csv-like":
                head = (fu or {}).get("delim") or ""
                parsed = "IzmirClient.getCSV(url, delimiter) / streamCSVRows (src/client.ts:488)"
            elif host == "openapi.izmir.bel.tr" and "/api/" in u:
                path = up.urlparse(u).path.split("/api/", 1)[1]
                parsed = f'IzmirClient.get("{path}") (src/client.ts:294)' + (f"; CLI izmir-cli get {path[4:]}" if path.startswith("ibb/") else "")
            elif sniff == "json" or (fu or {}).get("json"):
                base = f"{up.urlparse(u).scheme}://{host}/"
                parsed = f'new IzmirClient({{ baseUrl: "{base}" }}).get(path) (src/client.ts:294, baseUrl override)'
            if reachable or "{" in u:
                raw = "IzmirClient.fetchRaw(url) raw Response (src/client.ts:223)"
                interfaces.append(parsed if parsed else raw)
                if parsed: interfaces.append(raw)
        # resource classification
        if ded:
            cls = "Dedicated SDK method"
        elif r.get("datastore_active") and pr.get("ds_ok"):
            cls = "Supported through generic CKAN client"
        elif reachable:
            cls = "Accessible through generic CSV/resource download only"
        elif "{" in u or pr.get("probe") == "error":
            cls = "Ambiguous / requires manual verification"
        else:
            cls = "Not currently supported"
        res_classes.append(cls)
        access_mode = ("dedicated" if ded else "ckan-datastore" if cls.startswith("Supported") else
                       ("parsed" if parsed else "raw-bytes") if cls.startswith("Accessible") else "")
        rrows.append({
            "dataset_slug": p["name"], "package_id": p["id"], "resource_id": r["id"],
            "resource_name": (r.get("name") or "").strip(), "format": (r.get("format") or "").upper(),
            "url": u, "datastore_active": bool(r.get("datastore_active")),
            "classification": cls, "access_mode": access_mode,
            "dedicated_methods": "; ".join(f"{m} ({loc(m)})" for m in sorted({m for m, _ in ded})),
            "match_evidence": "; ".join(sorted({e for _, e in ded})),
            "generic_interfaces": " | ".join(interfaces),
            "live_check": live,
            "dedicated_live_check": "; ".join(sorted({f"{m}: {sdkp[u]}" for m, _ in ded for (mm, h, ss, u) in rec if mm == m and u in sdkp})),
        })
    if p["type"] == "showcase":
        dcls = "Showcase (catalog metadata only)"
    elif not p["resources"]:
        dcls = "Not currently supported"
    else:
        dcls = min(res_classes, key=lambda c: RANK[c])
    # unverified name-related methods
    rel = []
    if dcls not in ("Dedicated SDK method",) and p["type"] == "dataset":
        t = tr_norm(p["title"]) + tr_norm(p["name"])
        for m, h, s, full in rec:
            last = [x for x in s if not WILD_REC.match(x)]
            key = last[-1] if last else ""
            if len(key) >= 6 and key in t and not key.endswith(".csv"):
                rel.append(m)
    rows_d.append({
        "title": p["title"], "slug": p["name"], "package_id": p["id"], "package_type": p["type"],
        "organization": (p.get("organization") or {}).get("title", ""),
        "classification": dcls,
        "resource_count": len(p["resources"]),
        "formats": ";".join(sorted({(r.get("format") or "").upper() for r in p["resources"]})),
        "resource_ids": ";".join(r["id"] for r in p["resources"]),
        "datastore_active_resource_ids": ";".join(r["id"] for r in p["resources"] if r.get("datastore_active")),
        "resource_classifications": ";".join(f"{rr['resource_id'][:8]}={RANK.get(rr['classification'],'-')}" for rr in rrows),
        "dedicated_methods": "; ".join(sorted({f"{m} ({loc(m)})" for m in ded_all})),
        "dedicated_resource_coverage": f"{sum(1 for rr in rrows if rr['classification']=='Dedicated SDK method')}/{len(rrows)}",
        "evidence": " || ".join(f"{rr['resource_id']}: {rr['match_evidence'] or rr['live_check']}" for rr in rrows),
        "unverified_name_related_methods": "; ".join(sorted(set(rel))),
        "metadata_access": f"api.ckan.getPackage(\"{p['id']}\")",
    })
    rows_r.extend(rrows)

json.dump({"datasets": rows_d, "resources": rows_r}, open(A + "matched.json", "w"), ensure_ascii=False, indent=1)
c = collections.Counter(d["classification"] for d in rows_d)
print(c)
print(collections.Counter(r["classification"] for r in rows_r))
print(collections.Counter(r["access_mode"] for r in rows_r))
print(len({m for r in rows_r for m in r["dedicated_methods"].split("; ") if m}), "distinct dedicated methods matched")
for d in rows_d:
    if d["classification"] in ("Not currently supported", "Ambiguous / requires manual verification"):
        print(d["classification"][:10], d["slug"], d["formats"], "|", d["evidence"][:250])
