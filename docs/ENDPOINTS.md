[← Back to Main Documentation](../README.md) | [Resmi Şartnameler (Specs)](specs/README.md)

# İzmir Open Data API Endpoint Listesi

İzmir Büyükşehir Belediyesi Açık Veri Portalı ve Open API servislerinin `izmir-open-data-js` kütüphanesi içindeki sınıf ve metod dağılımları.

> [!NOTE] Resmi Teknik Şartnameler
> İZBAN, İZSU, Metro, Tramvay ve CBS resmi belediye web servis şartnameleri, veri modelleri ve parametre detayları için [docs/specs](specs/README.md) dizinini inceleyebilirsiniz.

## Afetler (`client.afetler`)
| Metod Adı | Açıklama |
|---|---|
| `getAcilDurumToplanmaAlanlari()` | Afet ve acil durum toplanma alanlarına ait ilçe, mahalle ve konum bilgilerini içeren web servisi. |

## Bisim (`client.bisim`)
| Metod Adı | Açıklama |
|---|---|
| `getIstasyonList()` | Kullanımdan kaldırıldı: servis HTTP 503 döndürüyor ve BİSİM istasyon veri seti güncel katalogda yer almıyor. |

## Cografi (`client.cografi`)
| Metod Adı | Açıklama |
|---|---|
| `getAdaYarimadaList()` | Ada ve yarımada konum bilgilerini içeren web servisi. |
| `getBurunlarList()` | Burun konum bilgilerini içeren web servisi. |
| `getDagTepeList()` | Dağ ve tepelerin konum bilgilerini içeren web servisi. |
| `getGollerList()` | Göl konum bilgilerini içeren web servisi. |
| `getKorfezKoylarList()` | Körfez ve koyların konum bilgilerini içeren web servisi. |
| `getMeydanlarList()` | Meydanların konum bilgilerini içeren web servisi. |
| `getNehirCaylarList()` | Nehir ve çayların konum bilgilerini içeren web servisi. |
| `getOrmanlarList()` | Ormanların konum bilgilerini içeren web servisi. |

## Eczaneler (`client.eczaneler`)
| Metod Adı | Açıklama |
|---|---|
| `getList()` | Eczanelerin bilgilerini içeren web servisi. |
| `getNobetciList()` | Nöbetçi eczanelerin bilgilerini içeren web servisi. |

## Egitim (`client.egitim`)
| Metod Adı | Açıklama |
|---|---|
| `getAnaokullarList()` | Anaokulu konum bilgilerini içeren web servisi. |
| `getEngelliOkullariList()` | Engelliler okulu konum bilgilerini içeren web servisi. |
| `getEtutMerkezleriList()` | Etüt eğitim merkezleri konum bilgilerini içeren web servisi. |
| `getHalkEgitimList()` | Halk eğitim merkezleri konum bilgilerini içeren web servisi. |
| `getIlkokullarList()` | İlkokullar konum bilgilerini içeren web servisi. |
| `getKolejlerList()` | Kolejler konum bilgilerini içeren web servisi. |
| `getLiselerList()` | Liseler konum bilgilerini içeren web servisi. |
| `getMeslekLiseleriList()` | Meslek liseleri konum bilgilerini içeren web servisi. |
| `getMilliEgitimList()` | Milli eğitim müdürlükleri konum bilgilerini içeren web servisi. |
| `getOrtaokullarList()` | Ortaokullar konum bilgilerini içeren web servisi. |
| `getSanatOkullariList()` | Sanat okulları konum bilgilerini içeren web servisi. |
| `getUniversitelerList()` | Üniversiteler konum bilgilerini içeren web servisi. |

