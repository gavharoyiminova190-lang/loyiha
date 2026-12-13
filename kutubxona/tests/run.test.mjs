// Avtomatik testlar: `node --test tests/` buyrug'i bilan ishga tushiriladi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEED_BOOKS, CATEGORIES, LANGS, FACULTIES } from "../js/data.js";
import { normalize, tokenize, stem, levenshtein, esc } from "../js/text.js";
import { SearchIndex, applyFilters } from "../js/search.js";
import { generateInteractions } from "../js/interactions.js";
import { Recommender, evaluate } from "../js/recommender.js";
import { Store, LOAN_DAYS, EXTEND_DAYS } from "../js/store.js";
import { validateBook } from "../js/validate.js";

const idx = new SearchIndex(SEED_BOOKS, CATEGORIES);
const SIM = generateInteractions(SEED_BOOKS);
const rec = new Recommender(SEED_BOOKS, CATEGORIES, SIM);
const titleOf = id => SEED_BOOKS.find(b => b.id === id).title;
const top = (q, n = 1) => idx.search(q).slice(0, n).map(r => r.book.title);
const memStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("katalog ma'lumotlari to'liq va to'g'ri", () => {
  const ids = new Set();
  for (const b of SEED_BOOKS) {
    assert.ok(!ids.has(b.id), "takroriy id"); ids.add(b.id);
    assert.ok(CATEGORIES[b.cat], `kategoriya: ${b.title}`);
    assert.ok(LANGS[b.lang], `til: ${b.title}`);
    assert.ok(Number.isInteger(b.year) && b.year > 0 && b.year <= 2026, `yil: ${b.title}`);
    assert.ok(b.desc.length >= 20 && b.tags.length >= 1 && b.copies >= 1);
  }
  for (const cats of Object.values(FACULTIES)) cats.forEach(c => assert.ok(CATEGORIES[c]));
});

test("normallashtirish: kirill → lotin va apostroflar", () => {
  assert.equal(normalize("Ўткан кунлар"), "o'tkan kunlar");
  assert.equal(normalize("Қодирий"), "qodiriy");
  assert.equal(normalize("Gʻafur Gʻulom"), "g'afur g'ulom");
  assert.equal(normalize("Géron"), "geron");
});

test("tokenlash, stop-so'zlar va o'zak", () => {
  assert.deepEqual(tokenize("Algoritmlar va ma'lumotlar"), ["algoritm", "malumot"]);
  assert.equal(stem("kitoblar"), "kitob");
  assert.equal(stem("tizimi"), "tizim");
  assert.equal(stem("python"), "python");
});

test("Levenshtein masofasi", () => {
  assert.equal(levenshtein("python", "pyhton"), 2);
  assert.equal(levenshtein("kitob", "kitob"), 0);
  assert.equal(levenshtein("abc", "abcdef", 1), 2);   // erta to'xtash
});

test("HTML ekranlash XSS dan himoya qiladi", () => {
  assert.equal(esc(`<img src=x onerror="a">`), "&lt;img src=x onerror=&quot;a&quot;&gt;");
});

test("qidiruv: aniq, kirill, qo'shimchali va xatoli so'rovlar", () => {
  assert.equal(top("o'tkan kunlar")[0], "O'tkan kunlar");
  assert.equal(top("Ўткан кунлар")[0], "O'tkan kunlar");
  assert.equal(top("otkan kunlar")[0], "O'tkan kunlar");
  assert.ok(top("algoritmlar", 2).includes("Introduction to Algorithms"));
  assert.ok(top("pyhton", 2).every(t => /Python/.test(t)), "xatoli so'rov");
  assert.equal(top("tavsiya tizimi")[0], "Recommender Systems Handbook");
  assert.equal(top("ma'lumotlar bazasi")[0], "Database System Concepts");
  assert.ok(top("Qodiriy", 2).every(t => ["O'tkan kunlar", "Mehrobdan chayon"].includes(t)));
});

test("qidiruv: bo'sh va topilmaydigan so'rov", () => {
  assert.equal(idx.search("").length, SEED_BOOKS.length);
  assert.equal(idx.search("zzzqqqxxx").length, 0);
});

test("avtoto'ldirish", () => {
  const s = idx.suggest("clea");
  assert.equal(s[0].text, "Clean Code");
  assert.deepEqual(idx.suggest("a"), []);
});

test("filtrlar va saralash", () => {
  const extra = { available: () => 1, rating: () => 0, popularity: () => 0 };
  const r = applyFilters(idx.search(""), { cat: "uzadab", yearFrom: 1900, yearTo: 1950, sort: "oldest" }, extra);
  assert.ok(r.length > 0);
  assert.ok(r.every(x => x.book.cat === "uzadab" && x.book.year >= 1900 && x.book.year <= 1950));
  for (let i = 1; i < r.length; i++) assert.ok(r[i - 1].book.year <= r[i].book.year);
  const none = applyFilters(idx.search(""), { available: true }, { ...extra, available: () => 0 });
  assert.equal(none.length, 0);
});

test("simulyatsiya ma'lumotlari deterministik", () => {
  assert.deepEqual(generateInteractions(SEED_BOOKS), SIM);
  assert.equal(SIM.length, 150);
});

