# Kırık Frekans

![Karadere Rölesi kapak resmi](karadere.webp)

Blok görünümlü, Türkçe birinci şahıs takım oyunu. İki haritada 10'a 10 mücadele edilir. Tek kişilik maçta diğer 19 askeri bilgisayar yönetir. Aynı yerel ağdaki iki oyuncu mavi takımda birlikte oynayabilir.

**Hemen oyna:** ZIP’e sağ tıkla, **Tümünü ayıkla** seçeneğini kullan ve çıkan dosyalardan **OYNA.html** veya **index.html** dosyasına çift tıkla. WebGL 2 destekli, grafik hızlandırması açık bir masaüstü tarayıcısı gerekir. Tek kişilik oyun çevrimdışı çalışır.

## Saha ve görev

**Karadere Rölesi** çam ağaçları, röle kulesi ve bakım binaları arasındadır. **Tuzla Tersanesi** vinçleri, antrepoları ve konteyner geçitleri olan kıyı sahasıdır.

**Alan Hâkimiyeti:** A, B ve C bayraklarının çevresinde takımın sayıca üstün olduğunda bölgeyi alırsın. Kontrol edilen her bayrak saniyede bir puan getirir. İlk 350 puana ulaşan veya yedi dakika sonunda önde olan takım kazanır.

**Hat Savunması:** Mavi birlik A noktasını savunur. A düşerse B, ardından C açılır. En az bir hattı dört dakika boyunca elde tutmaya çalış. Dost üs sağlık ve mühimmat verir. Güvenli dost bölgeler daha yavaş ikmal sağlar.

## Kontroller

| Tuş | Eylem |
|---|---|
| WASD, fare | Hareket, bakış |
| Ok tuşları | Klavyeyle bakış |
| Sol / sağ tık | Ateş / nişan |
| 1–4 veya fare tekerleği | Yel-4, Çevik-9, Ufuk-7, Kıraç-2 arasında geçiş |
| R / Q | Şarjör değiştir / ilk yardım |
| Shift / C veya sol Ctrl / Boşluk | Koş / çömel / zıpla |
| M / Tab | Haritayı büyüt / skor tablosu |
| F / Esc veya P | Tam ekran / duraklatma menüsü |

Ayarlar menüsünde grafik kalitesi, görüş açısı, fare hassasiyeti, bot zorluğu, efekt sesi ve müzik ayarlanabilir. Eleme sonrası birliğe dönüş dört saniye sürer.

## Aynı Wi-Fi'da iki kişi

1. Windows x64 kullanan ev sahibi bilgisayarda **YerelAg-Windows-x64.exe** dosyasını aç. Açılan pencereyi maç boyunca açık bırak. Ev sahibinin tarayıcısı otomatik açılır. Açılmazsa penceredeki 127.0.0.1 adresini aç.
2. Aynı Wi-Fi veya yerel ağa bağlı arkadaşına pencerede yazan yerel davet adresini gönder. Arkadaşın adresi tarayıcısına yapıştırır. İkinci oyuncunun ZIP’i indirmesi gerekmez.
3. Ev sahibi sahayı ve görevi seçip **Sahaya in** düğmesine basar. Arkadaşı **Birliğe katıl** düğmesine basar. Ortak maçta menüyü açmak süreyi durdurmaz.

Farklı evlerde çevrimdışı oynamak isteyenlere ZIP'in tamamını gönder. Yerel ağ daveti aynı ağ içindir. Odanın kaynak kodu **yerel-ag/sunucu.go** içindedir. Go kurulu başka bir işletim sisteminde oyun klasöründen `go run yerel-ag/sunucu.go` ile de başlatılabilir.

## GitHub'da paylaş

Depo ana klasöründe **index.html**, CSS ve JavaScript dosyaları, **karadere.webp** ve **ses/** birlikte durmalı. ZIP’i çıkarıp dosyaları klasör yapısıyla yükle. Depoyu GitHub Pages ile yayınlarsan tek oyunculu sürüm tarayıcıdan açılır. Oyunculara tüm paketi indirtmek için aynı ZIP’i bir GitHub Release'e ekleyebilirsin. Web sürümü derleme veya paket kurulumu istemez.

**saha.js** haritalar ve yol bulma, **birlik.js** maç kuralları ve botlar, **goruntu.js** 3B çizim, **oyun.js** menüler, girdiler, ses ve ağ bağlantısını içerir. Kapak bu proje için üretilmiştir. Haritalar, karakterler, efektler ve müzik bu oyuna özgüdür.