## Eshot (`client.eshot`)
| Metod Adı | Açıklama |
|---|---|
| `getBaglantiHatlari()` | Diğer ulaşım araçları ile bağlantılı otobüs hatlarının listesini içeren web servisi (CSV). |
| `getBaglantiTipleri()` | Otobüs hatlarının diğer ulaşım araçları ile bağlantı tiplerini içeren web servisi (CSV). |
| `getDuragaYaklasanOtobusList()` | Bir durağa yaklaşan otobüslerin listesi, konumu ve diğer bilgilerini içeren web servisi. |
| `getDuraklar()` | ESHOT otobüs duraklarının listesini içeren web servisi (CSV). |
| `getHareketSaatleri()` | ESHOT otobüs hareket saatlerini içeren web servisi (CSV). |
| `getHatGuzergahlari()` | ESHOT hat güzergahlarını içeren web servisi (CSV). |
| `getHatOtobusKonumlari()` | Numarası girilen hatta ait otobüslerin anlık konum bilgilerini içeren web servisi. |
| `getHatlar()` | ESHOT hatlarının listesini içeren web servisi (CSV). |
| `getHattinYaklasanOtobusleri()` | Bir hattın belirli bir durağa yaklaşan otobüslerinin konum ve diğer bilgilerini içeren web servisi. |
| `getYakinDurakList()` | Koordinat (enlem, boylam) değerlerine göre en yakın durakları listeler. |

## Etkinlikler (`client.etkinlikler`)
| Metod Adı | Açıklama |
|---|---|
| `getEtkinlikById()` | Belirli bir etkinliğin detay bilgilerini içeren web servisi. |
| `getList()` | Güncel kültür sanat etkinlikler listesini içeren web servisi. |

## Hizmet (`client.hizmet`)
| Metod Adı | Açıklama |
|---|---|
| `getHizmetNoktaList()` | İzBB bünyesindeki hizmet noktalarını içeren web servisi. |

## Iklim (`client.iklim`)
| Metod Adı | Açıklama |
|---|---|
| `getGununHavaKalitesi()` | Günün en son alınan güncel hava kalitesi ölçüm değerlerini listeler. |
| `getGunlukHavaKalitesiOlcumleri(tarih)` | Belirtilen tarihe göre hava kalitesi ölçüm değerlerini içeren web servisi. |
| `getHavaKalitesiIstasyonlari()` | Hava kalitesi ölçüm istasyonlarının konum bilgilerini içeren web servisi (CSV). |

## Izban (`client.izban`)
| Metod Adı | Açıklama |
|---|---|
| `getDurakMesafeleri()` | İZBAN istasyonları arasındaki mesafe bilgilerini içeren web servisi (CSV). |
| `getHareketSaatleri()` | Banliyö hareket saatlerini içeren web servisi. |
| `getIstasyonList()` | Banliyö İstasyonlarının konum bilgileri içeren web servisi. |
| `getTarife()` | Banliyö fiyat tarifesi bilgisini içeren web servisi. |

## Izmirimkart (`client.izmirimkart`)
| Metod Adı | Açıklama |
|---|---|
| `getDolumNoktalari()` | İzmirimKart dolum noktalarının adres ve konum bilgilerini içeren web servisi (CSV). |

## Izsu (`client.izsu`)
| Metod Adı | Açıklama |
|---|---|
| `getAskidaFaturaListesi({ limit?, offset?, filter?, orderBy? })` | Askıda fatura kampanyasında ödenen faturaların ilçe ve mahalle kayıtları (OData, `acikveriwapi.izmir.bel.tr`). |
| `getBarajSuDurumu({ tarih?, yil? })` | Barajların su miktarı, doluluk oranı ve su seviyesi; en güncel gün, belirli bir gün veya bir yılın tamamı (`acikveriwapi.izmir.bel.tr`). |
| `getBarajTesisleri()` | Baraj, kuyu ve tesislerin kapasite bilgileri ve su kalitesi raporlarında kullanılan UUID'ler (`acikveriwapi.izmir.bel.tr`). |
| `getSuKaliteRaporu(facilityId, analysisDate?)` | Bir tesisin su kalitesi ölçüm sonuçları (`acikveriwapi.izmir.bel.tr`). |
| `getSuKaliteRaporuGruplu(facilityId, analysisDate?)` | Bir tesisin su kalitesi ölçüm sonuçları, analiz türüne göre gruplanmış (`acikveriwapi.izmir.bel.tr`). |
| `getGunlukSuUretimi()` | Günlük su üretimi miktarlarını içeren web servisi. |
| `getIzsuSubeList()` | Şube adresleri, telefonları ve konum bilgilerini içeren web servisi. |
| `getIzsuVezneList()` | Vezne adresleri, telefonları ve konum bilgilerini içeren web servisi. |
| `getCevreIlceSuAnalizi()` | Çevre ilçe merkezlerinde bulunan analiz noktalarının analiz sonuçlarını içeren web servisi. |
| `getSuUretimiDagilimi(yil?)` | Su üretiminin aylara ve kaynaklara göre dağılımını içeren web servisi. |

