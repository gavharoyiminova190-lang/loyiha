// Kontent-jamoa modeli: 2 muallif + 1 muharrir, soatma-soat.
// Bu SIMULYATSIYA: natijalar haqiqiy jamoa o‘lchovi emas, model farazlaridan kelib chiqadi.
import { DAY } from './metrics.js';

export function rng(seed) { // mulberry32: bir xil seed, bir xil natija
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const tri = (r, lo, mode, hi) => { // uchburchak taqsimot
  const u = r(), f = (mode - lo) / (hi - lo);
  return u < f ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode));
};

export const FARAZ = {
  cards: 30, perDay: 1.5, hours: 8, writers: 2,
  write: [4, 8, 16], review: [3, 5, 10], // soat: eng kam, eng ehtimoliy, eng ko‘p
  switchLoss: 0.1,  // bir vaqtda olingan har bir qo‘shimcha karta uchun yo‘qotish
  maxParallel: 4,   // limit bo‘lmaganda bir kishi ko‘pi bilan nechta kartani birga yuritadi
};
export const SSENARIY = {
  A: { name: 'Limitsiz', wip: null, help: false },
  B: { name: 'WIP limiti', wip: { tayyor: 4, jarayon: 2, tekshiruv: 2 }, help: false },
  C: { name: 'WIP limiti + o‘zaro tekshiruv', wip: { tayyor: 4, jarayon: 2, tekshiruv: 3 }, help: true },
};

export function simulate(sc, seed = 1, opt = {}) {
  const o = { ...FARAZ, ...opt }, r = rng(seed);
  const lim = k => sc.wip?.[k] ?? Infinity;
  const cards = Array.from({ length: o.cards }, (_, i) => ({
    id: i + 1, arrive: Math.floor(i / o.perDay * o.hours),
    w: tri(r, ...o.write), v: tri(r, ...o.review), touch: 0, col: null, who: null, rev: null, history: [],
  }));
  const people = [
    ...Array.from({ length: o.writers }, (_, i) => ({ id: 'M' + (i + 1), role: 'w', turn: 0 })),
    { id: 'T1', role: 'e', turn: 0 },
  ];
  const count = k => cards.filter(c => c.col === k).length;
  let h = 0;
  const move = (c, k) => { c.col = k; c.history.push({ col: k, at: h / o.hours * DAY }); };
  const par = sc.wip ? 1 : o.maxParallel;
  const writing = p => cards.filter(c => c.col === 'jarayon' && c.who === p.id && c.w > 0);
  const reviewing = p => cards.filter(c => c.col === 'tekshiruv' && c.rev === p.id);

  for (; cards.some(c => c.col !== 'bajarildi'); h++) {
    if (h > 20000) throw new Error('simulyatsiya tugamadi');
    for (const c of cards) if (!c.col && c.arrive <= h) move(c, 'reja');
    // Tortish o‘ngdan chapga: avval tugatish, keyin boshlash.
    for (const c of cards) if (c.col === 'tekshiruv' && c.v <= 0) move(c, 'bajarildi');
    for (const c of cards) if (c.col === 'jarayon' && c.w <= 0 && count('tekshiruv') < lim('tekshiruv')) move(c, 'tekshiruv');
    for (const p of people) {
      if (p.role === 'e') {
        for (const c of cards) if (c.col === 'tekshiruv' && !c.rev && reviewing(p).length < par) c.rev = p.id;
      } else {
        let free = par - writing(p).length;
        while (free-- > 0 && !reviewing(p).length) {
          const c = cards.find(x => x.col === 'tayyor') ?? cards.find(x => x.col === 'reja');
          if (!c || count('jarayon') >= lim('jarayon')) break;
          if (c.col === 'reja') move(c, 'tayyor');
          c.who = p.id; move(c, 'jarayon');
        }
        // Limit yo‘l bermasa, muallif bo‘sh turmaydi: hamkasbining matnini tekshiradi.
        if (sc.help && !writing(p).length && !reviewing(p).length) {
          const c = cards.find(x => x.col === 'tekshiruv' && !x.rev && x.who !== p.id);
          if (c) c.rev = p.id;
        }
      }
    }
    for (const c of cards) if (c.col === 'reja' && count('tayyor') < lim('tayyor')) move(c, 'tayyor');
    for (const p of people) {
      const mine = [...writing(p), ...reviewing(p)];
      if (!mine.length) continue;
      const c = mine[p.turn++ % mine.length], eff = Math.max(0.1, 1 - o.switchLoss * (mine.length - 1));
      if (c.col === 'jarayon') c.w -= eff; else c.v -= eff;
      c.touch++;
    }
  }
  return { cards, end: cards.reduce((m, c) => Math.max(m, c.history.at(-1).at), 0) };
}
