# 🚗 Avtomaktab: o‘quvchilar va amaliy haydash jadvali

O‘quvchi, instruktor va avtomobil vaqtini bitta jadvalda muvofiqlashtiradigan axborot tizimi.
“Axborot tizimlarini loyihalashtirish” fani, 8-variant.

**Jonli sayt:** https://gavharoyiminova190-lang.github.io/loyiha/avtomaktab/

## Namunaviy hisoblar

Parol hammasida bir xil: `namuna2026`

| Login | Rol | Nima qila oladi |
|---|---|---|
| `oquvchi1` … `oquvchi10` | O‘quvchi | Bo‘sh vaqtga yozilish, bekor qilish, kutish ro‘yxati, soat va to‘lov qoldig‘i |
| `instruktor1` … `instruktor4` | Instruktor | Kunlik jadval, natija va baho kiritish, ish vaqtini belgilash |
| `admin` | Administrator | O‘quvchi qo‘shish, jadval, avtopark, instruktorlar |
| `kassir` | Kassir | To‘lov qabul qilish, kvitansiya |
| `direktor` | Direktor | Oylik hisobot (CSV, chop etish), to‘lovlar, audit jurnali |

Barcha ism, telefon va summalar o‘ylab topilgan.

## Ikki xil ishlatish

**1. Saytda.** Havolani oching. Python yadrosi brauzer ichida ishlaydi (Pyodide), birinchi ochilishda 10–30 soniya yuklanadi.
Ma’lumotlar faqat shu brauzerda saqlanadi: boshqa qurilmada ko‘rinmaydi. Bu namoyish rejimi, himoya chegarasi emas.

**2. Kompyuterda, haqiqiy server bilan.** Python 3.9 yoki yangisi kerak, qo‘shimcha kutubxona kerak emas.

```bash
git clone https://github.com/gavharoyiminova190-lang/loyiha
cd loyiha/avtomaktab
python server.py
```

Keyin http://127.0.0.1:8000 ni oching. Ma’lumotlar `avtomaktab.db` (SQLite) faylida saqlanadi.
`python server.py --yangidan` bazani o‘chirib, namunaviy ma’lumot bilan qayta yaratadi.
`index.html` ni ikki marta bosib ochish ishlamaydi, server yoki sayt kerak.

## Asosiy qoidalar

- Bitta instruktor, avtomobil yoki o‘quvchi bir vaqtda ikki mashg‘ulotga yozilmaydi. Buni bazadagi trigger tekshiradi.
- O‘quvchi mashg‘ulotni kamida 12 soat oldin o‘zi bekor qiladi, keyin faqat administrator.
- To‘langan summa yetadigan soatdan ortiq yozilib bo‘lmaydi.
- Ta’mirdagi avtomobil bo‘sh vaqtlarda chiqmaydi.
- Natija mashg‘ulot boshlangach kiritiladi va 24 soat ichida tuzatiladi.
- 5 marta xato parol kiritilsa, hisob 15 daqiqaga bloklanadi.
- Joy bo‘shasa, kutish ro‘yxatidagi birinchi o‘quvchiga xabar boradi.

## Tuzilishi

```
avtomaktab/
├── server.py          HTTP server (faqat standart kutubxona)
├── yadro/
│   ├── xizmat.py      qoidalar, huquqlar, REST API
│   ├── sxema.sql      14 jadval, cheklovlar, triggerlar
│   └── namuna.py      namunaviy ma’lumotlar
├── js/ulanish.js      serverga yoki brauzerdagi yadroga ulanish
├── js/ilova.js        interfeys
├── css/uslub.css
├── tests/             23 ta test
└── docs/              diagrammalar, ularning manbasi, PostgreSQL sxemasi
```

## Testlar

```bash
python -m unittest discover -s tests -v
```

Test nomlaridagi `tc01`…`tc21` raqamlari 5-topshiriqdagi test-keyslarga mos.

## Loyihadan farqlari

Hisobotlardagi loyiha React, PostgreSQL va JWT uchun yozilgan. Bu dastur uning o‘quv namunasi va o‘rnatishsiz ishlashi uchun soddalashtirilgan:

| Loyihada | Dasturda |
|---|---|
| PostgreSQL, `EXCLUDE` cheklovi | SQLite, xuddi shu ishni bajaradigan triggerlar |
| Argon2id | scrypt (standart kutubxonada bor) |
| JWT, 15 daqiqa | Tasodifiy seans kaliti, 8 soat, bazada xeshi saqlanadi |
| SMS va push | Dastur ichidagi xabarlar |
| PDF va XLSX | Brauzerdan chop etish (PDF) va CSV |

Haqiqiy avtomaktabda ishlatishdan oldin namunaviy hisoblarni o‘chirish, HTTPS qo‘yish va zaxira nusxani yo‘lga qo‘yish kerak.

## Diagrammalar

| | |
|---|---|
| ![Kontekst diagrammasi](docs/rasmlar/2_dfd_kontekst.png) Kontekst DFD | ![BPMN TO-BE](docs/rasmlar/2_bpmn_to_be.png) Yangi jarayon (BPMN) |
| ![Use Case](docs/rasmlar/3_usecase.png) Use Case | ![ER](docs/rasmlar/3_er.png) ER-model |

Dastur kodi Claude (Anthropic) yordamida yozilgan.
