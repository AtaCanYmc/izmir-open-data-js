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
| `get` | `<dataset_id> [--format table\|json]` | Veri setini çeker ve tabloda veya JSON olarak gösterir. |
| `search` | `<query> [-l limit] [--offset number] [--format table\|json]` | CKAN kataloğunda arama yapar. |
| `inspect` | `<dataset> [--format table\|json]` | CKAN veri seti açıklamasını, kaynaklarını, biçimlerini, kaynak kimliklerini ve sorgulanabilir kaynakların alanlarını gösterir. `dataset`, slug veya paket UUID'si olabilir. |
| `datastore` | `<resource_id> [-l limit] [--offset number] [-q query] [--filter field=value] [--fields field,...] [--sort field] [--format table\|json]` | CKAN Datastore kaynağını filtreleyip sıralar ve sayfalar. `--filter` birden fazla kez kullanılabilir. |

## Seçenekler

| Seçenek | Kapsam | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `-f, --format <format>` | `get`, `search`, `inspect`, `datastore` | `table` | `table` veya `json`. JSON yanıtı stdout'a, hata mesajları stderr'e yazılır. |
| `-l, --limit <number>` | `search`, `datastore` | `10` | Döndürülecek en fazla sonuç veya kayıt sayısı. Pozitif tam sayı olmalıdır. |
| `--offset <number>` | `search`, `datastore` | `0` | Sonuç kümesindeki başlangıç indeksi. Sıfır veya pozitif tam sayı olmalıdır. |
| `-q, --query <string>` | `datastore` | - | CKAN Datastore tam metin araması. |
| `--filter <field=value>` | `datastore` | - | Alan filtresi. Birden çok alan için tekrarlanabilir. Değer `=` karakteri içerebilir. |
| `--fields <field,...>` | `datastore` | - | Döndürülecek virgülle ayrılmış alan adları. |
| `--sort <field [direction]>` | `datastore` | - | CKAN sıralama ifadesi, örneğin `ADI asc`. |
| `-h, --help` | Tümü | - | Komut veya seçenek yardımını gösterir. |
| `--version` | CLI | - | CLI sürümünü gösterir. |

Geçersiz girdi, sayısal seçenek veya başarısız API isteği sıfırdan farklı çıkış kodu üretir. Hata açıklaması stderr'e yazılır. Başarılı boş sonuçlar hata sayılmaz. JSON modunda sonuç boş liste veya boş `results`/`records` alanı olsa da stdout geçerli JSON olarak kalır.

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

---

## Çıktı ve Formatlama Kuralları

- **ASCII Tablo Formatı:** Veri alanları `cli-table3` ve `picocolors` kullanılarak yapılandırılmış terminal tablosuna dönüştürülür.
- **Sütun Sınırlandırması:** Tablo görünümünde ilk 6 sütun gösterilir; diğer alanlar dipnotta listelenir. JSON çıktısı alanları kısaltmaz.
- **Hata Yönetimi:** Geçersiz girdi, seçenek veya API isteği sıfırdan farklı çıkış kodu üretir; hata stderr'e yazılır. Başarılı boş sonuçlar hata sayılmaz.
