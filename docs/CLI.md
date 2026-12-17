[← Back to Main Documentation](../README.md)

# CLI Kullanım Kılavuzu

`izmir-open-data-js`, İzmir Büyükşehir Belediyesi Açık Veri Portalı verilerini terminalden sorgulamak için `izmir-cli` komutunu sunar. Komutlar varsayılan olarak tablo yazar; `--format json` ile API yanıtını eksiksiz JSON olarak stdout'a aktarır.

---

## Kurulum ve Çalıştırma

### 1. Homebrew ile Kurulum (macOS / Linux)

Official Homebrew Tap üzerinden `izmir-cli` kurulumu:

```bash
# Tap ekleyip kurma:
brew tap AtaCanYmc/tap
brew install izmir-cli

# Veya doğrudan tek komutla kurma:
brew install AtaCanYmc/tap/izmir-cli
```

Kurulum tamamlandıktan sonra hem `izmir-cli` hem de `izmir` komutu terminalinizde hazır hale gelir:

```bash
izmir get nobetcieczaneler
izmir search otopark
```

### 2. npm / npx ile Çalıştırma

Global kurulum veya `npx` aracılığıyla çalıştırma:

```bash
# Global paket üzerinden çalıştırma:
npm install -g izmir-open-data-js
izmir-cli get <dataset_id>

# npx üzerinden anında çalıştırma:
npx izmir-cli get <dataset_id>
```

---

## Komutlar

| Komut | Parametre | Açıklama |
| --- | --- | --- |
| `get` | `<dataset_id> [--format table\|json\|csv]` | Veri setini çeker ve tablo, JSON veya CSV olarak gösterir. |
| `search` | `<query> [-l limit] [--offset number] [--fq expr] [--organization slug] [--tag tag] [--sort expr] [--format table\|json\|csv]` | CKAN kataloğunda arama, katalog filtreleme (`fq`) ve sıralama yapar. |
| `inspect` | `<dataset> [--format table\|json\|csv]` | CKAN veri seti açıklamasını, kaynaklarını, biçimlerini, kaynak kimliklerini ve sorgulanabilir kaynakların alanlarını gösterir. `dataset`, slug veya paket UUID'si olabilir. |
| `datastore` | `<resource_id> [-l limit] [--offset number] [-q query] [--filter field=value] [--fields field,...] [--sort field] [--format table\|json\|csv]` | CKAN Datastore kaynağını filtreleyip sıralar ve sayfalar. `--filter` birden fazla kez kullanılabilir. |
| `stats` | `<resource_id> [--by field] [-l limit] [--format table\|json\|csv]` | Datastore kayıt sayısını, alan listesini ve isteğe bağlı alan değer dağılımını özetler. |
| `health` | `[--format table\|json\|csv\|ndjson] [--timeout ms]` | Belediye OpenAPI ve CKAN servislerinin erişilebilirliğini, yanıt süresini ve şema kaymasını kontrol eder. |
| `completion` | `<bash\|zsh\|fish>` | İlgili kabuk için otomatik tamamlama betiği üretir. |

## Seçenekler

| Seçenek | Kapsam | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `-f, --format <format>` | `get`, `search`, `inspect`, `datastore`, `stats`, `health` | `table` | `table`, `json`, `csv` veya `ndjson`. JSON/CSV/NDJSON çıktısı stdout'a, hata mesajları stderr'e yazılır. |
| `--pretty` / `--compact` | Tümü | `--pretty` | JSON çıktısını girintili veya tek satır sıkıştırılmış biçimde yazar (birlikte kullanılamaz). |
| `--fq <expression>` | `search` | - | CKAN katalog filtresi (Solr `fq`). Tekrarlandığında `AND` ile birleştirilir. Datastore kayıt filtresi olan `--filter` seçeneğinden farklıdır. |
| `--organization <slug>` / `--tag <tag>` | `search` | - | Katalog aramasını kurum veya etikete göre daraltan `fq` kısayolları. |
| `--by <field>` | `stats` | - | Örneklenen kayıtları belirtilen alana göre gruplayıp sayar. |
| `-l, --limit <number>` | `search`, `datastore` | `10` | Döndürülecek en fazla sonuç veya kayıt sayısı. Pozitif tam sayı olmalıdır. |
| `--offset <number>` | `search`, `datastore` | `0` | Sonuç kümesindeki başlangıç indeksi. Sıfır veya pozitif tam sayı olmalıdır. |
| `-q, --query <string>` | `datastore` | - | CKAN Datastore tam metin araması. |
| `--filter <field=value>` | `datastore` | - | Alan filtresi. Birden çok alan için tekrarlanabilir. Değer `=` karakteri içerebilir. |
| `--fields <field,...>` | `datastore` | - | Döndürülecek virgülle ayrılmış alan adları. |
| `--sort <field [direction]>` | `datastore` | - | CKAN sıralama ifadesi, örneğin `ADI asc`. |
| `--timeout <ms>` | Tümü | - | İstek zaman aşımı süresi (pozitif tam sayı, milisaniye). `SIGINT`/`SIGTERM` sinyalleri etkin istekleri iptal eder. |
| `-h, --help` | Tümü | - | Komut veya seçenek yardımını gösterir. |
| `--version` | CLI | - | `package.json` içindeki paket sürümünü gösterir. |

