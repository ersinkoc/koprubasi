# Köprübaşı Gayrimenkul

**Yayında: [koprubasi.oxog.dev](https://koprubasi.oxog.dev)**

Tek prompt'la oyun yapıp zengin olacaklara, hayale giden yolun üstündeki köprüleri satan sahte emlak sitesi.
Tam ekran 3D, altı köprü, her biri yürünebilir. Hiçbiri seni hayale götürmez.

## Çalıştır

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ klasörü, her statik sunucuya atılır
```

`main` dalına her push, GitHub Actions ile GitHub Pages'e yayınlanır.

Node 20.19+ gerekir. React 19.3, three r188, Vite 8, TypeScript 7.

## Köprüler

| Köprü | Oyun kuralı | Sonuç |
| --- | --- | --- |
| Tek Prompt Asma Köprüsü | Geçtiğin ve durduğun tahta düşer | Hayal bir köprü ileride |
| Localhost Boğaz Köprüsü | Dubaların üstünden zıpla | Köprünün yarısı deploy edilmemiş |
| MVP | Tek kalasta A/D ile denge | Ürün pazar uyumu, 1 kullanıcı |
| Token Geçiş Köprüsü | Her gişe 25.000 token yer | Önce 5 saatlik, sonra haftalık limit |
| Mor Gradyan Köprüsü | Bastığın kart başkasını bozar | Landing page tamam, ürün yok |
| Pasif Gelir Çevre Yolu | Yürü, gelir bekle | İki tur, 0,00 |

Kontroller: W ya da yukarı ok, boşluk, A/D. Gezinirken sol/sağ ok, tekerlek, sürükleyerek bakış. Mobilde ekran düğmeleri.

## Nerede ne var

- `src/content.ts` bütün metinler (TR ve EN), fiyatlar, pazarlık cevapları, sonuç yazıları
- `src/worlds/` her köprü bir dosya: geometri, ışık (`env`), kamera (`shot`) ve oyun kuralı (`tick`)
- `src/engine/post.ts` HDR zincir: AO, hacimsel bulut, sis, god ray, bloom, ACES, FXAA
- `src/engine/textures.ts` yüzey ve bulut gürültüsü, açılışta GPU'da pişer
- `src/engine/game.ts` yürüme, zıplama, düşme
- `src/ui/` otoyol tabelası arayüzü ve tapu

Model, doku ya da ses dosyası yok; hepsi kodla üretiliyor.

## Yeni köprü eklemek

`World` sınıfını genişlet (`env`, `shot`, `length`, `build`, gerekiyorsa `solid` ve `tick`), `src/worlds/index.ts` listesine ekle, aynı sırayla `src/content.ts` içindeki `bridges` dizilerine ilanını yaz. Yol şeridindeki durak sayısı kendiliğinden artar.