test("o'xshash kitoblar mavzuga mos", () => {
  const sims = rec.similar(1, 5).map(x => SEED_BOOKS.find(b => b.id === x.id).cat);
  assert.ok(sims.filter(c => c === "uzadab").length >= 3);
  assert.ok(!rec.similar(1).some(x => x.id === 1), "o'zini tavsiya qilmasligi kerak");
});

test("tavsiya: o'qilganlar chiqarilmaydi, sabablar bor, natija soni to'g'ri", () => {
  const items = [{ id: 27, weight: 1 }, { id: 42, weight: 1 }];
  const r = rec.recommend({ items, faculty: "Kompyuter injiniringi" }, { k: 8 });
  assert.equal(r.length, 8);
  assert.ok(!r.some(x => x.id === 27 || x.id === 42));
  assert.ok(r.every(x => x.reasons.length > 0));
  assert.equal(new Set(r.map(x => x.id)).size, 8, "takrorlanmasligi kerak");
});

test("tavsiya: sovuq start fakultetga mos", () => {
  const r = rec.recommend({ items: [], faculty: "Filologiya" }, { k: 6 });
  const cats = r.map(x => SEED_BOOKS.find(b => b.id === x.id).cat);
  assert.ok(cats.filter(c => FACULTIES.Filologiya.includes(c)).length >= 4);
});

test("tavsiya: past baho o'xshash kitoblarni pasaytiradi", () => {
  const like = rec.recommend({ items: [{ id: 1, weight: 1 }] }, { k: 10, method: "content" }).map(x => x.id);
  const dislike = rec.recommend({ items: [{ id: 1, weight: -0.6 }] }, { k: 10, method: "content" }).map(x => x.id);
  assert.ok(like.includes(2));       // Mehrobdan chayon — o'sha muallif
  assert.ok(!dislike.includes(2));
});

test("baholash: gibrid model mashhurlik bazasidan yaxshiroq", () => {
  const res = Object.fromEntries(evaluate(SEED_BOOKS, CATEGORIES, SIM).map(r => [r.method, r]));
  assert.ok(res.hybrid.hitRate > res.popular.hitRate);
  assert.ok(res.hybrid.hitRate >= res.content.hitRate);
  assert.ok(res.hybrid.coverage > res.popular.coverage);
});

test("Store: band qilish, uzaytirish, qaytarish, navbat", () => {
  const s = new Store(memStorage());
  const now = Date.UTC(2026, 0, 1);
  assert.ok(s.borrow(5, now));
  assert.ok(!s.borrow(5, now), "ikki marta olib bo'lmaydi");
  assert.equal(s.activeLoans()[0].due, now + LOAN_DAYS * 864e5);
  assert.ok(s.extend(5));
  assert.ok(!s.extend(5), "faqat bir marta uzaytiriladi");
  assert.equal(s.activeLoans()[0].due, now + (LOAN_DAYS + EXTEND_DAYS) * 864e5);
  assert.ok(s.giveBack(5, now + 1000));
  assert.equal(s.activeLoans().length, 0);
  s.toggleQueue(9); assert.ok(s.inQueue(9));
  s.borrow(9); assert.ok(!s.inQueue(9), "olinganda navbatdan chiqadi");
});

test("Store: profil vaznlari va saqlanish", () => {
  const st = memStorage();
  const s = new Store(st);
  s.view(1); s.toggleFav(1); s.rate(3, 1); s.rate(4, 5);
  const p = Object.fromEntries(s.profile().items.map(x => [x.id, x.weight]));
  assert.equal(p[1], 1);
  assert.ok(p[3] < 0 && p[4] === 1);
  const s2 = new Store(st);
  assert.deepEqual(s2.s.favorites, [1], "brauzer xotirasidan tiklanadi");
  const broken = { getItem: () => "{buzuq json", setItem() {} };
  assert.doesNotThrow(() => new Store(broken));
});

test("Admin: kitob validatsiyasi", () => {
  const ok = validateBook({ title: "Test kitob", author: "Muallif", year: "2020", copies: "2", cat: "ai", lang: "uz", tags: "test kitob", desc: "Bu yigirma belgidan uzun tavsif." });
  assert.ok(ok.ok);
  assert.deepEqual(ok.book.tags, ["test", "kitob"]);
  const bad = validateBook({ title: "", author: "x", year: "3000", copies: "0", cat: "yoq", lang: "xx", tags: "", desc: "qisqa" });
  assert.deepEqual(Object.keys(bad.errors).sort(), ["author", "cat", "copies", "desc", "lang", "tags", "title", "year"]);
});

test("unumdorlik: 1000 ta kitobda qidiruv va tavsiya tez", () => {
  const big = Array.from({ length: 1000 }, (_, i) => ({ ...SEED_BOOKS[i % SEED_BOOKS.length], id: i + 1 }));
  let t = performance.now();
  const ix = new SearchIndex(big, CATEGORIES);
  ix.search("sun'iy intellekt");
  const searchMs = performance.now() - t;
  t = performance.now();
  const r = new Recommender(big, CATEGORIES, generateInteractions(big, { users: 200 }));
  r.recommend({ items: [{ id: 1, weight: 1 }] });
  const recMs = performance.now() - t;
  assert.ok(searchMs < 500, `qidiruv ${searchMs.toFixed(0)} ms`);
  assert.ok(recMs < 8000, `tavsiya modeli ${recMs.toFixed(0)} ms`);
});