Çıkış kodları standartlaştırılmıştır: başarı `0`, üst kaynak veya ağ hatası `1`, geçersiz argüman veya seçenek kullanımı `2`. Hata açıklaması stderr'e yazılır. Başarılı boş sonuçlar hata sayılmaz. JSON modunda sonuç boş liste veya boş `results`/`records` alanı olsa da stdout geçerli JSON olarak kalır.

---

## Örnek Kullanımlar

### 1. BİSİM İstasyonları

İzmir genelindeki akıllı bisiklet istasyonlarını listelemek için:

```bash
npx izmir-cli get cbs/bisimistasyon
```

### 2. Otopark Doluluk Oranları

Anlık otopark doluluk ve kapasite bilgilerini listelemek için:

```bash
npx izmir-cli get otopark/otoparklar
```

### 3. Hastaneler

Hastanelerin adres ve koordinat verilerini listelemek için:

```bash
npx izmir-cli get cbs/hastaneler
```

### 4. Veri Seti Arama (CKAN Package Search)

Portaldaki veri setleri arasında anahtar kelime ile arama yapmak için:

```bash
npx izmir-cli search tuvalet
npx izmir-cli search itfaiye -l 5
```

### 5. Datastore Kayıt Sorgulama

Belirli bir CKAN Resource UUID'sinden doğrudan kayıtları listelemek için:

```bash
npx izmir-cli datastore d87de3c1-9bc0-4a8c-842a-90cd2a30d03a -l 5
```

### Veri setinden sorguya

Önce kataloğu arayın, sonra bir veri setini inceleyin:

```bash
set -euo pipefail
dataset=$(npx izmir-cli search otopark --format json | jq -er '.results[0].name')
inspection=$(npx izmir-cli inspect "$dataset" --format json)
printf '%s\n' "$inspection" | jq '.resources[] | select(.datastore_active) | {id, format, fields}'
resource_id=$(printf '%s\n' "$inspection" | jq -er '[.resources[] | select(.datastore_active)][0].id')
npx izmir-cli datastore "$resource_id" --limit 20 --format json | jq '.records'
```

`inspect`, veri seti açıklamasını ve her kaynağın adını, biçimini, URL'sini ve resource ID'sini gösterir. `datastore_active` olan kaynaklar CKAN Datastore üzerinden sorgulanabilir. CLI, bu kaynakların alan kimliklerini, tiplerini ve varsa etiket/notlarını `limit=0` ile getirir; bu istek kayıt satırlarını çekmez. Sorgulanabilir olmayan kaynaklar için alan sorgusu yapılmaz.

Örnek, arama sonucundaki ilk veri setini ve ilk sorgulanabilir kaynağı kullanır. Alan adları çıktıda gösterilir ve `datastore` komutu kayıtları alır. Datastore seçenekleri için aşağıdaki JSON ve filtre örneklerine bakın.

`inspect --format json` paketi ve kaynak metaverisini JSON nesnesi olarak döndürür. Her kaynak `datastore_active` boolean alanını taşır. Sorgulanabilir kaynaklarda `fields` dizisi, şema sorgusu başarısız olursa `schema_error` alanı bulunur. Bu durumda hata stderr'e yazılır ve CLI sıfırdan farklı kodla çıkar.

### Paket kimliği, kaynak kimliği ve alan şeması

CKAN'da veri seti (`package`) ile veri setinin içindeki dosya veya tablo (`resource`) ayrı kayıtlardır. `search` çıktısındaki `name`, `inspect` komutuna verilebilen veri seti slug'ıdır. `inspect` çıktısındaki her kaynağın `id` değeri ise `datastore` komutunun beklediği `resource_id` UUID'sidir. Paket slug'ını `datastore` komutuna vermeyin.

Bir kaynağın CSV veya JSON biçiminde olması, Datastore üzerinden sorgulanabildiğini tek başına göstermez. `datastore_active: true` olan kaynaklarda CLI alan şemasını getirir. Şema isteği `limit=0` ile yapılır; kayıt satırlarını indirmez. Alan çıktısındaki `id` sorguda kullanılacak alan adıdır; `type`, `label` ve `notes` alanı da mevcutsa gösterilir. Şema isteği başarısız olursa kaynak bilgisi korunur, hata `schema_error` alanına eklenir ve komut sıfırdan farklı çıkış koduyla sonlanır.

İlk sorgulanabilir kaynağın alanlarını incelemek için:

