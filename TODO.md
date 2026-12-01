# MapCanvas — harita ve piksel kontrolleri

- [x] Kullanıcının gönderdiği 6400 × 5473 haritanın tamamı ilk açılışta oranı korunarak görünür. Ekran döndüğünde ve yeniden boyutlandığında bozulmaz.
- [x] Deniz rengi referanstaki gibi daha açık maviye çevrildi.
- [x] Ülke iç sınırları kaldırıldı; kıyı çizgileri korunarak harita sadeleştirildi.
- [x] Büyük görseli her harekette DOM olarak taşımak yerine canvas yalnızca görünür kaynak bölgesini çiziyor. Bu, zoom ve sürükleme sırasında daha az iş yapılmasını sağlıyor.
- [x] Fare tekerleği imlecin olduğu yere zoom yapar; mobilde iki parmakla yakınlaştırma/uzaklaştırma ve tek parmakla sürükleme çalışır. +/− ve haritayı sığdır düğmeleri kullanılabilir.
- [x] Sağ altta renk paleti düğmesi ve hemen solunda sohbet düğmesi bulunur. Palet tam 5 renk açar: beyaz, siyah, kırmızı, yeşil ve mavi.
- [x] Haritaya dokununca seçili renkle 8 × 8 kaynak piksel hücresine renk yerleştirilir. Yerleştirilen pikseller tarayıcının localStorage alanında tutulur ve yenilemede geri yüklenir.
- [x] Sohbet düğmesi açılıp kapanan bir panel gösterir. Gerçek çok oyunculu sohbet bağlantısı sonraki aşamaya bırakıldı.
- [x] Kamera birim testleri, üretim derlemesi, kaynak HTTP yanıtları ve masaüstü/mobil normal viewport görsel kontrolleri başarılı.

Not: Piksel yerleştirme şu anda cihaz üzerinde yereldir; gerçek oyuncular arasında ortak görünmesi için sonraki aşamada backend/WebSocket bağlantısı eklenecek.
