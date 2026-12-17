// Doska holati: kartalar, limitlar, saqlash, import tekshiruvi.
import { COLS, IDX, DAY, colAt } from './metrics.js';
import { simulate, SSENARIY } from './sim.js';
const KEY = 'oqim-doska-v1';
export const LIMITS = { tayyor: 4, jarayon: 2, tekshiruv: 2 };
export const TURLAR = ['Maqola', 'Rasm', 'Video', 'Vazifa'];

export const curCol = c => c.history.at(-1).col;
export const uid = () => Math.random().toString(36).slice(2, 9);

export function newCard(f, now = Date.now()) {
  const title = (f.title ?? '').trim();
  if (!title) throw new Error('Karta nomini yozing.');
  if (title.length > 120) throw new Error('Nom 120 belgidan oshmasin.');
  return {
    id: uid(), title, type: TURLAR.includes(f.type) ? f.type : 'Vazifa',
    owner: (f.owner ?? '').trim().slice(0, 40), note: (f.note ?? '').trim().slice(0, 500),
    blocked: '', history: [{ col: 'reja', at: now }],
  };
}

// Ko‘chirish mumkinmi? Limit to‘la bo‘lsa yoki karta to‘silgan bo‘lsa, sababini aytadi.
export function canMove(state, card, to) {
  const from = curCol(card);
  if (from === to) return { ok: true };
  if (card.blocked && IDX[to] > IDX[from]) return { ok: false, why: `Karta to‘silgan: ${card.blocked}` };
  const lim = state.limits[to];
  const n = state.cards.filter(c => curCol(c) === to).length;
  if (lim && n >= lim) return { ok: false, why: `“${COLS[IDX[to]].name}” ustuni to‘la (${n}/${lim}). Avval undagi ishni tugating.` };
  return { ok: true };
}
export function moveCard(state, id, to, now = Date.now()) {
  const card = state.cards.find(c => c.id === id);
  if (!card || !Object.hasOwn(IDX, to)) return { ok: false, why: 'Karta topilmadi.' };
  const r = canMove(state, card, to);
  if (r.ok && curCol(card) !== to) card.history.push({ col: to, at: Math.max(now, card.history.at(-1).at) });
  return r;
}

// Import qilingan JSON'ni tekshiradi. Yaroqsiz bo‘lsa xato beradi, doskaga tegmaydi.
export function parseBoard(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('Fayl JSON formatida emas.'); }
  if (!d || !Array.isArray(d.cards)) throw new Error('Faylda “cards” ro‘yxati yo‘q.');
  const ids = new Set();
  const cards = d.cards.map((c, i) => {
    const bad = m => { throw new Error(`${i + 1}-karta: ${m}`); };
    if (!c || typeof c.title !== 'string' || !c.title.trim()) bad('nomi yo‘q.');
    if (!Array.isArray(c.history) || !c.history.length) bad('tarixi yo‘q.');
    let prev = -Infinity;
    const history = c.history.map(h => {
      if (!h || !Object.hasOwn(IDX, h.col)) bad('noma’lum ustun.');
      if (!Number.isFinite(h.at) || h.at < prev) bad('vaqtlar tartibi noto‘g‘ri.');
      prev = h.at; return { col: h.col, at: h.at };
    });
    let id = typeof c.id === 'string' && /^[\w-]{1,40}$/.test(c.id) ? c.id : uid();
    if (ids.has(id)) id = uid();
    ids.add(id);
    const s = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
    return { id, title: c.title.trim().slice(0, 120), type: TURLAR.includes(c.type) ? c.type : 'Vazifa', owner: s(c.owner, 40), note: s(c.note, 500), blocked: s(c.blocked, 120), history };
  });
  const limits = {};
  for (const k of Object.keys(LIMITS)) {
    const v = d.limits?.[k];
    limits[k] = Number.isInteger(v) && v >= 0 && v <= 99 ? v : LIMITS[k];
  }
  return { cards, limits, demo: d.demo === true };
}

// Namuna: simulyatsiyaning B ssenariysi, 14-kun holati. Vaqtlar hozirgi paytga suriladi.
const MAVZU = ['Kanban nima?', 'WIP limitini tanlash', 'Lead time va cycle time', 'Scrum rollari', 'Sprintni rejalash', 'Kundalik uchrashuv', 'Retrospektiva savollari', 'Backlogni tartiblash', 'Foydalanuvchi hikoyasi', 'Bajarildi mezoni', 'Yig‘ma oqim diagrammasi', 'Litl qonuni', 'Risklar reyestri', 'Sifat nazorati', 'Git bilan jamoada ishlash', 'Kod tekshiruvi', 'Loyiha pasporti', 'SMART maqsad', 'PERT bilan baholash', 'Gant diagrammasi', 'Manfaatdorlar xaritasi', 'Velocity nima?', 'Burndown o‘qish', 'Scrumban', 'To‘siqlar bilan ishlash', 'Xizmat sinflari', 'Loyihani yopish', 'Himoya nutqi', 'Slayd tuzilishi', 'Xulosa yozish'];
export function demo(now = Date.now()) {
  const { cards } = simulate(SSENARIY.B, 7), t = 14.3 * DAY, shift = now - t;
  const nom = { M1: 'Muallif 1', M2: 'Muallif 2' };
  const out = cards.map((c, i) => ({
    id: 'n' + c.id, title: MAVZU[i], type: ['Maqola', 'Maqola', 'Rasm', 'Video'][i % 4],
    owner: colAt(c, t) && !['reja', 'tayyor'].includes(colAt(c, t)) ? nom[c.who] : '', note: '', blocked: '',
    history: c.history.filter(h => h.at <= t).map(h => ({ col: h.col, at: Math.round(h.at + shift) })),
  })).filter(c => c.history.length);
  return { cards: out, limits: { ...LIMITS }, demo: true };
}

export function load() {
  try { const s = localStorage.getItem(KEY); if (s) return parseBoard(s); } catch { /* xotira yopiq yoki buzilgan */ }
  return demo();
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
