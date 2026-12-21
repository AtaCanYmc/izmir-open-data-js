import { describe, expect, it, vi } from "vitest";
import { IzmirAPI } from "../src/index";
import { IzmirClient } from "../src/client";
import { ApiError } from "../src/common/errors/index";

const FACILITY_ID = "c7623aa5-5e0d-4fa5-5f6e-08de4e88add2";

function jsonFetch(body: unknown, status = 200) {
    return vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response);
}

describe("IzmirClient.getOpenData", () => {
    it("varsayılan Açık Veri API adresine sıralı sorgu parametreleriyle istek atar", async () => {
        const fetchMock = jsonFetch({ value: [] });
        const client = new IzmirClient({ fetch: fetchMock });

        await client.getOpenData("/AcikVeriIzsu/tarife-listesi", { $top: 5, $filter: undefined, $count: true });

        expect(fetchMock.mock.calls[0][0]).toBe(
            "https://acikveriwapi.izmir.bel.tr/AcikVeriIzsu/tarife-listesi?%24count=true&%24top=5",
        );
    });

    it("openDataBaseUrl seçeneğini kullanır", async () => {
        const fetchMock = jsonFetch({});
        const client = new IzmirClient({ fetch: fetchMock, openDataBaseUrl: "https://example.test/" });

        await client.getOpenData("foo");

        expect(fetchMock.mock.calls[0][0]).toBe("https://example.test/foo");
    });

    it("ok=false zarfını ApiError olarak fırlatır", async () => {
        const client = new IzmirClient({
            fetch: jsonFetch({ data: null, statusCode: 404, ok: false, errorMessage: "Tesis bulunamadı" }),
        });

        const error = await client.getOpenData("AcikVeriIzsuApi/DamWellFacility").catch((e) => e);

        expect(error).toBeInstanceOf(ApiError);
        expect(error.message).toBe("Tesis bulunamadı");
        expect(error.status).toBe(404);
    });

    it("HTTP hatasında ApiError fırlatır", async () => {
        const client = new IzmirClient({ fetch: jsonFetch("hata", 400) });

        await expect(client.getOpenData("AcikVeriIzsuApi/DamWaterStatus")).rejects.toThrow(
            "Açık Veri API response error: 400",
        );
    });

    it.each(["../secret", "https://evil.example/x", "foo?x=1", "foo#bar"])(
        "güvensiz yolu reddeder: %s",
        async (path) => {
            const fetchMock = jsonFetch({});
            const client = new IzmirClient({ fetch: fetchMock });

            await expect(client.getOpenData(path)).rejects.toThrow("Geçersiz veya güvensiz istek yolu");
            expect(fetchMock).not.toHaveBeenCalled();
        },
    );
});

describe("izsu Açık Veri API metodları", () => {
    it("güncel baraj ve su kalitesi servislerine doğru URL ile gider", async () => {
        const fetchMock = jsonFetch({ data: [], statusCode: 200, ok: true, errorMessage: null });
        const api = new IzmirAPI({ fetch: fetchMock });

        await api.izsu.getBarajTesisleri();
        await api.izsu.getBarajSuDurumu();
        await api.izsu.getBarajSuDurumu({ tarih: new Date("2026-12-01T00:00:00.000Z") });
        await api.izsu.getBarajSuDurumu({ yil: 2025 });
        await api.izsu.getSuKaliteRaporu(FACILITY_ID);
        await api.izsu.getSuKaliteRaporuGruplu(FACILITY_ID, "2026-03-02");
        await api.izsu.getAskidaFaturaListesi({ limit: 10, offset: 20, filter: "ilce eq 'KONAK'" });

        const base = "https://acikveriwapi.izmir.bel.tr/";
        expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
            `${base}AcikVeriIzsuApi/DamWellFacility`,
            `${base}AcikVeriIzsuApi/DamWaterStatus`,
            `${base}AcikVeriIzsuApi/DamWaterStatus?date=2026-12-01`,
            `${base}AcikVeriIzsuApi/DamWaterStatus?year=2025`,
            `${base}AcikVeriIzsuApi/WaterQualityAnalysisReport?damFellFacilityId=${FACILITY_ID}`,
            `${base}AcikVeriIzsuApi/WaterQualityAnalysisReport/WithTypeList?analysisDate=2026-03-02&damFellFacilityId=${FACILITY_ID}`,
            `${base}AcikVeriIzsu/askida-fatura-listesi?%24count=true&%24filter=ilce+eq+%27KONAK%27&%24skip=20&%24top=10`,
        ]);
    });

    it("geçersiz parametreleri istek atmadan reddeder", () => {
        const fetchMock = jsonFetch({});
        const api = new IzmirAPI({ fetch: fetchMock });

        expect(() => api.izsu.getBarajSuDurumu({ tarih: "2026-01-01", yil: 2026 })).toThrow("yalnızca biri");
        expect(() => api.izsu.getBarajSuDurumu({ yil: 26 })).toThrow("dört haneli");
        expect(() => api.izsu.getBarajSuDurumu({ tarih: "tarih-degil" })).toThrow("geçerli bir tarih");
        expect(() => api.izsu.getSuKaliteRaporu("tahtali")).toThrow("UUID");
        expect(() => api.izsu.getAskidaFaturaListesi({ limit: 0 })).toThrow("limit");
        expect(() => api.izsu.getAskidaFaturaListesi({ offset: -1 })).toThrow("offset");
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
