# MapCanvas — harita kontrolleri

- [x] Kullanıcının gönderdiği 6400 × 5473 haritanın tamamı ilk açılışta oranı korunarak görünür. Ekran döndüğünde ve yeniden boyutlandığında bozulmaz.
- [x] Pixmap benzeri harita gezinmesi: fare tekerleği imlecin olduğu yere zoom yapar; mobilde iki parmakla yakınlaştırma/uzaklaştırma ve tek parmakla sürükleme çalışır. +/− ve haritayı sığdır düğmeleri de kullanılabilir.
- [x] Sağ altta renk paleti düğmesi ve hemen solunda sohbet düğmesi bulunur. Düğmeler referanstaki gibi sade, kare ve siyah çerçevelidir.
- [x] Palete dokununca tam 5 renk (beyaz, siyah, kırmızı, yeşil, mavi) açılır. Seçilen renk belirginleşir ve palet düğmesinde görünür. Bu aşamada piksel boyama eklenmez.
- [x] Sohbet düğmesi açılıp kapanan bir panel gösterir. Çok oyunculu sohbetin henüz bağlı olmadığı açıkça belirtilir; mesaj gönderme varmış gibi davranılmaz.
- [x] Derleme, kamera matematiği ve HTTP kontrolleri başarılıdır; sürüm checkpoint olarak kaydedilir.

Doğrulama: 8 kamera birim testi geçti. Üretim derlemesi başarılı. Ana sayfa, görsel, JavaScript ve CSS istekleri HTTP 200 döndü; rota manifesti ve tam 5 farklı palet rengi kontrol edildi. Bu değişiklik için tarayıcı/screenshot testi yapılmadı.