```bash
set -euo pipefail

dataset=$(npx izmir-cli search otopark --format json | jq -er '.results[0].name')
inspection=$(npx izmir-cli inspect "$dataset" --format json)
printf '%s\n' "$inspection" |
  jq '.resources[] | select(.datastore_active) | {id, name, format, fields}'
```

Arama sonucu boşsa `jq -e` başarısız olur. Aramanın başarılı olup sonuç vermemesi ile API isteğinin başarısız olması CLI çıkış kodu ve stderr üzerinden ayırt edilir.

SDK'de aynı keşif ve sorgu akışı `api.ckan` metodlarıyla uygulanabilir:

```typescript
import { IzmirAPI } from "izmir-open-data-js";

const api = new IzmirAPI();
const matches = await api.ckan.searchPackages("otopark", { rows: 5 });
const dataset = matches.results[0];

if (!dataset) {
    throw new Error("Aramayla eşleşen veri seti bulunamadı.");
}

const pkg = await api.ckan.getPackage(dataset.name);
const resource = pkg.resources.find((candidate) => candidate.datastore_active);

if (!resource) {
    throw new Error(`${pkg.title} içinde sorgulanabilir kaynak yok.`);
}

const schema = await api.ckan.searchDatastore(resource.id, { limit: 0 });
const fields = schema.fields.map((field) => field.id);
const result = await api.ckan.searchDatastore(resource.id, {
    fields,
    limit: 20,
    offset: 0,
});

console.log({ fields, records: result.records, total: result.total });
```

`searchPackages` CKAN arama nesnesini, `getPackage` veri seti metaverisini, `searchDatastore` ise kayıtlarla birlikte `fields`, `total`, `limit` ve `offset` bilgilerini döndürür. SDK hataları çağrıyı reddeder; uygulamanız bunları `try`/`catch` ile ele almalıdır.

## JSON ve Shell Pipeline Kullanımı

JSON biçimi her komutun tam sonuç nesnesini korur. `get` upstream veri yanıtını değiştirmeden yazar. `search` CKAN paket arama sonucunu, `datastore` kayıtlar, alan tanımları ve sayfalama bilgilerini içeren Datastore sonucunu yazar. CKAN istemcisi API'nin `result` alanını döndürür; JSON çıktısı HTTP zarfını içermez. Tablo görünümündeki sütun ve hücre kısaltmaları JSON çıktısına uygulanmaz.

Arama sonuçlarının veri seti kimliklerini `jq` ile yazdırın:

```bash
npx izmir-cli search otopark --format json | jq -r '.results[].name'
```

Bir datastore kaynağından yalnızca seçilen alanları alın ve JSON olarak aktarın:

```bash
npx izmir-cli datastore d87de3c1-9bc0-4a8c-842a-90cd2a30d03a \
  --filter ILCE=KONAK \
  --fields ILCE,ADI \
  --sort "ADI asc" \
  --limit 50 \
  --offset 0 \
  --format json | jq '.records'
```

Bir komut hata verirse sıfırdan farklı çıkış kodu döner ve açıklama stderr'e yazılır. Boş sonuçta JSON modu boş listeyi ya da boş `results`/`records` alanını üretir ve çıkış kodu sıfır kalır.

`--limit` pozitif tam sayı, `--offset` sıfır veya pozitif tam sayı olmalıdır. `--filter` her alan için tekrarlanır; biçimi `alan=değer` şeklindedir. Değer `=` karakteri içerebilir, ilk `=` işareti alan ve değeri ayırır. Aynı alan için yinelenen filtre geçersizdir. `--fields` boş olmayan, virgülle ayrılmış alan adları alır. `--sort`, CKAN sıralama ifadesini olduğu gibi geçirir; yönü açık yazmak için `ADI asc` veya `TARIH desc` kullanın.

Bir sonraki sayfayı almak için önceki istekteki `limit` değerini `offset` üzerine ekleyin. `total`, eşleşen toplam kayıt sayısını gösterir; `records` yalnızca o sayfada dönen kayıtları içerir:

```bash
resource_id=resource-uuid
limit=50
offset=0

npx izmir-cli datastore "$resource_id" \
  --filter 'ILCE=KONAK' \
  --fields ILCE,ADI \
  --sort 'ADI asc' \
  --limit "$limit" \
  --offset "$offset" \
  --format json | jq '{total, offset, limit, records}'
```

---

## Çıktı ve Formatlama Kuralları

- **ASCII Tablo Formatı:** Veri alanları `cli-table3` ve `picocolors` kullanılarak yapılandırılmış terminal tablosuna dönüştürülür.
- **Sütun Sınırlandırması:** Tablo görünümünde ilk 6 sütun gösterilir; diğer alanlar dipnotta listelenir. JSON çıktısı alanları kısaltmaz.
- **Hata Yönetimi:** Geçersiz girdi, seçenek veya API isteği sıfırdan farklı çıkış kodu üretir; hata stderr'e yazılır. Başarılı boş sonuçlar hata sayılmaz.
