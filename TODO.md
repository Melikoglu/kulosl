# MapCanvas — harita ve arayüz kontrolleri

- [x] Kullanıcının gönderdiği 6400 × 5473 haritanın tamamı ilk açılışta oranı korunarak görünür. Ekran döndüğünde ve yeniden boyutlandığında bozulmaz.
- [x] Deniz rengi referanstaki gibi daha açık maviye çevrildi.
- [x] Ülke iç sınırları kaldırıldı; yalnızca tek piksel kalınlığında kıyı çizgisi korundu.
- [x] Harita canvas tabanlı çiziliyor ve yalnızca görünür kaynak bölgesini çiziyor.
- [x] Piksel hücresi tam 1 × 1 kaynak harita pikseliyle eşleşiyor; yerleştirilen piksellerde otomatik ızgara/çerçeve çizgisi yok.
- [x] Minimum zoom fit seviyesinde tutuluyor; mini harita gibi küçülmüş sınır görünümü oluşmuyor. Sürükleme sonrası ekranı küçük olan eksen zorla merkeze sıçramıyor.
- [x] Sağ altta chat, renk paleti ve ayarlar düğmeleri bulunuyor. Düğmeler düz, sade, ince çerçeveli ve yumuşak gölgeli.
- [x] Ayarlar panelinde şimdilik yalnızca Izgara modu aç/kapa anahtarı bulunuyor. Izgara yalnızca kullanıcı açtığında ve yeterli zoom seviyesinde çiziliyor.
- [x] Kamera testleri, üretim derlemesi, HTML/HTTP varlık kontrolleri ve normal desktop viewport görsel kontrolü başarılı.

Not: Piksel yerleştirme şu anda cihaz üzerinde yereldir; gerçek oyuncular arasında ortak görünmesi için sonraki aşamada backend/WebSocket bağlantısı eklenecek.
