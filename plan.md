# MapCanvas canlı özellikler planı

## Amaç
MapCanvas’ı çift dokunma ile istemsiz yakınlaştırmayan, piksel yerleştirirken ses ve Pixmap benzeri süre göstergesi sunan; kayıtlı kullanıcıların ortak pikselleri, çevrimiçi sayıyı ve canlı sohbeti paylaşabildiği bir uygulamaya dönüştürmek.

## Uygulama yaklaşımı
- **Frontend:** Mevcut Vanilla JS/Vite canvas uygulaması korunacak. Pointer olaylarında çift dokunma zoom’u kaldırılacak; kısa çift dokunma piksel yerleştirme davranışını bozmayacak.
- **Ses:** Harici lisanslı varlık yerine Web Audio API ile kısa sentetik piksel sesi üretilecek. Başarılı her piksel işleminde bir ses; sayaç yeniden 60’a döndüğünde ayrı bir hazır sesi çalacak. Tarayıcının ses politikası için ses yalnızca kullanıcı etkileşimi bağlamında başlatılacak.
- **Süre:** Harita üst orta bölümünde yeşil sayaç gösterilecek. Başlangıç 60 saniye; her başarılı pikselde 4 saniye azalacak, piksel konmadığında saniyede 1 artacak ve 60’ta sabitlenecek. Aynı tarayıcıdaki hızlı istekler için istemci geri sayımı ve sunucu tarafı cooldown kontrolü birlikte kullanılacak.
- **Canlı backend:** Manus managed server + MySQL database üzerinde kullanıcı, oturum, piksel, çevrimiçi heartbeat ve sohbet kayıtları tutulacak. REST API kullanılacak; istemci 3 saniyelik kısa polling ile ortak durum ve mesajları yenileyecek. Böylece GitHub Pages frontend’i ile de çalışacak CORS uyumlu bir bağlantı sağlanacak.
- **Kayıt/giriş:** Kullanıcı açıkça kullanıcı adı + şifre + uyruk istediği için ayrı uygulama hesabı uygulanacak. Şifreler düz metin tutulmayacak; scrypt tabanlı hash ve imzalı HttpOnly oturum çerezi kullanılacak. Uyruk seçimi şimdilik Türkiye, Almanya, Fransa, Birleşik Krallık ve ABD ile sınırlandırılacak.
- **Yayın:** GitHub Pages statik frontend olarak çalışmaya devam edecek. Canlı API için Manus server yayını kullanılacak; frontend API adresi üretim build’inde sabit public backend adresine yönlenecek. Manus yayını canlı özelliklerin çalıştığı ana yayın olacaktır.

## Tasarım
- **Design Movement:** Pixmap benzeri sade, yüksek kontrastlı retro araç arayüzü (%3 olasılık).
- **Alternatifler:** Minimal brutalist map UI (%4), arcade dashboard (%2).
- **Seçim:** Minimal brutalist map UI.
- **Core Principles:** Harita merkezde kalır; kontroller küçük ve köşelidir; canlı durum tek bakışta okunur; hesap ve sohbet panelleri mevcut arayüz diliyle uyumludur.
- **Color Philosophy:** Açık mavi harita zemini korunur; canlılık için yalnızca sayaçta doygun yeşil kullanılır; hata kırmızı, bilgi mavi-gri, panel yüzeyleri nötr tutulur.
- **Layout Paradigm:** Harita tam ekran zemin; sayaç üst merkezde yüzen ince durum şeridi; paneller kenar kontrollerinden açılır.
- **Signature Elements:** Üst orta yeşil cooldown barı, küçük canlı kullanıcı rozeti, kayıt/giriş sekmeli profil paneli.
- **Interaction Philosophy:** Tek dokunuş piksel; sürükleme gezinme; çift dokunuş zoom yapmaz; her ağ işlemi durum metni ve kısa sesle geri bildirilir.
- **Animation:** Sayaç geçişleri kısa ve yumuşak; mesaj listesi yeni öğede hafifçe görünür; harita zoom animasyonu mevcut haliyle korunur.
- **Typography System:** Mevcut Arial/Helvetica sans-serif korunur; başlık 14px, yardımcı metin 11–12px, sayaç 16–18px.
- **Brand Essence:** Küçük ekiplerin birlikte şekillendirdiği, gerçek zamanlı piksel haritası — sade, hızlı, ortak.
- **Brand Voice:** Kısa ve doğrudan: “Pikselin yerleştirildi.” / “Sohbete katılmak için giriş yap.”
- **Wordmark & Logo:** Yeni logo üretilmeyecek; mevcut ikon dili ve MapCanvas başlığı korunacak.
- **Signature Brand Color:** Sayaç ve canlı durum için `#19a957`.

## Proje yapısı
- `src/main.js`: canvas etkileşimleri, çift dokunma davranışı, sayaç, ses, API istemcisi, profil/chat UI bağlantıları.
- `src/styles.css`: cooldown göstergesi, profil paneli, chat mesajları ve durum rozetleri.
- `index.html`: sayaç, profil modalı/paneli, kayıt-giriş alanları, chat mesaj listesi ve formu.
- `server/index.js`: statik yayın + REST API, oturum, heartbeat, piksel ve sohbet uçları.
- `server/db.js`: MySQL pool ve additive migration.
- `server/auth.js`: scrypt hash, session cookie ve kullanıcı doğrulama.
- `public/manus-routes.json`: mevcut `/` rotasının platform manifesti.
- `.github/workflows/deploy-pages.yml`: GitHub Pages statik build’i; canlı backend GitHub Pages dışında Manus server’da yayınlanır.

## Gerekli altyapı
Managed server ve managed database bir kez etkinleştirilecek. Database tabloları: `users`, `sessions`, `pixels`, `chat_messages`, `presence`. Kullanıcı şifresi hiçbir API yanıtında dönmeyecek; giriş, piksel ve chat uçları doğrulanmış oturum gerektirecek.
