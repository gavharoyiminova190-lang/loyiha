// Matnni qayta ishlash: normallashtirish, kirill→lotin, tokenlash, o'zak ajratish, Levenshtein.

const CYR = {
  а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"j",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",
  н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"x",ц:"ts",ч:"ch",ш:"sh",щ:"sh",
  ъ:"'",ь:"",ы:"i",э:"e",ю:"yu",я:"ya",ў:"o'",қ:"q",ғ:"g'",ҳ:"h",
};

const STOP = new Set((
  "va bilan uchun bu u bir ham haqida yoki lekin ammo hamda kabi orqali bo'yicha esa " +
  "the a an of and to in for with on is by from at as its"
).split(" ").map(w => w.replace(/'/g, "")));

// Uzun qo'shimchalar avval tekshiriladi.
const UZ_SUFFIXES = ["larining", "laridan", "larini", "larning", "larga", "larda", "lardan",
  "lari", "lar", "ning", "dagi", "dan", "da", "ga", "ni"];

/** Matnni yagona ko'rinishga keltiradi: kichik harf, kirill→lotin, apostrof va diakritika. */
export function normalize(s) {
  let t = String(s ?? "").toLowerCase();
  t = t.replace(/[а-яёўқғҳ]/g, ch => CYR[ch] ?? ch);
  t = t.replace(/[ʻʼ‘’`´]/g, "'");
  t = t.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return t;
}

/** Yengil o'zak ajratish (o'zbekcha va inglizcha qo'shimchalar). */
export function stem(w) {
  if (w.length > 5) {
    for (const suf of UZ_SUFFIXES) {
      if (w.endsWith(suf) && w.length - suf.length >= 4) return w.slice(0, -suf.length);
    }
    // egalik qo'shimchasi: tizimi -> tizim, tarixi -> tarix
    if (/[^aeiou]i$/.test(w) && w.length >= 6) return w.slice(0, -1);
    if (w.endsWith("si") && w.length >= 6) return w.slice(0, -2);
  }
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) return w.slice(0, -1);
  return w;
}

/** Matnni tokenlarga ajratadi (stop-so'zlarsiz, o'zak holida). */
export function tokenize(s, { keepStop = false } = {}) {
  const out = [];
  for (const raw of normalize(s).replace(/'/g, "").split(/[^a-z0-9]+/)) {
    if (!raw) continue;
    if (!keepStop && STOP.has(raw)) continue;
    out.push(stem(raw));
  }
  return out;
}

/** Ikki so'z orasidagi Levenshtein masofasi; `max` dan oshsa erta to'xtaydi. */
export function levenshtein(a, b, max = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** HTML uchun xavfsiz matn. */
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
