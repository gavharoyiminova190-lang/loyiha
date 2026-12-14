# YouTube Video Manager

**YouTube API integratsiyasi asosida videokontentni boshqarish platformasi**

Jamoa: Muxammedova O'g'ilxon (backend) · Iminova Gavharoy (frontend) · Soyipova Ominaxon (admin panel)

🔗 **Jonli demo:** https://gavharoyiminova190-lang.github.io/loyiha/video/

> Demo GitHub Pages'da joylashgan (statik hosting). Unda bosh sahifa, qidiruv, kategoriyalar, video pleyer va tavsiyalar to'liq ishlaydi. Admin panel xavfsizlik talablari tufayli faqat PHP server versiyasida ishlaydi — uni quyidagi yo'riqnoma bo'yicha XAMPP'da ishga tushiring.

---

## Imkoniyatlar

**Foydalanuvchi uchun**
- Hero banner, platforma statistikasi (videolar, kategoriyalar, kanallar)
- Qidiruv: sarlavha, kanal va tavsif bo'yicha; lotin va kirill alifbosida (`нейрон` → `neyron`)
- Kategoriya filtri (Barchasi + 6 ta kategoriya), saralash, sahifalash (12 tadan)
- Yuklanish holati (skeleton) va bo'sh natija xabari
- Video sahifasi: YouTube pleyeri (`youtube-nocookie.com`), tavsif, ko'rishlar soni, sana, tavsiya etilgan videolar
- Pleyer xatolari (video o'chirilgan, embed taqiqlangan, internet yo'q) uchun tushunarli xabar
- Qorong'i rejim, klaviatura bilan boshqarish (`/` — qidiruv), ekran o'quvchilari uchun belgilar

**Admin uchun**
- Login/parol orqali kirish; 5 ta xato urinishdan keyin 15 daqiqaga bloklash
- YouTube havolasini qo'yib, ma'lumotni avtomatik olish (Data API v3 yoki oEmbed, keshlangan)
- Videolarni qo'shish, tahrirlash, o'chirish (CRUD), qidiruv va sahifalash
- Kategoriyalarni boshqarish
- Statistika: videolar, kategoriyalar, kanallar, saytdagi ko'rishlar, eng ko'p ko'rilganlar

---

## Texnologiyalar

| Qatlam | Texnologiya |
|---|---|
| Backend | PHP 8.1+ (PDO, sessiyalar, cURL) |
| Ma'lumotlar bazasi | MySQL / MariaDB (XAMPP); sinov uchun SQLite |
| Frontend | HTML5, CSS3, JavaScript (kutubxonasiz) |
| YouTube | Data API v3 (ixtiyoriy kalit bilan), oEmbed, iFrame Player API |
| Server | Apache (XAMPP) yoki PHP ichki serveri |
| Sinov | 23 ta birlik + 28 ta HTTP testi, GitHub Actions |

---

## O'rnatish (XAMPP, Windows)

1. **Loyihani yuklab oling** — Git Bash'da:
   ```bash
   cd /c/xampp/htdocs
   git clone https://github.com/gavharoyiminova190-lang/loyiha.git
   ```
   yoki GitHub'dan ZIP yuklab, `C:\xampp\htdocs\loyiha` ga oching.

2. **XAMPP Control Panel**da **Apache** va **MySQL**ni ishga tushiring.

3. **Ma'lumotlar bazasini yarating** — http://localhost/phpmyadmin → *New* → nomi `video_manager`, kodlash `utf8mb4_unicode_ci`.

4. **Sozlamalar fayli** — `loyiha/video` papkasida:
   ```bash
   cd /c/xampp/htdocs/loyiha/video
   cp .env.example .env
   ```
   `.env` faylini oching va kerak bo'lsa `DB_PASS`, `YOUTUBE_API_KEY` ni to'ldiring (XAMPP'da `root` paroli odatda bo'sh).

5. **O'rnatish skripti** — jadvallar, boshlang'ich 33 ta video va admin yaratiladi:
   ```bash
   /c/xampp/php/php.exe tools/install.php
   ```
   Login va parol so'raladi (parol kamida 8 belgi).

6. **Oching:**
   - Sayt: http://localhost/loyiha/video/public/
   - Admin: http://localhost/loyiha/video/public/admin/

