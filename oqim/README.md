# Oqim: Kanban doskasi va metrikalar

Mustaqil ta’lim loyihasi: WIP limitli Kanban doskasi, oqim metrikalari va o‘zbekcha qo‘llanma.

## Topshiriqlar

**Hammasi bitta faylda:** [Oqim_umumiy_hisobot.docx](hujjatlar/Oqim_umumiy_hisobot.docx). Quyida har biri alohida:

| № | Mavzu | Hisobot |
|---|---|---|
| 1 | IT-loyihani tashabbuslash va rejalashtirish | [Word](hujjatlar/1-topshiriq_Tashabbuslash_va_rejalashtirish.docx) |
| 2 | Kanban asosida kontent-loyihani bajarish | [Word](hujjatlar/2-topshiriq_Kanban_kontent_loyiha.docx), [qo‘llanma](qollanma.html) |
| 3 | Kanban metrikalarini tahlil qilish va jarayonni takomillashtirish | [Word](hujjatlar/3-topshiriq_Kanban_metrikalari_tahlili.docx), [natijalar](tajriba.json) |
| 4 | Scrum asosida dasturiy mahsulotni ishlab chiqish | [Word](hujjatlar/4-topshiriq_Scrum_dasturiy_mahsulot.docx), [ilova](index.html) |
| 5 | Jamoaviy ishlab chiqish, risk va sifatni boshqarish | [Word](hujjatlar/5-topshiriq_Jamoa_risk_sifat.docx), [testlar](tests/) |
| 6 | Loyihani yakunlash va himoyaga tayyorlash | [Word](hujjatlar/6-topshiriq_Yakunlash_va_himoya.docx) |

Taqdimot (15 slayd): [Oqim_taqdimot.pptx](hujjatlar/Oqim_taqdimot.pptx)

![Doska](hujjatlar/rasm/doska.png)

## Asosiy natija

| Ssenariy | G‘oyadan tayyor maqolagacha | Haftasiga tugagan karta |
|---|---|---|
| A. Limitsiz | 12,07 kun | 4,11 |
| B. WIP limiti | 4,35 kun | 5,83 |
| C. Limit va o‘zaro tekshiruv | 2,96 kun | 6,76 |

**Bu simulyatsiya natijasi, haqiqiy jamoa o‘lchovi emas.** Farazlar `js/sim.js` faylida.

## Ishga tushirish

Ilova modullardan iborat, shuning uchun `index.html` ni ikki marta bosib ochish yetmaydi, mahalliy server kerak:

```bash
cd oqim
python3 -m http.server 8000     # keyin http://localhost:8000
npm test                        # 21 ta test, Node.js 20+
npm run tajriba                 # tajribani qayta hisoblash
python3 tests/brauzer.py        # brauzer sinovi, Playwright kerak
```

Doska faqat shu brauzerda saqlanadi. Ishni yo‘qotmaslik uchun “Eksport”dan foydalaning.
