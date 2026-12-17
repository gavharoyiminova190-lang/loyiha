"""Ishga tushirish (avtomaktab papkasida): python -m unittest discover -s tests -v"""
import os, pathlib, sqlite3, sys, tempfile, time, unittest
from datetime import datetime, timedelta

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from yadro import Tizim
from yadro.namuna import PAROL
from yadro.xizmat import oqi, yoz

DUSHANBA = datetime(2026, 12, 21, 7, 0)


class Asos(unittest.TestCase):
    def setUp(self):
        self.vaqt = DUSHANBA
        self.t = Tizim(soat=lambda: self.vaqt)
        self.t.db.execute("DELETE FROM xabarnoma"); self.t.db.execute("DELETE FROM mashgulot"); self.t.db.commit()
        self.k = {}

    def tearDown(self):
        self.t.db.close()

    def s(self, kim, metod, yol, tana=None, **param):
        if kim and kim not in self.k:
            kod, j = self.t.sorov("POST", "/auth/login", None, {"login": kim, "parol": PAROL})
            self.assertEqual(kod, 200, j); self.k[kim] = j["kalit"]
        return self.t.sorov(metod, yol, param, tana, self.k.get(kim))

    def yozil(self, kim="oquvchi1", vaqt="2026-12-22 10:00", ins=1, **q):
        return self.s(kim, "POST", "/mashgulotlar", {"boshlanish": vaqt, "instruktor_id": ins, **q})