Kullanımdan kaldırılan İZSU metodları:

| Metod Adı | Durum | Yerine |
|---|---|---|
| `getBarajDolulukOranlari()` | HTTP 410 (Gone) | `getBarajSuDurumu()` |
| `getBarajSuKaliteRaporlari()` | HTTP 410 (Gone) | `getSuKaliteRaporu(facilityId)` |
| `getBarajVeKuyuList()` | HTTP 410 (Gone) | `getBarajTesisleri()` |
| `getHaftalikSuAnalizi()` | HTTP 410 (Gone) | `getSuKaliteRaporuGruplu(facilityId)` |
| `getArizaKaynakliKesintiList()` | HTTP 500, katalogda yok | Karşılığı yok. |

## Iztek (`client.iztek`)
| Metod Adı | Açıklama |
|---|---|
| `getAskidaIzmirimKartIstatistik()` | Askıda İzmirim Kart istatistiklerini içeren web servisi. |

## Kamu (`client.kamu`)
| Metod Adı | Açıklama |
|---|---|
| `getBankalarList()` | Bankalar konum bilgilerini içeren web servisi. |
| `getBelediyelerList()` | Belediye ve birimler konum bilgilerini içeren web servisi. |
| `getBolgeMudurlukleriList()` | Bölge müdürlükleri konum bilgilerini içeren web servisi. |
| `getDefterdarliklarList()` | Defterdarlık konum bilgilerini içeren web servisi. |
| `getDerneklerList()` | Dernekler konum bilgilerini içeren web servisi. |
| `getEvlendirmeDaireleriList()` | Evlendirme daireleri konum bilgilerini içeren web servisi. |
| `getIlIlceMudurlukleriList()` | İl ve ilçe müdürlükleri konum bilgilerini içeren web servisi. |
| `getItfaiyeGruplariList()` | İtfaiye grupları konum bilgilerini içeren web servisi. |
| `getKonsolosluklarList()` | Konsolosluklar konum bilgilerini içeren web servisi. |
| `getMaskematikNoktalariList()` | Maskematik istasyon noktaları konum bilgilerini içeren web servisi. |
| `getMeslekOdalariList()` | Meslek odaları konum bilgilerini içeren web servisi. |
| `getNoterlerList()` | Noterler konum bilgilerini içeren web servisi. |
| `getNufusMudurlukleriList()` | Nüfus müdürlükleri konum bilgilerini içeren web servisi. |
| `getPttList()` | PTT (Posta ve Telgraf Teşkilatı) konum bilgilerini içeren web servisi. |
| `getTurizmDanismaList()` | Turizm danışma müdürlükleri konum bilgilerini içeren web servisi. |
| `getVergiDaireleriList()` | Vergi daireleri konum bilgilerini içeren web servisi. |

## Kutuphane (`client.kutuphane`)
| Metod Adı | Açıklama |
|---|---|
| `getGaleriVeSalonlarList()` | Sanat galerisi ve sergi salonları konum bilgilerini içeren web servisi. |
| `getKulturMerkezleriList()` | Kültür merkezleri konum bilgilerini içeren web servisi. |
| `getKutuphanelerList()` | Kütüphaneler konum bilgilerini içeren web servisi. |
| `getMuzelerList()` | Müzeler konum bilgilerini içeren web servisi. |
| `getOperaVeBaleList()` | Opera ve bale konum bilgilerini içeren web servisi. |
| `getSenfoniOrkestrasiList()` | Senfoni orkestrası konum bilgilerini içeren web servisi. |
| `getSinemalarList()` | Sinemalar konum bilgilerini içeren web servisi. |
| `getTiyatrolarList()` | Tiyatrolar konum bilgilerini içeren web servisi. |

