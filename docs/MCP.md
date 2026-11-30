[← Back to Main Documentation](../README.md)

# Model Context Protocol (MCP) Sunucusu

`izmir-open-data-js`, `@modelcontextprotocol/sdk` tabanlı bir Model Context Protocol (MCP) sunucusu içerir. MCP istemcileri katalogda arama yapabilir, veri seti kaynaklarını inceleyebilir ve Datastore kayıtlarını sorgulayabilir.

---

## Sunucuyu Başlatma

MCP sunucusu standart girdi ve çıktı (`stdio`) üzerinden çalışır:

```bash
# Global paket üzerinden çalıştırma:
izmir-mcp

# npx üzerinden çalıştırma:
npx -y izmir-open-data-js
```

---

## İstemci Entegrasyonları

### Claude Desktop Yapılandırması

`claude_desktop_config.json` dosyasına aşağıdaki sunucu tanımını ekleyin:

```json
{
  "mcpServers": {
    "izmir-open-data": {
      "command": "npx",
      "args": ["-y", "izmir-open-data-js"]
    }
  }
}
```

Yerel derleme üzerinden çalıştırmak için:

```json
{
  "mcpServers": {
    "izmir-open-data": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/izmir-open-data-js/dist/mcp/index.js"]
    }
  }
}
```

---

## Sunucu Araçları

Günlük CKAN akışları için araçlar açık isimlere ve alan bazlı argümanlara sahiptir. `list_endpoints` ve `call_endpoint` gelişmiş kullanım için korunur.

| Araç | Gerekli girdiler | İsteğe bağlı girdiler | Davranış |
| --- | --- | --- | --- |
| `search_datasets` | `query` | `limit` (varsayılan `10`, en fazla `50`), `offset` (varsayılan `0`) | Katalogda arama yapar ve kısa veri seti özetleri döndürür. |
| `inspect_dataset` | `dataset` | `resource_limit` (varsayılan `20`, en fazla `20`) | Açıklama ve kaynak metaverisini döndürür. Datastore kaynaklarının alanlarını da getirir. |
| `query_datastore` | `resource_id` | `query`, `filters`, `fields`, `sort`, `limit` (varsayılan `20`, en fazla `100`), `offset` | Kaydı filtreler, alanları seçer, sıralar ve sayfalar. |
| `list_endpoints` | Yok | Yok | İstemcideki metod yollarını listeler. |
| `call_endpoint` | `namespace`, `endpoint_name` | `args` | Belirli bir metodu sıralı argümanlarla çağırır. İleri kullanım içindir. |

`query_datastore` en fazla 50 filtre çifti ve 50 alan adı kabul eder. Filtre değerleri metin, sayı veya boolean olabilir. Sayısal limitler tam sayı olmalı ve araç şemasındaki aralıkta kalmalıdır.

`search_datasets` örneği:

```json
{
  "query": "otopark",
  "limit": 5,
  "offset": 0
}
```

Sonuç, her veri seti için `id`, `name`, `title`, açıklama özeti, kurum, kaynak sayısı ve etiketleri içerir. `notes_truncated` uzun açıklamanın kısaltıldığını belirtir.

`inspect_dataset` örneği:

```json
{
  "dataset": "otopark-verileri",
  "resource_limit": 10
}
```

Her kaynak `id`, `format`, `url` ve `datastore_active` değerini taşır. Datastore kaynaklarında `fields` şemayı gösterir. En fazla 100 alan döner; `fields_truncated` ek alan bulunduğunu belirtir. Şema alınamazsa kaynak için `schema_error` döner ve MCP araç yanıtı `isError: true` olarak işaretlenir. `resources_truncated`, kaynak listesinin istenen sınırı aştığını bildirir.

`query_datastore` örneği:

```json
{
  "resource_id": "resource-uuid",
  "filters": { "ILCE": "KONAK" },
  "fields": ["ILCE", "ADI"],
  "sort": "ADI asc",
  "limit": 20,
  "offset": 0
}
```

Başarılı yanıtlar MCP `structuredContent` alanında ve JSON metni olarak döner. JSON metni ve yapılandırılmış içeriğin toplam serileştirilmiş boyutu 64 KiB ile sınırlıdır. Yanıt sınırı aşılırsa veri kesilmez; `RESPONSE_TOO_LARGE` hatası döner. Limitleri azaltın veya daha az alan seçin. Geçersiz argümanlar `INVALID_ARGUMENTS`, CKAN çağrı hataları ise `UPSTREAM_ERROR` koduyla `isError: true` yanıtı üretir.

## Gelişmiş Uç Nokta Çağrısı

`list_endpoints`, erişilebilir servis metotlarını keşfetmek için kullanılabilir. `call_endpoint`, metot adını ve pozisyonel argümanları doğrudan çağırır:

```json
{
  "namespace": "eshot",
  "endpoint_name": "getYakinDurakList",
  "args": [38.4192, 27.1287]
}
```

Bu araç, belirli servis metodunu bilerek çağıran istemciler içindir. CKAN kataloğu için `search_datasets`, `inspect_dataset` ve `query_datastore` tercih edin.
