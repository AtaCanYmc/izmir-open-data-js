import { IzmirClient } from "../client.js";
import { normalizeDate } from "../common/utils/dateUtils.js";

export interface SuUretimi {
    UretimKaynagi: string;
    UretimMiktari: number;
    Yil: number;
    Ay: number;
}

export interface BarajKuyuUretim {
    TurAdi: string;
    BarajKuyuAdi: string;
    BarajKuyuId: number;
    UretimMiktari: number;
}

export interface GunlukUretimResponse {
    UretimTarihi: string; // ISO date string
    BarajKuyuUretimleri: BarajKuyuUretim[];
}

export interface SuKaynagi {
    Adi: string;
    Enlem: number | null;
    Boylam: number | null;
    TurAdi: string; // Baraj - Kuyu
}

export interface BarajSuDurumu {
    SuDurumu: number;
    BarajKuyuAdi: string;
    SuYuksekligi: number;
    KullanılabilirGolSuHacmi: number;
    Boylam: number | null;
    TuketilebilirSuKapasitesi: number;
    MaksimumSuKapasitesi: number;
    BarajSuDurumuGosterimi: string | null;
    MinimumSuYuksekligi: number;
    DolulukOrani: number;
    DurumTarihi: string; // ISO date
    MinimumSuKapasitesi: number;
    Enlem: number | null;
    BarajKuyuId: number;
    MaksimumSuYuksekligi: number;
}

export interface SuAnalizSonucu {
    ParametreKodu: string;
    ParametreAdi: string;
    Birim: string;
    Standart: string;
    ParametreDegeri: string;
    SonucId: number;
    SonucTarihi: string; // ISO formatında olduğu için string, istersen Date de yapabilirsin
    NoktaKodu: string;
}

export interface SuAnalizKaydi {
    Tarih: string;
    NoktaTanimi: string;
    analizSonuclari: SuAnalizSonucu[];
}

export interface SuAnalizResponse {
    TumAnalizler: SuAnalizKaydi[];
}

export interface BarajKaliteAnalizi {
    ParametreAdi: string;
    Standart: string;
    Birim: string;
    IslenmisSu: string; // Veriler string formatında (örn: "7,7" veya "<0,04")
    IslenmemisSu: string;
    Regulasyon: string | null;
}

export interface BarajAnalizGrubu {
    AnalizElemanlari: BarajKaliteAnalizi[];
}

export interface BarajAnalizKaydi {
    Tarih: string; // "2025-12-01T00:00:00"
    Analizler: BarajAnalizGrubu[];
}

export interface BarajAnalizResponse {
    BarajAnalizleri: BarajAnalizKaydi[];
}

export interface CevreIlceNoktaAnalizi {
    ParametreAdi: string;
    ParametreDegeri: string;
    Birim: string;
    Sira: number;
    Standart: string;
}

export interface CevreIlceAnalizNoktasi {
    Adres: string;
    NoktaKodu: string;
    NoktaAnalizleri: CevreIlceNoktaAnalizi[];
}

export interface CevreIlceAnalizi {
    IlceAdi: string;
    IlceKodu: number;
    AnalizTarihi: string;
    Noktalar: CevreIlceAnalizNoktasi[];
}

export interface CevreIlceAnalizResponse {
    Ilceler: CevreIlceAnalizi[];
}

export interface KesintiBilgisi {
    KesintiTarihi: string;
    Aciklama: string;
    IlceAdi: string;
    MahalleID: number[];
    Mahalleler: string;
    Tip: string;
    ArizaGiderilmeTarihi: string;
    IlceID: number;
    Birim: string;
    ArizaID: number;
    ArizaDurumu: string;
    GuncellemeTarihi: string;
    ArizaTipID: number;
    KayitTarihi: string;
    KesintiSuresi: string;
    Ongoru: string;
}

export interface IzsuSubeBilgisi {
    AktifMi: boolean;
    SubeAdresi: string;
    ENLEM: string; // API'den string (örn: "38.419687") olarak dönüyor
    BOYLAM: string;
    IletisimDurumu: boolean;
    SubeAdi: string;
    SubeTelefon: string; // Birden fazla numara içerebilir (örn: "0 232... - 293...")
}

