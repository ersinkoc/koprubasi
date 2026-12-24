import type { Lang, Outcome } from './store';

export interface Listing {
  name: string; prompt: string; price: string; pitch: string; specs: [string, string][]; hint: string;
  haggle: string[];
  results: Partial<Record<Outcome, [string, string]>>;
}
interface Copy {
  brand: string; introTitle: string; introText: string; introDream: string; introDreamD: string; introReal: string; introRealD: string; introCta: string; loading: string;
  walk: string; buy: string; haggle: string; details: string; hide: string; prev: string; next: string; price: string; owned: string;
  exit: string; jump: string; go: string; keys: string; keysLean: string; keysTouch: string;
  again: string; nextBridge: string; back: string; buyAnyway: string;
  deedTitle: string; deedIntro: string; yourName: string; namePh: string; yourPrompt: string; promptPh: string; sign: string; close: string;
  deedHead: string; deedOwner: string; deedPrompt: string; deedPrice: string; deedNote: string; deedFoot: string; deedStamp: string; deedDate: string; deedNo: string;
  download: string; share: string; shareText: (b: string) => string; deedDone: string;
  sound: string; soundOff: string; quality: Record<'auto' | 'low' | 'high' | 'ultra', string>; langName: string; noGl: string; km: string;
  hud: Record<string, string>; toasts: Record<string, string>; bridges: Listing[];
}

