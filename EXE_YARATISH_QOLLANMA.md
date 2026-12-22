# QurolNazorat dasturini Windows uchun `.exe` faylga aylantirish qo‘llanmasi

Ushbu loyiha **to‘liq avtonom (offline)** ishlashga mo‘ljallangan: tashqi internetga ulanmaydi va barcha ovchilar bazasi hamda shaxsiy papkalar kompyuterning mahalliy diskida saqlanadi.

## 1. Kerakli dastur
Windows kompyuteringizga **Node.js (v20 yoki v22 LTS)** o‘rnatilgan bo‘lishi kerak.

## 2. `.exe` faylni yig‘ish bosqichlari
Loyiha papkasini GitHub’dan yuklab oling va shu papkada **Command Prompt (CMD)** yoki **PowerShell** ochib, quyidagi buyruqlarni ketma-ket bajaring:

```bash
npm install
npm install -D electron electron-builder
npm run dist:win
```

`npm run dist:win` buyrug‘i avtomatik ravishda:
1. Frontendni (`dist/`) yig‘adi;
2. Mahalliy serverni (`dist-server/server.mjs`) tayyorlaydi;
3. Windows uchun o‘rnatiladigan va portable `.exe` fayllarni yaratadi.

## 3. Tayyor natija
Buyruq yakunlangach `release/` papkasi ichida ikkita tayyor Windows fayl hosil bo‘ladi:
- **`QurolNazorat Setup 1.0.0.exe`** — kompyuterga o‘rnatiladigan dastur;
- **`QurolNazorat 1.0.0.exe`** — o‘rnatmasdan to‘g‘ridan-to‘g‘ri ishga tushadigan (Portable) fayl.

## 4. Ma’lumotlar qayerda saqlanadi?
- Dastur `.exe` rejimida ochilganda barcha ma’lumotlar, ovchilar rasmlari (`3×4`) va har bir ovchining shaxsiy papkasi foydalanuvchining kompyuteridagi `AppData/Roaming/QurolNazorat/QurolNazoratVault/ovchilar/` papkasida saqlanadi.
- Oddiy server rejimida (`npm start`) esa loyiha ichidagi `local_vault/ovchilar/` papkasida saqlanadi.
- Telefon skaneri ishlashi uchun kompyuter va telefon bitta mahalliy Wi-Fi tarmoqqa ulangan bo‘lishi kerak (Windows Firewall so‘rovida **Private networks** uchun ruxsat bering).
