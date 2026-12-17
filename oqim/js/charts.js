// SVG diagrammalar. Ustunlar tartibli bosqich, shuning uchun bitta rangning pog‘onalari.
import { COLS } from './metrics.js';
export const RAMP = ['#cfe3e0', '#9ccac3', '#5ba99e', '#1f7f73', '#0e3b38'];
export const SC = ['#c9542f', '#3b6fd1', '#0d8f6f'];
const NS = 'http://www.w3.org/2000/svg', L = 36, R = 12, T = 10, B = 34;
const s = (t, a = {}, txt) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; return n; };
// Kenglik konteynerga teng: yozuvlar cho‘zilmaydi.
let W = 720;
export const setWidth = w => { W = Math.max(300, Math.round(w)); };
const tip = () => document.querySelector('#tip');
function show(e, txt) { const t = tip(); t.textContent = txt; t.classList.add('on'); const w = t.offsetWidth; t.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; t.style.top = Math.max(8, e.clientY - 20) + 'px'; }
const hide = () => tip().classList.remove('on');
const step = m => [1, 2, 5, 10, 20, 50, 100, 200, 500].find(k => m / k <= 6) ?? 1000;
function frame(H, xmax, ymax, label, xt) {
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ch-svg', role: 'img', 'aria-label': label });
  const x = v => L + v / (xmax || 1) * (W - L - R), y = v => H - B - v / (ymax || 1) * (H - T - B);
  for (let v = 0, k = step(ymax); v <= ymax; v += k) g.append(s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#d3e0de' }), s('text', { x: L - 7, y: y(v) + 4, 'text-anchor': 'end' }, v));
  for (let v = 0, k = step(xmax); v <= xmax; v += k) g.append(s('text', { x: x(v), y: H - B + 17, 'text-anchor': 'middle' }, v));
  g.append(s('text', { x: W - R, y: H - 3, 'text-anchor': 'end' }, xt));
  return { g, x, y };
}
export function cfdChart(rows) {
  const H = 300, n = rows.length - 1, tot = r => COLS.reduce((a, c) => a + r[c.id], 0), ymax = Math.max(1, ...rows.map(tot));
  const { g, x, y } = frame(H, n, ymax, 'Yig‘ma oqim diagrammasi. Qiymatlar pastdagi jadvalda.', 'kun');
  const base = rows.map(() => 0);
  for (let i = COLS.length - 1; i >= 0; i--) {
    const lo = [...base]; rows.forEach((r, j) => base[j] += r[COLS[i].id]);
    const up = rows.map((_, j) => `${x(j)},${y(base[j])}`), dn = rows.map((_, j) => `${x(j)},${y(lo[j])}`).reverse();
    g.append(s('polygon', { points: [...up, ...dn].join(' '), fill: RAMP[i], stroke: '#fff', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }));
  }
  const ln = s('line', { y1: T, y2: H - B, stroke: '#10302e', 'stroke-width': 1, opacity: 0 }); g.append(ln);
  g.addEventListener('pointermove', e => { const b = g.getBoundingClientRect(), j = Math.max(0, Math.min(n, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * n)));
    ln.setAttribute('x1', x(j)); ln.setAttribute('x2', x(j)); ln.setAttribute('opacity', .6); show(e, `${j}-kun\n` + COLS.map(c => `${c.name}: ${rows[j][c.id]}`).join('\n')); });
  g.addEventListener('pointerleave', () => { ln.setAttribute('opacity', 0); hide(); });
  return g;
}
export function dots(pts, p85) {
  const { g, x, y } = frame(260, Math.ceil(Math.max(...pts.map(p => p.x))), Math.max(1, Math.ceil(Math.max(...pts.map(p => p.y)) * 1.1)), 'Tugagan kartalarning cycle time qiymatlari', 'tugagan kuni');
  g.append(s('line', { x1: L, x2: W - R, y1: y(p85), y2: y(p85), stroke: '#10302e', 'stroke-dasharray': '6 5', 'stroke-width': 1.5 }));
  for (const p of pts) { const c = s('circle', { cx: x(p.x), cy: y(p.y), r: 6, fill: '#0d8f6f', stroke: '#fff', 'stroke-width': 2 });
    c.addEventListener('pointermove', e => show(e, `${p.name}\n${p.y.toFixed(1).replace('.', ',')} kun`)); c.addEventListener('pointerleave', hide); g.append(c); }
  return g;
}
export function bars(a) {
  const { g, x, y } = frame(260, a.length, Math.max(1, ...a), 'Kunlik tugagan kartalar soni', 'kun'), w = Math.min(24, x(1) - x(0) - 2);
  a.forEach((v, i) => { if (!v) return; const X = x(i + .5) - w / 2, h = y(0) - y(v), r = Math.min(4, w / 2);
    const b = s('path', { d: `M${X},${y(0)}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`, fill: '#0d8f6f' });
    b.addEventListener('pointermove', e => show(e, `${i + 1}-kun: ${v} ta karta`)); b.addEventListener('pointerleave', hide); g.append(b); });
  return g;
}