class Talablar(Asos):
    def test_tc01_oquvchi_qoshish(self):
        tana = {"fio": "Yangi O'quvchi", "telefon": "+998 91 111 22 33", "tugilgan_sana": "2005-01-01", "guruh_id": 1}
        kod, j = self.s("admin", "POST", "/oquvchilar", tana)
        self.assertEqual(kod, 201)
        self.assertEqual(self.t.sorov("POST", "/auth/login", None, {"login": "+998911112233", "parol": j["parol"]})[0], 200)
        self.assertEqual(self.s("admin", "POST", "/oquvchilar", tana)[0], 409)

    def test_tc02_telefon_notogri(self):
        for tel in ("12345", "+99891111223", "+9989111122334", "+99891abc2233"):
            self.assertEqual(self.s("admin", "POST", "/oquvchilar", {"fio": "Test", "telefon": tel, "tugilgan_sana": "2005-01-01", "guruh_id": 1})[0], 400)

    def test_tc03_yozilish(self):
        sl = self.s("oquvchi1", "GET", "/slotlar", sana="2026-12-22")[1]
        self.assertTrue(sl)
        self.assertEqual(self.yozil()[0], 201)
        self.assertEqual(len(self.s("oquvchi1", "GET", "/mashgulotlar")[1]), 1)
        yangi = self.s("oquvchi1", "GET", "/slotlar", sana="2026-12-22")[1]
        self.assertNotIn("2026-12-22 10:00", [x["boshlanish"] for x in yangi])  # o'zi band vaqt ham ko'rinmaydi
        boshqa = self.s("oquvchi2", "GET", "/slotlar", sana="2026-12-22")[1]
        self.assertIn(("2026-12-22 10:00", 3), [(x["boshlanish"], x["instruktor_id"]) for x in boshqa])

    def test_tc04_05_band(self):
        self.yozil()
        self.assertEqual(self.yozil("oquvchi2")[0], 409)
        db = self.t.db
        for ins, avto, oq, xato in ((1, 2, 2, "instruktor_band"), (3, 1, 2, "avtomobil_band"), (3, 2, 1, "oquvchi_band")):
            with self.assertRaisesRegex(sqlite3.IntegrityError, xato):
                db.execute("INSERT INTO mashgulot(oquvchi_id,instruktor_id,avtomobil_id,boshlanish,tugash) VALUES(?,?,?,?,?)",
                           (oq, ins, avto, "2026-12-22 11:00", "2026-12-22 13:00"))
            db.rollback()

    def test_tc06_bekor_vaqt_boshaydi(self):
        i = self.yozil()[1]["mashgulot_id"]
        self.assertEqual(self.s("oquvchi1", "DELETE", f"/mashgulotlar/{i}")[0], 200)
        self.assertEqual(self.yozil("oquvchi2")[0], 201)

    def test_tc07_12_soat(self):
        i = self.yozil()[1]["mashgulot_id"]
        self.vaqt = datetime(2026, 12, 21, 23, 0)  # 11 soat qoldi
        self.assertEqual(self.s("oquvchi1", "DELETE", f"/mashgulotlar/{i}")[0], 401)  # 8 soatlik seans tugagan
        self.k.clear()
        self.assertFalse(self.s("oquvchi1", "GET", "/mashgulotlar")[1][0]["bekor_mumkin"])
        self.assertEqual(self.s("oquvchi1", "DELETE", f"/mashgulotlar/{i}")[0], 409)
        self.assertEqual(self.s("admin", "DELETE", f"/mashgulotlar/{i}")[0], 200)

    def test_tc08_natija(self):
        i, y = self.yozil(vaqt="2026-12-21 10:00")[1]["mashgulot_id"], "/mashgulotlar/%d/natija"
        self.assertEqual(self.s("instruktor1", "PATCH", y % i, {"holat": "otkazildi", "baho": 5})[0], 409)  # hali boshlanmagan
        self.vaqt = datetime(2026, 12, 21, 12, 0)
        for b in (None, 0, 6, "a"):
            self.assertEqual(self.s("instruktor1", "PATCH", y % i, {"holat": "otkazildi", "baho": b})[0], 400)
        self.assertEqual(self.s("instruktor2", "PATCH", y % i, {"holat": "otkazildi", "baho": 5})[0], 404)
        self.assertEqual(self.s("instruktor1", "PATCH", y % i, {"holat": "otkazildi", "baho": 5, "izoh": "Yaxshi"})[0], 200)
        self.assertEqual(self.s("instruktor1", "PATCH", y % i, {"holat": "kelmadi"})[0], 200)  # 24 soat ichida tuzatish
        self.vaqt += timedelta(hours=25); self.k.clear()
        self.assertEqual(self.s("instruktor1", "PATCH", y % i, {"holat": "kelmadi"})[0], 409)

    def test_tc09_soat_hisobi(self):
        for v in ("2026-12-21 08:00", "2026-12-21 10:00"):
            i = self.yozil(vaqt=v)[1]["mashgulot_id"]
            self.t.db.execute("UPDATE mashgulot SET holat='otkazildi', baho=4 WHERE mashgulot_id=?", (i,))
        o = self.s("oquvchi1", "GET", "/men")[1]["oquvchi"]
        self.assertEqual((o["otilgan"], o["qolgan"]), (4, 16))

    def test_tc10_tolov(self):
        self.assertEqual(self.s("oquvchi1", "GET", "/men")[1]["oquvchi"]["qoldiq"], 1500000)
        tana = {"oquvchi_id": 1, "summa": 500000, "usul": "naqd"}
        kod, kv = self.s("kassir", "POST", "/tolovlar", tana)
        self.assertEqual((kod, kv["qoldiq"]), (201, 1000000))
        for s in (0, -5, 1000001, "x", 1.5, True):
            self.assertEqual(self.s("kassir", "POST", "/tolovlar", {**tana, "summa": s})[0], 400)

    def test_tc11_sql_ineksiya(self):
        self.assertEqual(self.t.sorov("POST", "/auth/login", None, {"login": "' OR '1'='1", "parol": "x"})[0], 401)

    def test_tc12_tezlik(self):
        self.t.db.executemany("INSERT INTO mashgulot(oquvchi_id,instruktor_id,avtomobil_id,boshlanish,tugash,holat) VALUES(?,1,1,?,?,'bekor')",
            [(1 + n % 10, yoz(DUSHANBA + timedelta(hours=n % 3000)), yoz(DUSHANBA + timedelta(hours=n % 3000 + 2))) for n in range(20000)])
        b = time.perf_counter(); self.assertEqual(self.s("oquvchi1", "GET", "/slotlar", sana="2026-12-22")[0], 200)
        self.assertLess(time.perf_counter() - b, 2)

    def test_tc13_tamirdagi_avtomobil(self):
        for i in (1, 2):
            self.assertEqual(self.s("admin", "PATCH", f"/avtomobillar/{i}", {"holat": "tamirda"})[0], 200)
        self.assertEqual(self.s("oquvchi1", "GET", "/slotlar", sana="2026-12-22")[1], [])

    def test_tc14_parol_xeshi(self):
        x = self.t.bir("SELECT parol_xesh x FROM foydalanuvchi WHERE login='oquvchi1'")["x"]
        self.assertTrue(x.startswith("scrypt$")); self.assertNotIn(PAROL, x)

    def test_tc15_tolov_cheklovi(self):
        kodlar = [self.yozil(vaqt=f"2026-12-{d} {h:02}:00")[0] for d in (21, 22) for h in (8, 10, 12, 14)]
        self.assertEqual(kodlar, [201] * 7 + [402])  # 4,5 mln so'm 15 soatga yetadi: 14 soat mumkin, 16 mumkin emas

    def test_tc17_rollar(self):
        for kim in ("oquvchi1", "instruktor1", "administrator", "direktor"):
            kim = "admin" if kim == "administrator" else kim
            self.assertEqual(self.s(kim, "POST", "/tolovlar", {"oquvchi_id": 1, "summa": 1, "usul": "naqd"})[0], 403)
        self.assertEqual(self.s("oquvchi1", "GET", "/oquvchilar")[0], 403)
        self.assertEqual(self.s("oquvchi1", "GET", "/hisobotlar/oylik")[0], 403)
        self.assertEqual(self.t.sorov("GET", "/men")[0], 401)

    def test_boshqaning_yozuvi(self):
        i = self.yozil()[1]["mashgulot_id"]
        self.assertEqual(self.s("oquvchi2", "DELETE", f"/mashgulotlar/{i}")[0], 404)
        self.assertEqual(self.s("oquvchi2", "GET", "/mashgulotlar")[1], [])
        self.yozil("oquvchi2", "2026-12-22 12:00", oquvchi_id=1)  # oquvchi_id e'tiborga olinmaydi
        self.assertEqual(len(self.s("oquvchi2", "GET", "/mashgulotlar")[1]), 1)

    def test_tc18_eslatma(self):
        self.yozil(vaqt="2026-12-22 14:00")
        self.vaqt = datetime(2026, 12, 21, 13, 59)
        self.assertEqual(len(self.s("oquvchi1", "GET", "/xabarlar")[1]), 1)
        self.vaqt = datetime(2026, 12, 21, 14, 0)
        self.assertIn("24 soat qoldi", self.s("oquvchi1", "GET", "/xabarlar")[1][0]["matn"])

    def test_tc19_blok(self):
        kir = lambda p: self.t.sorov("POST", "/auth/login", None, {"login": "kassir", "parol": p})[0]
        self.assertEqual([kir("xato") for _ in range(5)], [401] * 4 + [429])
        self.assertEqual(kir(PAROL), 429)
        self.vaqt += timedelta(minutes=15)
        self.assertEqual(kir(PAROL), 200)
        self.assertEqual(self.s("direktor", "GET", "/audit")[1][0]["amal"], "hisob_bloklandi")

    def test_tc20_oylik_hisobot(self):
        h = self.s("direktor", "GET", "/hisobotlar/oylik", oy="2026-12")[1]
        self.assertEqual(h["tushum"], self.t.bir("SELECT SUM(summa) s FROM tolov WHERE vaqt LIKE '2026-12%'")["s"])
        self.assertEqual(sum(q["qoldiq"] for q in h["qarzdorlar"]), sum(self.t.oquvchi(i)["qoldiq"] for i in range(1, 11)))

    def test_tc21_zaxira(self):
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, "a.db"), os.path.join(d, "b.db")
            t = Tizim(a); z = sqlite3.connect(b); t.db.backup(z); z.close(); t.db.close()
            t2 = Tizim(b)
            self.assertEqual(t2.bir("SELECT COUNT(*) n FROM oquvchi")["n"], 10); t2.db.close()

    def test_kutish_royxati(self):
        i = self.yozil()[1]["mashgulot_id"]
        self.assertEqual(self.s("oquvchi2", "POST", "/kutish", {"sanadan": "2026-12-22", "sanagacha": "2026-12-23"})[0], 201)
        self.s("oquvchi1", "DELETE", f"/mashgulotlar/{i}")
        self.assertIn("Joy bo'shadi", self.s("oquvchi2", "GET", "/xabarlar")[1][0]["matn"])

    def test_ish_vaqti(self):
        self.assertEqual(self.s("instruktor1", "PUT", "/ish-vaqti", {"kunlar": [{"hafta_kuni": 2, "boshlanish": "18:00", "tugash": "08:00"}]})[0], 400)
        self.assertEqual(len(self.s("instruktor1", "GET", "/ish-vaqti")[1]), 4)  # xatoda eski jadval saqlanadi
        self.s("instruktor1", "PUT", "/ish-vaqti", {"kunlar": []})
        self.assertNotIn(1, [x["instruktor_id"] for x in self.s("oquvchi1", "GET", "/slotlar", sana="2026-12-22")[1]])

    def test_namuna_har_kuni_ishlaydi(self):
        for d in range(0, 400, 13):
            v = datetime(2026, 12, 1, 5) + timedelta(days=d, hours=d % 24)
            t = Tizim(soat=lambda: v)
            self.assertGreater(t.bir("SELECT COUNT(*) n FROM mashgulot WHERE holat='otkazildi'")["n"], 5)
            self.assertGreater(t.bir("SELECT COUNT(*) n FROM mashgulot WHERE holat='rejalashtirilgan'")["n"], 2)
            self.assertFalse(t.q("SELECT 1 FROM mashgulot WHERE holat='rejalashtirilgan' AND tugash<=?", yoz(v)))
            t.db.close()


if __name__ == "__main__":
    unittest.main()
