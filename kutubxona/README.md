# ARM Kutubxona — universitet kutubxonasi uchun kitob qidirish va tavsiya tizimi

**Jonli demo:** https://gavharoyiminova190-lang.github.io/loyiha/kutubxona/

Universitet axborot-resurs markazi (ARM) uchun veb-ilova. Talaba katalogdan kitobni tez va aniq topadi, uni band qiladi, tizim esa o'qish tarixi, baholar va fakultet profili asosida shaxsiy tavsiyalar beradi. Har bir tavsiya nima uchun berilgani tushuntiriladi.

---

## 1. Dolzarbligi va maqsadi

An'anaviy elektron kataloglar faqat aniq so'z bo'yicha qidiradi. Natijada:
- so'z xato yozilsa yoki kirill alifbosida kiritilsa, kitob topilmaydi;
- o'zbek tilidagi qo'shimchalar («algoritm**lar**», «tarix**i**») hisobga olinmaydi;
- talaba o'zi bilmagan, lekin unga foydali kitoblarni ko'rmaydi.

**Maqsad:** o'zbek tili xususiyatlarini hisobga oladigan qidiruv tizimini va gibrid tavsiya modelini ishlab chiqish, ularni veb-ilova ko'rinishida amalga oshirish hamda sifatini miqdoriy baholash.

**Vazifalar:**
1. Kutubxona katalogi va foydalanuvchi faoliyati modelini loyihalash.
2. Xatoga chidamli, ikki alifboli (lotin/kirill), BM25 asosidagi qidiruv modulini yaratish.
3. Kontentga asoslangan va kollaborativ filtrlashni birlashtiruvchi gibrid tavsiya modelini yaratish.
4. Sovuq start, takrorlanish (diversifikatsiya) va tushuntirish muammolarini hal qilish.
5. Modelni leave-one-out usulida baholash va bazaviy usullar bilan taqqoslash.

---

## 2. Imkoniyatlar

| Modul | Imkoniyatlar |
|---|---|
| **Qidiruv** | BM25 reytinglash, kirill→lotin transliteratsiya, o'zbekcha o'zak ajratish, xatoli so'zni tuzatish (Levenshtein), avtoto'ldirish, mos so'zlarni ajratib ko'rsatish |
| **Filtrlar** | Kategoriya, til, nashr yili oralig'i, faqat mavjud kitoblar; 6 xil saralash; sahifalash |
| **Tavsiyalar** | Gibrid model (TF-IDF + item-CF + mashhurlik + fakultet), MMR diversifikatsiyasi, har bir tavsiya uchun sabab, vaznlarni jonli sozlash, 4 ta usulni taqqoslash |
| **Kitob sahifasi** | To'liq ma'lumot, mavjud nusxalar, band qilish / navbat, sevimlilar, 5 ballik baholash, o'xshash kitoblar |
| **Kabinet** | Talaba profili, qo'ldagi kitoblar va qaytarish muddati, muddatni uzaytirish, navbat, sevimlilar, baholar, o'qish tarixi, ma'lumotlarni eksport qilish |
| **Admin panel** | Kitob qo'shish, tahrirlash, o'chirish (tasdiq bilan), maydonlarni tekshirish, JSON import/eksport |
| **Statistika** | Kategoriya, nashr davri, til bo'yicha taqsimot, eng ko'p o'qilganlar, shaxsiy qiziqishlar |
| **Algoritm sahifasi** | Formulalar va jonli hisoblangan baholash jadvali |
| **Interfeys** | Moslashuvchan dizayn (telefon/planshet/kompyuter), qorong'i rejim, klaviatura bilan boshqarish (`/`, `Esc`, ↑↓), ekran o'quvchilari uchun ARIA belgilari |

---

## 3. Arxitektura

```
┌──────────────────────────── Brauzer ────────────────────────────┐
│  index.html + css/style.css                                      │
│                                                                  │
│  app.js  ── UI, marshrutlash (#katalog, #kabinet, #kitob-12 …)   │
│    │                                                             │
│    ├── search.js        BM25 indeks, fuzzy, avtoto'ldirish       │
│    │     └── text.js    normallashtirish, tokenlash, o'zak       │
│    ├── recommender.js   TF-IDF, item-CF, gibrid, MMR, baholash   │
│    │     └── interactions.js  simulyatsiya ma'lumotlari          │
│    ├── store.js         foydalanuvchi holati (localStorage)      │
│    ├── validate.js      admin formasi tekshiruvi                 │
│    └── data.js          katalog (73 ta kitob, 10 kategoriya)     │
└──────────────────────────────────────────────────────────────────┘
ml/tavsiya.py — xuddi shu modelning scikit-learn versiyasi (mustaqil tekshiruv)
tests/        — 19 ta avtomatik test (node:test)
```

