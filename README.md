# Philoshelf

React bağlantı sayfası, React yönetim paneli ve Node.js API içeren npm workspaces monorepo.

## Geliştirme

Node.js 24 veya üzeri gerekir. Harici veritabanı gerekmez; SQLite Node.js ile gelir.

```sh
npm ci
# İsteğe bağlı: AUTH_SECRET ortam değişkenini güvenli bir değerle tanımlayın.
npm run dev
```

Client 5173, admin 5174, API 3001 portlarında çalışır. Yönetici girişi e-posta ve şifre iledir; API access/refresh token üretir. `AUTH_SECRET` yoksa API geçici bir imza anahtarı üretir. `.env.example` yalnızca belgedir; `.env` otomatik yüklenmez.

Admin panelinde profil ve bağlantı ekleme, düzenleme, silme, kategori, sıra ve yayın/taslak yönetimi bulunur. Gerçek adresler verilmediği için başlangıçta bağlantı listesi boştur. Public sayfa yalnızca yayındaki kayıtları gösterir.

```sh
npm run build
npm test
```

## Yapı

- `apps/api`: Node HTTP API, SQLite kalıcı veri, bcrypt + access/refresh token.
- `apps/client`: ziyaretçi bağlantı sayfası.
- `apps/admin`: içerik yönetimi.
- `packages/ui`: ortak görsel stil.

Veriler `.data/philoshelf.sqlite` dosyasında tutulur; bu dizini yedekleyin. `DATA_DIR` ile konumu değiştirilebilir. API loopback adresine bağlanır, geliştirmede Vite `/api` isteklerini ona yönlendirir. Canlı dağıtımda iki arayüzün `/api` yollarını API'ye yönlendiren HTTPS reverse proxy gerekir. Sabit `AUTH_SECRET`, erişim sınırlama ve düzenli veri yedeği sağlanmadan internete açmayın.

## Philoshelf Çevresi

Okur hesabından bağımsız, ücretsiz ve e-posta onaylı bir bültendir. Ücretlendirme ve ödeme bilgisi toplama yoktur. Yönetim panelindeki **Aboneler** sekmesi doğrulanmış adresleri, ayrılanları ve son gönderimin durumunu gösterir. Adresler diğer alıcılara gösterilmez.

### Yerel deneme

Node.js 24 ile proje kökünde aşağıdaki komutları kullanın.

```sh
export NEWSLETTER_PREVIEW_DIR="$(mktemp -d)"
echo "$NEWSLETTER_PREVIEW_DIR"
export NEWSLETTER_ORIGIN=http://localhost:5173
npm run dev
```

Ana sayfadaki formu doldurun. Geçici klasörde oluşan JSON dosyasının text alanındaki bağlantıyı tarayıcıda açıp onaylayın. Admin panelinde Aboneler sekmesinden önizleme oluşturun. İkinci JSON dosyasında ayrılma bağlantısı bulunur. Bu klasörü paylaşmayın ve testten sonra silin. Önizleme modu gerçek e-posta göndermez. Geçici denemeler için ayrı bir DATA_DIR kullanabilirsiniz.

### Canlı gönderim

1. Resend'de gönderici alan adını doğrulayın. DNS panelinde Resend'in verdiği SPF ve DKIM kayıtlarını kullanın. Yalnızca gönderme yetkili bir API anahtarı oluşturun. Kişisel onay bağlantılarının izlenmemesi için bağlantı takibini kapatın.
2. Canlıya almadan önce repoda bulunan varsayılan yönetici şifresini değiştirin. Sunucunun gizli ortam dosyasına (mevcut kurulumda /etc/philoshelf/philoshelf.env) aşağıdaki değerleri tanımlayın. NEWSLETTER_ORIGIN, /abonelik yolunu sunan gerçek HTTPS adresi olmalı ve sonunda eğik çizgi bulunmamalıdır. NEWSLETTER_PREVIEW_DIR canlıda tanımlanmamalıdır.

```sh
NEWSLETTER_ORIGIN=https://philoshelf.com
NEWSLETTER_FROM='Philoshelf <bulten@philoshelf.com>'
RESEND_API_KEY='RESEND_PANELINDEKI_ANAHTAR'
```

3. API ve iki arayüzü birlikte dağıtın. API sürecini yeniden başlatın. İlk gönderimi kendi adresinizle deneyin. Aboneler sekmesinde konu, metin ve alıcı sayısını kontrol ettikten sonra gönderimi onaylayın. Durumu görmek için Yenile'ye basın. Gönderildi durumu Resend'in kabulünü belirtir. Teslim ve geri dönüş bilgileri için Resend panelini kontrol edin.
4. Gönderim kotasını ve güncel maliyetleri Resend panelinden izleyin. Her onay ve her alıcı için ayrı gönderim yapılır. Tek API süreci SQLite kuyruğunu işler. Başarısız gönderimler iki kez tekrar denenir. 23 saati geçen işler başarısız sayılır. Otomatik geri dönüş ve şikâyet takibi yoktur.

Ayarlar eksikse kayıt ve gönderim kapalıdır. Onay bağlantısı tek kullanımlıktır ve 24 saat geçerlidir. Ayrılanlar yeni gönderimlerden çıkarılır. Adresleri yönetici geçmişinde kalır.

GitHub Actions kullanılıyorsa RESEND_API_KEY adlı bir depo sırrı tanımlanabilir. main dağıtımında anahtar SSH üzerinden standart girdiyle aktarılır. /etc/philoshelf/newsletter.env yalnızca sahibi tarafından okunabilir. Bu dosya varsa ana ortam dosyasındaki bülten ayarlarına göre önceliklidir. Gönderici bulten@philoshelf.com ve bağlantı adresi https://links.philoshelf.com olur. GitHub sırrını silmek sunucudaki dosyayı kaldırmaz. Gönderimi durdurmak için Resend üzerinden anahtarı iptal edin, sunucudaki bülten ayarlarını kaldırın ve API sürecini yeniden başlatın. SSH bağlantısı varsayılan olarak 22 portunu kullanır. Özel port için DEPLOY_PORT sırrını ayarlayın.
