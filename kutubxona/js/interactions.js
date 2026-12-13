// O'quv maqsadida yaratilgan (simulyatsiya) foydalanuvchi–kitob o'zaro ta'sirlari.
// Kollaborativ filtrlashni ishga tushirish va algoritmni baholash uchun ishlatiladi.
// Urug' (seed) qat'iy, shuning uchun har safar aynan bir xil ma'lumot hosil bo'ladi.
import { FACULTIES } from "./data.js";

export function rng(seed) {
  let s = seed >>> 0;
  return () => {                         // mulberry32
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @returns {Array<{user:string, faculty:string, items:Array<{id:number, rating:number}>}>}
 */
export function generateInteractions(books, { users = 150, seed = 2026 } = {}) {
  const r = rng(seed);
  const facs = Object.keys(FACULTIES);
  // Har bir kitobning "yashirin mashhurligi"
  const appeal = new Map(books.map(b => [b.id, 0.4 + r() * 1.2]));
  const out = [];
  for (let u = 0; u < users; u++) {
    const faculty = facs[u % facs.length];
    const pref = FACULTIES[faculty];
    // Har bir talabaning shaxsiy qiziqishi: bitta "sevimli" kategoriya
    const fav = pref[Math.floor(r() * pref.length)];
    const weights = books.map(b => {
      let w = appeal.get(b.id);
      if (b.cat === fav) w *= 6;
      else if (pref.includes(b.cat)) w *= 2.5;
      else w *= 0.35;
      return w;
    });
    const n = 6 + Math.floor(r() * 9);   // 6..14 ta kitob
    const chosen = new Set();
    while (chosen.size < n) {
      const total = weights.reduce((a, w, i) => a + (chosen.has(i) ? 0 : w), 0);
      let x = r() * total;
      for (let i = 0; i < books.length; i++) {
        if (chosen.has(i)) continue;
        x -= weights[i];
        if (x <= 0) { chosen.add(i); break; }
      }
    }
    const items = [...chosen].map(i => {
      const b = books[i];
      const base = b.cat === fav ? 4.4 : pref.includes(b.cat) ? 3.9 : 3.1;
      const rating = Math.max(1, Math.min(5, Math.round(base + (appeal.get(b.id) - 1) + (r() - 0.5) * 1.6)));
      return { id: b.id, rating };
    });
    out.push({ user: "sim-" + (u + 1), faculty, items });
  }
  return out;
}