Ilova serversiz ishlaydi: GitHub Pages'da joylashgan, barcha hisob-kitob brauzerda bajariladi. 1000 ta kitobli katalogda qidiruv bir necha millisekundda bajariladi (test bilan tekshirilgan).

---

## 4. Qidiruv algoritmi

1. **Normallashtirish:** kichik harf, kirill→lotin (ў→o', қ→q, ғ→g', ҳ→h …), apostrof turlarini (ʻ ’ ‘ `) birxillashtirish, diakritikani olib tashlash (Géron → geron).
2. **Tokenlash:** stop-so'zlarni olib tashlash, yengil o'zak ajratish (-lar, -ning, -dagi, -dan, -ni, egalik -i/-si).
3. **BM25** — maydonlarga vazn bilan (sarlavha ×3, muallif ×2.5, teglar ×2, kategoriya ×1.5, tavsif ×1):

```
BM25(q,d) = Σ_t IDF(t) · f(t,d)·(k₁+1) / (f(t,d) + k₁·(1 − b + b·|d|/avgdl)),   k₁=1.2, b=0.75
IDF(t)    = ln(1 + (N − n(t) + 0.5) / (n(t) + 0.5))
```

4. **Xatoga chidamlilik:** lug'atda yo'q so'z prefiks (vazn 0.85) yoki Levenshtein masofasi 1 (0.7) / 2 (0.5) bo'lgan atamalarga kengaytiriladi.
5. **Qo'shimcha qoidalar:** so'rovning barcha so'zlari topilgan hujjatlar ustun qo'yiladi; to'liq ibora sarlavhada uchrasa bonus beriladi.

---

## 5. Gibrid tavsiya modeli

**Foydalanuvchi profili.** Har bir kitobga vazn beriladi: baho `(r − 2.5) / 2.5` (1★ → −0.6, 5★ → 1), sevimli 1.0, ijaraga olingan 0.8, ko'rilgan 0.3.

**Kontentga asoslangan qism.** Har bir kitob TF-IDF vektori (sublinear tf, silliqlangan idf, L2 normallashtirish) bilan ifodalanadi; o'xshashlik — kosinus.

**Kollaborativ qism (item-based CF, Sarwar va boshq., 2001).**
```
simCF(i,j) = |Uᵢ ∩ Uⱼ| / √(|Uᵢ|·|Uⱼ|) · n/(n+3)      (n = umumiy o'quvchilar, qisqartirish koeffitsiyenti)
```

**Yakuniy ball:**
```
score(j) = α·Ĉ(j) + β·F̂(j) + γ·Pop(j) + δ·Fak(j)
α = 0.35,  β = 0.50,  γ = 0.10,  δ = 0.05
```
Ĉ va F̂ — profil bo'yicha o'rtacha o'xshashliklar, nomzodlar ichidagi maksimumga normallashtirilgan.

**Sovuq start.** Tarixi yo'q foydalanuvchiga: `0.6·Pop + 0.4·Fakultetdagi mashhurlik`.

**MMR diversifikatsiyasi (Carbonell va Goldstein, 1998):**
```
MMR = argmax_j [ λ·score(j) − (1−λ)·max_s cos(vⱼ, vₛ) ],   λ = 0.75
```

**Tushuntirish.** Har bir tavsiya uchun eng katta hissa qo'shgan kitob topiladi va sabab ko'rsatiladi: «X ga mazmunan o'xshash», «X ni o'qiganlar buni ham o'qishgan», «Fakultetingizda mashhur».

---

## 6. Eksperimental baholash

**Usul:** leave-one-out. 150 ta o'quvchining har biridan yuqori baholangan (≥4★) bitta kitob yashiriladi, qolgan tarix asosida 10 ta tavsiya beriladi.

**Metrikalar:** HitRate@10 — yashirilgan kitob top-10 da bo'lish ulushi; NDCG@10 — o'rnini ham hisobga oladi (Järvelin va Kekäläinen, 2002); qamrov — tavsiya qilingan noyob kitoblar ulushi; xilma-xillik — ro'yxat ichidagi o'rtacha `1 − cos`.

| Usul | HitRate@10 | NDCG@10 | Qamrov | Xilma-xillik |
|---|---:|---:|---:|---:|
| Mashhurlik (bazaviy) | 32.7% | 0.159 | 25% | 0.985 |
| Kontent (TF-IDF) | 46.7% | 0.243 | 99% | 0.955 |
| Kollaborativ (item-CF) | 62.0% | 0.363 | 82% | 0.974 |
| **Gibrid + MMR** | **67.3%** | **0.376** | **96%** | 0.970 |

*(JavaScript versiyasi; aynan shu jadval ilovaning «Algoritm» sahifasida jonli hisoblanadi.)*

**Xulosa:** gibrid model bazaviy mashhurlik usulidan HitRate bo'yicha ~2 marta yaxshi; yakka kollaborativ usulga nisbatan aniqlik ham, qamrov ham oshgan (82% → 96%), ya'ni tizim faqat mashhur kitoblarni emas, katalogning deyarli barchasini tavsiya qila oladi.

Python versiyasi (`ml/tavsiya.py`, scikit-learn) mustaqil ravishda xuddi shu tartibni ko'rsatadi: Mashhurlik 0.347 → Kontent 0.553 → CF 0.720 → **Gibrid 0.733** (yashiriladigan kitoblar boshqa tasodifiy generatorda tanlangani uchun raqamlar biroz farq qiladi).

Vaznlar (α, β, λ) shu tajriba asosida tanlangan; «Tavsiyalar» sahifasida ularni jonli o'zgartirib, ta'sirini ko'rish mumkin.

---

## 7. Ishga tushirish

```bash
git clone https://github.com/gavharoyiminova190-lang/loyiha.git
cd loyiha/kutubxona
python3 -m http.server 8000         # so'ng brauzerda: http://localhost:8000
```
ES-modullar ishlatilgani uchun faylni to'g'ridan-to'g'ri (`file://`) ochish o'rniga lokal server kerak.

**Testlar** (Node.js 18+):
```bash
node --test tests/run.test.mjs
```

**Python tahlili:**
```bash
node tools/export.mjs               # data/*.json ni yangilaydi
pip install scikit-learn pandas numpy
python3 ml/tavsiya.py
```

---

## 8. Texnologiyalar

- **Frontend:** HTML5, CSS3 (`light-dark()`, Grid, moslashuvchan dizayn), JavaScript ES-modullar — tashqi kutubxonalarsiz.
- **Algoritmlar:** o'zimiz yozgan BM25, TF-IDF, item-CF, MMR, Levenshtein.
- **Tahlil:** Python, scikit-learn (`TfidfVectorizer`, `cosine_similarity`), NumPy, pandas.
- **Sinov:** `node:test` — 19 ta birlik va integratsion test.
- **Joylashtirish:** GitHub Pages.

---

## 9. Cheklovlar va rivojlantirish istiqbollari

Hozirgi versiya prototip (demo) bo'lib, quyidagi cheklovlarga ega va ular ochiq ko'rsatilgan:

- **Foydalanuvchi ma'lumotlari** brauzerning `localStorage` xotirasida saqlanadi. Ishlab chiqarishda server (masalan, FastAPI yoki Django) va PostgreSQL ma'lumotlar bazasi kerak.
- **Autentifikatsiya va admin huquqi** demo ko'rinishida. Real tizimda universitetning yagona identifikatsiya tizimi (HEMIS) bilan integratsiya va server tomonida rollarni tekshirish talab etiladi.
- **O'quvchi faolligi** (150 ta talaba) o'quv maqsadida simulyatsiya qilingan; real kutubxona ijara jurnali ulanganda modelni qayta baholash kerak.
- **Katalog** 73 ta nomdan iborat namuna; tizim 1000+ kitob bilan tez ishlashi test bilan tasdiqlangan, katta kataloglar uchun teskari indeksni serverga o'tkazish maqsadga muvofiq.

**Istiqbollar:** ARM ning real katalogi (MARC/Excel) va ijara jurnalini import qilish; matritsa faktorizatsiyasi (ALS) yoki neyron tarmoq asosidagi modellarni sinash; elektron kitoblarni onlayn o'qish; muddati tugashi haqida SMS/Telegram-bot orqali eslatma; A/B test orqali real foydalanuvchilarda sifatni o'lchash.

---

## 10. Adabiyotlar

1. Manning C. D., Raghavan P., Schütze H. *Introduction to Information Retrieval.* Cambridge University Press, 2008.
2. Robertson S., Zaragoza H. The Probabilistic Relevance Framework: BM25 and Beyond. *Foundations and Trends in Information Retrieval*, 2009.
3. Sarwar B., Karypis G., Konstan J., Riedl J. Item-based Collaborative Filtering Recommendation Algorithms. *WWW*, 2001.
4. Ricci F., Rokach L., Shapira B., Kantor P. (eds.) *Recommender Systems Handbook.* Springer, 2011.
5. Carbonell J., Goldstein J. The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries. *SIGIR*, 1998.
6. Järvelin K., Kekäläinen J. Cumulated Gain-Based Evaluation of IR Techniques. *ACM TOIS*, 2002.
7. Levenshtein V. I. Binary codes capable of correcting deletions, insertions, and reversals. *Soviet Physics Doklady*, 1966.
8. Burke R. Hybrid Recommender Systems: Survey and Experiments. *User Modeling and User-Adapted Interaction*, 2002.
