"""Haqiqiy brauzerda sinov. Kerak: pip install playwright && playwright install chromium"""
import functools, http.server, pathlib, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/'

with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(); xato = []
    g.on('pageerror', lambda e: xato.append(str(e)))
    g.goto(URL + 'index.html')
    soni = lambda: [g.locator('.col').nth(i).locator('.k').count() for i in range(5)]
    ustun = lambda i: g.locator('.col').nth(i)
    oldin = soni()
    ustun(1).locator('.k').first.drag_to(ustun(2), target_position={'x': 80, 'y': 60})
    assert soni() == oldin and 'to‘la' in g.inner_text('#toast'), 'to‘lgan ustun kartani qabul qildi'
    ustun(3).locator('.k').first.drag_to(ustun(4), target_position={'x': 80, 'y': 60})
    assert soni()[4] == oldin[4] + 1, 'surish ishlamadi'
    g.click('text=Karta qo‘shish'); g.fill('[name=title]', '<img src=x onerror=alert(1)>'); g.click('dialog button.p')
    assert g.locator('.k img').count() == 0, 'HTML bajarildi'
    g.reload(); assert g.locator('.k .t', has_text='<img').count() == 1, 'saqlanmadi'
    m = b.new_page(viewport={'width': 390, 'height': 800})
    for s in ('index.html#doska', 'index.html#metrika', 'index.html#tajriba', 'qollanma.html'):
        m.goto(URL + s); m.reload(); m.wait_for_timeout(200)
        assert m.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0, s + ' yonga toshdi'
    assert not xato, xato
    b.close()
print('Brauzer sinovi o‘tdi')
