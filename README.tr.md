# ai-use-statement: yapay zekâ kullanım beyanı

**[Sayfayı aç](https://tarisoy.github.io/ai-use-statement/)**, ChatGPT ya da Claude dökümünden yapay zekâ kullanım beyanını hazırla. Ücretsiz; kurulum yok, dosya yükleme yok.

![Sayfa, içindeki örnekle: bir cümle cevapla aynı, biri cevaptan alınıp değiştirilmiş, biri kişinin gönderdiği ve yapay zekânın anlatımını değiştirdiği cümle olarak işaretli](docs/page-tr.png)

Tezindeki hangi cümle hangi sohbetten geldi? Bitmiş metnini ve dökümü tek bir sayfaya bırak. Sayfa cümleleri işaretler, beyanı ve ayrıntılı kaydı Word dosyası olarak yazar.

Birçok üniversite artık araç, sürüm, tarih, istem, çıktı, yaptığın değişiklikler ve denetim yöntemini gösteren bir kayıt istiyor. Aylar sonra bunu kimse hatırlamaz, sohbet dökümün hatırlar.

ChatGPT dökümü 7 güne kadar sürebilir, şimdiden iste. Bu arada sayfa bir örnek gösterir: alacağın dosyayı görmek için orada “Word olarak indir” düğmesine bas.

Sayfa 40 dil seçeneğiyle gelir. [English](README.md)

## Nasıl kullanılır?

1. [Sayfayı](https://tarisoy.github.io/ai-use-statement/) aç. İnternetsiz kullanmak için [`index.html`](index.html) dosyasını indirip aç. Kurulum yok.
2. Metnini bırak: `.docx`, `.txt`, `.md`, basit `.tex`, ya da yapıştır.
3. Dökümün `.zip` ya da `.json` dosyasını bırak. Nasıl alınacağı sayfada yazıyor. ChatGPT dökümü 7 güne kadar sürebilir. Bekleyemiyorsan ya da başka araç kullandıysan cevabı yapıştır.
4. İşaretli cümleye tıkla, nereden geldiğini gör. İşaret yanlışsa düzelt.
5. Sohbeti ne için kullandığını ve nasıl denetlediğini yaz, Word dosyasını indir. Eksik kalan yerler sarı görünür. Dosyada istemlerinin tamamı, elle seçtiğin bir sohbetin de bütün istemleri yer alır: vermeden önce oku.

## Dosyaların sende kalır

Sunucu yok, hesap yok, içinde yapay zekâ yok, kodunda metnini ya da sohbetlerini gönderen bir satır da yok. Güvenlik ayarı sayfanın kendi betiğinden başkasını çalıştırmaz, başka sunucuya gidecek istekleri, formları, görselleri ve çerçeveleri engeller. Sınamak için interneti kapatıp kullan. Tarayıcıda yalnızca dil seçimin saklanır, o da menüden dil seçersen. Dosyaların yüklüyken sayfanın kendisini tarayıcının menüsünden kaydetme: kopya örnekle açılır ama içinde metnin kalır.

## Ne değildir?

- **Yapay zekâ dedektörü değildir.** Metnin yapay zekâya benzeyip benzemediğine bakmaz. Yalnızca verdiğin sohbetlerle sözcük karşılaştırır.
- **Kanıt değildir.** Kaydı kendin hazırlarsın, Word dosyası bunu ve elle değiştirdiğin işaret sayısını yazar.
- **Eksiksiz değildir.** Baştan sona yeniden yazılmış ya da çevrilmiş cümleleri, sildiğin sohbetleri ve sohbete yüklediğin dosyaların içini görmez.

## Dil

Sayfa tarayıcının diliyle açılır. Tarayıcı İngilizceyse bilgisayarın saat dilimine bakar, örneğin İstanbul saatinde Türkçe açılır. Bunun için hiçbir sunucuya sormaz. Dili üstteki menüden değiştirebilirsin. Türkçe ve İngilizce dışındaki metinler makine çevirisidir, ana dili o olan kimse denetlemedi. Beyanı vermeden önce oku.

Ölçümler: [docs/accuracy.md](docs/accuracy.md) (İngilizce). Lisans: MIT.
