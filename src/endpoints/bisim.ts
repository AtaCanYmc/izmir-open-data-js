import { IzmirClient } from "../client.js";
import { DefaultOnemliYer, OnemliYerWrapper } from "../common/types/onemliYer.js";

export interface BisimIstasyon extends DefaultOnemliYer {}

export function bisim(client: IzmirClient) {
    return {
        /**
         * İstasyonların konum, kapasite ve bisiklet sayılarını içeren web servisi.
         *
         * Kaynak: https://acikveri.bizizmir.com/dataset/bisim-istasyonlari
         * @deprecated Servis HTTP 503 döndürüyor ve BİSİM istasyon veri seti güncel katalogda yer almıyor.
         */
        getIstasyonList() {
            return client.get<OnemliYerWrapper<BisimIstasyon>>("izulas/bisim/istasyonlar");
        },
    };
}
