# Dünya Bayrakları Ezber (195 Ülke) — Web, PWA ve Android APK

195 dünya ülkesinin (193 BM üyesi + Filistin ve Vatikan) gerçek bayraklarını ve Türkçe isimlerini ezberlemek için hazırlanmış, sıfır harici CDN bağımlılıklı, çevrimdışı çalışabilen Web/PWA + Android (Capacitor) uygulaması.

## Özellikler
- **Kıta ve 22 Alt Bölge Filtresi:** Avrupa, Asya, Afrika, Kuzey Amerika, Güney Amerika, Okyanusya ve her kıtanın alt bölgeleri + **Yanlışlarım** ve **Öğrenilmemişler** havuzları.
- **5 Çalışma Modu:** Karışık Sınav, İsim → Bayrak (4 şıklı), Bayrak → İsim (Açık Uçlu Yazma), Bayrak → İsim (4 şıklı) ve Ezber Kartları & Katalog.
- **Akıllı Açık Uçlu Kontrol:** Türkçe karakter / küçük yazım hatası toleransı, yaygın eş anlamlılar (`ABD`/`Amerika`, `İngiltere`/`Birleşik Krallık`, `BAE` vb.), Bölge İpucu ve adım adım Harf Aç.
- **Açık / Koyu Tema** ve `localStorage` ile kalıcı ilerleme kaydı.

## 1. Web Uygulamasını Yerelde Açma
`www/index.html` dosyasını doğrudan tarayıcıda açabilir veya yerel sunucuyla çalıştırabilirsin:

```powershell
npx serve www
```

## 2. GitHub Actions ile Bulutta APK Üretme ve Web Yayınlama
1. GitHub'da yeni bir depo oluştur (ör. `bayrak-ezber`) ve bu klasörü `main` dalına gönder.
2. **APK için:** Depodaki **Actions → Android APK Derle** işinin bitmesini bekle (~2–3 dk), sayfanın altındaki **Artifacts → BayrakEzber-APK** dosyasını indir, içindeki `BayrakEzber.apk` dosyasını Android telefonuna kur.
3. **Canlı Web + PWA için:** Depoda **Settings → Pages → Source: GitHub Actions** seçtiğinde **Web ve PWA Yayınla** işi otomatik çalışır ve canlı web adresini üretir.
