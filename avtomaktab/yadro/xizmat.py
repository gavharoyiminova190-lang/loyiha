"""Avtomaktab tizimining yadrosi: barcha qoidalar, huquqlar va API shu yerda.

Faqat Python standart kutubxonasi ishlatiladi, shuning uchun bir xil kod ikki joyda ishlaydi:
  * server.py orqali oddiy HTTP server sifatida;
  * GitHub Pages'da brauzer ichida (Pyodide).
"""
import hashlib, hmac, json, pathlib, re, secrets, sqlite3, threading
from datetime import datetime, timedelta, timezone, date

TOSHKENT = timezone(timedelta(hours=5))
DAVOM = 2            # bitta mashg'ulot, soat
BEKOR_SOAT = 12      # o'quvchi mustaqil bekor qila oladigan eng kam vaqt
URINISH, BLOK_DAQIQA, SEANS_SOAT = 5, 15, 8
ROLLAR = ("oquvchi", "instruktor", "administrator", "kassir", "direktor")


class Xato(Exception):
    def __init__(self, kod, matn):
        super().__init__(matn)
        self.kod, self.matn = kod, matn


def hozir():
    return datetime.now(TOSHKENT).replace(tzinfo=None, microsecond=0)


def yoz(v):  # bazadagi yagona vaqt shakli: 2026-12-21 08:00
    return v.strftime("%Y-%m-%d %H:%M")


def oqi(s):
    try:
        return datetime.strptime(str(s), "%Y-%m-%d %H:%M")
    except ValueError:
        raise Xato(400, "Vaqt noto'g'ri yozilgan") from None


def kun(s, nom="Sana"):
    try:
        return date.fromisoformat(str(s))
    except ValueError:
        raise Xato(400, f"{nom} noto'g'ri yozilgan") from None


def butun(v, nom):
    if isinstance(v, bool):
        raise Xato(400, f"{nom} noto'g'ri")
    try:
        return int(str(v))
    except (TypeError, ValueError):
        raise Xato(400, f"{nom} noto'g'ri") from None


def parol_xeshla(parol):
    tuz = secrets.token_bytes(16)
    return "scrypt$%s$%s" % (tuz.hex(), hashlib.scrypt(parol.encode(), salt=tuz, n=2**14, r=8, p=1).hex())


def parol_togri(parol, xesh):
    _, tuz, kutilgan = xesh.split("$")
    topilgan = hashlib.scrypt(parol.encode(), salt=bytes.fromhex(tuz), n=2**14, r=8, p=1).hex()
    return hmac.compare_digest(topilgan, kutilgan)


def parol_tekshir(p):
    p = str(p or "")
    if len(p) < 8 or len(p) > 128:
        raise Xato(400, "Parol kamida 8 belgidan iborat bo'lsin")
    return p


