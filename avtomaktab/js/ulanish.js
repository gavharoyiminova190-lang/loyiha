// Yadro bilan aloqa. Server ishlayotgan bo'lsa unga ulanadi,
// aks holda xuddi shu Python yadrosini brauzer ichida (Pyodide) ishga tushiradi.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const YADRO = ['xizmat.py', 'namuna.py', 'sxema.sql'];
const OMBOR = 'avtomaktab-baza-v1', BAZA = '/avtomaktab.db';
let py = null, json_sorov = null;
export let rejim = 'server';

const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ombor = { ol() { try { return localStorage.getItem(OMBOR); } catch { return null; } },
  qoy(v) { try { localStorage.setItem(OMBOR, v); } catch { /* saqlab bo'lmasa, ish shu oynada davom etadi */ } },
  ochir() { try { localStorage.removeItem(OMBOR); } catch { /* */ } } };

export async function ulan(holat) {
  try {
    const r = await fetch('api/holat');
    if (r.ok && (await r.json()).tizim === 'avtomaktab') return;
  } catch { /* server yo'q */ }
  rejim = 'brauzer';
  holat('Dastur yuklanmoqda. Birinchi marta 10–30 soniya olishi mumkin.');
  const { loadPyodide } = await import(PYODIDE + 'pyodide.mjs');
  py = await loadPyodide({ indexURL: PYODIDE });
  holat('Baza tayyorlanmoqda.');
  await py.loadPackage(['sqlite3', 'hashlib'], { messageCallback() {} });
  py.FS.mkdirTree('/ilova/yadro');
  py.FS.writeFile('/ilova/yadro/__init__.py', ''); // GitHub Pages "_" bilan boshlanadigan faylni bermaydi
  for (const f of YADRO) {
    const r = await fetch('yadro/' + f);
    if (!r.ok) throw new Error(f + ' yuklanmadi');
    py.FS.writeFile('/ilova/yadro/' + f, await r.text());
  }
  const eski = ombor.ol();
  if (eski) py.FS.writeFile(BAZA, u8(eski));
  const ochish = `
import sys
if '/ilova' not in sys.path: sys.path.insert(0, '/ilova')
from yadro.xizmat import Tizim, json_sorov as _js
_tizim = Tizim('${BAZA}')
lambda m: _js(_tizim, m)`;
  try { json_sorov = py.runPython(ochish); }
  catch (e) {
    if (!eski) throw e;
    ombor.ochir(); py.FS.unlink(BAZA); json_sorov = py.runPython(ochish);
  }
  saqla();
}
const saqla = () => ombor.qoy(b64(py.FS.readFile(BAZA)));

export function yangidan() { ombor.ochir(); location.reload(); }

export async function sorov(metod, yol, { param, tana, kalit } = {}) {
  if (rejim === 'server') {
    const q = param ? '?' + new URLSearchParams(param) : '';
    let r;
    try {
      r = await fetch('api' + yol + q, { method: metod, headers: { ...(kalit && { Authorization: 'Bearer ' + kalit }), ...(tana && { 'Content-Type': 'application/json' }) },
        body: tana ? JSON.stringify(tana) : undefined });
    } catch { return { kod: 0, javob: { xato: "Server javob bermayapti. Uning ishlab turganini tekshiring" } }; }
    return { kod: r.status, javob: await r.json() };
  }
  const j = JSON.parse(json_sorov(JSON.stringify({ metod, yol, param, tana, kalit })));
  if (metod !== 'GET') saqla();
  return j;
}
