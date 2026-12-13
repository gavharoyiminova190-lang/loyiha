// Gibrid tavsiya tizimi:
//   1) Kontentga asoslangan filtrlash — TF-IDF vektorlari va kosinus o'xshashlik;
//   2) Kitoblarga asoslangan kollaborativ filtrlash (item-based CF) — birga o'qilish;
//   3) Mashhurlik va fakultet profili (sovuq start muammosi uchun);
//   4) MMR — tavsiyalar xilma-xilligini oshirish.
import { tokenize } from "./text.js";
import { FACULTIES } from "./data.js";
import { rng } from "./interactions.js";

export const DEFAULT_WEIGHTS = { content: 0.35, cf: 0.50, pop: 0.10, faculty: 0.05, mmrLambda: 0.75 };

export class Recommender {
  constructor(books, categories, interactions) {
    this.categories = categories;
    this.setBooks(books);
    this.setInteractions(interactions);
  }

  // ---------- Kontent modeli (TF-IDF) ----------
  setBooks(books) {
    this.books = books;
    this.idx = new Map(books.map((b, i) => [b.id, i]));
    const N = books.length;
    const docs = books.map(b => {
      const toks = [
        ...tokenize(b.title), ...tokenize(b.title),
        ...tokenize(b.author).map(t => "a:" + t), ...tokenize(b.author).map(t => "a:" + t),
        ...b.tags.flatMap(t => tokenize(t)), ...b.tags.flatMap(t => tokenize(t)),
        "c:" + b.cat, "c:" + b.cat,
        ...tokenize(b.desc),
      ];
      const tf = new Map();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      return tf;
    });
    const df = new Map();
    for (const d of docs) for (const t of d.keys()) df.set(t, (df.get(t) || 0) + 1);
    this.vectors = docs.map(d => {
      const v = new Map();
      let norm = 0;
      for (const [t, f] of d) {
        const w = (1 + Math.log(f)) * (Math.log((1 + N) / (1 + df.get(t))) + 1); // sublinear tf · smooth idf
        v.set(t, w);
        norm += w * w;
      }
      norm = Math.sqrt(norm) || 1;
      for (const [t, w] of v) v.set(t, w / norm);
      return v;
    });
    this.simC = Array.from({ length: N }, () => new Float32Array(N));
    for (let i = 0; i < N; i++) {
      this.simC[i][i] = 1;
      for (let j = i + 1; j < N; j++) {
        const [a, b] = this.vectors[i].size < this.vectors[j].size
          ? [this.vectors[i], this.vectors[j]] : [this.vectors[j], this.vectors[i]];
        let s = 0;
        for (const [t, w] of a) { const w2 = b.get(t); if (w2) s += w * w2; }
        this.simC[i][j] = this.simC[j][i] = s;
      }
    }
    if (this.interactions) this.setInteractions(this.interactions);
  }