export interface IzsuVezneBilgisi {
    VezneAdi: string;
    VezneAdresi: string | null; // Mobil vezneler için null olabilir
    ENLEM: string | null; // Koordinat verisi gelmeyebilir
    BOYLAM: string | null;
    AktifMi: boolean;
    Bolge: string;
}

/** Yeni İZSU servislerinin (acikveriwapi.izmir.bel.tr/AcikVeriIzsuApi) yanıt zarfı. */
export interface IzsuApiResponse<T> {
    data: T | null;
    statusCode: number;
    ok: boolean;
    errorMessage: string | null;
}

export interface IzsuTesisReferansi {
    id: string;
    name: string | null;
}

export interface IzsuTesis extends IzsuTesisReferansi {
    entityStatus: number;
    lang: number;
    index: number;
    shortDescription: string | null;
    longDescription: string | null;
    damWellFacilityType: number;
    maximumWaterCapacity: number;
    minimumWaterCapacity: number;
    maximumWaterLevel: number;
    minimumWaterLevel: number;
    usableWaterCapacity: number;
    showAnalysisStatus: boolean;
    showWaterStatus: boolean;
    showProduction: boolean;
}

export interface IzsuBarajDurumu {
    id: string;
    date: string | null; // YYYY-MM-DD
    waterStatus: number; // m³
    usableWaterStatus: number;
    occupancyRate: number; // Yüzde
    waterLevel: number; // Metre
    damWellFacility: IzsuTesisReferansi;
}

export interface IzsuBarajDurumuResponse extends IzsuApiResponse<IzsuBarajDurumu[]> {
    date?: string | null;
}

/** Ölçüm değerleri kaynaktaki ondalık ve sınır gösterimini korur (örn: "0,578", "<0,5"). */
export interface IzsuKaliteOlcumu {
    rawWater: string | null;
    treatedWater: string | null;
    regulasyon: string | null;
    waterQualityAnalysisParameter?: IzsuTesisReferansi | null;
}

export interface IzsuKaliteKaydi extends IzsuKaliteOlcumu {
    id: string;
    analysisDate: string | null;
    damWellFacility: IzsuTesisReferansi | null;
}

export interface IzsuKaliteParametresi extends IzsuKaliteOlcumu {
    unit?: string | null;
    standart?: string | null;
}

export interface IzsuKaliteGrubu {
    waterQualityAnalysisType: IzsuTesisReferansi | null;
    parameters: IzsuKaliteParametresi[] | null;
}

export interface IzsuGrupluKaliteRaporu {
    analysisDate: string | null;
    damWellFacility: IzsuTesisReferansi | null;
    types: IzsuKaliteGrubu[] | null;
}

export interface IzsuKaliteResponse<T> extends IzsuApiResponse<T> {
    analysisDate?: string | null;
}

/** OData sayfası; `@odata.count` top/skip uygulanmadan önceki toplam kayıt sayısıdır. */
export interface IzsuODataPage<T> {
    "@odata.count"?: number;
    value: T[];
}

export interface IzsuODataOptions {
    /** Sayfa boyutu (1-10000). Varsayılan: 100 */
    limit?: number;
    /** Atlanacak kayıt sayısı. Varsayılan: 0 */
    offset?: number;
    /** OData `$filter` ifadesi (örn: "ilce eq 'KONAK'") */
    filter?: string;
    /** OData `$orderby` ifadesi (örn: "kapanmaTarihi desc") */
    orderBy?: string;
}

