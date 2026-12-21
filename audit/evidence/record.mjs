// Calls every IzmirAPI namespace method with a recording fetch; no network.
import { IzmirAPI } from "../../dist/index.js";
import fs from "node:fs";
let current = null;
const log = [];
const fakeFetch = async (url) => {
    log.push({ method: current, url: String(url) });
    const u = String(url);
    let body;
    if (u.includes("/api/3/action/")) body = { success: true, result: { results: [], records: [], fields: [], total: 0, count: 0 } };
    else if (u.includes("/datastore/dump/")) body = [];
    else body = [];
    const text = "A;B\n1;2\n";
    return new Response(u.match(/csv|\.CSV|download/i) ? text : JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
};
const api = new IzmirAPI({ fetch: fakeFetch });
const ns = Object.keys(api).filter((k) => k !== "client");
const results = [];
for (const n of ns) {
    const obj = api[n];
    for (const m of Object.keys(obj)) {
        if (typeof obj[m] !== "function") continue;
        current = `${n}.${m}`;
        const before = log.length;
        const arity = obj[m].length;
        const dateMethods = ["pazarlar.getBalikHalFiyatlari", "pazarlar.getSebzeMeyveHalFiyatlari", "iklim.getGunlukHavaKalitesiOlcumleri"];
        const variants = current === "tramvay.getDurakMesafeleri" ? [["karsiyaka"], ["konak-sag"], ["konak-sol"], ["cigili"]]
            : dateMethods.includes(current) ? [[new Date("2026-12-20T00:00:00Z")]]
            : [Array.from({ length: arity }, (_, i) => (i === 0 ? "ARG0" : i === 1 ? "ARG1" : "ARG2"))];
        let err = null;
        for (const args of variants) try {
            const r = obj[m](...args);
            if (r && typeof r.then === "function") await Promise.race([r, new Promise((_, j) => setTimeout(() => j(new Error("timeout")), 3000))]);
            else if (r && typeof r[Symbol.asyncIterator] === "function") { for await (const _ of r) break; }
        } catch (e) { err = String(e.message || e).slice(0, 120); }
        results.push({ method: current, arity, urls: log.slice(before).map((x) => x.url), err });
    }
}
fs.writeFileSync(process.argv[2], JSON.stringify(results, null, 2));
console.log(ns.length, "namespaces", results.length, "methods", results.filter((r) => r.urls.length === 0).map((r) => `${r.method}:${r.err}`));