## Metro (`client.metro`)
| Metod Adı | Açıklama |
|---|---|
| `getDurakMesafeleri()` | Metro istasyonları arasındaki mesafe bilgilerini içeren web servisi (CSV). |
| `getIstasyonList()` | Metro istasyonları sıra ve konum verisi bilgileri içeren web servis. |
| `getSeferSaatleri()` | Metro sefer saatleri ve sefer aralığı bilgilerini içeren web servis. |

## Muhtarliklar (`client.muhtarliklar`)
| Metod Adı | Açıklama |
|---|---|
| `getList()` | Muhtarlıklar hakkında bilgi ve coğrafi konumlarını içeren web servisi. |

## Otopark (`client.otopark`)
| Metod Adı | Açıklama |
|---|---|
| `getList()` | Otoparkların konumu, dolu-boş adetleri, çalışma saatleri bilgilerini içeren web servisi. |
| `getUcretler()` | İzelman otopark ücretlerini içeren web servisi (CKAN). |

## Pazarlar (`client.pazarlar`)
| Metod Adı | Açıklama |
|---|---|
| `getBalikHalFiyatlari()` | Balık hal fiyatlarını içeren web servisi. |
| `getList()` | Semt pazar yerlerinin listesi, günleri ve konum bilgileri içeren web servisi. |
| `getSebzeMeyveHalFiyatlari()` | Sebze ve meyve hal fiyatlarını içeren web servisi. |

## Plaj (`client.plaj`)
| Metod Adı | Açıklama |
|---|---|
| `getFuarList()` | Fuar alanları konum bilgilerini içeren web servisi. |
| `getHamamlarList()` | Hamamlar konum bilgilerini içeren web servisi. |
| `getKaplicalarList()` | Kaplıcalar konum bilgilerini içeren web servisi. |
| `getPlajlarList()` | Plajlar konum bilgilerini içeren web servisi. |

## Saglik (`client.saglik`)
| Metod Adı | Açıklama |
|---|---|
| `getAcilYardimIstasyonlariList()` | Acil yardım istasyonları konum bilgilerini içeren web servisi. |
| `getAgizDisSagligiMerkezleriList()` | Ağız ve diş sağlığı merkezleri konum bilgilerini içeren web servisi. |
| `getAileSagligiMerkezleriList()` | Aile sağlığı merkezleri konum bilgilerini içeren web servisi. |
| `getAnaCocukSagligiMerkezleriList()` | Ana çocuk sağlığı merkezleri konum bilgilerini içeren web servisi. |
| `getDalMerkezleriList()` | Dal merkezleri konum bilgilerini içeren web servisi. |
| `getHastanelerList()` | Hastaneler konum bilgilerini içeren web servisi. |
| `getKanMerkezleriList()` | Kan merkezleri konum bilgilerini içeren web servisi. |
| `getLaboratuvarlarList()` | Laboratuvarlar konum bilgilerini içeren web servisi. |
| `getPolikliniklerList()` | Poliklinikler konum bilgilerini içeren web servisi. |
| `getTipMerkezleriList()` | Tıp merkezleri konum bilgilerini içeren web servisi. |
| `getToplumSagligiMerkezleriList()` | Toplum sağlığı merkezleri konum bilgilerini içeren web servisi. |
| `getVeremSavasDispanserleriList()` | Verem savaş dispanserleri konum bilgilerini içeren web servisi. |
| `getVeterinerliklerList()` | Veterinerlikler konum bilgilerini içeren web servisi. |

## Sosyal (`client.sosyal`)
| Metod Adı | Açıklama |
|---|---|
| `getAileDayanismaMerkezleriList()` | Aile dayanışma merkezleri konum bilgilerini içeren web servisi. |
| `getCocukGenclikMerkezleriList()` | Çocuk ve gençlik merkezleri konum bilgilerini içeren web servisi. |
| `getCocukYuvalariList()` | Çocuk yuvaları konum bilgilerini içeren web servisi. |
| `getHuzurevleriList()` | Huzurevleri konum bilgilerini içeren web servisi. |
| `getToplumMerkezleriList()` | Toplum merkezleri konum bilgilerini içeren web servisi. |
| `getYetistirmeYurtlariList()` | Yetiştirme yurtları konum bilgilerini içeren web servisi. |

