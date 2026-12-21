[← Back to Main Documentation](../README.md)

# Örnek Kullanım Kılavuzu

`examples/` dizinindeki TypeScript betikleri İzmir belediye servislerine ve CKAN kataloğuna canlı istek gönderir. README'de belgelenen SDK örnekleri ile temsilî CLI ve MCP akışları çevrimdışı testlerle doğrulanır. Canlı örnekler upstream servis erişilemezse hata verebilir.

## Gereksinimler

- Node.js 22.12 veya üzeri.
- `npm ci` ile kurulmuş proje bağımlılıkları.
- Örneklerin sorguladığı belediye servislerine ağ erişimi.
- TypeScript betiklerini çalıştırmak için `tsx`. Paket doğrudan `tsx` bağımlılığı içermez; `npx --yes tsx` gerektiğinde aracı indirir.
- JSON çıktılarını süzmek için `jq` yalnızca ilgili komut örneklerinde gereklidir.

## Çalıştırma

Komutları depo kök dizininden çalıştırın. Tek bir alan örneği:

```bash
npx --yes tsx examples/eczaneler.ts
npx --yes tsx examples/ckan-ve-yeni-moduller.ts
```

`all.ts`, birden fazla belediye servisini sırayla sorgular. Daha uzun sürebilir ve upstream servis hatasında durur:

```bash
npx --yes tsx examples/all.ts
```

CLI örnek betiği derlenmiş paketi kullanır. Önce build alın:

```bash
npm run build
bash examples/run-cli.sh
```

`run-cli.sh`, depo kökünü kendi konumundan bulur ve farklı bir çalışma dizininden de çağrılabilir.

MCP istemci örneği yerel MCP sunucusunu `npx tsx` ile başlatır, CKAN kataloğunda arama yapar, ilk veri setini inceler ve sınırlı sayıda kayıt ister. CKAN ağı erişilebilir olmalıdır:

```bash
npx --yes tsx examples/mcp-client.ts
```

## Örnek dosyaları

| Dosya | Gösterdiği sorgular |
| --- | --- |
| `examples/all.ts` | Eczane, ulaşım, su, sağlık, eğitim, kültür, kamu, coğrafya, tarih, Wi-Fi ve afet servislerinden sıralı sorgular. |
| `examples/bisim-example.ts` | BİSİM istasyonları. `bisim.getIstasyonList()` kullanımdan kaldırıldı; servis HTTP 503 döndürüyor. |
| `examples/ckan-ve-yeni-moduller.ts` | CKAN araması, akıllı tuvaletler, itfaiye grupları ve İZUM trafik verisi. |
| `examples/cografi.ts` | Dağ, göl, orman, körfez, meydan ve tarihi yerler. |
| `examples/diger.ts` | Wi-Fi, muhtarlık, pazar, taksi, afet, hizmet noktaları, huzurevi ve plajlar. |
| `examples/eczaneler.ts` | Nöbetçi eczaneler ve eczane konumları. |
| `examples/egitim.ts` | Üniversite, okul ve halk eğitim verileri. |
| `examples/eshot-example.ts` | Yakın durak ve ESHOT hat sorguları. |
| `examples/izsu.ts` | Baraj doluluğu, su üretimi, tesisler ve su kalitesi, şubeler ve vezneler. |
| `examples/kamu.ts` | Banka, belediye, PTT, noter, vergi dairesi, itfaiye ve konsolosluk verileri. |
| `examples/kultur.ts` | Etkinlik, kütüphane, müze, tiyatro ve sinema sorguları. |
| `examples/mcp-client.ts` | MCP araçlarıyla CKAN kataloğunda arama, veri seti inceleme ve sınırlı kayıt sorgusu. |
| `examples/run-cli.sh` | Paketi derleyip iki canlı CLI veri seti sorgusu çalıştırma. |
| `examples/saglik.ts` | Hastane, acil yardım, aile sağlığı, kan merkezi ve veterinerlik verileri. |
| `examples/ulasim.ts` | ESHOT, metro, tramvay, İZBAN, vapur, otopark, havaalanı, tren ve otobüs terminali verileri. |

Dosyaların ayrıntılı listesi için [examples/README.md](../examples/README.md) sayfasına bakın.

## Çevrimdışı doğrulama

README'deki SDK çağrıları ve CLI/MCP iş akışları mock yanıtlarla test edilir. Depo kökünden tüm çevrimdışı testleri çalıştırın:

```bash
npm test
```

İlgili örnek testlerini tek başına çalıştırmak için:

```bash
npx vitest run tests/examples.test.ts tests/cli.test.ts tests/mcp.test.ts
```

Bu testler gerçek belediye servislerini çağırmaz. Gerçek upstream bağlantılarını ayrıca kontrol etmek için `LIVE_API_TESTS=1 npm run test:live` komutunu kullanın. Canlı testler isteğe bağlıdır ve upstream servis kullanılabilirliğine bağlıdır.