  // ---------- Kollaborativ model ----------
  setInteractions(interactions) {
    this.interactions = interactions;
    const N = this.books.length;
    const itemUsers = Array.from({ length: N }, () => new Set());
    const sum = new Float64Array(N), cnt = new Float64Array(N);
    let gSum = 0, gCnt = 0;
    const facCount = {};
    interactions.forEach((u, ui) => {
      for (const { id, rating } of u.items) {
        const i = this.idx.get(id);
        if (i == null) continue;
        itemUsers[i].add(ui);
        if (rating) { sum[i] += rating; cnt[i]++; gSum += rating; gCnt++; }
        if (u.faculty) {
          facCount[u.faculty] ??= new Float64Array(N);
          facCount[u.faculty][i]++;
        }
      }
    });
    this.itemUsers = itemUsers;
    this.simF = Array.from({ length: N }, () => new Float32Array(N));
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const A = itemUsers[i], B = itemUsers[j];
      if (!A.size || !B.size) continue;
      const [s, l] = A.size < B.size ? [A, B] : [B, A];
      let n = 0;
      for (const u of s) if (l.has(u)) n++;
      if (!n) continue;
      const v = (n / Math.sqrt(A.size * B.size)) * (n / (n + 3));   // kosinus × qisqartirish (shrinkage)
      this.simF[i][j] = this.simF[j][i] = v;
    }
    // Mashhurlik (0..1) va Bayes o'rtacha reytingi
    const maxPop = Math.max(1, ...itemUsers.map(s => s.size));
    this.pop = itemUsers.map(s => s.size / maxPop);
    this.popCount = itemUsers.map(s => s.size);
    const m = gCnt ? gSum / gCnt : 3.5, C = 5;
    this.ratingAvg = Array.from({ length: N }, (_, i) => (C * m + sum[i]) / (C + cnt[i]));
    this.ratingCnt = [...cnt];
    this.facultyPop = {};
    for (const [f, arr] of Object.entries(facCount)) {
      const mx = Math.max(1, ...arr);
      this.facultyPop[f] = [...arr].map(x => x / mx);
    }
  }

  popularity(id) { const i = this.idx.get(id); return i == null ? 0 : this.popCount[i]; }
  rating(id) { const i = this.idx.get(id); return i == null ? 0 : this.ratingAvg[i]; }
  ratingCount(id) { const i = this.idx.get(id); return i == null ? 0 : this.ratingCnt[i]; }
  contentSim(a, b) { return this.simC[this.idx.get(a)][this.idx.get(b)]; }
  cfSim(a, b) { return this.simF[this.idx.get(a)][this.idx.get(b)]; }

  /** O'xshash kitoblar (kitob sahifasi uchun). */
  similar(id, k = 6) {
    const i = this.idx.get(id);
    if (i == null) return [];
    const res = [];
    for (let j = 0; j < this.books.length; j++) {
      if (j === i) continue;
      const score = 0.65 * this.simC[i][j] + 0.35 * this.simF[i][j];
      if (score > 0) res.push({ id: this.books[j].id, score, content: this.simC[i][j], cf: this.simF[i][j] });
    }
    return res.sort((a, b) => b.score - a.score).slice(0, k);
  }

  /**
   * Shaxsiy tavsiyalar.
   * @param profile { items:[{id, weight}], faculty?, exclude?:Set }
   * @param opts { k, method: 'hybrid'|'content'|'cf'|'popular', weights, diversify }
   */
  recommend(profile, opts = {}) {
    const { k = 10, method = "hybrid", weights = DEFAULT_WEIGHTS, diversify = method === "hybrid" } = opts;
    const N = this.books.length;
    const hist = profile.items.map(x => ({ i: this.idx.get(x.id), w: x.weight })).filter(x => x.i != null);
    const exclude = new Set([...(profile.exclude || []), ...profile.items.map(x => x.id)]);
    const facPop = (profile.faculty && this.facultyPop[profile.faculty]) || null;
    const facCats = FACULTIES[profile.faculty] || [];
    const wSum = hist.reduce((a, x) => a + Math.abs(x.w), 0) || 1;

    const c = new Float64Array(N), f = new Float64Array(N);
    for (let j = 0; j < N; j++) {
      for (const { i, w } of hist) { c[j] += w * this.simC[i][j]; f[j] += w * this.simF[i][j]; }
      c[j] /= wSum; f[j] /= wSum;
    }
    const cand = [];
    for (let j = 0; j < N; j++) if (!exclude.has(this.books[j].id)) cand.push(j);
    const maxC = Math.max(1e-9, ...cand.map(j => c[j]));
    const maxF = Math.max(1e-9, ...cand.map(j => f[j]));
    const cold = hist.length === 0;

    const scored = cand.map(j => {
      const b = this.books[j];
      const fac = facPop ? facPop[j] : (facCats.includes(b.cat) ? 0.5 : 0);
      let s;
      if (method === "popular") s = this.pop[j] + 0.001 * this.ratingAvg[j];
      else if (method === "content") s = c[j];
      else if (method === "cf") s = f[j];
      else if (cold) s = 0.6 * this.pop[j] + 0.4 * fac + 0.02 * this.ratingAvg[j];
      else s = weights.content * (c[j] / maxC) + weights.cf * (f[j] / maxF) + weights.pop * this.pop[j] + weights.faculty * fac;
      return { j, id: b.id, score: s, c: c[j], f: f[j], fac };
    }).sort((a, b) => b.score - a.score);

    let picked;
    if (diversify && scored.length > k) {
      // MMR: relevantlik va xilma-xillik o'rtasidagi muvozanat
      const lam = weights.mmrLambda, pool = scored.slice(0, k * 4);
      const top = pool[0].score || 1;
      picked = [];
      while (picked.length < k && pool.length) {
        let best = 0, bestVal = -Infinity;
        pool.forEach((x, p) => {
          const red = picked.length ? Math.max(...picked.map(y => this.simC[x.j][y.j])) : 0;
          const val = lam * (x.score / top) - (1 - lam) * red;
          if (val > bestVal) { bestVal = val; best = p; }
        });
        picked.push(pool.splice(best, 1)[0]);
      }
    } else picked = scored.slice(0, k);

    return picked.map(x => ({ id: x.id, score: x.score, reasons: this.explain(x, hist, profile, cold) }));
  }

  /** Nima uchun tavsiya qilinganini tushuntirish. */
  explain(x, hist, profile, cold) {
    const reasons = [];
    const book = this.books[x.j];
    if (!cold) {
      let bc = null, bf = null;
      for (const h of hist) {
        if (h.w <= 0) continue;
        const sc = h.w * this.simC[h.i][x.j], sf = h.w * this.simF[h.i][x.j];
        if (!bc || sc > bc.v) bc = { v: sc, i: h.i };
        if (!bf || sf > bf.v) bf = { v: sf, i: h.i };
      }
      if (bc && bc.v > 0.08) {
        const src = this.books[bc.i];
        reasons.push(src.author === book.author
          ? { type: "author", text: `Siz o'qigan «${src.title}» muallifining asari` }
          : { type: "content", text: `«${src.title}» ga mazmunan o'xshash` });
      }
      if (bf && bf.v > 0.05 && (!bc || bf.i !== bc.i || reasons.length === 0))
        reasons.push({ type: "cf", text: `«${this.books[bf.i].title}» ni o'qiganlar buni ham o'qishgan` });
    }
    if (x.fac > 0.5 && profile.faculty) reasons.push({ type: "faculty", text: `${profile.faculty} talabalari orasida mashhur` });
    if (!reasons.length) reasons.push({ type: "pop", text: "Kutubxonada eng ko'p o'qilayotganlardan" });
    return reasons.slice(0, 2);
  }
}