class Tizim:
    """So'rovlarni qabul qiladi: sorov(metod, yo'l, parametrlar, tana, kalit) -> (kod, javob)."""

    def __init__(self, baza=":memory:", soat=hozir, namuna=True):
        self.soat, self._qulf = soat, threading.RLock()
        yangi = baza == ":memory:" or not pathlib.Path(baza).exists() or pathlib.Path(baza).stat().st_size == 0
        self.db = sqlite3.connect(baza, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")
        if yangi:
            self.db.executescript(pathlib.Path(__file__).with_name("sxema.sql").read_text(encoding="utf-8"))
            if namuna:
                from .namuna import toldir
                toldir(self)
            self.db.commit()

    # ---------- yordamchilar ----------
    def q(self, sql, *p):
        return [dict(r) for r in self.db.execute(sql, p)]

    def bir(self, sql, *p):
        r = self.db.execute(sql, p).fetchone()
        return dict(r) if r else None

    def x(self, sql, *p):
        return self.db.execute(sql, p).lastrowid

    def audit(self, f, amal, obyekt):
        self.x("INSERT INTO audit_jurnali(foydalanuvchi_id,amal,obyekt,vaqt) VALUES(?,?,?,?)", f, amal, obyekt,
               self.soat().strftime("%Y-%m-%d %H:%M:%S"))

    def xabar(self, f, matn, vaqt=None, mashgulot=None):
        self.x("INSERT INTO xabarnoma(foydalanuvchi_id,mashgulot_id,matn,yuborish_vaqti) VALUES(?,?,?,?)",
               f, mashgulot, matn, yoz(vaqt or self.soat()))

    # ---------- marshrutlar ----------
    YOLLAR = [  # metod, yo'l, funksiya, ruxsat etilgan rollar (None = kirmagan ham)
        ("GET", r"/holat", "holat", None),
        ("POST", r"/auth/login", "kirish", None),
        ("POST", r"/auth/logout", "chiqish", ROLLAR),
        ("POST", r"/auth/parol", "parol", ROLLAR),
        ("GET", r"/men", "men", ROLLAR),
        ("GET", r"/xabarlar", "xabarlar", ROLLAR),
        ("POST", r"/xabarlar/oqildi", "xabar_oqildi", ROLLAR),
        ("GET", r"/slotlar", "slotlar", ("oquvchi", "administrator")),
        ("GET", r"/mashgulotlar", "mashgulotlar", ("oquvchi", "instruktor", "administrator", "direktor")),
        ("POST", r"/mashgulotlar", "yozilish", ("oquvchi", "administrator")),
        ("DELETE", r"/mashgulotlar/(\d+)", "bekor", ("oquvchi", "administrator")),
        ("PATCH", r"/mashgulotlar/(\d+)/natija", "natija", ("instruktor",)),
        ("POST", r"/kutish", "kutish", ("oquvchi",)),
        ("GET", r"/oquvchilar", "oquvchilar", ("administrator", "kassir", "direktor")),
        ("POST", r"/oquvchilar", "oquvchi_qoshish", ("administrator",)),
        ("GET", r"/guruhlar", "guruhlar", ("administrator", "direktor")),
        ("GET", r"/instruktorlar", "instruktorlar", ("administrator", "direktor")),
        ("GET", r"/ish-vaqti", "ish_vaqti", ("instruktor",)),
        ("PUT", r"/ish-vaqti", "ish_vaqti_saqlash", ("instruktor",)),
        ("GET", r"/avtomobillar", "avtomobillar", ("administrator", "direktor")),
        ("POST", r"/avtomobillar", "avtomobil_qoshish", ("administrator",)),
        ("PATCH", r"/avtomobillar/(\d+)", "avtomobil_holati", ("administrator",)),
        ("GET", r"/tolovlar", "tolovlar", ("oquvchi", "kassir", "direktor")),
        ("POST", r"/tolovlar", "tolov_qabul", ("kassir",)),
        ("GET", r"/hisobotlar/oylik", "oylik", ("direktor",)),
        ("GET", r"/audit", "audit_royxati", ("direktor",)),
    ]

    def sorov(self, metod, yol, param=None, tana=None, kalit=None):
        with self._qulf:
            try:
                mos = [(re.fullmatch(y, yol), m, f, r) for m, y, f, r in self.YOLLAR]
                mos = [t for t in mos if t[0]]
                if not mos:
                    raise Xato(404, "Bunday manzil yo'q")
                mos = [t for t in mos if t[1] == metod]
                if not mos:
                    raise Xato(405, "Bu metodga ruxsat yo'q")
                m, _, nom, rollar = mos[0]
                if tana is not None and not isinstance(tana, dict):
                    raise Xato(400, "So'rov tanasi noto'g'ri")
                f = None
                if rollar is not None:
                    f = self._kim(kalit)
                    if f["rol"] not in rollar:
                        raise Xato(403, "Bu amalga ruxsatingiz yo'q")
                s = {"f": f, "p": param or {}, "t": tana or {}, "kalit": kalit}
                javob = getattr(self, "_" + nom)(s, *m.groups())
                self.db.commit()
                return (201 if metod == "POST" and nom in ("yozilish", "oquvchi_qoshish", "tolov_qabul",
                        "avtomobil_qoshish", "kutish") else 200), javob
            except Xato as e:
                # kirishdagi xato urinishlar saqlanishi kerak, qolgan xatolarda o'zgarishlar bekor qilinadi
                self.db.commit() if getattr(e, "saqla", False) else self.db.rollback()
                return e.kod, {"xato": e.matn}
            except sqlite3.IntegrityError as e:
                self.db.rollback()
                matn = str(e)
                for k, v in (("instruktor_band", "Instruktor bu vaqtda band"), ("avtomobil_band", "Avtomobil bu vaqtda band"),
                             ("oquvchi_band", "O'quvchining bu vaqtda boshqa mashg'uloti bor"), ("vaqt_band", "Bu vaqt band")):
                    if k in matn:
                        return 409, {"xato": v}
                if "telefon" in matn and "UNIQUE" in matn:
                    return 409, {"xato": "Bu telefon raqami ro'yxatda bor"}
                if "UNIQUE" in matn:
                    return 409, {"xato": "Bunday yozuv allaqachon bor"}
                return 400, {"xato": "Ma'lumot talabga mos emas"}

    def _kim(self, kalit):
        r = kalit and self.bir(
            "SELECT f.*, s.tugaydi FROM seans s JOIN foydalanuvchi f USING(foydalanuvchi_id) WHERE s.kalit_xesh=? AND f.faol=1",
            hashlib.sha256(str(kalit).encode()).hexdigest())
        if not r or r["tugaydi"] <= yoz(self.soat()):
            raise Xato(401, "Tizimga qaytadan kiring")
        i = r["foydalanuvchi_id"]
        r["oquvchi_id"] = (self.bir("SELECT oquvchi_id i FROM oquvchi WHERE foydalanuvchi_id=?", i) or {}).get("i")
        r["instruktor_id"] = (self.bir("SELECT instruktor_id i FROM instruktor WHERE foydalanuvchi_id=?", i) or {}).get("i")
        return r

    # ---------- kirish ----------
    def _holat(self, s):
        return {"tizim": "avtomaktab", "vaqt": yoz(self.soat())}

    def _kirish(self, s):
        login, parol = str(s["t"].get("login", "")).strip().lower(), str(s["t"].get("parol", ""))[:128]
        login = re.sub(r"[\s()-]", "", login)
        f = self.bir("SELECT * FROM foydalanuvchi WHERE (login=? OR telefon=?) AND faol=1", login, login)
        rad = Xato(401, "Login yoki parol noto'g'ri")
        if not f:
            parol_xeshla(parol)  # mavjud bo'lmagan login ham bir xil vaqt oladi
            raise rad
        if f["blok_gacha"] and f["blok_gacha"] > yoz(self.soat()):
            raise Xato(429, f"Hisob vaqtincha bloklangan. {f['blok_gacha'][11:]} dan keyin urinib ko'ring")
        if not parol_togri(parol, f["parol_xesh"]):
            n = f["xato_urinish"] + 1
            rad.saqla = True
            if n >= URINISH:
                gacha = yoz(self.soat() + timedelta(minutes=BLOK_DAQIQA))
                self.x("UPDATE foydalanuvchi SET xato_urinish=0, blok_gacha=? WHERE foydalanuvchi_id=?", gacha, f["foydalanuvchi_id"])
                self.audit(f["foydalanuvchi_id"], "hisob_bloklandi", "foydalanuvchi:%d" % f["foydalanuvchi_id"])
                rad = Xato(429, f"{URINISH} marta xato parol kiritildi. Hisob {BLOK_DAQIQA} daqiqaga bloklandi")
                rad.saqla = True
            else:
                self.x("UPDATE foydalanuvchi SET xato_urinish=? WHERE foydalanuvchi_id=?", n, f["foydalanuvchi_id"])
            raise rad
        self.x("UPDATE foydalanuvchi SET xato_urinish=0, blok_gacha=NULL WHERE foydalanuvchi_id=?", f["foydalanuvchi_id"])
        self.x("DELETE FROM seans WHERE tugaydi<=?", yoz(self.soat()))
        k = secrets.token_urlsafe(32)
        self.x("INSERT INTO seans VALUES(?,?,?)", hashlib.sha256(k.encode()).hexdigest(), f["foydalanuvchi_id"],
               yoz(self.soat() + timedelta(hours=SEANS_SOAT)))
        return {"kalit": k, "rol": f["rol"], "fio": f["fio"]}

    def _chiqish(self, s):
        self.x("DELETE FROM seans WHERE kalit_xesh=?", hashlib.sha256(s["kalit"].encode()).hexdigest())
        return {}

    def _parol(self, s):
        f = s["f"]
        if not parol_togri(str(s["t"].get("eski", "")), f["parol_xesh"]):
            raise Xato(400, "Amaldagi parol noto'g'ri")
        self.x("UPDATE foydalanuvchi SET parol_xesh=? WHERE foydalanuvchi_id=?", parol_xeshla(parol_tekshir(s["t"].get("yangi"))), f["foydalanuvchi_id"])
        self.x("DELETE FROM seans WHERE foydalanuvchi_id=? AND kalit_xesh<>?", f["foydalanuvchi_id"], hashlib.sha256(s["kalit"].encode()).hexdigest())
        self.audit(f["foydalanuvchi_id"], "parol_almashdi", "foydalanuvchi:%d" % f["foydalanuvchi_id"])
        return {}

    # ---------- o'quvchi holati ----------
    OQUVCHI = """SELECT o.oquvchi_id, f.foydalanuvchi_id, f.fio, f.telefon, f.login, o.tugilgan_sana, o.qabul_sana, g.nomi guruh,
        t.toifa_id, t.kod toifa, t.amaliy_soat reja, t.narx,
        (SELECT COALESCE(SUM(summa),0) FROM tolov WHERE oquvchi_id=o.oquvchi_id) tolangan,
        (SELECT COUNT(*)*2 FROM mashgulot WHERE oquvchi_id=o.oquvchi_id AND holat='otkazildi') otilgan,
        (SELECT COUNT(*)*2 FROM mashgulot WHERE oquvchi_id=o.oquvchi_id AND holat='rejalashtirilgan') rejada,
        (SELECT COUNT(*) FROM mashgulot WHERE oquvchi_id=o.oquvchi_id AND holat='kelmadi') kelmadi
        FROM oquvchi o JOIN foydalanuvchi f USING(foydalanuvchi_id) JOIN guruh g USING(guruh_id) JOIN toifa t USING(toifa_id)"""

    @staticmethod
    def _hisob(o):
        o["qoldiq"] = max(0, o["narx"] - o["tolangan"])
        o["yetadi"] = o["reja"] if o["narx"] == 0 else min(o["reja"], o["tolangan"] * o["reja"] // o["narx"])
        o["qolgan"] = o["reja"] - o["otilgan"] - o["rejada"]
        return o

    def oquvchi(self, i):
        o = self.bir(self.OQUVCHI + " WHERE o.oquvchi_id=?", i)
        if not o:
            raise Xato(404, "O'quvchi topilmadi")
        return self._hisob(o)

    def _men(self, s):
        f = s["f"]
        d = {k: f[k] for k in ("fio", "telefon", "login", "rol")}
        d["vaqt"] = yoz(self.soat())
        d["yangi_xabar"] = self.bir("SELECT COUNT(*) n FROM xabarnoma WHERE foydalanuvchi_id=? AND oqildi=0 AND yuborish_vaqti<=?",
                                    f["foydalanuvchi_id"], yoz(self.soat()))["n"]
        if f["rol"] == "oquvchi":
            d["oquvchi"] = self.oquvchi(f["oquvchi_id"])
        return d

    def _xabarlar(self, s):
        return self.q("SELECT xabarnoma_id, matn, yuborish_vaqti, oqildi FROM xabarnoma WHERE foydalanuvchi_id=? AND yuborish_vaqti<=? "
                      "ORDER BY yuborish_vaqti DESC, xabarnoma_id DESC LIMIT 50", s["f"]["foydalanuvchi_id"], yoz(self.soat()))

    def _xabar_oqildi(self, s):
        self.x("UPDATE xabarnoma SET oqildi=1 WHERE foydalanuvchi_id=? AND yuborish_vaqti<=?", s["f"]["foydalanuvchi_id"], yoz(self.soat()))
        return {}

    # ---------- jadval ----------
    def _kimga(self, s, manba):
        if s["f"]["rol"] == "oquvchi":
            return self.oquvchi(s["f"]["oquvchi_id"])  # o'quvchi faqat o'zi uchun
        return self.oquvchi(butun(manba.get("oquvchi_id"), "O'quvchi"))

    def bosh_vaqtlar(self, sana, toifa_id, oquvchi_id=None):
        """FT-03, FT-12: ish vaqti, band mashg'ulotlar va ta'mirdagi avtomobillarni hisobga oladi."""
        natija, hoz = [], self.soat()
        band = self.q("SELECT oquvchi_id, instruktor_id, avtomobil_id, boshlanish, tugash FROM mashgulot WHERE holat<>'bekor' AND substr(boshlanish,1,10)=?", sana.isoformat())
        mash = self.q("SELECT avtomobil_id, model, davlat_raqami, uzatma FROM avtomobil WHERE toifa_id=? AND holat='soz' ORDER BY avtomobil_id", toifa_id)
        for v in self.q("SELECT i.instruktor_id, f.fio, v.boshlanish, v.tugash FROM ish_vaqti v JOIN instruktor i USING(instruktor_id) "
                        "JOIN foydalanuvchi f USING(foydalanuvchi_id) JOIN instruktor_toifa it ON it.instruktor_id=i.instruktor_id "
                        "WHERE v.hafta_kuni=? AND it.toifa_id=? AND f.faol=1 ORDER BY f.fio", sana.isoweekday(), toifa_id):
            t = oqi(f"{sana} {v['boshlanish']}")
            oxir = oqi(f"{sana} {v['tugash']}")
            while t + timedelta(hours=DAVOM) <= oxir:
                b, e = yoz(t), yoz(t + timedelta(hours=DAVOM))
                kes = [m for m in band if m["boshlanish"] < e and m["tugash"] > b]
                if t > hoz and all(m["instruktor_id"] != v["instruktor_id"] and m["oquvchi_id"] != oquvchi_id for m in kes):
                    for a in sorted(mash, key=lambda a: sum(m["avtomobil_id"] == a["avtomobil_id"] for m in band)):  # kam band mashina birinchi
                        if all(m["avtomobil_id"] != a["avtomobil_id"] for m in kes):
                            natija.append({"boshlanish": b, "tugash": e, "instruktor_id": v["instruktor_id"], "instruktor": v["fio"], **a})
                            break
                t += timedelta(hours=DAVOM)
        return sorted(natija, key=lambda r: (r["boshlanish"], r["instruktor"]))

    def _slotlar(self, s):
        o = self._kimga(s, s["p"])
        return self.bosh_vaqtlar(kun(s["p"].get("sana")), o["toifa_id"], o["oquvchi_id"])

    def _yozilish(self, s):
        o, b = self._kimga(s, s["t"]), oqi(s["t"].get("boshlanish"))
        ins = butun(s["t"].get("instruktor_id"), "Instruktor")
        if b <= self.soat():
            raise Xato(400, "O'tib ketgan vaqtga yozilib bo'lmaydi")
        soat = o["otilgan"] + o["rejada"] + DAVOM
        if soat > o["reja"]:
            raise Xato(409, f"Kurs bo'yicha {o['reja']} soat to'ldi")
        if soat > o["yetadi"]:  # FT-11
            raise Xato(402, f"To'lov {o['yetadi']} soatga yetadi. Yozilish uchun qoldiqni to'lang: {o['qoldiq']:,} so'm".replace(",", " "))
        slot = [x for x in self.bosh_vaqtlar(b.date(), o["toifa_id"], o["oquvchi_id"]) if x["boshlanish"] == yoz(b) and x["instruktor_id"] == ins]
        if not slot:
            raise Xato(409, "Bu vaqt band bo'lib qoldi. Boshqa vaqt tanlang")
        sl = slot[0]
        i = self.x("INSERT INTO mashgulot(oquvchi_id,instruktor_id,avtomobil_id,boshlanish,tugash) VALUES(?,?,?,?,?)",
                   o["oquvchi_id"], ins, sl["avtomobil_id"], sl["boshlanish"], sl["tugash"])
        self.xabar(o["foydalanuvchi_id"], f"Mashg'ulotga yozildingiz: {sl['boshlanish']}, {sl['instruktor']}, {sl['model']}", mashgulot=i)
        for h in (24, 2):  # FT-07
            if b - timedelta(hours=h) > self.soat():
                self.xabar(o["foydalanuvchi_id"], f"Eslatma: mashg'ulotga {h} soat qoldi ({sl['boshlanish']}, {sl['instruktor']})", b - timedelta(hours=h), i)
        self.x("UPDATE kutish_royxati SET holat='yopildi' WHERE oquvchi_id=? AND ? BETWEEN sanadan AND sanagacha", o["oquvchi_id"], b.date().isoformat())
        self.audit(s["f"]["foydalanuvchi_id"], "mashgulot_yozildi", f"mashgulot:{i}")
        return {"mashgulot_id": i, **sl}

    JADVAL = """SELECT m.mashgulot_id, m.boshlanish, m.tugash, m.holat, m.baho, m.izoh, m.oquvchi_id, m.instruktor_id, fo.fio oquvchi,
        fo.telefon, fi.fio instruktor, a.model, a.davlat_raqami, fo.foydalanuvchi_id fid, t.toifa_id FROM mashgulot m
        JOIN oquvchi o USING(oquvchi_id) JOIN foydalanuvchi fo ON fo.foydalanuvchi_id=o.foydalanuvchi_id
        JOIN guruh g USING(guruh_id) JOIN toifa t ON t.toifa_id=g.toifa_id JOIN instruktor i ON i.instruktor_id=m.instruktor_id
        JOIN foydalanuvchi fi ON fi.foydalanuvchi_id=i.foydalanuvchi_id JOIN avtomobil a USING(avtomobil_id)"""

    def _mashgulotlar(self, s):
        shart, p = [], []
        if s["f"]["rol"] == "oquvchi":
            shart.append("m.oquvchi_id=?"); p.append(s["f"]["oquvchi_id"])
        if s["f"]["rol"] == "instruktor":
            shart.append("m.instruktor_id=?"); p.append(s["f"]["instruktor_id"])
        if s["p"].get("sana"):
            shart.append("substr(m.boshlanish,1,10)=?"); p.append(kun(s["p"]["sana"]).isoformat())
        r = self.q(self.JADVAL + (" WHERE " + " AND ".join(shart) if shart else "") + " ORDER BY m.boshlanish DESC LIMIT 300", *p)
        for m in r:
            m["bekor_mumkin"] = m["holat"] == "rejalashtirilgan" and self._bekor_mumkin(s["f"]["rol"], m)
            m["soat_qoldi"] = int((oqi(m["boshlanish"]) - self.soat()).total_seconds() // 3600)
            m["natija_mumkin"] = s["f"]["rol"] == "instruktor" and self._natija_mumkin(m)
            del m["fid"], m["toifa_id"]
            if s["f"]["rol"] == "oquvchi":
                del m["telefon"]
        return r

    def _bekor_mumkin(self, rol, m):
        qoldi = oqi(m["boshlanish"]) - self.soat()
        return qoldi > timedelta(0) and (rol == "administrator" or qoldi >= timedelta(hours=BEKOR_SOAT))

    def _natija_mumkin(self, m):
        """Natija mashg'ulot boshlangandan keyin kiritiladi va 24 soat ichida tuzatilishi mumkin."""
        b, e = oqi(m["boshlanish"]), oqi(m["tugash"])
        return m["holat"] != "bekor" and b <= self.soat() and (m["holat"] == "rejalashtirilgan" or self.soat() <= e + timedelta(hours=24))

    def _mashgulot(self, i):
        m = self.bir(self.JADVAL + " WHERE m.mashgulot_id=?", int(i))
        if not m:
            raise Xato(404, "Mashg'ulot topilmadi")
        return m

    def _bekor(self, s, i):
        m = self._mashgulot(i)
        if s["f"]["rol"] == "oquvchi" and m["oquvchi_id"] != s["f"]["oquvchi_id"]:
            raise Xato(404, "Mashg'ulot topilmadi")  # boshqaning yozuvi borligi ham bildirilmaydi
        if m["holat"] != "rejalashtirilgan":
            raise Xato(409, "Faqat rejadagi mashg'ulotni bekor qilish mumkin")
        if not self._bekor_mumkin(s["f"]["rol"], m):
            raise Xato(409, "Mashg'ulot boshlangan" if oqi(m["boshlanish"]) <= self.soat() else
                       f"Mashg'ulotga {BEKOR_SOAT} soatdan kam qoldi. Administratorga murojaat qiling")
        self.x("UPDATE mashgulot SET holat='bekor' WHERE mashgulot_id=?", m["mashgulot_id"])
        self.x("DELETE FROM xabarnoma WHERE mashgulot_id=? AND yuborish_vaqti>?", m["mashgulot_id"], yoz(self.soat()))
        self.xabar(m["fid"], f"Mashg'ulot bekor qilindi: {m['boshlanish']}", mashgulot=m["mashgulot_id"])
        self.audit(s["f"]["foydalanuvchi_id"], "mashgulot_bekor", f"mashgulot:{m['mashgulot_id']}")
        k = self.bir("SELECT k.kutish_id, o.foydalanuvchi_id FROM kutish_royxati k JOIN oquvchi o USING(oquvchi_id) JOIN guruh g USING(guruh_id) "
                     "WHERE k.holat='kutmoqda' AND ? BETWEEN k.sanadan AND k.sanagacha AND g.toifa_id=? AND k.oquvchi_id<>? ORDER BY k.kutish_id LIMIT 1",
                     m["boshlanish"][:10], m["toifa_id"], m["oquvchi_id"])
        if k:  # FT-14: navbatdagi o'quvchiga taklif
            self.x("UPDATE kutish_royxati SET holat='taklif' WHERE kutish_id=?", k["kutish_id"])
            self.xabar(k["foydalanuvchi_id"], f"Joy bo'shadi: {m['boshlanish']}, {m['instruktor']}. Yozilishga shoshiling")
        return {}

    def _natija(self, s, i):
        m, t = self._mashgulot(i), s["t"]
        if m["instruktor_id"] != s["f"]["instruktor_id"]:
            raise Xato(404, "Mashg'ulot topilmadi")
        if not self._natija_mumkin(m):
            raise Xato(409, "Natija mashg'ulot boshlangandan keyin kiritiladi va 24 soat ichida tuzatiladi")
        holat, baho, izoh = t.get("holat"), None, str(t.get("izoh") or "").strip()[:300] or None
        if holat not in ("otkazildi", "kelmadi"):
            raise Xato(400, "Holatni tanlang")
        if holat == "otkazildi":
            baho = butun(t.get("baho"), "Baho")
            if not 1 <= baho <= 5:
                raise Xato(400, "Baho 1 dan 5 gacha bo'ladi")
        self.x("UPDATE mashgulot SET holat=?, baho=?, izoh=? WHERE mashgulot_id=?", holat, baho, izoh, m["mashgulot_id"])
        self.xabar(m["fid"], f"Mashg'ulot natijasi ({m['boshlanish']}): " + (f"baho {baho}" if baho else "kelmadi"), mashgulot=m["mashgulot_id"])
        self.audit(s["f"]["foydalanuvchi_id"], "natija_kiritildi", f"mashgulot:{m['mashgulot_id']}")
        return {}

    def _kutish(self, s):
        a, b, bugun = kun(s["t"].get("sanadan")), kun(s["t"].get("sanagacha")), self.soat().date()
        if a < bugun or b < a:
            raise Xato(400, "Sanalar oralig'i noto'g'ri")
        if self.bir("SELECT 1 b FROM kutish_royxati WHERE oquvchi_id=? AND holat='kutmoqda' AND sanadan<=? AND sanagacha>=?",
                    s["f"]["oquvchi_id"], b.isoformat(), a.isoformat()):
            raise Xato(409, "Bu kunlar uchun kutish ro'yxatidasiz")
        self.x("INSERT INTO kutish_royxati(oquvchi_id,sanadan,sanagacha) VALUES(?,?,?)", s["f"]["oquvchi_id"], a.isoformat(), b.isoformat())
        return {}

    # ---------- administrator ----------
    def _oquvchilar(self, s):
        r = [self._hisob(o) for o in self.q(self.OQUVCHI + " ORDER BY f.fio")]
        if s["f"]["rol"] == "kassir":
            for o in r:
                del o["tugilgan_sana"]
        return r

    def _oquvchi_qoshish(self, s):
        t, bugun = s["t"], self.soat().date()
        fio = " ".join(str(t.get("fio", "")).split())
        tel = re.sub(r"[\s()-]", "", str(t.get("telefon", "")))
        if not 3 <= len(fio) <= 120:
            raise Xato(400, "F.I.Sh. kiriting")
        if not re.fullmatch(r"\+998\d{9}", tel, re.ASCII):
            raise Xato(400, "Telefon +998 va 9 ta raqamdan iborat bo'lsin")
        ts = kun(t.get("tugilgan_sana"), "Tug'ilgan sana")
        yosh = bugun.year - ts.year - ((bugun.month, bugun.day) < (ts.month, ts.day))
        if not 14 <= yosh <= 100:
            raise Xato(400, "Tug'ilgan sanani tekshiring")
        g = self.bir("SELECT guruh_id FROM guruh WHERE guruh_id=?", butun(t.get("guruh_id"), "Guruh"))
        if not g:
            raise Xato(400, "Guruh topilmadi")
        parol = secrets.token_urlsafe(8)
        f = self.x("INSERT INTO foydalanuvchi(login,parol_xesh,fio,telefon,rol) VALUES(?,?,?,?,'oquvchi')", tel, parol_xeshla(parol), fio, tel)
        i = self.x("INSERT INTO oquvchi(foydalanuvchi_id,guruh_id,tugilgan_sana,qabul_sana) VALUES(?,?,?,?)", f, g["guruh_id"], ts.isoformat(), bugun.isoformat())
        self.audit(s["f"]["foydalanuvchi_id"], "oquvchi_qoshildi", f"oquvchi:{i}")
        return {"oquvchi_id": i, "login": tel, "parol": parol}

    def _guruhlar(self, s):
        return self.q("SELECT g.*, t.kod toifa, t.narx, t.amaliy_soat, (SELECT COUNT(*) FROM oquvchi WHERE guruh_id=g.guruh_id) soni "
                      "FROM guruh g JOIN toifa t USING(toifa_id) ORDER BY g.nomi")

    def _instruktorlar(self, s):
        r = self.q("SELECT i.instruktor_id, f.fio, f.telefon, i.staj_yil, (SELECT group_concat(t.kod, ', ') FROM instruktor_toifa it "
                   "JOIN toifa t USING(toifa_id) WHERE it.instruktor_id=i.instruktor_id) toifalar FROM instruktor i JOIN foydalanuvchi f USING(foydalanuvchi_id) ORDER BY f.fio")
        for i in r:
            i["ish_vaqti"] = self.q("SELECT hafta_kuni, boshlanish, tugash FROM ish_vaqti WHERE instruktor_id=? ORDER BY hafta_kuni", i["instruktor_id"])
        return r

    def _ish_vaqti(self, s):
        return self.q("SELECT hafta_kuni, boshlanish, tugash FROM ish_vaqti WHERE instruktor_id=? ORDER BY hafta_kuni", s["f"]["instruktor_id"])

    def _ish_vaqti_saqlash(self, s):
        qat, i, korilgan = s["t"].get("kunlar"), s["f"]["instruktor_id"], set()
        if not isinstance(qat, list) or len(qat) > 7:
            raise Xato(400, "Ish vaqti noto'g'ri")
        self.x("DELETE FROM ish_vaqti WHERE instruktor_id=?", i)
        for k in qat:
            h = butun(k.get("hafta_kuni") if isinstance(k, dict) else None, "Hafta kuni")
            a, b = str(k.get("boshlanish")), str(k.get("tugash"))
            if not all(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", v) for v in (a, b)) or a >= b or not 1 <= h <= 7 or h in korilgan:
                raise Xato(400, "Ish vaqtini tekshiring: tugash boshlanishdan keyin bo'lsin")
            korilgan.add(h)
            self.x("INSERT INTO ish_vaqti(instruktor_id,hafta_kuni,boshlanish,tugash) VALUES(?,?,?,?)", i, h, a, b)
        self.audit(s["f"]["foydalanuvchi_id"], "ish_vaqti_ozgardi", f"instruktor:{i}")
        return {}

    def _avtomobillar(self, s):
        return self.q("SELECT a.*, t.kod toifa, (SELECT COUNT(*) FROM mashgulot m WHERE m.avtomobil_id=a.avtomobil_id AND m.holat='rejalashtirilgan' "
                      "AND m.boshlanish>?) rejada FROM avtomobil a JOIN toifa t USING(toifa_id) ORDER BY a.davlat_raqami", yoz(self.soat()))

    def _avtomobil_qoshish(self, s):
        t = s["t"]
        raqam, model = re.sub(r"\s", "", str(t.get("davlat_raqami", ""))).upper(), str(t.get("model", "")).strip()[:40]
        tf = self.bir("SELECT toifa_id FROM toifa WHERE kod=?", str(t.get("toifa", "")))
        if not re.fullmatch(r"[0-9A-Z]{6,10}", raqam) or not model or not tf or t.get("uzatma") not in ("mexanik", "avtomat"):
            raise Xato(400, "Davlat raqami, model, toifa va uzatmani to'g'ri kiriting")
        i = self.x("INSERT INTO avtomobil(davlat_raqami,model,toifa_id,uzatma) VALUES(?,?,?,?)", raqam, model, tf["toifa_id"], t["uzatma"])
        self.audit(s["f"]["foydalanuvchi_id"], "avtomobil_qoshildi", f"avtomobil:{i}")
        return {"avtomobil_id": i}

    def _avtomobil_holati(self, s, i):
        h = s["t"].get("holat")
        if h not in ("soz", "tamirda"):
            raise Xato(400, "Holat noto'g'ri")
        if not self.bir("SELECT 1 b FROM avtomobil WHERE avtomobil_id=?", int(i)):
            raise Xato(404, "Avtomobil topilmadi")
        self.x("UPDATE avtomobil SET holat=? WHERE avtomobil_id=?", h, int(i))
        self.audit(s["f"]["foydalanuvchi_id"], "avtomobil_" + h, f"avtomobil:{int(i)}")
        return {"rejada": self.bir("SELECT COUNT(*) n FROM mashgulot WHERE avtomobil_id=? AND holat='rejalashtirilgan' AND boshlanish>?",
                                   int(i), yoz(self.soat()))["n"]}

    # ---------- kassa ----------
    def _tolovlar(self, s):
        sql = ("SELECT p.tolov_id, p.summa, p.usul, p.vaqt, p.oquvchi_id, f.fio oquvchi, g.nomi guruh, k.fio kassir FROM tolov p JOIN oquvchi o USING(oquvchi_id) "
               "JOIN foydalanuvchi f ON f.foydalanuvchi_id=o.foydalanuvchi_id JOIN guruh g USING(guruh_id) JOIN foydalanuvchi k ON k.foydalanuvchi_id=p.kassir_id ")
        if s["f"]["rol"] == "oquvchi":
            return self.q(sql + "WHERE p.oquvchi_id=? ORDER BY p.vaqt DESC", s["f"]["oquvchi_id"])
        return self.q(sql + "ORDER BY p.vaqt DESC, p.tolov_id DESC LIMIT 200")

    def _tolov_qabul(self, s):
        o, summa = self.oquvchi(butun(s["t"].get("oquvchi_id"), "O'quvchi")), butun(s["t"].get("summa"), "Summa")
        if summa <= 0 or s["t"].get("usul") not in ("naqd", "karta", "otkazma"):
            raise Xato(400, "Summa va to'lov usulini kiriting")
        if summa > o["qoldiq"]:
            raise Xato(400, f"Summa qoldiqdan ({o['qoldiq']:,} so'm) katta".replace(",", " "))
        i = self.x("INSERT INTO tolov(oquvchi_id,kassir_id,summa,usul,vaqt) VALUES(?,?,?,?,?)", o["oquvchi_id"], s["f"]["foydalanuvchi_id"],
                   summa, s["t"]["usul"], yoz(self.soat()))
        self.xabar(o["foydalanuvchi_id"], f"To'lov qabul qilindi: {summa:,} so'm. Kvitansiya № {i}".replace(",", " "))
        self.audit(s["f"]["foydalanuvchi_id"], "tolov_qabul", f"tolov:{i}")
        return {"tolov_id": i, "oquvchi": o["fio"], "guruh": o["guruh"], "summa": summa, "usul": s["t"]["usul"], "vaqt": yoz(self.soat()),
                "kassir": s["f"]["fio"], "qoldiq": o["qoldiq"] - summa}

    # ---------- direktor ----------
    def _oylik(self, s):
        oy = str(s["p"].get("oy") or yoz(self.soat())[:7])
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", oy):
            raise Xato(400, "Oy noto'g'ri")
        h = {r["holat"]: r["n"] for r in self.q("SELECT holat, COUNT(*) n FROM mashgulot WHERE substr(boshlanish,1,7)=? GROUP BY holat", oy)}
        return {
            "oy": oy, "holatlar": {k: h.get(k, 0) for k in ("otkazildi", "kelmadi", "rejalashtirilgan", "bekor")},
            "soat": h.get("otkazildi", 0) * DAVOM,
            "tushum": self.bir("SELECT COALESCE(SUM(summa),0) s FROM tolov WHERE substr(vaqt,1,7)=?", oy)["s"],
            "yangi_oquvchi": self.bir("SELECT COUNT(*) n FROM oquvchi WHERE substr(qabul_sana,1,7)=?", oy)["n"],
            "instruktorlar": self.q("SELECT f.fio, COALESCE(SUM(m.holat='otkazildi')*2,0) soat, COALESCE(SUM(m.holat='kelmadi'),0) kelmadi, "
                "COALESCE(SUM(m.holat='rejalashtirilgan'),0) rejada, ROUND(AVG(m.baho),1) baho FROM instruktor i JOIN foydalanuvchi f USING(foydalanuvchi_id) "
                "LEFT JOIN mashgulot m ON m.instruktor_id=i.instruktor_id AND substr(m.boshlanish,1,7)=? GROUP BY i.instruktor_id ORDER BY soat DESC, f.fio", oy),
            "qarzdorlar": [{k: o[k] for k in ("fio", "guruh", "telefon", "tolangan", "qoldiq")} for o in
                           sorted((self._hisob(o) for o in self.q(self.OQUVCHI)), key=lambda o: -o["qoldiq"]) if o["qoldiq"]],
        }

    def _audit_royxati(self, s):
        return self.q("SELECT a.vaqt, a.amal, a.obyekt, f.fio, f.rol FROM audit_jurnali a LEFT JOIN foydalanuvchi f USING(foydalanuvchi_id) ORDER BY a.audit_id DESC LIMIT 200")


def json_sorov(tizim, matn):
    """Brauzer (Pyodide) uchun: JSON matn qabul qiladi va JSON matn qaytaradi."""
    s = json.loads(matn)
    kod, javob = tizim.sorov(s["metod"], s["yol"], s.get("param"), s.get("tana"), s.get("kalit"))
    return json.dumps({"kod": kod, "javob": javob}, ensure_ascii=False)
