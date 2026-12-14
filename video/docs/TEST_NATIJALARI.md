# Sinov natijalari

Sana: 14.12.2026 · Muhit: PHP 8.3, SQLite (avtomatik testlar), Chromium (interfeys sinovi)

Testlarni qayta ishga tushirish:

```bash
php tests/run.php          # 23 ta birlik testi (vaqtinchalik xotiradagi baza)
php tests/http_smoke.php   # 28 ta HTTP testi (haqiqiy PHP server ishga tushiriladi)
```

Har bir `git push` da testlar GitHub Actions orqali avtomatik ishga tushadi (`.github/workflows/test.yml`).

**Jami: 51 ta test, 51 tasi o'tdi.**

## 1. Funksional va xavfsizlik testlari

| № | Tur | Bo'lim | Test holati | Natija |
|---:|---|---|---|---|
| 1 | Birlik | Sozlamalar (.env) | .env faylini o'qish: izoh, qo'shtirnoq, bo'sh qiymat | ✅ O'tdi |
| 2 | Birlik | YouTube servisi | Havoladan ID ajratish (watch, youtu.be, embed, shorts, ID) | ✅ O'tdi |
| 3 | Birlik | YouTube servisi | ISO 8601 davomiylikni soniyaga aylantirish | ✅ O'tdi |
| 4 | Birlik | YouTube servisi | oEmbed: muvaffaqiyatli javob va kesh (ikkinchi so'rov tarmoqqa chiqmaydi) | ✅ O'tdi |
| 5 | Birlik | YouTube servisi | YouTube Data API: to'liq ma'lumot (davomiylik, ko'rishlar, sana) | ✅ O'tdi |
| 6 | Birlik | YouTube servisi | Xatolar tushunarli xabarga aylanadi (US-07) | ✅ O'tdi |
| 7 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Boshlang'ich ma'lumotlar: 33 video, 6 kategoriya; qayta seed takror qo'shmaydi | ✅ O'tdi |
| 8 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Qidiruv: so'z, kanal, kategoriya, kirill va bir nechta so'z | ✅ O'tdi |
| 9 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Qidiruv: SQL inyeksiya va maxsus belgilar zararsiz | ✅ O'tdi |
| 10 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Sahifalash va saralash (US-08) | ✅ O'tdi |
| 11 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Validatsiya: bo'sh, noto'g'ri va takroriy qiymatlar rad etiladi (US-04) | ✅ O'tdi |
| 12 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | CRUD: qo'shish → tahrirlash → o'chirish (US-11) | ✅ O'tdi |
| 13 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Tavsiya etilgan videolar: o'zi chiqmaydi, avval shu kategoriya (US-13) | ✅ O'tdi |
| 14 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Ko'rishlar va statistika (US-12) | ✅ O'tdi |
| 15 | Birlik | Videolar (CRUD, qidiruv, tavsiyalar) | Kategoriyalar: qo'shish, takrorni rad etish, videosi borini o'chirmaslik | ✅ O'tdi |
| 16 | Birlik | Xavfsizlik (US-02, US-03, US-05) | Parol xeshlangan holda saqlanadi, ochiq matnda emas | ✅ O'tdi |
| 17 | Birlik | Xavfsizlik (US-02, US-03, US-05) | Login: to'g'ri parol kiritadi, noto'g'ri parol rad etiladi | ✅ O'tdi |
| 18 | Birlik | Xavfsizlik (US-02, US-03, US-05) | Brute-force himoyasi: 5 ta xato urinishdan keyin bloklash, muddat o'tgach ochiladi | ✅ O'tdi |
| 19 | Birlik | Xavfsizlik (US-02, US-03, US-05) | Sessiya harakatsizlikdan keyin tugaydi | ✅ O'tdi |
| 20 | Birlik | Xavfsizlik (US-02, US-03, US-05) | CSRF token: to'g'risi qabul, noto'g'ri/bo'sh rad etiladi | ✅ O'tdi |
| 21 | Birlik | Xavfsizlik (US-02, US-03, US-05) | Admin loginiga va parol uzunligiga talablar | ✅ O'tdi |
| 22 | Birlik | Xavfsizlik (US-02, US-03, US-05) | XSS: chiqishda HTML ekranlanadi | ✅ O'tdi |
| 23 | Birlik | Xavfsizlik (US-02, US-03, US-05) | API kaliti kodda, frontendda va repozitoriyda yo'q | ✅ O'tdi |
| 24 | HTTP | Ochiq sahifalar va API | Bosh sahifa 200 | ✅ O'tdi |
| 25 | HTTP | Ochiq sahifalar va API | API: barcha videolar (33) va kategoriyalar (6) | ✅ O'tdi |
| 26 | HTTP | Ochiq sahifalar va API | API javobida maxfiy ma'lumot yo'q | ✅ O'tdi |
| 27 | HTTP | Ochiq sahifalar va API | API: qidiruv va sahifalash | ✅ O'tdi |
| 28 | HTTP | Ochiq sahifalar va API | API: bitta video + tavsiyalar | ✅ O'tdi |
| 29 | HTTP | Ochiq sahifalar va API | API: noto'g'ri ID → 400 | ✅ O'tdi |
| 30 | HTTP | Ochiq sahifalar va API | API: mavjud bo'lmagan video → 404 | ✅ O'tdi |
| 31 | HTTP | Ochiq sahifalar va API | Ko'rish hisoblanadi, 30 daqiqa ichida takror hisoblanmaydi | ✅ O'tdi |
| 32 | HTTP | Ochiq sahifalar va API | Xavfsizlik sarlavhalari (nosniff, X-Frame-Options) | ✅ O'tdi |
| 33 | HTTP | Admin panel himoyasi | Kirmasdan admin sahifa → login sahifasiga yo'naltiriladi | ✅ O'tdi |
| 34 | HTTP | Admin panel himoyasi | Kirmasdan fetch.php → 401 | ✅ O'tdi |
| 35 | HTTP | Admin panel himoyasi | Login sahifasi va CSRF token | ✅ O'tdi |
| 36 | HTTP | Admin panel himoyasi | Sessiya cookie: HttpOnly va SameSite=Strict | ✅ O'tdi |
| 37 | HTTP | Admin panel himoyasi | CSRF tokensiz login rad etiladi | ✅ O'tdi |
| 38 | HTTP | Admin panel himoyasi | Noto'g'ri parol → xabar, panel ochilmaydi | ✅ O'tdi |
| 39 | HTTP | Admin panel himoyasi | To'g'ri parol → boshqaruv paneliga yo'naltirish | ✅ O'tdi |
| 40 | HTTP | Admin panel himoyasi | Boshqaruv paneli: statistika ko'rinadi | ✅ O'tdi |
| 41 | HTTP | CRUD (HTTP orqali) | CSRF tokensiz video qo'shish rad etiladi | ✅ O'tdi |
| 42 | HTTP | CRUD (HTTP orqali) | Bo'sh/noto'g'ri maydonlar rad etiladi, xatolar ko'rsatiladi | ✅ O'tdi |
| 43 | HTTP | CRUD (HTTP orqali) | Video qo'shildi | ✅ O'tdi |
| 44 | HTTP | CRUD (HTTP orqali) | Ro'yxatda ko'rinadi va HTML ekranlangan (XSS yo'q) | ✅ O'tdi |
| 45 | HTTP | CRUD (HTTP orqali) | Video tahrirlandi | ✅ O'tdi |
| 46 | HTTP | CRUD (HTTP orqali) | GET orqali o'chirib bo'lmaydi | ✅ O'tdi |
| 47 | HTTP | CRUD (HTTP orqali) | POST + CSRF bilan o'chirildi | ✅ O'tdi |
| 48 | HTTP | Chiqish | GET orqali chiqib bo'lmaydi (CSRF) | ✅ O'tdi |
| 49 | HTTP | Chiqish | Logout → login sahifasi | ✅ O'tdi |
| 50 | HTTP | Chiqish | Logoutdan keyin admin sahifaga kirish yo'q | ✅ O'tdi |
| 51 | HTTP | Brute-force himoyasi | 5 ta xato urinishdan keyin to'g'ri parol ham vaqtincha qabul qilinmaydi | ✅ O'tdi |

## 2. Responsive sinov (US-06)

Chromium brauzerida uchta ekran o'lchamida tekshirildi. Mezon: gorizontal aylantirish yo'q (`scrollWidth` = ekran kengligi), barcha elementlar ko'rinadi.

| Sahifa | Telefon (375 px) | Planshet (768 px) | Kompyuter (1280 px) |
|---|---|---|---|
| Bosh sahifa (hero, qidiruv, kategoriyalar, kartalar) | ✅ | ✅ | ✅ |
| Video sahifasi (pleyer, tavsiyalar) | ✅ | ✅ | ✅ |
| Admin: kirish sahifasi | ✅ | ✅ | ✅ |
| Admin: panel, videolar, forma, kategoriyalar | ✅ | ✅ | ✅ |

## 3. Namoyish ssenariysi (1-sprint, hujjatning 6-bo'limi)

| № | Ko'rsatiladigan qadam | Kutilgan natija | Holat |
|---:|---|---|---|
| 1 | Repo va branchlar (US-01) | Kod GitHub'da; har bir yuklashda testlar avtomatik ishlaydi | ✅ |
| 2 | Kodda kalit izlash (US-02) | API kaliti kodda va frontendda yo'q — test №23 | ✅ |
| 3 | Noto'g'ri parol bilan kirish (US-03, US-05) | Xabar chiqadi, panel ochilmaydi — HTTP test | ✅ |
| 4 | Bazada admin parolini ko'rish (US-03) | `$2y$…` ko'rinishidagi xesh | ✅ |
| 5 | Logout va sessiya tugashi (US-03, US-05) | Logoutdan keyin admin sahifa yopiq; 30 daqiqa harakatsizlikdan keyin sessiya tugaydi | ✅ |
| 6 | Noto'g'ri YouTube ID (US-07) | Tushunarli xabar, sayt ishdan chiqmaydi | ✅ |
| 7 | Responsive ko'rinish (US-06) | 2-bo'limdagi jadval | ✅ |
| 8 | Kiritish tekshiruvi (US-04) | Bo'sh yoki noto'g'ri maydon rad etiladi | ✅ |