export interface IzsuAskidaFatura {
    faturaAdet: number | null;
    ilce: string | null;
    mahalle: string | null;
    tutar: number | null;
    kapanmaTarihi: string | null; // ISO tarih
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toOpenDataDate(value: Date | string, name: string): string {
    const normalized = normalizeDate(value);
    if (!normalized) {
        throw new Error(`${name} geçerli bir tarih olmalıdır.`);
    }
    return normalized;
}

function analysisParams(facilityId: string, analysisDate?: Date | string) {
    if (!UUID_PATTERN.test(facilityId)) {
        throw new Error("facilityId geçerli bir UUID olmalıdır (bkz. getBarajTesisleri).");
    }
    return {
        damFellFacilityId: facilityId,
        analysisDate: analysisDate === undefined ? undefined : toOpenDataDate(analysisDate, "analysisDate"),
    };
}

function odataParams({ limit = 100, offset = 0, filter, orderBy }: IzsuODataOptions = {}) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 10_000) {
        throw new Error("limit 1 ile 10000 arasında bir tam sayı olmalıdır.");
    }
    if (!Number.isInteger(offset) || offset < 0) {
        throw new Error("offset negatif olmayan bir tam sayı olmalıdır.");
    }
    return { $top: limit, $skip: offset, $count: true, $filter: filter, $orderby: orderBy };
}