const tr: Copy = {
  brand: 'Köprübaşı Gayrimenkul',
  introTitle: 'Hayaline giden yolun üstündeki köprüler satılık',
  introText: 'Tek prompt’la oyun yapıp zengin olacaktın. Yol uzun, uçurum derin. Neyse ki elimizde tam sana göre köprüler var.',
  introDream: 'Hayal', introDreamD: '1 prompt', introReal: 'Gerçek', introRealD: '14 ay', introCta: 'Köprüleri gez', loading: 'Köprüler kuruluyor',
  walk: 'Yürüyüp dene', buy: 'Satın al', haggle: 'Pazarlık yap', details: 'İlan detayı', hide: 'Detayı kapat', prev: 'Önceki köprü', next: 'Sonraki köprü', price: 'Fiyat', owned: 'Artık senin',
  exit: 'Vazgeç', jump: 'Zıpla', go: 'Yürü', keys: 'Yürümek için W ya da yukarı ok, zıplamak için boşluk', keysLean: 'Yürümek için W, dengede kalmak için A ve D', keysTouch: 'Yürümek için basılı tut',
  again: 'Tekrar dene', nextBridge: 'Sıradaki köprü', back: 'İlana dön', buyAnyway: 'Yine de satın al',
  deedTitle: 'Tapunu hazırlayalım', deedIntro: 'Ödeme almıyoruz. Hayal kurman yeterli, gerisini zaten sen kaybedeceksin.', yourName: 'Adın', namePh: 'Geleceğin milyoneri', yourPrompt: 'Seni zengin edecek prompt', promptPh: 'GTA gibi oyun yap, hatasız olsun, para kazandırsın', sign: 'İmzala, köprüyü al', close: 'Kapat',
  deedHead: 'Köprü Tapusu', deedOwner: 'Yeni sahibi', deedPrompt: 'Dayanak prompt', deedPrice: 'Ödenen bedel', deedDate: 'Tarih', deedNo: 'Pafta',
  deedNote: 'Bu belge, sahibinin yukarıdaki köprüyü gördüğünü, yürüdüğünü ve buna rağmen satın aldığını gösterir.', deedFoot: 'Şakadır. Hiçbir hukuki, mali ya da taşıyıcı değeri yoktur. Üzerinden geçmeyiniz.', deedStamp: 'SATILDI',
  download: 'Tapuyu indir', share: 'X’te paylaş', shareText: (b) => `Tek prompt’la oyun yapıp zengin olacaktım, yolda ${b} aldım.`, deedDone: 'Hayırlı olsun',
  sound: 'Sesi kapat', soundOff: 'Sesi aç', quality: { auto: 'Grafik: otomatik', low: 'Grafik: düşük', high: 'Grafik: yüksek', ultra: 'Grafik: ultra' }, langName: 'English',
  noGl: 'Bu köprüler WebGL 2 ile ayakta duruyor. Tarayıcında donanım hızlandırmayı aç ya da güncel bir Chrome, Edge, Firefox veya Safari ile gel.', km: 'km',
  hud: { where: 'Konum', '404': 'Konum', balance: 'Denge', tokens: 'Kalan token', reset: 'Limitin sıfırlanmasına', bugs: 'Açık hata', income: 'Pasif gelir' },
  toasts: {
    conflict: 'Merge conflict! Üstünden zıpla.', edge: 'Köprünün devamı bende çalışıyordu.', limit: 'Limitine ulaştın. 5 saat sonra devam edebilirsin.', refill: 'Limit yenilendi. Ne yapıyorduk?',
    bugs: 'Hatayı düzelttim. 3 yeni hata ekledim.', lap: 'Tebrikler, başladığın yerdesin!',
  },
  bridges: [
    {
      name: 'Tek Prompt Asma Köprüsü', prompt: 'Bana köprü yap. Hatasız olsun.', price: '1 prompt + birikimin',
      pitch: 'Tek cümleyle örüldü. Geçtiğin tahtalar arkandan düşüyor, yani geri dönüş sorunu tamamen çözülmüş.',
      specs: [['Yapım yılı', 'Az önce'], ['Zemin', 'Tahta, yer yer'], ['Taşıma kapasitesi', '1 kişi, 0 beklenti'], ['Geri dönüş', 'Yok'], ['Tapu', 'Halüsinasyon']],
      hint: 'Durma. Durduğun tahta da düşer.',
      haggle: ['2 prompt + birikimin', '2 prompt + arabanın anahtarı', 'Hocam, o paraya tahtası gelmez'],
      results: { win: ['Karşıya geçtin!', 'Hayal burada değilmiş. Bir köprü ileride diyorlar, şansına o da satılık.'], fall: ['Bağlam penceresinden düştün', 'Köprü ne istediğini anladı, tahtalar anlamadı. Prompt’a “düşmeyeyim” yazsaydın.'] },
    },
    {
      name: 'Localhost Boğaz Köprüsü', prompt: 'Bende çalışıyor.', price: '3000 (port)',
      pitch: 'Mimarının ekranında kusursuz. Karşı kıyıya kadar gidiyor, yeter ki karşı kıyıdan bakma.',
      specs: [['Uzunluk', 'Bende 260 m, sende 132 m'], ['Manzara', 'Hayal şehri, canlı değil'], ['Deploy', 'Yarın'], ['Isıtma', 'Laptop fanı'], ['Kullanıcı', '1 (sen)']],
      hint: 'Dubaların üstünden zıpla.',
      haggle: ['3001 (port dolu)', '5173 (yenisi moda)', 'Sunucu parası hariç'],
      results: { end: ['Karşı kıyı bulunamadı', 'Köprü bitti, sen devam ettin. Kalanı deploy edilince görünecekmiş.'] },
    },
    {
      name: 'MVP', prompt: 'Önce basit bir sürüm çıkaralım.', price: 'Seri A turu',
      pitch: 'Bir kalas. Ama önünde kırmızı halı, kadife ip ve pirinç levha var. Yatırımcı sunumunda köprü olarak geçiyor.',
      specs: [['Genişlik', '36 cm, ölçeklenebilir'], ['Korkuluk', 'Yol haritasında'], ['Ekip', '1 marangoz, 4 kurucu ortak'], ['Değerleme', '12 milyon dolar'], ['Kalas', '1 adet']],
      hint: 'Rüzgara karşı A ve D ile dengede kal.',
      haggle: ['Seri B turu', 'Yüzde 7 hisse ve kahve', 'Kalas pivot ediyor, fiyat arttı'],
      results: { win: ['Ürün pazar uyumu!', 'Bir kalasın üstünden 1 kullanıcı geçti. Sunuma “aylık %100 büyüme” diye yaz.'], fall: ['Pivot ettin', 'Aşağı doğru. Yatırımcılara “dikey büyüme” diyeceğiz.'] },
    },
    {
      name: 'Token Geçiş Köprüsü', prompt: 'Düşün, uzun uzun düşün.', price: 'Aylık 20, sonra 200',
      pitch: 'Taş işçiliği muhteşem, manzara şahane. Merhaba demek 25.000 token. Teşekkür etmek ayrıca ücretli.',
      specs: [['Gişe', '4 adet, hepsi sana'], ['Limit', '5 saatlik, haftalık, manevi'], ['Uzunluk', '200.000 token'], ['Ödeme', 'Kart, umut'], ['Hızlı geçiş', 'Daha pahalı gişe']],
      hint: 'Jetonları topla. Yetmeyecek.',
      haggle: ['Aylık 200, sonra görüşürüz', 'Önbellekten okursan yarı fiyat', 'Pazarlık da 8.000 token tuttu'],
      results: { limit: ['Haftalık limitin de doldu', 'Hayalin kapısını gördün, dokunacak token kalmadı. Pazartesi 09.00’da görüşürüz.'], fall: ['Buradan düşmeyi nasıl başardın?', 'Korkuluk vardı. Taştı. Tebrik ederiz.'] },
    },
    {
      name: 'Mor Gradyan Köprüsü', prompt: 'Modern ve şık bir köprü olsun.', price: '19,99 (en popüler)',
      pitch: 'Bütün yapay zeka siteleri burada buluşuyor. Köşeler yuvarlak, vaatler büyük, zemin kart.',
      specs: [['Renk', 'Mor, daha mor, pembe'], ['Köşe yarıçapı', 'Çok'], ['Müşteri yorumu', 'Hepsi Lorem Ipsum’dan'], ['Karanlık mod', 'Var, sadece o çalışıyor'], ['Test', 'Sen ediyorsun']],
      hint: 'Bastığın kart başka kartları bozar. Boşluklardan zıpla.',
      haggle: ['29,99 (daha popüler)', 'Yıllık ödersen 2 köşe bedava', 'Gradyan ayrıca satılıyor'],
      results: { win: ['Landing page tamam!', 'Ürün yok ama bekleme listesi var. Hayal bir köprü ileride, o da mor olacakmış.'], fall: ['Hata düzeltildi', 'Zeminle ilgili sorunu çözdüm: zemini kaldırdım. Başka bir isteğin var mı?'] },
    },
    {
      name: 'Pasif Gelir Çevre Yolu', prompt: 'Uyurken para kazanayım.', price: 'Sınırsız sabır',
      pitch: 'Mermer zemin, altın korkuluk, ortada örtülü Lambo. Yatırımın mutlaka geri döner, çünkü yol yuvarlak.',
      specs: [['Başlangıç', 'Burası'], ['Bitiş', 'Burası'], ['Aylık gelir', '0,00'], ['Lambo', 'Örtülü, görülmez'], ['Çıkış', 'Yok']],
      hint: 'Yürü. Gelir her an gelebilir.',
      haggle: ['Sınırsız sabır + 1 kurs', 'Komşu da aynısını aldı', 'Fiyat döndü dolaştı, aynı yere geldi'],
      results: { loop: ['İki tur attın, 0,00 kazandın', 'Köprüden para kazanamadın. Ama artık “köprüden nasıl para kazanılır” kursu satabilirsin.'], fall: ['Halkadan çıkmayı başardın', 'İlk kez oluyor. Kimseye söyleme.'] },
    },
  ],
};