## Spor (`client.spor`)
| Metod Adı | Açıklama |
|---|---|
| `getHipodromList()` | Kullanımdan kaldırıldı: servis HTTP 404 döndürüyor ve güncel katalogda karşılığı yok. |
| `getSporSalonlariList()` | Kullanımdan kaldırıldı: servis HTTP 404 döndürüyor ve güncel katalogda karşılığı yok. |
| `getStadyumlarList()` | Kullanımdan kaldırıldı: servis HTTP 404 döndürüyor ve güncel katalogda karşılığı yok. |
| `getYuruyusYollari()` | Yürüyüş ve bisiklet parkurlarının bilgilerini içeren web servisi (CSV). |

## Taksi (`client.taksi`)
| Metod Adı | Açıklama |
|---|---|
| `getDurakList()` | Taksi durak bilgilerini içeren web servisi. |

## Tarihi (`client.tarihi`)
| Metod Adı | Açıklama |
|---|---|
| `getAntikKentYapilariList()` | Antik kent yapıları konum bilgilerini içeren web servisi. |
| `getAntikKentlerList()` | Antik kentler konum bilgilerini içeren web servisi. |
| `getKoskVeKonaklarList()` | Köşk ve konaklar konum bilgilerini içeren web servisi. |
| `getKuleAnitHeykellerList()` | Kule, anıt ve heykeller konum bilgilerini içeren web servisi. |
| `getTarihiCarsiHanlarList()` | Tarihi çarşı ve hanlar konum bilgilerini içeren web servisi. |
| `getTarihiSuYapilariList()` | Tarihi su yapıları konum bilgilerini içeren web servisi. |
| `getTarihiYapilarList()` | Tarihi yapılar konum bilgilerini içeren web servisi. |

## Trafik (`client.trafik`)
| Metod Adı | Açıklama |
|---|---|
| `getKameraList()` | İzmir'deki trafik izleme kameralarının listesini içeren web servisi (CSV). |
| `getAnaArterHizVeSure()` | Ana arterler günlük ortalama hız ve seyahat süresi verilerini sorgular. |
| `getIsikliYonlendirmePanolari()` | Işıklı Şehir Yönlendirme Panoları (VMS) verilerini sorgular. |
| `getAracSayimVerileri()` | Ana arterler araç sayım verilerini sorgular. |

## CKAN & Açık Veri Portalı (`client.ckan`)
| Metod Adı | Açıklama |
|---|---|
| `query(resourceId)` | Belirli bir Datastore kaynağı için akıcı (fluent) `CKANQueryBuilder` sorgu oluşturucu başlatır (`where`, `search`, `page`, `sort`, `execute`, `fetchAll`). |
| `searchPackages(query, options)` | Portaldaki 260+ veri setini metin, etiket, organizasyon veya formata göre arar ve filtreler. |
| `getPackage(idOrName)` | Belirli bir veri setinin tüm detay ve kaynak meta verilerini döndürür. |
| `listPackages(options)` | Tüm veri setlerinin slug listesini döndürür. |
| `searchDatastore(resourceId, options)` | Herhangi bir Datastore kaynağında SQL benzeri filtreleme (`filters`), arama (`q`), sıralama (`sort`) ve sayfalama yapar. |
| `dumpDatastore(resourceId)` | Bir kaynağın tüm kayıtlarını tek seferde dump JSON olarak çeker. |
| `listOrganizations()` | Veri sağlayan kurum ve daire başkanlıklarını listeler. |
| `listGroups()` | Veri kategorilerini (ulaşım, çevre vb.) listeler. |
| `listTags(options)` | Veri etiketlerini listeler. |

