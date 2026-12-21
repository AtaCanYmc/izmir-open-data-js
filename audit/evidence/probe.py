import json,urllib.request,urllib.parse as up,concurrent.futures as cf,time,ssl,re
names=open("names.txt").read().split()
pk=[json.load(open(f"show/{n}.json"))["result"] for n in names]
res=[(p["name"],r) for p in pk for r in p["resources"]]
UA={"User-Agent":"izmir-open-data-js-audit/1.0"}
def ds(r):
    u="https://acikveri.bizizmir.com/api/3/action/datastore_search?limit=0&resource_id="+r["id"]
    for a in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60) as x: d=json.load(x)
            if d.get("success"): return {"ds_ok":True,"ds_total":d["result"].get("total"),"ds_fields":len(d["result"].get("fields",[]))}
            return {"ds_ok":False,"ds_error":str(d.get("error"))[:120]}
        except urllib.error.HTTPError as e:
            try: body=e.read().decode()[:200]
            except Exception: body=""
            last={"ds_ok":False,"ds_error":f"HTTP {e.code} {body[:120]}"}
            if e.code<500: return last
        except Exception as e: last={"ds_ok":False,"ds_error":str(e)[:120]}
        time.sleep(2)
    return last
def sniff(r):
    u=(r.get("url") or "").strip()
    if not u: return {"probe":"no-url"}
    if "{" in u: return {"probe":"templated-url"}
    for a in range(2):
        try:
            req=urllib.request.Request(u,headers={**UA,"Range":"bytes=0-4095"})
            with urllib.request.urlopen(req,timeout=45) as x:
                b=x.read(4096); ct=x.headers.get("Content-Type","")
                return {"probe":"ok","status":x.status,"ctype":ct,"head":b[:4096]}
        except urllib.error.HTTPError as e: return {"probe":"http-error","status":e.code}
        except Exception as e: last={"probe":"error","err":str(e)[:120]}
        time.sleep(2)
    return last
def kind(h):
    b=h.lstrip(b"\xef\xbb\xbf \r\n\t")
    if b.startswith(b"%PDF"): return "pdf"
    if b.startswith(b"PK"): return "zip/xlsx"
    if b[:1] in (b"{",b"["): return "json"
    if b[:1]==b"<" : return "html/xml"
    if b.startswith(b"\xd0\xcf\x11\xe0"): return "xls"
    t=b[:2000].decode("utf-8","replace")
    line=t.splitlines()[0] if t.splitlines() else ""
    if line.count(";")>=1 or line.count(",")>=1 or line.count("\t")>=1: return "csv-like"
    return "unknown"
def one(item):
    n,r=item
    out={"dataset":n,"resource_id":r["id"]}
    if r.get("datastore_active"): out.update(ds(r))
    else:
        s=sniff(r); h=s.pop("head",None)
        if h is not None: s["sniff"]=kind(h)
        out.update(s)
    return out
with cf.ThreadPoolExecutor(6) as ex: out=list(ex.map(one,res))
json.dump(out,open("probes.json","w"),ensure_ascii=False,indent=1)
import collections
print(collections.Counter((o.get("ds_ok"),o.get("probe"),o.get("sniff"),o.get("status")) for o in out))