**Tez sinov uchun (MySQL'siz):** `.env` da `DB_DRIVER=sqlite` qo'ying, so'ng:
```bash
php tools/install.php admin 'ParolingizNi8Belgi'
php -S localhost:8000 -t public
```

### YouTube API kaliti (ixtiyoriy)

Kalitsiz ham ishlaydi: oEmbed orqali sarlavha va kanal olinadi. Kalit bilan davomiylik, YouTube'dagi ko'rishlar va sana ham olinadi.
Kalit olish: [Google Cloud Console](https://console.cloud.google.com/) → yangi loyiha → *YouTube Data API v3* ni yoqish → *Credentials* → *API key*. Kalitni faqat `.env` ga yozing.

### Haqiqiy hostingga joylash (US-15)

PHP + MySQL qo'llab-quvvatlaydigan istalgan hosting mos keladi. Hostingda Document Root sifatida `video/public` papkasini ko'rsating, `.env` ni serverda yarating va HTTPS'ni yoqing — sessiya cookie'si HTTPS'da avtomatik `Secure` bo'ladi.

---

## Loyiha tuzilmasi

```
video/
├── public/                ← veb-server ildizi (Document Root)
│   ├── index.html         bosh sahifa va video sahifasi (SPA)
│   ├── assets/            style.css, admin.css, app.js
│   ├── api/               videos.php (ro'yxat, qidiruv, video), view.php (ko'rishlar)
│   ├── admin/             login, panel, videolar, forma, kategoriyalar, logout
│   └── data/videos.json   statik demo uchun eksport
├── src/                   PHP klasslar — brauzerdan yopiq
│   ├── Env.php            .env o'qish
│   ├── Database.php       PDO (MySQL/SQLite), migratsiya, seed
│   ├── Auth.php           parol xeshi, sessiya muddati, CSRF, bloklash
│   ├── YouTube.php        Data API / oEmbed, kesh, xato xabarlari
│   └── Videos.php         CRUD, qidiruv, tavsiyalar, statistika
├── database/              schema.mysql.sql, schema.sqlite.sql, seed.json
├── tools/                 install.php, export_json.php
├── tests/                 run.php, http_smoke.php
└── docs/                  TEST_NATIJALARI.md
```

### Ma'lumotlar bazasi (5 ta jadval)

| Jadval | Vazifasi |
|---|---|
| `categories` | Kategoriyalar (nom, slug) |
| `videos` | Videolar: YouTube ID, sarlavha, kanal, tavsif, kategoriya, davomiylik, YouTube'dagi va saytdagi ko'rishlar |
| `admins` | Adminlar: login va **xeshlangan** parol |
| `login_attempts` | Noto'g'ri kirish urinishlari (brute-force himoyasi) |
| `yt_cache` | YouTube javoblari keshi (kunlik kvotani tejash) |

---

## Xavfsizlik

| Tahdid | Himoya |
|---|---|
| Parol o'g'irlanishi | `password_hash()` (bcrypt); bazada ochiq parol yo'q |
| Parol tanlash (brute-force) | 5 ta xato urinish → IP 15 daqiqaga bloklanadi |
| Sessiyani o'g'irlash | `HttpOnly`, `SameSite=Strict`, HTTPS'da `Secure`; kirishda ID yangilanadi; 30 daqiqa harakatsizlikdan so'ng tugaydi |
| CSRF | Har bir POST formada token; o'chirish va chiqish faqat POST orqali |
| SQL inyeksiya | Faqat tayyorlangan so'rovlar (`PDO::ATTR_EMULATE_PREPARES = false`) |
| XSS | Har bir chiqish `htmlspecialchars` orqali; JS'da ham ekranlash |
| API kaliti oshkor bo'lishi | Kalit faqat `.env` da, serverda ishlatiladi; `.env` `.gitignore` da |
| Maxfiy fayllarga kirish | `src/`, `database/`, `tools/`, `.env` uchun `.htaccess` taqiqi |

---

## 1-sprint natijasi

| ID | Hikoya | Holat | Isbot |
|---|---|---|---|
| US-01 | Git repozitoriy, README | ✅ Bajarildi | Ushbu repo; GitHub Actions |
| US-02 | API kaliti `.env` da | ✅ Bajarildi | `.env.example`, `.gitignore`; test: kalit kodda yo'q |
| US-03 | Parolni xeshlash, sessiya muddati | ✅ Bajarildi | `src/Auth.php`; 3 ta test |
| US-04 | Kiritishni tekshirish, tayyorlangan so'rovlar | ✅ Bajarildi | `Videos::validate()`; SQL inyeksiya testi |
| US-05 | Login va logout | ✅ Bajarildi | HTTP testlar |
| US-06 | Responsive dizayn va sinov | ✅ Bajarildi | `docs/TEST_NATIJALARI.md`, 2-bo'lim |
| US-07 | YouTube xatolari uchun xabar | ✅ Bajarildi | API va pleyer xatolari; test |

**Rejalashtirilgan: 23 SP · Bajarilgan: 23 SP · Sinov: 51 / 51 test o'tdi.**

Keyingi sprintdan oldinroq bajarilganlari: US-08 (sahifalash), US-09 (bo'sh natija va yuklanish holati), US-10 (kesh), US-11 (CRUD testlari), US-12 (statistika), US-13 (tavsiyalar), US-14 (avtomatik testlar), US-16 (o'rnatish qo'llanmasi), US-17 (qulaylik, qisman).

---

## Testlar

```bash
php tests/run.php          # birlik testlari
php tests/http_smoke.php   # HTTP testlari (server avtomatik ishga tushadi)
```

Batafsil natijalar: [docs/TEST_NATIJALARI.md](docs/TEST_NATIJALARI.md)

## Cheklovlar

- GitHub Pages'dagi demo statik: unda ko'rishlar har bir foydalanuvchining brauzerida hisoblanadi, admin panel ishlamaydi.
- Kalitsiz (oEmbed) rejimda videoning davomiyligi va YouTube'dagi ko'rishlar soni olinmaydi — bu maydonlar bo'sh qoladi yoki qo'lda kiritiladi.
- Videolarning tavsiflari platforma uchun o'zbek tilida qisqacha yozilgan; sarlavha va kanal nomlari YouTube'dagidek.
