# MapCanvas — harita ve arayüz kontrolleri

- [x] Kullanıcının gönderdiği 6400 × 5473 haritanın tamamı ilk açılışta oranı korunarak görünür. Ekran döndüğünde ve yeniden boyutlandırıldığında bozulmaz.
- [x] Deniz rengi referanstaki gibi daha açık maviye çevrildi.
- [x] Ülke iç sınırları kaldırıldı; yalnızca tek piksel kalınlığında kıyı çizgisi korundu.
- [x] Harita canvas tabanlı çiziliyor ve yalnızca görünür kaynak bölgesini çiziyor.
- [x] Piksel hücresi tam 1 × 1 kaynak harita pikseliyle eşleşiyor; yerleştirilen piksellerde otomatik ızgara/çerçeve çizgisi yok.
- [x] Minimum zoom fit seviyesinde tutuluyor; mini harita gibi küçülmüş sınır görünümü oluşmuyor. Sürükleme sonrası ekranı küçük olan eksen zorla merkeze sıçramıyor.
- [x] Sağ altta chat, renk paleti ve ayarlar düğmeleri bulunuyor. Düğmeler düz, sade, ince çerçeveli ve yumuşak gölgeli.
- [x] Ayarlar panelinde beyaz ızgara aç/kapa, sohbet bildirimleri, oyun sesleri ve siyah tema anahtarları bulunuyor; tercihler tarayıcıda korunuyor.
- [x] Kamera testleri, üretim derlemesi, HTML/HTTP varlık kontrolleri ve normal desktop viewport görsel kontrolü başarılı.

Not: Ortak pikseller managed backend ve MySQL üzerinden tutulur; canlı sohbet kısa aralıklı polling ile yenilenir.

## Çift dokunma ve piksel sesleri
- [x] Ekrana çift dokununca ekran zoom yapmayacak; `dblclick` yakınlaştırması kaldırıldı ve dokunmatik piksel yerleştirme korundu.
- [x] Başarılı her piksel yerleştirmede Pixmap tarzı kısa bir yerleştirme sesi çalıyor.
- [x] Sayaç tekrar 60 saniyeye ulaştığında ayrı bir hazır sesi çalıyor.

## Pixmap benzeri piksel süresi
- [x] Haritanın orta üstünde yeşil cooldown göstergesi görünüyor.
- [x] Sayaç 60 saniyeden başlıyor; her başarılı piksel için 4 saniye azalıyor.
- [x] Yeni piksel atılmadıkça sayaç saniyede 1 artıyor ve 60 saniyede sabitleniyor.
- [x] Sunucu piksel cooldown’unu doğruluyor; istemci yenileme veya birden fazla sekme ile süre aşımı yapılamıyor.

## Canlı ortak harita
- [x] Ortak pikseller backend’e kaydediliyor ve diğer ziyaretçilere güncelleniyor.
- [x] Çevrimiçi oyuncu sayısı heartbeat ile hesaplanıyor; sahte sabit sayı kaldırıldı.
- [x] Bağlantı durumu kullanıcıya gösteriliyor ve backend erişilemiyorsa kontrollü hata durumu gösteriliyor.

## Profil ve kayıt
- [x] Profil menüsünde kayıt ve giriş ekranı açılıyor.
- [x] Kayıtta kullanıcı adı, şifre ve 5 seçenekli uyruk alanı bulunuyor: Türkiye, Almanya, Fransa, Birleşik Krallık, ABD.
- [x] Şifreler yalnızca scrypt hash olarak saklanıyor; oturum tokenı ve HttpOnly cookie ile korunuyor.
- [x] Giriş yapmamış kullanıcı ortak piksel ve canlı sohbet işlemlerinde yönlendiriliyor.

## Canlı sohbet
- [x] Kayıtlı/giriş yapmış kullanıcılar sohbete erişebiliyor.
- [x] Mesaj gönderme, son mesajları alma ve 2,5 saniyelik polling ile canlı yenileme çalışıyor.
- [x] Kullanıcı adı ve gönderim zamanı mesajlarda gösteriliyor; boş mesaj ve aşırı uzun mesaj reddediliyor.
- [x] Kanal sohbeti referans görseldeki yoğun mobil düzene taşındı; avatar, kullanıcı adı ve saat aynı satırda gösteriliyor.
- [x] Kullanıcı avatarı profil ekranından yüklenebiliyor ve kanal/DM mesajlarında gösteriliyor.
- [x] Mesajdaki başka oyuncunun adına dokununca birebir DM ekranı açılıyor; DM kayıtları managed MySQL üzerinde tutuluyor.

## Canlı tepki ve profil görünümü
- [x] Kendi pikseli ağ yanıtını beklemeden anında ekranda ve sesle gösteriliyor; başarısız sunucu kaydında geri alınıyor.
- [x] Ortak piksel polling aralığı yaklaşık 1 saniyeye indirildi; üst üste istekler engelleniyor.
- [x] Profil paneli referans görseldeki merkezli avatar, istatistik ve durum düzenine taşındı.

## Kalem ve şablon araçları
- [x] Kırmızı piksel aktivite halkası ve "piksel aktifliğini göster" sistemi tamamen kaldırıldı.
- [x] Kalem düğmesi açıldığında parmak sürüklenerek ardışık pikseller boyanabiliyor; sunucu cooldown kuyruğu korunuyor.
- [x] Kalem düğmesine basılı tutulduğunda şablon kalemi kırmızı moda geçiyor; tekrar basılı tutulduğunda normal kalem moduna dönüyor.
- [x] Şablon panelinde resim seçme, X/Y koordinatı, opaklık, uygulama ve temizleme kontrolleri bulunuyor; şablon kalemi resmi palet renklerine eşliyor.
- [x] Koordinat göstergesine dokununca mevcut koordinat panoya kopyalanıyor.

## Yayın ve doğrulama
- [x] Manus server ve managed database etkinleştirildi; GitHub Pages frontend’i public API’ye bağlanıyor.
- [x] `npm test`, `npm run build`, API health kontrolü ve statik asset kontrolleri başarılı.
- [ ] Değişiklikler `origin/main` dalına gönderilecek ve canlı yayın doğrulanacak.
