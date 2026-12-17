// Uchala ssenariyni 500 xil seed bilan yuritadi va tajriba.json ga yozadi.
import { writeFileSync } from 'node:fs';
import * as M from '../js/metrics.js';
import { simulate, SSENARIY, FARAZ } from '../js/sim.js';
const N = 500;
export function one(sc, seed, opt) {
  const { cards, end } = simulate(sc, seed, opt);
  const lead = cards.map(M.leadTime), cyc = cards.map(M.cycleTime);
  return {
    total: M.mean(cards.map(M.totalTime)), lead: M.mean(lead), cycle: M.mean(cyc), cycle85: M.percentile(cyc, 85),
    wip: M.avgWip(cards, 0, end), days: end / M.DAY, perWeek: cards.length / (end / M.DAY) * 5,
    eff: M.mean(cards.map(c => c.touch / 8 / M.leadTime(c))) * 100,
  };
}
const run = opt => Object.fromEntries(Object.entries(SSENARIY).map(([k, sc]) => {
  const rs = Array.from({ length: N }, (_, i) => one(sc, i + 1, opt));
  return [k, Object.fromEntries(Object.keys(rs[0]).map(m => [m, +M.mean(rs.map(r => r[m])).toFixed(2)]))];
}));
const out = { eslatma: 'Simulyatsiya natijasi, haqiqiy jamoa o‘lchovi emas', N, faraz: FARAZ, asosiy: run({}), yoqotishsiz: run({ switchLoss: 0 }) };
writeFileSync(new URL('../tajriba.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.table(out.asosiy); console.table(out.yoqotishsiz);
