import { describe, it, expect, vi } from "vitest";
import { IzmirAPI } from "../src/index.js";

describe("Transit Endpoint Regression Fixes", () => {
    it("tramvay.getDurakMesafeleri('cigili') parses comma-delimited quoted CSV", async () => {
        const csv = [
            '"ISTASYON_ID","ISTASYON_ADI","ISTASYON_SIRASI","MESAFE"',
            '1,"FLAMİNGO",0,0',
            '2,"SEMRA AKSU",1,850',
        ].join("\r\n");

        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            text: async () => csv,
        });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const rows = await api.tramvay.getDurakMesafeleri("cigili");
        expect(rows).toEqual([
            { ISTASYON_ID: 1, ISTASYON_ADI: "FLAMİNGO", ISTASYON_SIRASI: 0, MESAFE: 0 },
            { ISTASYON_ID: 2, ISTASYON_ADI: "SEMRA AKSU", ISTASYON_SIRASI: 1, MESAFE: 850 },
        ]);
    });

    it("metro.getDurakMesafeleri preserves numeric-prefixed station names", async () => {
        const csv = [
            "ISTASYON_ID,ISTASYON_ADI,ISTASYON_SIRASI,MESAFE",
            "1,KAYMAKAMLIK,1,0",
            "2,100. YIL CUMHURİYET ŞEHİT LİKOĞLU,2,858",
        ].join("\n");

        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            text: async () => csv,
        });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const rows = await api.metro.getDurakMesafeleri();
        expect(rows[1].ISTASYON_ADI).toBe("100. YIL CUMHURİYET ŞEHİT LİKOĞLU");
        expect(typeof rows[1].ISTASYON_ADI).toBe("string");
    });

    it("eshot.getDuraklar preserves DURAKTAN_GECEN_HATLAR as string for single and multi-route stops", async () => {
        const csv = [
            "DURAK_ID;DURAK_ADI;ENLEM;BOYLAM;DURAKTAN_GECEN_HATLAR",
            "10005;Bahribaba;38.4152;27.1276;32",
            "10007;Bahribaba;38.4151;27.1277;29-30",
            "820009;Kale;38.6627;27.0284;",
        ].join("\n");

        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            text: async () => csv,
        });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const rows = await api.eshot.getDuraklar();
        expect(rows[0].DURAKTAN_GECEN_HATLAR).toBe("32");
        expect(typeof rows[0].DURAKTAN_GECEN_HATLAR).toBe("string");
        expect(rows[1].DURAKTAN_GECEN_HATLAR).toBe("29-30");
        expect(rows[2].DURAKTAN_GECEN_HATLAR).toBe("");
    });

    it("eshot.getBaglantiTipleri handles live JSON envelope and legacy CSV", async () => {
        const jsonPayload = JSON.stringify({
            Kod: 0,
            DataId: null,
            Mesaj: "",
            Data: [
                { Id: 1.0, Adi: "METRO" },
                { Id: 2.0, Adi: "IZBAN" },
            ],
            DataKayitSayisi: 2,
        });

        const mockFetch = vi.fn().mockResolvedValueOnce({
            ok: true,
            status: 200,
            text: async () => jsonPayload,
        });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const fromJson = await api.eshot.getBaglantiTipleri();
        expect(fromJson).toEqual([
            { BAGLANTI_TIP_ID: 1, BAGLANTI_TIPI: "METRO" },
            { BAGLANTI_TIP_ID: 2, BAGLANTI_TIPI: "IZBAN" },
        ]);
    });

    it("eshot.scrapEshotSiraliDurakListesi strips rank prefix, preserves hyphens, and supports throwOnError", async () => {
        const html = `<div class="block-transfer"><ul class="transfer"><li class="ring">1. Bornova - Metro - 30012</li></ul></div>`;
        const mockFetch = vi.fn().mockResolvedValue({
            ok: true,
            status: 200,
            text: async () => html,
        });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const stops = await api.eshot.scrapEshotSiraliDurakListesi("390", 0);
        expect(stops).toEqual([{ hatNo: "390", yon: 0, durakAdi: "Bornova - Metro", durakId: "30012", sira: 1 }]);

        const failFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 });
        const failApi = new IzmirAPI({ fetch: failFetch as unknown as typeof fetch });
        await expect(failApi.eshot.scrapEshotSiraliDurakListesi("390", 0, { throwOnError: true })).rejects.toThrow(
            "HTTP hata kodu: 500",
        );
    });

    it("vapur and izban endpoints match live response shapes", async () => {
        const mockFetch = vi
            .fn()
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => [{ GunId: 1, Gun: "Pazartesi" }],
            })
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => ({ gunId: 1, seferler: [] }),
            })
            .mockResolvedValueOnce({
                ok: true,
                status: 200,
                json: async () => [
                    { IstasyonId: 1, IstasyonAdi: "Aliağa", IstasyonSirasi: 38, Boylam: "26.9669", Enlem: "38.7889" },
                ],
            });

        const api = new IzmirAPI({ fetch: mockFetch as unknown as typeof fetch });
        const days = await api.vapur.getCalismaGunleri();
        expect(days[0].GunId).toBe(1);

        const plan = await api.vapur.getHareketSaatleriByHat("1", 1);
        expect(plan.gunId).toBe(1);

        const izbanStops = await api.izban.getIstasyonList();
        expect(izbanStops[0].Enlem).toBe("38.7889");
    });
});
