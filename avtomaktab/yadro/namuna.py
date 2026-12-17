"""O'ylab topilgan namunaviy ma'lumotlar. Sanalar bugungi kunga nisbatan qo'yiladi."""
from datetime import timedelta

PAROL = "namuna2026"


def toldir(t):
    from .xizmat import parol_xeshla, yoz
    bugun = t.soat().replace(hour=0, minute=0, second=0)
    kun = lambda n: (bugun + timedelta(days=n)).date().isoformat()
    for v in (("A", "Mototsikl", 16, 3500000), ("B", "Yengil avtomobil", 20, 6000000), ("C", "Yuk avtomobili", 30, 7500000)):
        t.x("INSERT INTO toifa(kod,nomi,amaliy_soat,narx) VALUES(?,?,?,?)", *v)
    for v in (("B-101", 2, -45, 40), ("B-102", 2, -30, 55), ("C-21", 3, -40, 70), ("A-11", 1, -25, 45)):
        t.x("INSERT INTO guruh(nomi,toifa_id,boshlanish,tugash) VALUES(?,?,?,?)", v[0], v[1], kun(v[2]), kun(v[3]))
    x = parol_xeshla(PAROL)
    odam = lambda login, fio, n, rol: t.x("INSERT INTO foydalanuvchi(login,parol_xesh,fio,telefon,rol) VALUES(?,?,?,?,?)",
                                          login, x, fio, "+9989000000%02d" % n, rol)
    odam("admin", "Administrator", 21, "administrator")
    kassir = odam("kassir", "Kassir", 22, "kassir")
    odam("direktor", "Direktor", 23, "direktor")
    for i, (fio, toifalar, kunlar) in enumerate((("Instruktor A", (2,), {1: ("08:00", "18:00"), 2: ("08:00", "18:00"), 3: ("08:00", "18:00"), 5: ("08:00", "16:00")}),
            ("Instruktor B", (2,), {1: ("08:00", "14:00"), 3: ("12:00", "20:00"), 4: ("08:00", "18:00"), 6: ("08:00", "14:00")}),
            ("Instruktor C", (2, 3), {2: ("08:00", "18:00"), 4: ("08:00", "18:00"), 5: ("10:00", "18:00")}),
            ("Instruktor D", (1,), {3: ("08:00", "16:00"), 6: ("08:00", "16:00")})), 1):
        f = odam(f"instruktor{i}", fio, 10 + i, "instruktor")
        t.x("INSERT INTO instruktor(foydalanuvchi_id,guvohnoma_raqami,staj_yil) VALUES(?,?,?)", f, "NM%07d" % i, 4 + 3 * i)
        for tf in toifalar:
            t.x("INSERT INTO instruktor_toifa VALUES(?,?)", i, tf)
        for k, (a, b) in kunlar.items():
            t.x("INSERT INTO ish_vaqti(instruktor_id,hafta_kuni,boshlanish,tugash) VALUES(?,?,?,?)", i, k, a, b)
    for v in (("40A001AA", "Cobalt", 2, "mexanik", "soz"), ("40A002AA", "Nexia 3", 2, "mexanik", "soz"), ("40A003AA", "Onix", 2, "avtomat", "tamirda"),
              ("40A004AA", "Isuzu NPR", 3, "mexanik", "soz"), ("40A005AA", "O'quv mototsikli", 1, "mexanik", "soz")):
        t.x("INSERT INTO avtomobil(davlat_raqami,model,toifa_id,uzatma,holat) VALUES(?,?,?,?,?)", *v)
    guruh = (1, 1, 1, 2, 2, 2, 3, 3, 4, 2)
    tolov = ((3000000, 1500000), (6000000,), (2000000,), (3000000, 3000000), (1500000,), (6000000,), (7500000,), (2500000,), (1750000,), (4000000,))
    for i in range(1, 11):
        f = odam(f"oquvchi{i}", "O'quvchi %02d" % i, 30 + i, "oquvchi")
        t.x("INSERT INTO oquvchi(foydalanuvchi_id,guruh_id,tugilgan_sana,qabul_sana) VALUES(?,?,?,?)", f, guruh[i - 1], "200%d-0%d-15" % (i % 7, 1 + i % 9), kun(-28 + i))
        for j, s in enumerate(tolov[i - 1]):
            t.x("INSERT INTO tolov(oquvchi_id,kassir_id,summa,usul,vaqt) VALUES(?,?,?,?,?)", i, kassir, s, ("karta", "naqd", "otkazma")[(i + j) % 3], kun(-27 + i + 9 * j) + " 10:%02d" % (i * 5))
    # o'tgan ikki haftalik natijalar va yaqin kunlarga reja: haqiqiy bo'sh vaqtlardan olinadi
    n, haqiqiy = 0, t.soat
    t.soat = lambda: bugun - timedelta(days=20)
    for d in range(-14, 8):
        band = 0
        for o in range(1, 11):
            if (d + o) % 3 or band >= 4:
                continue
            ot = t.oquvchi(o)
            vaqtlar = t.bosh_vaqtlar((bugun + timedelta(days=d)).date(), ot["toifa_id"])
            if not vaqtlar or ot["otilgan"] + ot["rejada"] + 2 > ot["yetadi"] - 2:
                continue
            s, n, band = vaqtlar[(o + n) % len(vaqtlar)], n + 1, band + 1
            otgan = s["tugash"] <= yoz(haqiqiy())
            h = ("kelmadi" if n % 7 == 0 else "otkazildi") if otgan else "rejalashtirilgan"
            t.x("INSERT INTO mashgulot(oquvchi_id,instruktor_id,avtomobil_id,boshlanish,tugash,holat,baho,izoh) VALUES(?,?,?,?,?,?,?,?)",
                o, s["instruktor_id"], s["avtomobil_id"], s["boshlanish"], s["tugash"], h, 3 + n % 3 if h == "otkazildi" else None,
                ("Orqaga yurishni takrorlash", "Parallel to'xtash yaxshi", None)[n % 3] if h == "otkazildi" else None)
    t.soat = haqiqiy
