"""Avtomaktab serveri. Qo'shimcha kutubxona kerak emas.

    python server.py                 -> http://127.0.0.1:8000
    python server.py --port 9000
    python server.py --yangidan      -> bazani o'chirib, namunaviy ma'lumot bilan qayta yaratadi
"""
import argparse, json, pathlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, urlsplit
from yadro import Tizim

ILDIZ = pathlib.Path(__file__).resolve().parent
FAYLLAR = {"/": ("index.html", "text/html"), "/index.html": ("index.html", "text/html"), "/css/uslub.css": ("css/uslub.css", "text/css"),
           "/js/ilova.js": ("js/ilova.js", "text/javascript"), "/js/ulanish.js": ("js/ulanish.js", "text/javascript")}
ENG_KATTA = 64 * 1024


class Ishlovchi(BaseHTTPRequestHandler):
    tizim = None
    server_version, sys_version = "Avtomaktab", ""

    def _yubor(self, kod, tana, tur):
        self.send_response(kod)
        for k, v in (("Content-Type", tur + "; charset=utf-8"), ("Content-Length", str(len(tana))), ("X-Content-Type-Options", "nosniff"),
                     ("X-Frame-Options", "DENY"), ("Referrer-Policy", "no-referrer"), ("Cache-Control", "no-store")):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(tana)

    def _ishla(self):
        u = urlsplit(self.path)
        if not u.path.startswith("/api/"):
            if self.command == "GET" and u.path in FAYLLAR:
                nom, tur = FAYLLAR[u.path]
                return self._yubor(200, (ILDIZ / nom).read_bytes(), tur)
            return self._yubor(404, b"Topilmadi", "text/plain")
        tana = None
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 <= n <= ENG_KATTA:
                self.close_connection = True
                return self._json(413, {"xato": "So'rov juda katta"})
            if n:
                tana = json.loads(self.rfile.read(n))
        except ValueError:
            return self._json(400, {"xato": "So'rov noto'g'ri"})
        kalit = (self.headers.get("Authorization") or "").removeprefix("Bearer ").strip()
        try:
            self._json(*self.tizim.sorov(self.command, u.path[4:], dict(parse_qsl(u.query)), tana, kalit))
        except Exception as e:  # kutilmagan xato: tafsiloti faqat server oynasida
            self.tizim.db.rollback()
            self.log_error("Kutilmagan xato: %r", e)
            self._json(500, {"xato": "Serverda xato yuz berdi"})

    def _json(self, kod, obj):
        self._yubor(kod, json.dumps(obj, ensure_ascii=False).encode(), "application/json")

    do_GET = do_POST = do_PATCH = do_PUT = do_DELETE = _ishla


if __name__ == "__main__":
    a = argparse.ArgumentParser(description="Avtomaktab serveri")
    a.add_argument("--port", type=int, default=8000)
    a.add_argument("--host", default="127.0.0.1")
    a.add_argument("--baza", default=str(ILDIZ / "avtomaktab.db"))
    a.add_argument("--yangidan", action="store_true", help="bazani o'chirib, qayta yaratish")
    a = a.parse_args()
    if a.yangidan:
        pathlib.Path(a.baza).unlink(missing_ok=True)
    Ishlovchi.tizim = Tizim(a.baza)
    print(f"Avtomaktab ishlayapti: http://{a.host}:{a.port}  (to'xtatish: Ctrl+C)")
    try:
        ThreadingHTTPServer((a.host, a.port), Ishlovchi).serve_forever()
    except KeyboardInterrupt:
        print("\nTo'xtatildi")