/** Har bir talabadan bitta yuqori baholangan kitobni yashirib (leave-one-out) sifatni o'lchash. */
export function evaluate(books, categories, interactions, { k = 10, seed = 7 } = {}) {
  const r = rng(seed);
  const held = new Map();
  const train = interactions.map((u, ui) => {
    const good = u.items.filter(x => x.rating >= 4);
    if (u.items.length < 4 || !good.length) return u;
    const h = good[Math.floor(r() * good.length)];
    held.set(ui, h.id);
    return { ...u, items: u.items.filter(x => x.id !== h.id) };
  });
  const rec = new Recommender(books, categories, train);
  const methods = { popular: "Mashhurlik", content: "Kontent (TF-IDF)", cf: "Kollaborativ (item-CF)", hybrid: "Gibrid + MMR" };
  const out = [];
  for (const [m, name] of Object.entries(methods)) {
    let hits = 0, ndcg = 0, n = 0, divSum = 0;
    const covered = new Set();
    for (const [ui, target] of held) {
      const u = train[ui];
      const recs = rec.recommend(
        { items: u.items.map(x => ({ id: x.id, weight: (x.rating - 2.5) / 2.5 })), faculty: u.faculty },
        { k, method: m });
      const ids = recs.map(x => x.id);
      ids.forEach(id => covered.add(id));
      const pos = ids.indexOf(target);
      if (pos >= 0) { hits++; ndcg += 1 / Math.log2(pos + 2); }
      let d = 0, pairs = 0;
      for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) { d += 1 - rec.contentSim(ids[a], ids[b]); pairs++; }
      divSum += pairs ? d / pairs : 0;
      n++;
    }
    out.push({ method: m, name, hitRate: hits / n, ndcg: ndcg / n, coverage: covered.size / books.length, diversity: divSum / n, users: n });
  }
  return out;
}
