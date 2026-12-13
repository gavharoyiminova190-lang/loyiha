// Qidiruv tizimi: maydonlarga vazn berilgan BM25 + xatoga chidamli (fuzzy) va prefiks moslik.
import { tokenize, normalize, levenshtein } from "./text.js";

const FIELD_WEIGHTS = { title: 3, author: 2.5, tags: 2, cat: 1.5, desc: 1 };
const K1 = 1.2, B = 0.75;

export class SearchIndex {
  /** @param {Array} books  @param {Object} categories */
  constructor(books, categories) {
    this.books = books;
    this.byId = new Map(books.map(b => [b.id, b]));
    this.docs = new Map();      // id -> Map(term -> vaznli tf)
    this.len = new Map();       // id -> vaznli uzunlik
    this.df = new Map();        // term -> nechta hujjatda bor
    for (const b of books) {
      const tf = new Map();
      let L = 0;
      const fields = {
        title: b.title, author: b.author, tags: b.tags.join(" "),
        cat: categories[b.cat]?.name ?? "", desc: b.desc,
      };
      for (const [f, text] of Object.entries(fields)) {
        for (const t of tokenize(text)) {
          tf.set(t, (tf.get(t) || 0) + FIELD_WEIGHTS[f]);
          L += FIELD_WEIGHTS[f];
        }
      }
      this.docs.set(b.id, tf);
      this.len.set(b.id, L);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
    }
    this.N = books.length;
    this.avgLen = [...this.len.values()].reduce((a, c) => a + c, 0) / Math.max(1, this.N);
    this.vocab = [...this.df.keys()];
  }

  idf(t) {
    const n = this.df.get(t) || 0;
    return Math.log(1 + (this.N - n + 0.5) / (n + 0.5));
  }

  /** So'rov tokenini lug'atdagi atamalarga kengaytiradi: aniq (1), prefiks (0.85), xato (0.7). */
  expand(qt) {
    if (this.df.has(qt)) return [[qt, 1]];
    const out = [];
    const maxD = qt.length <= 4 ? 1 : 2;
    for (const v of this.vocab) {
      if (qt.length >= 3 && v.startsWith(qt)) out.push([v, 0.85]);
      else if (qt.length >= 4) {
        const d = levenshtein(qt, v, maxD);
        if (d <= maxD) out.push([v, d === 1 ? 0.7 : 0.5]);
      }
    }
    return out;
  }

  /**
   * Qidiruv. Natija: [{book, score, matched:Set}] kamayish tartibida.
   * Bo'sh so'rovda barcha kitoblar qaytadi (score = 0).
   */
  search(query) {
    const qTokens = [...new Set(tokenize(query))];
    if (!qTokens.length) return this.books.map(book => ({ book, score: 0, matched: new Set() }));

    const scores = new Map();
    const matched = new Map();
    const hitCount = new Map();
    for (const qt of qTokens) {
      const seen = new Set();
      for (const [term, w] of this.expand(qt)) {
        const idf = this.idf(term);
        for (const [id, tf] of this.docs) {
          const f = tf.get(term);
          if (!f) continue;
          const norm = f * (K1 + 1) / (f + K1 * (1 - B + B * this.len.get(id) / this.avgLen));
          scores.set(id, (scores.get(id) || 0) + w * idf * norm);
          if (!matched.has(id)) matched.set(id, new Set());
          matched.get(id).add(term);
          seen.add(id);
        }
      }
      for (const id of seen) hitCount.set(id, (hitCount.get(id) || 0) + 1);
    }

    const nq = normalize(query).replace(/'/g, "").trim();
    const res = [];
    for (const [id, s] of scores) {
      const book = this.byId.get(id);
      let score = s;
      // Barcha so'rov so'zlari topilgan hujjatlarni ustun qo'yish
      score *= 0.5 + 0.5 * (hitCount.get(id) / qTokens.length);
      // Sarlavha yoki muallifda to'liq ibora uchrasa — bonus
      if (nq.length >= 3) {
        if (normalize(book.title).replace(/'/g, "").includes(nq)) score += 5;
        else if (normalize(book.author).replace(/'/g, "").includes(nq)) score += 3;
      }
      res.push({ book, score, matched: matched.get(id) });
    }
    return res.sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title));
  }

  /** Avtoto'ldirish takliflari: sarlavha va mualliflar ichidan. */
  suggest(query, limit = 6) {
    const nq = normalize(query).replace(/'/g, "").trim();
    if (nq.length < 2) return [];
    const out = [], seen = new Set();
    const push = (text, kind, id) => {
      const key = kind + text;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ text, kind, id });
    };
    for (const b of this.books) {
      const t = normalize(b.title).replace(/'/g, "");
      if (t.startsWith(nq) || t.includes(" " + nq)) push(b.title, "kitob", b.id);
    }
    for (const b of this.books) {
      const a = normalize(b.author).replace(/'/g, "");
      if (a.startsWith(nq) || a.includes(" " + nq)) push(b.author, "muallif");
    }
    if (out.length < limit) {
      for (const r of this.search(query).slice(0, limit)) if (r.score > 0) push(r.book.title, "kitob", r.book.id);
    }
    return out.slice(0, limit);
  }
}

/** Filtrlar va saralash. */
export function applyFilters(results, f, extra) {
  let r = results.filter(({ book: b }) =>
    (!f.cat || b.cat === f.cat) &&
    (!f.lang || b.lang === f.lang) &&
    (f.yearFrom == null || f.yearFrom === "" || b.year >= +f.yearFrom) &&
    (f.yearTo == null || f.yearTo === "" || b.year <= +f.yearTo) &&
    (!f.available || extra.available(b.id) > 0)
  );
  const by = {
    relevance: (a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title),
    newest: (a, b) => b.book.year - a.book.year,
    oldest: (a, b) => a.book.year - b.book.year,
    title: (a, b) => a.book.title.localeCompare(b.book.title),
    rating: (a, b) => extra.rating(b.book.id) - extra.rating(a.book.id),
    popular: (a, b) => extra.popularity(b.book.id) - extra.popularity(a.book.id),
  }[f.sort || "relevance"];
  return r.sort(by);
}