export function izsu(client: IzmirClient) {
    return {
        /**
         * Su üretiminin aylara ve kaynaklara göre dağılımını içeren web servisi.
         *
         * Kaynak: İZSU Web Servis Kullanım Dokümanı V.1.0 (Bölüm 4.5)
         * @param yil İsteğe bağlı filtreleme yapılacak yıl (örn: 2024)
         */
        getSuUretimiDagilimi(yil?: number) {
            const path = yil !== undefined ? `izsu/suuretiminindagilimi/${yil}` : "izsu/suuretiminindagilimi";
            return client.get<SuUretimi[]>(path);
        },

        /**
         * Günlük su üretimi miktarlarını içeren web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/gunluk-su-uretimi-miktarlari
         */
        getGunlukSuUretimi() {
            return client.get<GunlukUretimResponse>("izsu/gunluksuuretimi");
        },

        /**
         * Barajların doluluk oranlarını içeren eski web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/barajlarin-doluluk-oranlari
         * @deprecated Servis HTTP 410 (Gone) döndürüyor. Yerine `getBarajSuDurumu()` kullanın.
         */
        getBarajDolulukOranlari() {
            return client.get<BarajSuDurumu[]>("izsu/barajdurum");
        },

        /**
         * Güncel haftalık analiz sonuçlarını içeren eski web servisi.
         *
         * Kaynak: İZSU Web Servis Kullanım Dokümanı V.1.0 (Bölüm 4.6)
         * @deprecated Servis HTTP 410 (Gone) döndürüyor. Yerine `getSuKaliteRaporuGruplu(facilityId)` kullanın.
         */
        getHaftalikSuAnalizi() {
            return client.get<SuAnalizResponse>("izsu/haftaliksuanalizleri");
        },

        /**
         * Çevre ilçe merkezlerinde bulunan analiz noktalarının analiz sonuçlarını içeren web servisi.
         *
         * Kaynak: İZSU Web Servis Kullanım Dokümanı V.1.0 (Bölüm 4.7)
         */
        getCevreIlceSuAnalizi() {
            return client.get<CevreIlceAnalizResponse>("izsu/cevreilcesuanalizleri");
        },

        /**
         * Baraj su kalite raporlarını içeren eski web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/baraj-su-kalite-raporlari
         * @deprecated Servis HTTP 410 (Gone) döndürüyor. Yerine `getSuKaliteRaporu(facilityId)` kullanın.
         */
        getBarajSuKaliteRaporlari() {
            return client.get<BarajAnalizResponse>("izsu/barajsukaliteraporlari");
        },

        /**
         * Arıza kaynaklı düzensiz su kesintilerinin ilçe, mahalle, kesinti süresi, sebebi ve açıklama verilerini içeren web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/ariza-kaynakli-duzensiz-su-kesintileri
         * @deprecated Servis HTTP 500 döndürüyor ve veri seti güncel katalogda yer almıyor.
         */
        getArizaKaynakliKesintiList() {
            return client.get<KesintiBilgisi[]>("izsu/arizakaynaklisukesintileri");
        },

        /**
         * Baraj ve kuyuların listesi ve konum bilgilerini içeren eski web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/baraj-ve-kuyular
         * @deprecated Servis HTTP 410 (Gone) döndürüyor. Yerine `getBarajTesisleri()` kullanın.
         */
        getBarajVeKuyuList() {
            return client.get<SuKaynagi[]>("izsu/barajvekuyular");
        },

        /**
         * Şube adresleri, telefonları ve konum bilgilerini içeren web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/izsu-sube-ve-vezne-bilgileri
         */
        getIzsuSubeList() {
            return client.get<IzsuSubeBilgisi[]>("izsu/subeler");
        },

        /**
         * Vezne adresleri, telefonları ve konum bilgilerini içeren web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/izsu-sube-ve-vezne-bilgileri
         */
        getIzsuVezneList() {
            return client.get<IzsuVezneBilgisi[]>("izsu/vezneler");
        },

        /**
         * Baraj, kuyu ve tesislerin kapasite bilgilerini ve su kalitesi raporlarında kullanılan UUID'lerini döndürür.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/baraj-ve-kuyular
         */
        getBarajTesisleri() {
            return client.getOpenData<IzsuApiResponse<IzsuTesis[]>>("AcikVeriIzsuApi/DamWellFacility");
        },

        /**
         * Barajların su miktarı, doluluk oranı ve su seviyesini döndürür.
         * Parametresiz çağrı en güncel tarihi, `tarih` belirli bir günü, `yil` o yılın tüm günlerini getirir.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/barajlarin-doluluk-oranlari
         */
        getBarajSuDurumu(options: { tarih?: Date | string; yil?: number } = {}) {
            if (options.tarih !== undefined && options.yil !== undefined) {
                throw new Error("tarih veya yil parametrelerinden yalnızca biri verilebilir.");
            }
            if (
                options.yil !== undefined &&
                (!Number.isInteger(options.yil) || options.yil < 1000 || options.yil > 9999)
            ) {
                throw new Error("yil dört haneli bir yıl olmalıdır.");
            }
            return client.getOpenData<IzsuBarajDurumuResponse>("AcikVeriIzsuApi/DamWaterStatus", {
                date: options.tarih === undefined ? undefined : toOpenDataDate(options.tarih, "tarih"),
                year: options.yil,
            });
        },

        /**
         * Bir tesisin su kalitesi ölçüm sonuçlarını döndürür. Tarih verilmezse en güncel analiz gelir.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/baraj-su-kalite-raporlari
         * @param facilityId Tesis UUID'si (bkz. `getBarajTesisleri()`)
         * @param analysisDate İsteğe bağlı analiz tarihi
         */
        getSuKaliteRaporu(facilityId: string, analysisDate?: Date | string) {
            return client.getOpenData<IzsuKaliteResponse<IzsuKaliteKaydi[]>>(
                "AcikVeriIzsuApi/WaterQualityAnalysisReport",
                analysisParams(facilityId, analysisDate),
            );
        },

        /**
         * Bir tesisin su kalitesi ölçüm sonuçlarını analiz türüne göre gruplanmış olarak döndürür.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/haftalik-analiz-sonuclari
         * @param facilityId Tesis UUID'si (bkz. `getBarajTesisleri()`)
         * @param analysisDate İsteğe bağlı analiz tarihi
         */
        getSuKaliteRaporuGruplu(facilityId: string, analysisDate?: Date | string) {
            return client.getOpenData<IzsuKaliteResponse<IzsuGrupluKaliteRaporu>>(
                "AcikVeriIzsuApi/WaterQualityAnalysisReport/WithTypeList",
                analysisParams(facilityId, analysisDate),
            );
        },

        /**
         * Askıda fatura kampanyasında ödenen faturaların ilçe ve mahalle bazında kayıtlarını döndürür (OData).
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/askidan-alinan-fatura-listesi
         */
        getAskidaFaturaListesi(options?: IzsuODataOptions) {
            return client.getOpenData<IzsuODataPage<IzsuAskidaFatura>>(
                "AcikVeriIzsu/askida-fatura-listesi",
                odataParams(options),
            );
        },
    };
}