## Tuvaletler (`client.tuvalet`)
| Metod Adı | Açıklama |
|---|---|
| `getAkilliTuvaletler(options)` | İzmir genelindeki Akıllı Tuvaletlerin konum ve adres bilgilerini sorgular. |
| `getModulerTuvaletler(options)` | Modüler tuvalet ve bebek bakım alanlarının konum, kabin adedi ve erişilebilirlik verilerini sorgular. |
| `dumpAkilliTuvaletler()` | Tüm akıllı tuvalet verilerini tek seferde indirir. |
| `dumpModulerTuvaletler()` | Tüm modüler tuvalet verilerini tek seferde indirir. |

## İtfaiye (`client.itfaiye`)
| Metod Adı | Açıklama |
|---|---|
| `getGruplar()` | İzmir genelindeki itfaiye istasyonları ve gruplarının konumlarını listeler (CBS). |
| `getAcilMudahaleIstatistigi(options)` | İtfaiyenin yangın, arama-kurtarma vb. olaylara müdahale istatistiklerini sorgular. |
| `getEgitimHizmetleri(options)` | İtfaiye eğitim hizmetleri istatistiklerini sorgular. |
| `dumpAcilMudahale()` | Acil müdahale istatistiklerini toplu olarak indirir. |
| `dumpEgitimHizmetleri()` | İtfaiye eğitim istatistiklerini toplu olarak indirir. |

## İZUM & Ulaşım Merkezi (`client.izum`)
| Metod Adı | Açıklama |
|---|---|
| `getAnaArterHizVeSure(options)` | İZUM ana arterler günlük hız ve seyahat süresi verilerini sorgular. |
| `getVmsPanolari(options)` | Işıklı Şehir Yönlendirme Panoları (VMS) konum ve boyut bilgilerini sorgular. |
| `getAracSayimVerileri(options)` | Ana arterler araç sayım istatistiklerini sorgular. |
| `getOtoparklar()` | İZUM otopark konum ve doluluk verilerini döndürür. |
| `getKameralar()` | İZUM trafik kameralarını döndürür. |
| `dumpAnaArterHizVeSure()` | Hız ve süre verilerini toplu dump formatında çeker. |
| `dumpAracSayimVerileri()` | Araç sayım verilerini toplu dump formatında çeker. |

## Tramvay (`client.tramvay`)
| Metod Adı | Açıklama |
|---|---|
| `getDurakMesafeleri()` | Tramvay hatları için durak mesafelerini içeren web servisi (CSV). |
| `getHatList()` | Tramvay hatları bilgisini içeren web servis: |
| `getIstasyonList()` | Sefer numarasına göre tramvay istasyonları listesini içeren web servis. |
| `getPlanlananiSeferSayilari()` | Metro ve tramvay hatları için aylık planlanan sefer sayılarını içeren web servisi (CSV). |
| `getSeferList()` | Kullanımdan kaldırıldı: servis HTTP 404 döndürüyor. Yerine `getSeferSiklikList(hatId)`. |
| `getSeferSiklikList()` | Sefer numarasına göre tramvay sefer sıklıkları bilgisini veren web servisi. |

## Tren (`client.tren`)
| Metod Adı | Açıklama |
|---|---|
| `getAracMuayeneIstasyonlariList()` | Araç muayene istasyonları konum bilgilerini içeren web servisi. |
| `getHavaalaniList()` | Havaalanı konum bilgilerini içeren web servisi. |
| `getOtobusTerminalleriList()` | Şehirlerarası otobüs terminalleri konum bilgilerini içeren web servisi. |
| `getTrenGarlariList()` | Tren garları konum bilgilerini içeren web servisi. |

## Vapur (`client.vapur`)
| Metod Adı | Açıklama |
|---|---|
| `getCalismaGunleri()` | Vapurların çalışma günlerini içeren web servisi. |
| `getDetayList()` | Vapurların detaylı bilgilerini içeren web servisi (CSV). |
| `getHareketSaatleri()` | Vapur hareket saatleri bilgisini içeren web servisi. |
| `getHareketSaatleriByHat()` | İskele bazlı vapur hareket saatleri bilgisini içeren web servisi. |
| `getIskeleList()` | Vapur ve arabalı vapur iskele bilgilerini içeren web servisi. |

