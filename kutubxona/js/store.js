// Foydalanuvchi holatini brauzer xotirasida (localStorage) saqlash.
// Eslatma: bu statik (serversiz) versiya; ishlab chiqarishda server + ma'lumotlar bazasi ishlatiladi.

const KEY = "arm-kutubxona.v1";
export const LOAN_DAYS = 14;
export const EXTEND_DAYS = 7;

const empty = () => ({
  user: null,            // {name, sid, faculty, course}
  favorites: [],         // [bookId]
  loans: [],             // [{id, from, due, returned, extended}]
  queue: [],             // [bookId]
  history: [],           // [{id, ts}]
  ratings: {},           // {bookId: 1..5}
  custom: [],            // admin qo'shgan kitoblar
  edits: {},             // {bookId: {...o'zgartirilgan maydonlar}}
  deleted: [],           // o'chirilgan seed kitoblar
  theme: null,
});

export class Store {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.listeners = new Set();
    this.s = empty();
    try {
      const raw = storage?.getItem(KEY);
      if (raw) this.s = { ...empty(), ...JSON.parse(raw) };
    } catch { /* xotira mavjud emas yoki buzilgan — bo'sh holatdan boshlaymiz */ }
  }
  save() {
    try { this.storage?.setItem(KEY, JSON.stringify(this.s)); } catch { /* jim */ }
    this.listeners.forEach(fn => fn());
  }
  onChange(fn) { this.listeners.add(fn); }
  reset() { const theme = this.s.theme; this.s = { ...empty(), theme }; this.save(); }

  // ----- Foydalanuvchi -----
  login(user) { this.s.user = user; this.save(); }
  logout() { this.s.user = null; this.save(); }

  // ----- Kitoblar ro'yxati (seed + admin o'zgarishlari) -----
  books(seed) {
    const del = new Set(this.s.deleted);
    return [
      ...seed.filter(b => !del.has(b.id)).map(b => ({ ...b, ...(this.s.edits[b.id] || {}) })),
      ...this.s.custom,
    ];
  }
  upsertBook(book, seedIds) {
    if (seedIds.has(book.id)) this.s.edits[book.id] = book;
    else {
      const i = this.s.custom.findIndex(b => b.id === book.id);
      if (i >= 0) this.s.custom[i] = book; else this.s.custom.push(book);
    }
    this.save();
  }
  deleteBook(id, seedIds) {
    if (seedIds.has(id)) this.s.deleted.push(id);
    else this.s.custom = this.s.custom.filter(b => b.id !== id);
    this.s.favorites = this.s.favorites.filter(x => x !== id);
    this.s.queue = this.s.queue.filter(x => x !== id);
    this.s.loans = this.s.loans.filter(l => l.id !== id || l.returned);
    this.save();
  }

  // ----- Sevimlilar, ko'rishlar, baholar -----
  isFav(id) { return this.s.favorites.includes(id); }
  toggleFav(id) {
    this.s.favorites = this.isFav(id) ? this.s.favorites.filter(x => x !== id) : [...this.s.favorites, id];
    this.save();
    return this.isFav(id);
  }
  view(id) {
    this.s.history = [{ id, ts: Date.now() }, ...this.s.history.filter(h => h.id !== id)].slice(0, 50);
    this.save();
  }
  rate(id, r) { if (r) this.s.ratings[id] = r; else delete this.s.ratings[id]; this.save(); }

  // ----- Ijara (bron) -----
  activeLoans() { return this.s.loans.filter(l => !l.returned); }
  hasLoan(id) { return this.activeLoans().some(l => l.id === id); }
  borrow(id, now = Date.now()) {
    if (this.hasLoan(id)) return false;
    this.s.loans.push({ id, from: now, due: now + LOAN_DAYS * 864e5, returned: null, extended: false });
    this.s.queue = this.s.queue.filter(x => x !== id);
    this.save();
    return true;
  }
  giveBack(id, now = Date.now()) {
    const l = this.activeLoans().find(l => l.id === id);
    if (!l) return false;
    l.returned = now;
    this.save();
    return true;
  }
  extend(id) {
    const l = this.activeLoans().find(l => l.id === id);
    if (!l || l.extended) return false;
    l.due += EXTEND_DAYS * 864e5;
    l.extended = true;
    this.save();
    return true;
  }
  inQueue(id) { return this.s.queue.includes(id); }
  toggleQueue(id) {
    this.s.queue = this.inQueue(id) ? this.s.queue.filter(x => x !== id) : [...this.s.queue, id];
    this.save();
  }

  /** Tavsiya tizimi uchun foydalanuvchi profili (har bir kitobga vazn). */
  profile() {
    const w = new Map();
    const put = (id, v) => { if (!w.has(id) || Math.abs(v) > Math.abs(w.get(id))) w.set(id, v); };
    this.s.history.forEach(h => put(h.id, 0.3));
    this.s.loans.forEach(l => put(l.id, 0.8));
    this.s.favorites.forEach(id => put(id, 1));
    for (const [id, r] of Object.entries(this.s.ratings)) put(+id, (r - 2.5) / 2.5);
    return {
      items: [...w].map(([id, weight]) => ({ id, weight })),
      faculty: this.s.user?.faculty,
    };
  }

  /** Joriy foydalanuvchini kollaborativ modelga qo'shish uchun. */
  asInteraction() {
    const ids = new Set([...this.s.loans.map(l => l.id), ...this.s.favorites, ...Object.keys(this.s.ratings).map(Number)]);
    return {
      user: "me", faculty: this.s.user?.faculty,
      items: [...ids].map(id => ({ id, rating: this.s.ratings[id] || 0 })),
    };
  }
}
