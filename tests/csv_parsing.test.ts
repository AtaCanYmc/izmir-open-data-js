import { describe, it, expect, vi } from "vitest";
import { IzmirClient, streamCSVRows } from "../src/index.js";
import { parseCsvLine, parseCsvRecords } from "../src/common/utils/csv.js";

describe("CSV Parsing Regression Suite (RFC-4180 & Strict Coercion)", () => {
    it("parses quoted delimiters without splitting inside quotes", () => {
        const csv = [
            '"ISTASYON_ID","ISTASYON_ADI","MESAFE"',
            '1,"Alaybey, Karşıyaka",990',
            '2,"Konak; İskele",703',
        ].join("\n");

        const rows = parseCsvRecords<Record<string, string | number>>(csv, ",");
        expect(rows).toEqual([
            { ISTASYON_ID: 1, ISTASYON_ADI: "Alaybey, Karşıyaka", MESAFE: 990 },
            { ISTASYON_ID: 2, ISTASYON_ADI: "Konak; İskele", MESAFE: 703 },
        ]);
    });

    it('unescapes doubled quotes ("") inside quoted cells', () => {
        const line = '1;"İzmir ""Merkez"" İstasyonu";450';
        expect(parseCsvLine(line, ";")).toEqual(["1", 'İzmir "Merkez" İstasyonu', "450"]);
    });

    it("handles CRLF (\\r\\n), UTF-8 BOM, and trailing blank lines", () => {
        const csv = "\uFEFFID;ADI;DEGER\r\n1;Konak;12.5\r\n2;Bornova;-3.25\r\n\r\n";
        const rows = parseCsvRecords<Record<string, string | number>>(csv, ";");
        expect(rows).toEqual([
            { ID: 1, ADI: "Konak", DEGER: 12.5 },
            { ID: 2, ADI: "Bornova", DEGER: -3.25 },
        ]);
    });

    it("preserves numeric-prefixed strings like '100. YIL CUMHURİYET ŞEHİT LİKOĞLU'", () => {
        const csv = [
            "ISTASYON_ID,ISTASYON_ADI,ISTASYON_SIRASI,MESAFE",
            "1,KAYMAKAMLIK,1,0",
            "2,100. YIL CUMHURİYET ŞEHİT LİKOĞLU,2,858",
            "3,1. Kordon,3,420",
            "4,9 Eylül Üniversitesi,4,610",
        ].join("\n");

        const rows = parseCsvRecords<Record<string, string | number>>(csv, ",");
        expect(rows[1].ISTASYON_ADI).toBe("100. YIL CUMHURİYET ŞEHİT LİKOĞLU");
        expect(typeof rows[1].ISTASYON_ADI).toBe("string");
        expect(rows[2].ISTASYON_ADI).toBe("1. Kordon");
        expect(rows[3].ISTASYON_ADI).toBe("9 Eylül Üniversitesi");
        expect(rows[1].MESAFE).toBe(858);
    });

    it("keeps mixed-type columns as strings when listed in stringColumns", () => {
        const csv = [
            "DURAK_ID;DURAK_ADI;DURAKTAN_GECEN_HATLAR",
            "10005;Bahribaba;32",
            "10007;Bahribaba;29-30",
            "820009;Kale;",
        ].join("\n");

        const rows = parseCsvRecords<Record<string, string | number>>(csv, ";", {
            stringColumns: ["DURAKTAN_GECEN_HATLAR"],
        });

        expect(rows[0].DURAK_ID).toBe(10005);
        expect(rows[0].DURAKTAN_GECEN_HATLAR).toBe("32");
        expect(typeof rows[0].DURAKTAN_GECEN_HATLAR).toBe("string");
        expect(rows[1].DURAKTAN_GECEN_HATLAR).toBe("29-30");
        expect(rows[2].DURAKTAN_GECEN_HATLAR).toBe("");
    });

    it("keeps all columns as strings when parseNumbers is false", () => {
        const csv = "ID;VAL\n1;42.5\n";
        const rows = parseCsvRecords<Record<string, string>>(csv, ";", { parseNumbers: false });
        expect(rows).toEqual([{ ID: "1", VAL: "42.5" }]);
    });

    it("blocks prototype pollution headers", () => {
        const csv = "__proto__;constructor;prototype;SAFE\nevil;evil;evil;ok\n";
        const rows = parseCsvRecords<Record<string, unknown>>(csv, ";");
        expect(rows).toEqual([{ SAFE: "ok" }]);
        expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });

    it("matches behavior between client.getCSV and streamCSVRows", async () => {
        const csv = ['\uFEFF"ID","NAME","LINES"', '1,"100. Yıl, ""Merkez""","32"', '2,"Bornova","29-30"'].join("\r\n");

        const mockFetch = vi.fn().mockImplementation(async () => ({
            ok: true,
            status: 200,
            text: async () => csv,
        }));

        const client = new IzmirClient({ fetch: mockFetch as unknown as typeof fetch });
        const fromGetCSV = await client.getCSV<Record<string, string | number>>("https://example.test/data.csv", ",", {
            stringColumns: ["LINES"],
        });

        const fromStream: Record<string, string | number>[] = [];
        for await (const row of streamCSVRows<Record<string, string | number>>(
            client,
            "https://example.test/data.csv",
            {
                delimiter: ",",
                stringColumns: ["LINES"],
            },
        )) {
            fromStream.push(row);
        }

        expect(fromGetCSV).toEqual([
            { ID: 1, NAME: '100. Yıl, "Merkez"', LINES: "32" },
            { ID: 2, NAME: "Bornova", LINES: "29-30" },
        ]);
        expect(fromStream).toEqual(fromGetCSV);
    });
});
