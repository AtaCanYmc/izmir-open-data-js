import { afterEach, describe, expect, it, vi } from "vitest";
import { IzmirAPI } from "../src/index.js";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("documented SDK examples", () => {
    it("runs the README pharmacy, bus-line, and BİSİM queries without network access", async () => {
        const pharmacies = [{ Adi: "Örnek Eczane", Telefon: "000", Adres: "Konak", Bolge: "Konak" }];
        const busLines = [{ HAT_NO: 1, HAT_ADI: "Konak - Alsancak" }];
        const stations = { onemliyer: [{ adi: "Konak", bisikletSayisi: 3 }] };
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce({
                ok: true,
                json: async () => pharmacies,
            })
            .mockResolvedValueOnce({
                ok: true,
                text: async () => "HAT_NO;HAT_ADI\n1;Konak - Alsancak",
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => stations,
            });
        vi.stubGlobal("fetch", fetchMock);
        const api = new IzmirAPI();

        const pharmacyResults = await api.eczaneler.getNobetciList();
        const busLineResults = await api.eshot.getHatlar();
        const bikeStations = await api.bisim.getIstasyonList();

        expect(pharmacyResults).toEqual(pharmacies);
        expect(busLineResults).toEqual(busLines);
        expect(bikeStations).toEqual(stations);
        expect(fetchMock).toHaveBeenNthCalledWith(1, "https://openapi.izmir.bel.tr/api/ibb/nobetcieczaneler");
        expect(fetchMock).toHaveBeenNthCalledWith(
            2,
            "https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hatlari.csv",
        );
        expect(fetchMock).toHaveBeenNthCalledWith(3, "https://openapi.izmir.bel.tr/api/izulas/bisim/istasyonlar");
    });
});
