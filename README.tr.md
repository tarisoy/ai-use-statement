# ai-use-statement

**[Sayfayı aç](https://tarisoy.github.io/ai-use-statement/)**

Tezindeki hangi cümle hangi sohbetten geldi? Bitmiş metnini ve ChatGPT ya da Claude dökümünü tek bir sayfaya bırak. Sayfa cümleleri işaretler, yapay zekâ kullanım beyanını ve ayrıntılı kaydı Word dosyası olarak yazar.

Birçok üniversite artık araç, sürüm, tarih, istem, çıktı, yaptığın düzenleme ve denetim bilgisini istiyor. Aylar sonra bunu kimse hatırlamaz, sohbet dökümün hatırlar.

Sayfa 40 dil seçeneğiyle gelir. [English](README.md)

## Nasıl kullanılır?

1. [Sayfayı](https://tarisoy.github.io/ai-use-statement/) aç. İnternetsiz kullanmak için [`index.html`](index.html) dosyasını indirip aç. Kurulum yok.
2. Metnini bırak: `.docx`, `.txt`, `.md`, basit `.tex`, ya da yapıştır.
3. Dökümün `.zip` ya da `.json` dosyasını bırak. Nasıl alınacağı sayfada yazıyor. ChatGPT dökümü 7 güne kadar sürebilir. Bekleyemiyorsan ya da başka araç kullandıysan cevabı yapıştır.
4. İşaretli cümleye tıkla, nereden geldiğini gör. İşaret yanlışsa düzelt.
5. Sohbeti ne için kullandığını ve nasıl denetlediğini yaz, Word dosyasını indir. Sarı yerler eksik demektir.

## Dosyaların sende kalır

Sunucu yok, hesap yok, içinde yapay zekâ yok. Sayfanın güvenlik ayarı bütün ağ isteklerini yasaklar, bu yüzden metnin ve sohbetlerin tarayıcıdan çıkamaz. Sınamak için interneti kapatıp kullan. Tarayıcıda yalnızca dil seçimin saklanır, o da menüden dil seçersen.

## Ne değildir?

- **Yapay zekâ dedektörü değildir.** Metnin yapay zekâya benzeyip benzemediğine bakmaz. Yalnızca verdiğin sohbetlerle sözcük karşılaştırır.
- **Kanıt değildir.** Kaydı kendin hazırlarsın, Word dosyası bunu ve elle değiştirdiğin işaret sayısını yazar.
- **Eksiksiz değildir.** Baştan sona yeniden yazılmış cümleleri, sildiğin sohbetleri ve sohbete yüklediğin dosyaların içini görmez.

## Dil

Sayfa tarayıcının diliyle açılır. Tarayıcı İngilizceyse bilgisayarın saat dilimine bakar, örneğin İstanbul saatinde Türkçe açılır. Bunun için hiçbir sunucuya sormaz. Dili üstteki menüden değiştirebilirsin. Türkçe ve İngilizce dışındaki metinler makine çevirisidir, ana dili konuşuru denetlemedi. Beyanı vermeden önce oku.

Ölçümler: [docs/accuracy.md](docs/accuracy.md) (İngilizce). Lisans: MIT.