## Wizmirnet (`client.wizmirnet`)
| Metod Adı | Açıklama |
|---|---|
| `getList()` | Ücretsiz-kablosuz internet hizmet noktaları ve lokasyon bilgilerini içeren web servisi. |

## Turuncu Çember (`client.turuncucember`)
| Metod Adı | Açıklama |
|---|---|
| `getIsletmeler()` | Turuncu Çember hijyen ve gıda güvenliği sertifikalı tüm aktif işletmeleri listeler. |
| `getIsletme(id)` | Belirli bir işletmenin sertifika detay bilgilerini getirir. |
| `getSayilar()` | Turuncu Çember sertifika başvuru ve kabul/ret sayısal istatistiklerini getirir. |

## Yardımcı Araçlar ve Normalleştiriciler

| Fonksiyon / Sınıf | Modül | Açıklama |
|---|---|---|
| `MemoryCache` | `izmir-open-data-js` | TTL süreli ve azami eleman sınırlı dahili in-memory önbellek sağlayıcısı. |
| `executeWithRetry(fn, config, signal)` | `izmir-open-data-js` | Jitter, HTTP `Retry-After` ve `AbortSignal` destekli üstel geri çekilme (exponential backoff) retry mekanizması. |
| `parseRetryAfter(headerValue)` | `izmir-open-data-js` | HTTP `Retry-After` başlığını (saniye veya HTTP-date) milisaniyeye dönüştürür. |
| `IzmirError` / `ApiError` / `TimeoutError` / `NetworkError` / `AbortError` / `ValidationError` | `izmir-open-data-js` | 4xx/5xx ayrımı, zaman aşımı, ağ, iptal ve doğrulama için tip güvenli hata sınıfları. |
| `fetchJsonpSafe(url, options)` | `izmir-open-data-js` | Benzersiz callback üretimi, timeout/abort ve DOM temizliği sağlayan güvenli tarayıcı JSONP taşıma katmanı. |
| `createObjectValidator(schema)` / `createArrayValidator(schema)` | `izmir-open-data-js` | Sıfır bağımlılıklı, isteğe bağlı çalışma zamanı API yanıt doğrulayıcıları. |
| `normalizeDate(value)` / `normalizeCoordinate(value)` | `izmir-open-data-js` | Belediye tarih (ISO, `DD.MM.YYYY`, `DD/MM/YYYY`) ve koordinat (ondalık virgül dahil) değerlerini standartlaştırır. |
| `paginatePackages` / `paginateDatastore` / `collectPages` | `izmir-open-data-js` | CKAN katalog ve Datastore sorguları için async generator sayfalama yardımcıları. |
| `createMockClient(routes, options)` | `izmir-open-data-js` | Global `fetch`'i değiştirmeden deterministik birim testi yazmak için mock istemci üreticisi. |
| `checkApiHealth` / `checkEndpointHealth` / `detectSchemaDrift` | `izmir-open-data-js` | Üst kaynak API erişilebilirlik, gecikme ve şema kayması izleme yardımcıları. |
| `streamCSVRows` / `streamDatastoreNDJSON` | `izmir-open-data-js` | Büyük CSV dosyaları ve Datastore sorguları için sınırlı bellekli akış (stream) yardımcıları. |
| `CKANQueryBuilder` | `izmir-open-data-js` | CKAN Datastore için zincirlenebilir akıcı arama ve sayfalama oluşturucusu. |
| `toGeoJSON(data)` | `izmir-open-data-js` | CBS, İZBAN, ESHOT veya POI verilerini standart RFC 7946 GeoJSON FeatureCollection nesnesine dönüştürür. |
| `toGeoJSONFeature(item)` | `izmir-open-data-js` | Tekil bir POI kaydını GeoJSON Feature nesnesine dönüştürür. |
| `extractCoordinates(item)` | `izmir-open-data-js` | Farklı belediye koordinat formatlarından [boylam, enlem] WGS84 koordinat çifti ayıklar. |
