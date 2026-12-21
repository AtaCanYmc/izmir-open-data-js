import { IzmirClient, IzmirClientOptions } from "./client.js";
import { CacheProvider } from "./common/cache/memoryCache.js";
import { eczaneler } from "./endpoints/eczaneler.js";
import { muhtarliklar } from "./endpoints/muhtarliklar.js";
import { wizmirnet } from "./endpoints/wizmirnet.js";
import { izsu } from "./endpoints/izsu.js";
import { afetler } from "./endpoints/afetler.js";
import { pazarlar } from "./endpoints/pazarlar.js";
import { taksi } from "./endpoints/taksi.js";
import { etkinlikler } from "./endpoints/etkinlikler.js";
import { iklim } from "./endpoints/iklim.js";
import { eshot } from "./endpoints/eshot.js";
import { bisim } from "./endpoints/bisim.js";
import { tramvay } from "./endpoints/tramvay.js";
import { metro } from "./endpoints/metro.js";
import { izban } from "./endpoints/izban.js";
import { otopark } from "./endpoints/otopark.js";
import { hizmet } from "./endpoints/hizmet.js";
import { vapur } from "./endpoints/vapur.js";
import { egitim } from "./endpoints/egitim.js";
import { saglik } from "./endpoints/saglik.js";
import { kutuphane } from "./endpoints/kutuphane.js";
import { tarihi } from "./endpoints/tarihi.js";
import { plaj } from "./endpoints/plaj.js";
import { tren } from "./endpoints/tren.js";
import { kamu } from "./endpoints/kamu.js";
import { sosyal } from "./endpoints/sosyal.js";
import { spor } from "./endpoints/spor.js";
import { cografi } from "./endpoints/cografi.js";
import { iztek } from "./endpoints/iztek.js";
import { trafik } from "./endpoints/trafik.js";
import { izmirimkart } from "./endpoints/izmirimkart.js";
import { ckan } from "./endpoints/ckan.js";
import { tuvalet } from "./endpoints/tuvalet.js";
import { itfaiye } from "./endpoints/itfaiye.js";
import { izum } from "./endpoints/izum.js";
import { turuncucember } from "./endpoints/turuncucember.js";

export class IzmirAPI {
    private readonly client: IzmirClient;

    public readonly eczaneler;
    public readonly muhtarliklar;
    public readonly wizmirnet;
    public readonly izsu;
    public readonly afetler;
    public readonly pazarlar;
    public readonly taksi;
    public readonly etkinlikler;
    public readonly iklim;
    public readonly eshot;
    public readonly bisim;
    public readonly tramvay;
    public readonly metro;
    public readonly izban;
    public readonly otopark;
    public readonly hizmet;
    public readonly vapur;

    public readonly egitim;
    public readonly saglik;
    public readonly kutuphane;
    public readonly tarihi;
    public readonly plaj;
    public readonly tren;
    public readonly kamu;
    public readonly sosyal;
    public readonly spor;
    public readonly cografi;
    public readonly iztek;
    public readonly trafik;
    public readonly izmirimkart;

    // CKAN ve yeni veri seti modülleri
    public readonly ckan;
    public readonly tuvalet;
    public readonly itfaiye;
    public readonly izum;
    public readonly turuncucember;

    constructor(baseUrlOrOptions?: string | IzmirClientOptions) {
        this.client = new IzmirClient(baseUrlOrOptions);

        this.eczaneler = eczaneler(this.client);
        this.muhtarliklar = muhtarliklar(this.client);
        this.wizmirnet = wizmirnet(this.client);
        this.izsu = izsu(this.client);
        this.afetler = afetler(this.client);
        this.pazarlar = pazarlar(this.client);
        this.taksi = taksi(this.client);
        this.etkinlikler = etkinlikler(this.client);
        this.iklim = iklim(this.client);
        this.eshot = eshot(this.client);
        this.bisim = bisim(this.client);
        this.tramvay = tramvay(this.client);
        this.metro = metro(this.client);
        this.izban = izban(this.client);
        this.otopark = otopark(this.client);
        this.hizmet = hizmet(this.client);
        this.vapur = vapur(this.client);

        this.egitim = egitim(this.client);
        this.saglik = saglik(this.client);
        this.kutuphane = kutuphane(this.client);
        this.tarihi = tarihi(this.client);
        this.plaj = plaj(this.client);
        this.tren = tren(this.client);
        this.kamu = kamu(this.client);
        this.sosyal = sosyal(this.client);
        this.spor = spor(this.client);
        this.cografi = cografi(this.client);
        this.iztek = iztek(this.client);
        this.trafik = trafik(this.client);
        this.izmirimkart = izmirimkart(this.client);

        // Yeni modül başlatıcıları
        this.ckan = ckan(this.client);
        this.tuvalet = tuvalet(this.client);
        this.itfaiye = itfaiye(this.client);
        this.izum = izum(this.client);
        this.turuncucember = turuncucember(this.client);
    }

    /**
     * Etkin önbellek sağlayıcısını döndürür.
     */
    get cache(): CacheProvider | undefined {
        return this.client.cache;
    }

    /**
     * Önbelleği temizler (aktif bir cache sağlayıcı varsa).
     */
    clearCache(): void {
        this.client.clearCache();
    }
}

export {
    BrowserTransportMode,
    CacheMode,
    FetchLike,
    IzmirClient,
    IzmirClientOptions,
    IzmirErrorContext,
    IzmirInterceptors,
    IzmirLogger,
    IzmirRequestContext,
    IzmirResponseContext,
    OpenDataParams,
    RequestOptions,
} from "./client.js";
export * from "./common/cache/memoryCache.js";
export * from "./common/errors/index.js";
export * from "./common/monitoring/healthCheck.js";
export * from "./common/retry/retryMiddleware.js";
export * from "./common/testing/mockClient.js";
export * from "./common/transport/jsonp.js";
export * from "./common/utils/dateUtils.js";
export * from "./common/utils/geojson.js";
export * from "./common/utils/pagination.js";
export * from "./common/utils/streaming.js";
export * from "./common/utils/validation.js";
export * from "./endpoints/ckanQueryBuilder.js";
export * from "./endpoints/ckan.js";
export * from "./endpoints/tuvalet.js";
export * from "./endpoints/itfaiye.js";
export * from "./endpoints/izum.js";
export * from "./endpoints/turuncucember.js";