const en: Copy = {
  brand: 'Köprübaşı Bridge Estates',
  introTitle: 'We have a bridge to sell you, on the road to your dream',
  introText: 'You were going to make a hit game with one prompt and retire. Long road, deep canyon. Luckily, we stock bridges for exactly your kind of person.',
  introDream: 'Dream', introDreamD: '1 prompt', introReal: 'Reality', introRealD: '14 months', introCta: 'View the bridges', loading: 'Building bridges',
  walk: 'Test walk', buy: 'Buy it', haggle: 'Haggle', details: 'Listing details', hide: 'Hide details', prev: 'Previous bridge', next: 'Next bridge', price: 'Price', owned: 'All yours',
  exit: 'Give up', jump: 'Jump', go: 'Walk', keys: 'W or up arrow to walk, space to jump', keysLean: 'W to walk, A and D to keep your balance', keysTouch: 'Hold to walk',
  again: 'Try again', nextBridge: 'Next bridge', back: 'Back to listing', buyAnyway: 'Buy it anyway',
  deedTitle: 'Let’s draw up your deed', deedIntro: 'We take no payment. Just dream, and you’ll lose the rest by yourself.', yourName: 'Your name', namePh: 'Future millionaire', yourPrompt: 'The prompt that makes you rich', promptPh: 'Make a game like GTA, no bugs, must earn money', sign: 'Sign and take the bridge', close: 'Close',
  deedHead: 'Bridge Deed', deedOwner: 'New owner', deedPrompt: 'Founding prompt', deedPrice: 'Price paid', deedDate: 'Date', deedNo: 'Plot',
  deedNote: 'This certifies that the owner has seen the bridge above, walked on it, and bought it anyway.', deedFoot: 'A joke. No legal, financial or load-bearing value. Do not cross.', deedStamp: 'SOLD',
  download: 'Download deed', share: 'Share on X', shareText: (b) => `I was going to get rich with one prompt. Instead I bought ${b}.`, deedDone: 'Congratulations',
  sound: 'Mute', soundOff: 'Unmute', quality: { auto: 'Graphics: auto', low: 'Graphics: low', high: 'Graphics: high', ultra: 'Graphics: ultra' }, langName: 'Türkçe',
  noGl: 'These bridges are held up by WebGL 2. Turn on hardware acceleration, or come back with a current Chrome, Edge, Firefox or Safari.', km: 'km',
  hud: { where: 'Location', balance: 'Balance', tokens: 'Tokens left', reset: 'Limit resets in', bugs: 'Open bugs', income: 'Passive income' },
  toasts: {
    conflict: 'Merge conflict! Jump over it.', edge: 'The rest of the bridge works on my machine.', limit: 'You’ve hit your limit. Come back in 5 hours.', refill: 'Limit reset. What were we doing?',
    bugs: 'Fixed the bug. Added 3 new ones.', lap: 'Congratulations, you’re back where you started!',
  },
  bridges: [
    {
      name: 'The One-Prompt Footbridge', prompt: 'Build me a bridge. No bugs.', price: '1 prompt + your savings',
      pitch: 'Woven from a single sentence. The planks drop behind you as you go, so turning back is no longer an issue.',
      specs: [['Built', 'Just now'], ['Floor', 'Planks, in places'], ['Load limit', '1 person, 0 expectations'], ['Way back', 'None'], ['Title deed', 'Hallucinated']],
      hint: 'Keep moving. The plank you stop on drops too.',
      haggle: ['2 prompts + your savings', '2 prompts + your car keys', 'My planks cost more than that'],
      results: { win: ['You made it across!', 'The dream isn’t here. It’s one bridge further, and you’re in luck: that one’s for sale too.'], fall: ['You fell out of the context window', 'The bridge understood you. The planks didn’t. You should have prompted “and don’t let me fall”.'] },
    },
    {
      name: 'The Localhost Bridge', prompt: 'Works on my machine.', price: '3000 (port)',
      pitch: 'Flawless on the architect’s screen. It reaches the other side, as long as you don’t look from the other side.',
      specs: [['Length', '260 m for me, 132 m for you'], ['View', 'Dream city, not live'], ['Deploy', 'Tomorrow'], ['Heating', 'Laptop fan'], ['Users', '1 (you)']],
      hint: 'Jump over the cones.',
      haggle: ['3001 (port in use)', '5173 (trendier)', 'Hosting not included'],
      results: { end: ['Other side not found', 'The bridge ended and you kept going. The rest shows up once it’s deployed.'] },
    },
    {
      name: 'The MVP', prompt: 'Let’s ship something simple first.', price: 'Series A',
      pitch: 'It’s a plank. But it has a red carpet, velvet rope and a brass plaque. The pitch deck calls it a bridge.',
      specs: [['Width', '36 cm, scalable'], ['Railing', 'On the roadmap'], ['Team', '1 carpenter, 4 co-founders'], ['Valuation', '$12 million'], ['Planks', '1']],
      hint: 'Use A and D to balance against the wind.',
      haggle: ['Series B', '7% equity and a coffee', 'The plank pivoted, price went up'],
      results: { win: ['Product-market fit!', 'One user crossed one plank. Put “100% monthly growth” in the deck.'], fall: ['You pivoted', 'Downwards. We’ll tell investors it’s vertical growth.'] },
    },
    {
      name: 'The Token Tollway', prompt: 'Think. Think really hard.', price: '20 a month, then 200',
      pitch: 'Superb stonework, magnificent view. Saying hi costs 25,000 tokens. Saying thanks is billed separately.',
      specs: [['Toll booths', '4, all for you'], ['Limits', '5-hour, weekly, emotional'], ['Length', '200,000 tokens'], ['Payment', 'Card, hope'], ['Fast lane', 'A pricier booth']],
      hint: 'Grab the coins. It won’t be enough.',
      haggle: ['200 a month, then we’ll talk', 'Half price if cached', 'That haggle cost 8,000 tokens'],
      results: { limit: ['Weekly limit reached too', 'You saw the gate to the dream with no tokens left to touch it. See you Monday at 9.'], fall: ['How did you fall off this one?', 'It had a railing. Made of stone. Congratulations.'] },
    },
    {
      name: 'The Purple Gradient Bridge', prompt: 'Make it modern and sleek.', price: '19.99 (most popular)',
      pitch: 'Where all AI-made websites meet. Corners round, promises huge, floor made of cards.',
      specs: [['Colour', 'Purple, purpler, pink'], ['Corner radius', 'Lots'], ['Testimonials', 'All by Lorem Ipsum'], ['Dark mode', 'Yes, only that works'], ['Testing', 'That’s you']],
      hint: 'Every card you step on breaks another. Jump the gaps.',
      haggle: ['29.99 (more popular)', 'Pay yearly, get 2 corners free', 'Gradient sold separately'],
      results: { win: ['Landing page done!', 'There’s no product, but there is a waitlist. The dream is one bridge further. That one will be purple too.'], fall: ['Issue resolved', 'I fixed the problem with the floor by removing the floor. Anything else I can help with?'] },
    },
    {
      name: 'The Passive Income Ring Road', prompt: 'I want to earn while I sleep.', price: 'Unlimited patience',
      pitch: 'Marble floor, gold railings, a covered Lambo in the middle. Your investment always comes back around, because the road is a circle.',
      specs: [['Start', 'Here'], ['Finish', 'Here'], ['Monthly income', '0.00'], ['Lambo', 'Covered, no peeking'], ['Exit', 'None']],
      hint: 'Walk. Income may arrive any moment.',
      haggle: ['Unlimited patience + 1 course', 'Your neighbour bought the same one', 'The price went around and came back'],
      results: { loop: ['Two laps, 0.00 earned', 'You made no money from the bridge. But you can now sell a course on how to make money from bridges.'], fall: ['You escaped the loop', 'That’s a first. Tell no one.'] },
    },
  ],
};
export const COPY: Record<Lang, Copy> = { tr, en };
