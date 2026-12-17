// Kanban metrikalari. Sof funksiyalar: DOM'ga ham, xotiraga ham tegmaydi.
export const DAY = 86400000;
export const COLS = [
  { id: 'reja', name: 'Reja' },
  { id: 'tayyor', name: 'Tayyor' },
  { id: 'jarayon', name: 'Jarayonda' },
  { id: 'tekshiruv', name: 'Tekshiruv' },
  { id: 'bajarildi', name: 'Bajarildi' },
];
export const IDX = Object.fromEntries(COLS.map((c, i) => [c.id, i]));

// Karta t vaqtda qaysi ustunda edi? Hali yaratilmagan bo‘lsa null.
export function colAt(card, t) {
  let col = null;
  for (const h of card.history) { if (h.at <= t) col = h.col; else break; }
  return col;
}

// Ustunga (yoki undan keyingisiga) birinchi marta kirgan vaqt.
export function enteredAt(card, col) {
  const h = card.history.find(x => IDX[x.col] >= IDX[col]);
  return h ? h.at : null;
}

// Karta yakunlangan vaqt: hozir "Bajarildi"da turgan bo‘lsa, oxirgi kirgan payti.
export function doneAt(card) {
  const last = card.history.at(-1);
  return last && last.col === 'bajarildi' ? last.at : null;
}

const span = (card, col) => {
  const d = doneAt(card), s = enteredAt(card, col);
  return d === null || s === null ? null : (d - s) / DAY;
};
export const leadTime = c => span(c, 'tayyor');    // va'da berilgandan tugaguncha
export const cycleTime = c => span(c, 'jarayon');  // ish boshlangandan tugaguncha
export const totalTime = c => span(c, 'reja');     // g‘oya yozilgandan tugaguncha

export const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

// Eng yaqin o‘rin usuli: kartalarning kamida p foizi shu qiymatdan oshmaydi.
export function percentile(a, p) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.max(0, Math.ceil(p / 100 * s.length) - 1)];
}

// Boshlangan, lekin tugamagan kartalar.
export const wipAt = (cards, t) =>
  cards.filter(c => ['jarayon', 'tekshiruv'].includes(colAt(c, t))).length;

// [from, to] oralig‘idagi o‘rtacha WIP: kartalar ishda turgan umumiy vaqt / oraliq.
export function avgWip(cards, from, to) {
  let sum = 0;
  for (const c of cards) c.history.forEach((h, i) => {
    if (h.col !== 'jarayon' && h.col !== 'tekshiruv') return;
    const a = Math.max(from, h.at), b = Math.min(to, c.history[i + 1]?.at ?? to);
    if (b > a) sum += b - a;
  });
  return to > from ? sum / (to - from) : 0;
}

// Yig‘ma oqim diagrammasi: har kun oxirida har ustunda nechta karta bor.
export function cfd(cards, from, to) {
  const rows = [];
  for (let t = from; t <= to + 1; t += DAY) {
    const row = Object.fromEntries(COLS.map(c => [c.id, 0]));
    for (const c of cards) { const k = colAt(c, t); if (k) row[k]++; }
    rows.push({ t, ...row });
  }
  return rows;
}

// Har kuni nechta karta tugagan.
export function dailyThroughput(cards, from, to) {
  const n = Math.max(1, Math.ceil((to - from) / DAY));
  const out = Array(n).fill(0);
  for (const c of cards) {
    const d = doneAt(c);
    if (d === null || d < from || d > to) continue;
    out[Math.min(n - 1, Math.floor((d - from) / DAY))]++;
  }
  return out;
}

// Monte-Karlo bashorati: o‘tgan kunlardagi tezlikka qarab qolgan ish necha kunda tugaydi?
export function forecast(daily, remaining, rand = Math.random, runs = 2000) {
  if (!remaining) return { p50: 0, p85: 0 };
  if (!daily.some(x => x > 0)) return null;
  const res = [];
  for (let r = 0; r < runs; r++) {
    let left = remaining, d = 0;
    while (left > 0) { left -= daily[Math.floor(rand() * daily.length)]; d++; }
    res.push(d);
  }
  return { p50: percentile(res, 50), p85: percentile(res, 85) };
}

export function summary(cards, now) {
  const done = cards.filter(c => doneAt(c) !== null);
  const starts = cards.map(c => enteredAt(c, 'reja')).filter(x => x !== null);
  const from = starts.length ? Math.min(...starts) : now;
  const lead = done.map(leadTime), cyc = done.map(cycleTime);
  const days = Math.max((now - from) / DAY, 0);
  return {
    from, to: now, days, done: done.length, total: cards.length,
    wip: wipAt(cards, now), avgWip: avgWip(cards, from, now),
    leadMean: mean(lead), lead85: percentile(lead, 85),
    cycleMean: mean(cyc), cycle85: percentile(cyc, 85),
    perWeek: days > 0 ? done.length / Math.max(days, 1) * 7 : 0,
  };
}
