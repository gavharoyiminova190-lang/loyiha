// ARM Kutubxona — foydalanuvchi interfeysi.
import { SEED_BOOKS, CATEGORIES, LANGS, FACULTIES } from "./data.js";
import { SearchIndex, applyFilters } from "./search.js";
import { Recommender, DEFAULT_WEIGHTS, evaluate } from "./recommender.js";
import { generateInteractions } from "./interactions.js";
import { Store, LOAN_DAYS, EXTEND_DAYS } from "./store.js";
import { esc, tokenize } from "./text.js";
import { validateBook } from "./validate.js";

{
const store = new Store();
const SEED_IDS = new Set(SEED_BOOKS.map(b => b.id));
const SIM = generateInteractions(SEED_BOOKS);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const dlg = $("#bookDlg");
const PAGE_SIZE = 12;

let books = [], byId = new Map(), index, rec;
let weights = { ...DEFAULT_WEIGHTS };
let method = "hybrid";
let lastPage = "bosh";
let evalCache = null;
const q = { q: "", cat: "", lang: "", yearFrom: "", yearTo: "", available: false, sort: "relevance", page: 1 };

// ---------- Modellar ----------
function rebuildAll() {
  books = store.books(SEED_BOOKS);
  byId = new Map(books.map(b => [b.id, b]));
  index = new SearchIndex(books, CATEGORIES);
  rec = new Recommender(books, CATEGORIES, [...SIM, store.asInteraction()]);
  evalCache = null;
}
function refreshCF() { rec.setInteractions([...SIM, store.asInteraction()]); }

function busy(b) { return SEED_IDS.has(b.id) ? (b.id * 3) % (b.copies + 1) : 0; }   // boshqa o'quvchilardagi nusxalar (simulyatsiya)
function available(id) {
  const b = byId.get(id);
  if (!b) return 0;
  return Math.max(0, b.copies - busy(b) - (store.hasLoan(id) ? 1 : 0));
}
const extra = { available, rating: id => rec.rating(id), popularity: id => rec.popularity(id) };

// ---------- Yordamchilar ----------
const fmtDate = ts => { const d = new Date(ts); return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`; };
const daysLeft = ts => Math.ceil((ts - Date.now()) / 864e5);
const yearLabel = y => y < 1000 ? `taxm. ${y}-y.` : `${y}-y.`;
const catName = c => CATEGORIES[c]?.name ?? c;
const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
const stars = r => "★".repeat(Math.round(r)) + "☆".repeat(5 - Math.round(r));

function toast(msg, kind = "ok") {
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.textContent = msg;
  $("#toasts").append(el);
  setTimeout(() => el.remove(), 3200);
}

function coverStyle(b) {
  const h = CATEGORIES[b.cat]?.hue ?? 210;
  const v = (b.id * 37) % 24 - 12;
  return `background:linear-gradient(160deg,hsl(${h + v} 52% 36%),hsl(${h + v + 18} 48% 20%))`;
}
function coverHTML(b) {
  return `<div class="cover" style="${coverStyle(b)}" aria-hidden="true">
    <div class="cc">${esc(catName(b.cat))}</div>
    <div class="ct">${esc(b.title)}</div>
    <div class="ca">${esc(b.author)}</div></div>`;
}
function highlight(text, matched) {
  if (!matched || !matched.size) return esc(text);
  return String(text).split(/(\s+)/).map(w => {
    const t = tokenize(w, { keepStop: true })[0];
    return t && matched.has(t) ? `<mark>${esc(w)}</mark>` : esc(w);
  }).join("");
}
function availBadge(id) {
  const a = available(id);
  if (store.hasLoan(id)) return `<span class="badge warn">Sizda</span>`;
  return a > 0 ? `<span class="badge ok">Mavjud: ${a}</span>` : `<span class="badge bad">Band</span>`;
}
function cardHTML(b, { reason, matched } = {}) {
  const r = rec.rating(b.id);
  return `<article class="card">
    <a class="cover-link" href="#kitob-${b.id}" aria-label="${esc(b.title)} — batafsil">${coverHTML(b)}</a>
    <div class="body">
      <a class="title" href="#kitob-${b.id}" style="color:inherit;text-decoration:none">${highlight(b.title, matched)}</a>
      <div class="author">${highlight(b.author, matched)}</div>
      <div class="meta"><span class="stars" title="O'rtacha baho ${r.toFixed(1)}">${stars(r)}</span>${availBadge(b.id)}${store.isFav(b.id) ? '<span class="badge" title="Sevimli">♥</span>' : ""}</div>
      ${reason ? `<div class="reason">${esc(reason)}</div>` : ""}
    </div></article>`;
}
const userLabel = () => store.s.user ? store.s.user.name.split(" ")[0] : "Kirish";

function renderHeader(page) {
  $$("nav.main a").forEach(a => {
    if (a.getAttribute("href") === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const u = store.s.user;
  $("#userChip").innerHTML = u
    ? `<span class="avatar">${esc(initials(u.name))}</span><span>${esc(userLabel())}</span>`
    : `<span class="avatar">👤</span><span>Kirish</span>`;
}

// ---------- Avtoto'ldirish ----------
function attachSuggest(input, onPick) {
  const box = document.createElement("ul");
  box.className = "suggest"; box.id = input.id + "-list"; box.setAttribute("role", "listbox"); box.hidden = true;
  input.parentElement.append(box);
  input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", box.id); input.setAttribute("aria-expanded", "false");
  let items = [], sel = -1;
  const close = () => { box.hidden = true; input.setAttribute("aria-expanded", "false"); sel = -1; };
  const draw = () => {
    box.innerHTML = items.map((s, i) => `<li role="option" id="${box.id}-${i}" aria-selected="${i === sel}" data-i="${i}">
      <span>${esc(s.text)}</span><span class="kind">${s.kind}</span></li>`).join("");
    box.hidden = !items.length;
    input.setAttribute("aria-expanded", String(!!items.length));
    if (sel >= 0) input.setAttribute("aria-activedescendant", `${box.id}-${sel}`); else input.removeAttribute("aria-activedescendant");
  };
  input.addEventListener("input", () => { items = index.suggest(input.value); sel = -1; draw(); });
  input.addEventListener("keydown", e => {
    if (box.hidden) return;
    if (e.key === "ArrowDown") { sel = (sel + 1) % items.length; draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = (sel - 1 + items.length) % items.length; draw(); e.preventDefault(); }
    else if (e.key === "Escape") close();
    else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); onPick(items[sel]); close(); }
  });
  box.addEventListener("mousedown", e => {
    const li = e.target.closest("li"); if (!li) return;
    e.preventDefault(); onPick(items[+li.dataset.i]); close();
  });
  input.addEventListener("blur", () => setTimeout(close, 100));
}
function pickSuggestion(s, input) {
  if (s.kind === "kitob" && s.id) openBook(s.id);
  else { input.value = s.text; goSearch(s.text); }
}
function goSearch(text) {
  Object.assign(q, { q: text, page: 1 });
  if (location.hash === "#katalog") renderCatalogResults(); else location.hash = "katalog";
}

// ================= SAHIFALAR =================

function pageHome() {
  const pop = [...books].sort((a, b) => rec.popularity(b.id) - rec.popularity(a.id));
  const topRated = [...books].filter(b => rec.ratingCount(b.id) >= 5).sort((a, b) => rec.rating(b.id) - rec.rating(a.id)).slice(0, 10);
  const prof = store.profile();
  const recs = rec.recommend(prof, { k: 10, weights });
  const catCounts = Object.keys(CATEGORIES).map(c => [c, books.filter(b => b.cat === c).length]).filter(x => x[1]);
  const shelf = pop.slice(0, 16);
  app.innerHTML = `
  <section class="hero">
    <div class="wrap">
      <div>
        <h1>Kerakli kitobni toping — qolganini tizim tavsiya qiladi</h1>
        <p class="lead">${books.length} ta nomdagi kitob, ${books.reduce((a, b) => a + b.copies, 0)} ta nusxa. Lotin yoki kirill alifbosida yozing, xato bo'lsa ham tizim tushunadi.</p>
        <form class="searchbox" id="heroForm" role="search">
          <span class="ico" aria-hidden="true">🔍</span>
          <label class="sr" for="heroQ">Kitob, muallif yoki mavzu</label>
          <input id="heroQ" type="search" placeholder="Masalan: algoritmlar, Qodiriy, ўткан кунлар" autocomplete="off">
          <button class="btn primary" type="submit">Qidirish</button>
        </form>
        <div class="chips">${["sun'iy intellekt", "tarixiy roman", "python", "iqtisodiyot", "algoritmlar"].map(t => `<button class="chip" type="button" data-q="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      </div>
      <div class="hero-shelf" aria-label="Eng ko'p o'qilayotgan kitoblar javoni">
        ${shelf.map((b, i) => `<a class="spine" href="#kitob-${b.id}" title="${esc(b.title)}" style="${coverStyle(b)};height:${68 + ((b.id * 13) % 30)}%">${esc(b.title)}</a>`).join("")}
      </div>
    </div>
  </section>

  <section class="band">
    <div class="wrap">
      <div class="sec-head">
        <div><h2>${prof.items.length ? "Siz uchun tavsiyalar" : "Boshlash uchun tavsiyalar"}</h2>
        <p class="muted small" style="margin:0">${prof.items.length
          ? "O'qigan, baholagan va saqlagan kitoblaringiz asosida"
          : store.s.user ? "Kitoblarni ko'ring yoki baholang — tavsiyalar shaxsiylashadi" : "Kabinetga kiring va fakultetingizni tanlang — tavsiyalar aniqroq bo'ladi"}</p></div>
        <a class="btn" href="#tavsiyalar">Barchasi →</a>
      </div>
      <div class="row-scroll">${recs.map(r => cardHTML(byId.get(r.id), { reason: r.reasons[0]?.text })).join("")}</div>
    </div>
  </section>

  <section class="band alt">
    <div class="wrap">
      <div class="sec-head"><h2>Eng ko'p o'qilayotganlar</h2><a class="btn" href="#katalog" data-sort="popular">Katalogda ko'rish →</a></div>
      <div class="row-scroll">${pop.slice(0, 10).map(b => cardHTML(b)).join("")}</div>
    </div>
  </section>

  <section class="band">
    <div class="wrap">
      <div class="sec-head"><h2>Eng yuqori baholanganlar</h2></div>
      <div class="row-scroll">${topRated.map(b => cardHTML(b)).join("")}</div>
    </div>
  </section>

  <section class="band alt">
    <div class="wrap">
      <div class="sec-head"><h2>Kategoriyalar</h2></div>
      <div class="chips dark">${catCounts.map(([c, n]) => `<button class="chip" type="button" data-cat="${c}">${esc(catName(c))} · ${n}</button>`).join("")}</div>
    </div>
  </section>`;

  const input = $("#heroQ");
  attachSuggest(input, s => pickSuggestion(s, input));
  $("#heroForm").addEventListener("submit", e => { e.preventDefault(); goSearch(input.value.trim()); });
  $$(".chip[data-q]").forEach(c => c.addEventListener("click", () => goSearch(c.dataset.q)));
  $$(".chip[data-cat]").forEach(c => c.addEventListener("click", () => { Object.assign(q, { q: "", cat: c.dataset.cat, page: 1 }); location.hash = "katalog"; }));
  $("[data-sort=popular]").addEventListener("click", () => Object.assign(q, { q: "", sort: "popular", page: 1 }));
}

function pageCatalog() {
  const yearMax = new Date().getFullYear();
  app.innerHTML = `
  <div class="wrap catalog">
    <aside class="filters" aria-label="Filtrlar">
      <fieldset><legend>Kategoriya</legend>
        <select id="fCat"><option value="">Barchasi</option>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("")}</select>
      </fieldset>
      <fieldset><legend>Til</legend>
        <select id="fLang"><option value="">Barchasi</option>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
      </fieldset>
      <fieldset><legend>Nashr yili</legend>
        <div class="year-pair">
          <label class="f"><span>dan</span><input id="fFrom" type="number" inputmode="numeric" min="0" max="${yearMax}" placeholder="0"></label>
          <label class="f"><span>gacha</span><input id="fTo" type="number" inputmode="numeric" min="0" max="${yearMax}" placeholder="${yearMax}"></label>
        </div>
      </fieldset>
      <fieldset><legend>Holati</legend>
        <label class="check"><input id="fAvail" type="checkbox"> Faqat mavjud kitoblar</label>
      </fieldset>
      <button class="btn ghost" id="fReset" type="button">Filtrlarni tozalash</button>
    </aside>
    <div>
      <h1 style="font-size:34px">Katalog</h1>
      <form class="searchbox" id="catForm" role="search">
        <span class="ico" aria-hidden="true">🔍</span>
        <label class="sr" for="catQ">Kitob, muallif yoki mavzu</label>
        <input id="catQ" type="search" placeholder="Sarlavha, muallif, mavzu…" autocomplete="off">
        <button class="btn primary" type="submit">Qidirish</button>
      </form>
      <div class="results-head">
        <p id="resCount" class="muted" aria-live="polite" style="margin:0"></p>
        <label class="f" style="grid-template-columns:auto 200px;align-items:center"><span>Saralash</span>
          <select id="fSort">
            <option value="relevance">Moslik bo'yicha</option><option value="popular">Mashhurlik</option>
            <option value="rating">Baho</option><option value="newest">Avval yangilari</option>
            <option value="oldest">Avval eskilari</option><option value="title">Nomi (A–Z)</option>
          </select></label>
      </div>
      <div id="results"></div>
    </div>
  </div>`;
  const map = { fCat: "cat", fLang: "lang", fFrom: "yearFrom", fTo: "yearTo", fSort: "sort" };
  for (const [id, key] of Object.entries(map)) {
    const el = $("#" + id);
    el.value = q[key];
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { q[key] = el.value; q.page = 1; renderCatalogResults(); });
  }
  $("#fAvail").checked = q.available;
  $("#fAvail").addEventListener("change", e => { q.available = e.target.checked; q.page = 1; renderCatalogResults(); });
  $("#fReset").addEventListener("click", () => { Object.assign(q, { cat: "", lang: "", yearFrom: "", yearTo: "", available: false, sort: "relevance", page: 1 }); pageCatalog(); });
  const input = $("#catQ");
  input.value = q.q;
  let t;
  input.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { q.q = input.value.trim(); q.page = 1; renderCatalogResults(); }, 150); });
  $("#catForm").addEventListener("submit", e => { e.preventDefault(); q.q = input.value.trim(); q.page = 1; renderCatalogResults(); });
  attachSuggest(input, s => pickSuggestion(s, input));
  renderCatalogResults();
}

function renderCatalogResults() {
  const box = $("#results");
  if (!box) return;
  const t0 = performance.now();
  const all = applyFilters(index.search(q.q), q, extra);
  const ms = performance.now() - t0;
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  q.page = Math.min(q.page, pages);
  const slice = all.slice((q.page - 1) * PAGE_SIZE, q.page * PAGE_SIZE);
  $("#resCount").textContent = all.length
    ? `${all.length} ta natija${q.q ? ` «${q.q}» bo'yicha` : ""} · ${ms.toFixed(1)} ms`
    : "Natija topilmadi";
  if (!all.length) {
    const alt = rec.recommend(store.profile(), { k: 6, weights });
    box.innerHTML = `<div class="empty"><p><b>Hech narsa topilmadi.</b></p><p>So'rovni qisqartiring yoki filtrlarni tozalang. Balki bular qiziq bo'lar:</p></div>
      <div class="grid" style="margin-top:18px">${alt.map(r => cardHTML(byId.get(r.id), { reason: r.reasons[0]?.text })).join("")}</div>`;
    return;
  }
  box.innerHTML = `<div class="grid">${slice.map(r => cardHTML(r.book, { matched: r.matched })).join("")}</div>
    ${pages > 1 ? `<nav class="pager" aria-label="Sahifalar">${Array.from({ length: pages }, (_, i) =>
      `<button class="btn sm ${i + 1 === q.page ? "primary" : ""}" data-p="${i + 1}" ${i + 1 === q.page ? 'aria-current="page"' : ""}>${i + 1}</button>`).join("")}</nav>` : ""}`;
  $$(".pager button", box).forEach(b => b.addEventListener("click", () => { q.page = +b.dataset.p; renderCatalogResults(); $("#results").scrollIntoView({ block: "start" }); }));
}

function pageRecs() {
  const prof = store.profile();
  const list = rec.recommend(prof, { k: 12, method, weights });
  const W = [
    ["content", "Kontent (TF-IDF)", 0, 1], ["cf", "Kollaborativ", 0, 1],
    ["pop", "Mashhurlik", 0, 0.5], ["faculty", "Fakultet", 0, 0.5], ["mmrLambda", "MMR λ (aniqlik)", 0.3, 1],
  ];
  app.innerHTML = `
  <section class="band"><div class="wrap">
    <div class="sec-head"><div><h1 style="font-size:36px">Shaxsiy tavsiyalar</h1>
      <p class="muted" style="margin:0">${prof.items.length
        ? `Profilingizdagi ${prof.items.length} ta kitob asosida hisoblandi${prof.faculty ? `, fakultet: ${esc(prof.faculty)}` : ""}.`
        : "Hali tarix yo'q — tizim sovuq start rejimida: mashhurlik va fakultet profilidan foydalanadi."}</p></div></div>
    <div class="two" style="margin-bottom:24px">
      <div class="panel">
        <h3>Usul</h3>
        <div class="chips dark" role="group" aria-label="Tavsiya usuli">
          ${[["hybrid", "Gibrid + MMR"], ["content", "Kontent"], ["cf", "Kollaborativ"], ["popular", "Mashhurlik"]].map(([k, v]) =>
            `<button class="chip" type="button" data-m="${k}" aria-pressed="${method === k}">${v}</button>`).join("")}
        </div>
        <p class="small muted" style="margin:12px 0 0">Usullarni almashtirib, natijalar qanday o'zgarishini solishtiring.</p>
      </div>
      <div class="panel" ${method !== "hybrid" ? "hidden" : ""}>
        <h3>Gibrid model vaznlari</h3>
        ${W.map(([k, label, min, max]) => `<div class="range-row"><label for="w-${k}">${label}</label>
          <input id="w-${k}" type="range" min="${min}" max="${max}" step="0.05" value="${weights[k]}"><output id="o-${k}">${weights[k].toFixed(2)}</output></div>`).join("")}
        <button class="btn sm ghost" id="wReset" type="button" style="margin-top:8px">Standart vaznlar</button>
      </div>
    </div>
    <div class="grid" id="recGrid">${list.map(r => cardHTML(byId.get(r.id), { reason: r.reasons.map(x => x.text).join(" · ") })).join("")}</div>
  </div></section>`;
  $$("[data-m]").forEach(b => b.addEventListener("click", () => { method = b.dataset.m; pageRecs(); }));
  W.forEach(([k]) => {
    const el = $("#w-" + k);
    el.addEventListener("input", () => {
      weights[k] = +el.value; $("#o-" + k).textContent = weights[k].toFixed(2);
      $("#recGrid").innerHTML = rec.recommend(store.profile(), { k: 12, method, weights })
        .map(r => cardHTML(byId.get(r.id), { reason: r.reasons.map(x => x.text).join(" · ") })).join("");
    });
  });
  $("#wReset")?.addEventListener("click", () => { weights = { ...DEFAULT_WEIGHTS }; pageRecs(); });
}

function pageCabinet() {
  const u = store.s.user;
  if (!u) {
    app.innerHTML = `<section class="band"><div class="wrap" style="max-width:640px">
      <h1 style="font-size:36px">Kabinetga kirish</h1>
      <p class="muted">Kitob band qilish, navbatga yozilish va shaxsiy tavsiyalar uchun talaba ma'lumotlarini kiriting.</p>
      <form class="panel form-grid" id="loginForm" novalidate>
        <label class="f full">Ism va familiya<input name="name" autocomplete="name" required minlength="3"><span class="err" data-for="name"></span></label>
        <label class="f">Talaba ID raqami<input name="sid" inputmode="numeric" placeholder="Masalan: 2210345" required><span class="err" data-for="sid"></span></label>
        <label class="f">Kurs<select name="course">${["1", "2", "3", "4", "Magistratura"].map(c => `<option>${c}</option>`).join("")}</select></label>
        <label class="f full">Fakultet<select name="faculty" required><option value="">Tanlang…</option>${Object.keys(FACULTIES).map(f => `<option>${esc(f)}</option>`).join("")}</select><span class="err" data-for="faculty"></span></label>
        <div class="full"><button class="btn primary" type="submit">Kirish</button></div>
      </form>
      <p class="note" style="margin-top:16px">Demo versiya: ma'lumotlar faqat shu brauzerda saqlanadi. Haqiqiy tizimda kirish universitetning yagona identifikatsiya tizimi (masalan, HEMIS) orqali amalga oshiriladi.</p>
    </div></section>`;
    $("#loginForm").addEventListener("submit", e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      const errs = {};
      fd.name = fd.name.trim().replace(/\s+/g, " ");
      if (fd.name.length < 3) errs.name = "Kamida 3 ta belgi kiriting";
      if (!/^\d{5,12}$/.test(fd.sid.trim())) errs.sid = "5–12 ta raqamdan iborat bo'lishi kerak";
      if (!fd.faculty) errs.faculty = "Fakultetni tanlang";
      $$(".err", e.target).forEach(s => s.textContent = errs[s.dataset.for] || "");
      const first = Object.keys(errs)[0];
      if (first) { e.target.elements[first].focus(); return; }
      store.login({ name: fd.name, sid: fd.sid.trim(), faculty: fd.faculty, course: fd.course });
      toast(`Xush kelibsiz, ${fd.name.split(" ")[0]}!`);
      route();
    });
    return;
  }
  const loans = store.activeLoans().filter(l => byId.has(l.id));
  const past = store.s.loans.filter(l => l.returned && byId.has(l.id));
  const favs = store.s.favorites.map(id => byId.get(id)).filter(Boolean);
  const rated = Object.entries(store.s.ratings).map(([id, r]) => [byId.get(+id), r]).filter(x => x[0]);
  const hist = store.s.history.map(h => byId.get(h.id)).filter(Boolean).slice(0, 12);
  const queue = store.s.queue.map(id => byId.get(id)).filter(Boolean);
  const overdue = loans.filter(l => l.due < Date.now()).length;
  const loanRow = l => {
    const b = byId.get(l.id), d = daysLeft(l.due);
    const st = d < 0 ? `<span class="badge bad">${-d} kun kechikkan</span>` : d <= 3 ? `<span class="badge warn">${d} kun qoldi</span>` : `<span class="badge ok">${d} kun qoldi</span>`;
    return `<div class="loan-row"><div class="mini-cover" style="${coverStyle(b)}"></div>
      <div><a href="#kitob-${b.id}"><b>${esc(b.title)}</b></a><div class="meta">${esc(b.author)} · olingan ${fmtDate(l.from)} · qaytarish ${fmtDate(l.due)} ${st}</div></div>
      <div class="loan-actions">${l.extended ? "" : `<button class="btn sm" data-ext="${b.id}">+${EXTEND_DAYS} kun</button>`}<button class="btn sm accent" data-ret="${b.id}">Qaytarish</button></div></div>`;
  };
  app.innerHTML = `
  <section class="band"><div class="wrap">
    <div class="sec-head">
      <div style="display:flex;gap:16px;align-items:center"><span class="avatar" style="width:64px;height:64px;font-size:22px;background:var(--brand);color:#fff">${esc(initials(u.name))}</span>
      <div><h1 style="font-size:32px;margin:0">${esc(u.name)}</h1><div class="muted">${esc(u.faculty)} · ${esc(u.course)}${/^\d$/.test(u.course) ? "-kurs" : ""} · ID ${esc(u.sid)}</div></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="exportBtn">Ma'lumotlarimni nusxalash</button><button class="btn" id="logoutBtn">Chiqish</button><button class="btn danger" id="resetBtn">Tarixni tozalash</button></div>
    </div>
    <div class="stats-row" style="margin-bottom:24px">
      <div class="stat"><b>${loans.length}</b><span>Qo'limdagi kitoblar</span></div>
      <div class="stat"><b style="color:${overdue ? "var(--bad)" : "inherit"}">${overdue}</b><span>Muddati o'tgan</span></div>
      <div class="stat"><b>${past.length}</b><span>Qaytarilgan</span></div>
      <div class="stat"><b>${favs.length}</b><span>Sevimlilar</span></div>
      <div class="stat"><b>${rated.length}</b><span>Baholanganlar</span></div>
    </div>
    <div class="two">
      <div class="panel"><h3>Qo'limdagi kitoblar</h3>
        ${loans.length ? loans.map(loanRow).join("") : `<p class="muted">Hozircha kitob olmagansiz. <a href="#katalog">Katalogga o'ting</a>.</p>`}
        <p class="small muted" style="margin:12px 0 0">Ijara muddati — ${LOAN_DAYS} kun, bir marta ${EXTEND_DAYS} kunga uzaytirish mumkin.</p>
      </div>
      <div class="panel"><h3>Navbatdagi kitoblar</h3>
        ${queue.length ? queue.map(b => `<div class="loan-row"><div class="mini-cover" style="${coverStyle(b)}"></div><div><a href="#kitob-${b.id}"><b>${esc(b.title)}</b></a><div class="meta">${esc(b.author)} ${availBadge(b.id)}</div></div>
          <div class="loan-actions">${available(b.id) > 0 ? `<button class="btn sm primary" data-bor="${b.id}">Olish</button>` : ""}<button class="btn sm" data-unq="${b.id}">Bekor qilish</button></div></div>`).join("")
        : `<p class="muted">Band kitoblar uchun navbatga yozilsangiz, ular shu yerda ko'rinadi.</p>`}
      </div>
    </div>
  </div></section>
  <section class="band alt"><div class="wrap"><div class="sec-head"><h2>Sevimlilar</h2></div>
    ${favs.length ? `<div class="row-scroll">${favs.map(b => cardHTML(b)).join("")}</div>` : `<p class="muted">Kitob sahifasidagi ♡ tugmasi bilan sevimlilarga qo'shing.</p>`}</div></section>
  <section class="band"><div class="wrap"><div class="sec-head"><h2>Mening baholarim</h2></div>
    ${rated.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Kitob</th><th>Muallif</th><th>Baho</th></tr></thead><tbody>
      ${rated.map(([b, r]) => `<tr><td><a href="#kitob-${b.id}">${esc(b.title)}</a></td><td>${esc(b.author)}</td><td class="stars">${stars(r)}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="muted">Baholagan kitoblaringiz tavsiyalarning aniqligini oshiradi.</p>`}</div></section>
  <section class="band alt"><div class="wrap"><div class="sec-head"><h2>Yaqinda ko'rilganlar</h2></div>
    ${hist.length ? `<div class="row-scroll">${hist.map(b => cardHTML(b)).join("")}</div>` : `<p class="muted">Hali hech qanday kitob ko'rilmagan.</p>`}
    ${past.length ? `<h3 style="margin-top:28px">O'qish tarixi</h3><div class="scroll"><table class="stack"><thead><tr><th>Kitob</th><th>Olingan</th><th>Qaytarilgan</th></tr></thead><tbody>
      ${past.map(l => `<tr><td>${esc(byId.get(l.id).title)}</td><td>${fmtDate(l.from)}</td><td>${fmtDate(l.returned)}</td></tr>`).join("")}</tbody></table></div>` : ""}
  </div></section>`;

  $$("[data-ret]").forEach(b => b.addEventListener("click", () => { store.giveBack(+b.dataset.ret); toast("Kitob qaytarildi. Rahmat!"); }));
  $$("[data-ext]").forEach(b => b.addEventListener("click", () => { store.extend(+b.dataset.ext); toast(`Muddat ${EXTEND_DAYS} kunga uzaytirildi`); }));
  $$("[data-unq]").forEach(b => b.addEventListener("click", () => { store.toggleQueue(+b.dataset.unq); toast("Navbat bekor qilindi"); }));
  $$("[data-bor]").forEach(b => b.addEventListener("click", () => { store.borrow(+b.dataset.bor); toast("Kitob band qilindi"); }));
  $("#logoutBtn").addEventListener("click", () => { store.logout(); toast("Tizimdan chiqdingiz"); });
  $("#exportBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(store.s, null, 2)); toast("Ma'lumotlar JSON ko'rinishida nusxalandi"); }
    catch { toast("Nusxalab bo'lmadi: brauzer ruxsat bermadi", "bad"); }
  });
  const rb = $("#resetBtn");
  rb.addEventListener("click", () => {
    if (rb.dataset.armed) { store.reset(); toast("Barcha shaxsiy ma'lumotlar tozalandi"); return; }
    rb.dataset.armed = "1"; rb.textContent = "Rostdan ham? Yana bosing";
    setTimeout(() => { if (rb.isConnected) { delete rb.dataset.armed; rb.textContent = "Tarixni tozalash"; } }, 4000);
  });
}

function barRows(rows, max, cls = "") {
  return `<div class="bars">${rows.map(([label, v, href]) => `<div class="bar-row"><span title="${esc(label)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${href ? `<a href="${href}">${esc(label)}</a>` : esc(label)}</span>
    <div class="track"><div class="fill ${cls}" style="width:${max ? (v / max) * 100 : 0}%"></div></div><span class="v">${v}</span></div>`).join("")}</div>`;
}

function pageStats() {
  const cats = Object.keys(CATEGORIES).map(c => [catName(c), books.filter(b => b.cat === c).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const top = [...books].sort((a, b) => rec.popularity(b.id) - rec.popularity(a.id)).slice(0, 10).map(b => [b.title, rec.popularity(b.id), "#kitob-" + b.id]);
  const buckets = [["1500 gacha", 0, 1499], ["1500–1899", 1500, 1899], ["1900–1949", 1900, 1949], ["1950–1979", 1950, 1979], ["1980–1999", 1980, 1999], ["2000–2009", 2000, 2009], ["2010+", 2010, 9999]]
    .map(([l, a, z]) => [l, books.filter(b => b.year >= a && b.year <= z).length]);
  const hmax = Math.max(...buckets.map(x => x[1]));
  const langs = Object.entries(LANGS).map(([k, v]) => [v, books.filter(b => b.lang === k).length]);
  const copies = books.reduce((a, b) => a + b.copies, 0);
  const onLoan = books.reduce((a, b) => a + (b.copies - available(b.id)), 0);
  const authors = new Set(books.map(b => b.author)).size;
  const mine = Object.keys(CATEGORIES).map(c => [catName(c), [...new Set([...store.s.loans.map(l => l.id), ...store.s.favorites, ...Object.keys(store.s.ratings).map(Number)])]
    .map(id => byId.get(id)).filter(b => b && b.cat === c).length]).filter(x => x[1]);
  app.innerHTML = `
  <section class="band"><div class="wrap">
    <h1 style="font-size:36px">Statistika</h1>
    <div class="stats-row" style="margin-bottom:24px">
      <div class="stat"><b>${books.length}</b><span>Kitob nomlari</span></div>
      <div class="stat"><b>${copies}</b><span>Jami nusxalar</span></div>
      <div class="stat"><b>${Math.round((onLoan / copies) * 100)}%</b><span>Hozir o'quvchilarda</span></div>
      <div class="stat"><b>${authors}</b><span>Mualliflar</span></div>
      <div class="stat"><b>${SIM.length}</b><span>Faol o'quvchilar*</span></div>
    </div>
    <div class="two">
      <div class="panel"><h3>Kategoriyalar bo'yicha</h3>${barRows(cats, cats[0]?.[1])}</div>
      <div class="panel"><h3>Eng ko'p o'qilgan 10 ta kitob</h3>${barRows(top, top[0]?.[1], "acc")}</div>
      <div class="panel"><h3>Nashr davri bo'yicha</h3>
        <div class="hist" style="margin-top:28px">${buckets.map(([l, v]) => `<div style="height:${hmax ? (v / hmax) * 100 : 0}%" title="${l}: ${v}"><span>${v}</span></div>`).join("")}</div>
        <div class="hist-labels">${buckets.map(([l]) => `<span>${l}</span>`).join("")}</div></div>
      <div class="panel"><h3>Tillar bo'yicha</h3>${barRows(langs, Math.max(...langs.map(x => x[1])))}
        ${mine.length ? `<h3 style="margin-top:24px">Mening qiziqishlarim</h3>${barRows(mine, Math.max(...mine.map(x => x[1])), "acc")}` : ""}</div>
    </div>
    <p class="small muted" style="margin-top:16px">* O'qilish va baholar statistikasi o'quv maqsadida yaratilgan ${SIM.length} ta simulyatsiya qilingan o'quvchi ma'lumotlariga va sizning faolligingizga asoslangan.</p>
  </div></section>`;
}

// ---------- Admin ----------
let editingId = null;
function pageAdmin() {
  const b = editingId ? byId.get(editingId) : null;
  app.innerHTML = `
  <section class="band"><div class="wrap">
    <h1 style="font-size:36px">Admin panel</h1>
    <p class="note">Demo rejim: o'zgarishlar shu brauzerda saqlanadi. Haqiqiy tizimda admin huquqi server tomonida tekshiriladi.</p>
    <div class="two" style="margin-top:20px">
      <form class="panel form-grid" id="bookForm" novalidate>
        <h3 class="full" style="margin:0">${b ? "Kitobni tahrirlash" : "Yangi kitob qo'shish"}</h3>
        <label class="f full">Sarlavha<input name="title" required value="${esc(b?.title ?? "")}"><span class="err" data-for="title"></span></label>
        <label class="f full">Muallif(lar)<input name="author" required value="${esc(b?.author ?? "")}"><span class="err" data-for="author"></span></label>
        <label class="f">Nashr yili<input name="year" type="number" inputmode="numeric" value="${b?.year ?? ""}"><span class="err" data-for="year"></span></label>
        <label class="f">Nusxalar soni<input name="copies" type="number" inputmode="numeric" min="1" max="500" value="${b?.copies ?? 1}"><span class="err" data-for="copies"></span></label>
        <label class="f">Kategoriya<select name="cat">${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}" ${b?.cat === k ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label>
        <label class="f">Til<select name="lang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${b?.lang === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="f full">Kalit so'zlar (bo'sh joy bilan)<input name="tags" value="${esc(b?.tags.join(" ") ?? "")}" placeholder="roman tarixiy muhabbat"><span class="err" data-for="tags"></span></label>
        <label class="f full">Qisqacha tavsif<textarea name="desc">${esc(b?.desc ?? "")}</textarea><span class="err" data-for="desc"></span></label>
        <div class="full" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" type="submit">${b ? "Saqlash" : "Qo'shish"}</button>
          ${b ? `<button class="btn" type="button" id="cancelEdit">Bekor qilish</button>` : ""}</div>
      </form>
      <div class="panel">
        <h3>Import / eksport</h3>
        <p class="small muted">Katalogni JSON ko'rinishida nusxalash yoki boshqa tizimdan kitoblarni qo'shish.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px"><button class="btn" id="expBtn" type="button">Katalogni nusxalash (JSON)</button></div>
        <label class="f">Import uchun JSON massivini qo'ying<textarea id="impTxt" placeholder='[{"title":"…","author":"…","year":2020,"cat":"dastur","lang":"uz","tags":["…"],"desc":"…","copies":2}]'></textarea></label>
        <button class="btn" id="impBtn" type="button" style="margin-top:10px">Import qilish</button>
      </div>
    </div>
    <div class="panel" style="margin-top:20px">
      <div class="sec-head"><h3 style="margin:0">Barcha kitoblar (${books.length})</h3>
        <label class="sr" for="admQ">Jadvalda qidirish</label><input id="admQ" type="search" placeholder="Jadvalda qidirish…" style="max-width:280px"></div>
      <div class="scroll"><table class="stack"><thead><tr><th>ID</th><th>Sarlavha</th><th>Muallif</th><th>Kategoriya</th><th class="num">Yil</th><th class="num">Nusxa</th><th class="num">Mavjud</th><th></th></tr></thead>
      <tbody id="admRows"></tbody></table></div>
    </div>
  </div></section>`;

  const drawRows = () => {
    const f = $("#admQ").value.trim();
    const list = f ? index.search(f).filter(r => r.score > 0).map(r => r.book) : books;
    $("#admRows").innerHTML = list.map(b => `<tr><td>${b.id}</td><td><a href="#kitob-${b.id}">${esc(b.title)}</a></td><td>${esc(b.author)}</td><td>${esc(catName(b.cat))}</td>
      <td class="num">${b.year}</td><td class="num">${b.copies}</td><td class="num">${available(b.id)}</td>
      <td><div class="loan-actions"><button class="btn sm" data-edit="${b.id}">Tahrirlash</button><button class="btn sm danger" data-del="${b.id}">O'chirish</button></div></td></tr>`).join("");
    $$("[data-edit]").forEach(x => x.addEventListener("click", () => { editingId = +x.dataset.edit; pageAdmin(); window.scrollTo({ top: 0, behavior: "smooth" }); }));
    $$("[data-del]").forEach(x => x.addEventListener("click", () => {
      if (!x.dataset.armed) { x.dataset.armed = "1"; x.textContent = "Tasdiqlang"; setTimeout(() => { if (x.isConnected) { delete x.dataset.armed; x.textContent = "O'chirish"; } }, 4000); return; }
      const id = +x.dataset.del;
      store.deleteBook(id, SEED_IDS); rebuildAll(); toast("Kitob katalogdan o'chirildi"); pageAdmin();
    }));
  };
  $("#admQ").addEventListener("input", drawRows);
  drawRows();

  $("#cancelEdit")?.addEventListener("click", () => { editingId = null; pageAdmin(); });
  $("#bookForm").addEventListener("submit", e => {
    e.preventDefault();
    const res = validateBook(Object.fromEntries(new FormData(e.target)));
    $$(".err", e.target).forEach(s => s.textContent = res.errors[s.dataset.for] || "");
    if (!res.ok) { e.target.elements[Object.keys(res.errors)[0]].focus(); return; }
    const id = editingId ?? Math.max(0, ...books.map(x => x.id), ...SEED_BOOKS.map(x => x.id)) + 1;
    store.upsertBook({ ...res.book, id, shelf: `${res.book.cat.toUpperCase()}-${String(id).padStart(3, "0")}` }, SEED_IDS);
    toast(editingId ? "O'zgarishlar saqlandi" : "Yangi kitob qo'shildi");
    editingId = null; rebuildAll(); pageAdmin();
  });
  $("#expBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(books, null, 2)); toast(`${books.length} ta kitob nusxalandi`); }
    catch { $("#impTxt").value = JSON.stringify(books, null, 2); toast("Clipboard yopiq — JSON pastdagi maydonga yozildi", "bad"); }
  });
  $("#impBtn").addEventListener("click", () => {
    let arr;
    try { arr = JSON.parse($("#impTxt").value); } catch { toast("JSON formati noto'g'ri", "bad"); return; }
    if (!Array.isArray(arr)) { toast("JSON massiv bo'lishi kerak", "bad"); return; }
    let ok = 0, bad = 0, next = Math.max(0, ...books.map(x => x.id), ...SEED_BOOKS.map(x => x.id)) + 1;
    for (const raw of arr) {
      const res = validateBook({ ...raw, tags: Array.isArray(raw.tags) ? raw.tags.join(" ") : raw.tags });
      if (!res.ok) { bad++; continue; }
      const id = next++;
      store.upsertBook({ ...res.book, id, shelf: `${res.book.cat.toUpperCase()}-${String(id).padStart(3, "0")}` }, SEED_IDS);
      ok++;
    }
    rebuildAll(); toast(`${ok} ta kitob qo'shildi${bad ? `, ${bad} ta xato yozuv o'tkazib yuborildi` : ""}`, bad && !ok ? "bad" : "ok"); pageAdmin();
  });
}

// ---------- Algoritm ----------
function pageAlgo() {
  app.innerHTML = `
  <section class="band"><div class="wrap" style="max-width:980px">
    <h1 style="font-size:36px">Tizim qanday ishlaydi</h1>
    <p class="muted">Qidiruv va tavsiya modullarining ilmiy asoslari hamda sifat ko'rsatkichlari.</p>
    <div class="panel" style="margin:20px 0"><h2>1. Qidiruv moduli</h2>
      <ol class="steps">
        <li><div><b>Normallashtirish.</b> Matn kichik harfga o'tkaziladi, kirill alifbosi lotinga transliteratsiya qilinadi (ў→o', қ→q, ғ→g'), apostrof turlari (ʻ ’ ‘) birxillashtiriladi.</div></li>
        <li><div><b>Tokenlash va o'zak ajratish.</b> Stop-so'zlar olib tashlanadi, o'zbekcha qo'shimchalar (-lar, -ning, -dagi, -ni…) qirqiladi: «algoritmlar» → «algoritm».</div></li>
        <li><div><b>BM25 reytinglash</b> — maydonlarga vazn bilan: sarlavha ×3, muallif ×2.5, kalit so'zlar ×2, kategoriya ×1.5, tavsif ×1.</div></li>
        <li><div><b>Xatoga chidamlilik.</b> Lug'atda yo'q so'z prefiks bo'yicha yoki Levenshtein masofasi ≤ 2 bo'lgan so'zlarga kengaytiriladi («pyhton» → «python»).</div></li>
      </ol>
      <div class="formula" style="margin-top:14px">BM25(q,d) = Σ  IDF(t) · f(t,d)·(k₁+1) / ( f(t,d) + k₁·(1 − b + b·|d|/avgdl) )
IDF(t)    = ln( 1 + (N − n(t) + 0.5) / (n(t) + 0.5) ),   k₁ = 1.2,  b = 0.75</div>
    </div>
    <div class="panel" style="margin:20px 0"><h2>2. Gibrid tavsiya modeli</h2>
      <ol class="steps">
        <li><div><b>Kontentga asoslangan filtrlash.</b> Har bir kitob TF-IDF vektori (sarlavha, muallif, kalit so'zlar, kategoriya, tavsif) bilan ifodalanadi; o'xshashlik — kosinus.</div></li>
        <li><div><b>Kollaborativ filtrlash (item-based).</b> Ikki kitobni o'qigan umumiy o'quvchilar soni bo'yicha kosinus o'xshashlik, kam ma'lumotli juftliklar uchun qisqartirish koeffitsiyenti bilan.</div></li>
        <li><div><b>Profil.</b> Baho (1–5 → −0.6…1), sevimli (1.0), ijaraga olingan (0.8), ko'rilgan (0.3) kitoblar vazn bilan hisobga olinadi.</div></li>
        <li><div><b>Sovuq start.</b> Tarixi yo'q foydalanuvchiga fakultetdagi mashhurlik va umumiy mashhurlik asosida tavsiya beriladi.</div></li>
        <li><div><b>MMR diversifikatsiyasi.</b> Bir xil mavzudagi kitoblar takrorlanmasligi uchun relevantlik va xilma-xillik muvozanatlanadi.</div></li>
        <li><div><b>Tushuntirish.</b> Har bir tavsiya yonida sababi ko'rsatiladi (qaysi kitobga o'xshashligi, kimlar o'qigani).</div></li>
      </ol>
      <div class="formula" style="margin-top:14px">score(j) = α·Ĉ(j) + β·F̂(j) + γ·Pop(j) + δ·Fak(j)
Ĉ(j) = Σₕ wₕ·cos(vₕ, vⱼ) / Σ|wₕ|        (normallashtirilgan)
F̂(j) = Σₕ wₕ·simCF(h, j) / Σ|wₕ|,   simCF(i,j) = |Uᵢ∩Uⱼ| / √(|Uᵢ|·|Uⱼ|) · n/(n+3)
MMR  = argmax [ λ·score(j) − (1−λ)·maxₛ cos(vⱼ, vₛ) ]
α=${DEFAULT_WEIGHTS.content}, β=${DEFAULT_WEIGHTS.cf}, γ=${DEFAULT_WEIGHTS.pop}, δ=${DEFAULT_WEIGHTS.faculty}, λ=${DEFAULT_WEIGHTS.mmrLambda}</div>
      <p class="small muted" style="margin:10px 0 0">Vaznlar quyidagi baholash tajribasi asosida tanlangan; ularni «Tavsiyalar» sahifasida jonli o'zgartirib ko'rish mumkin.</p>
    </div>
    <div class="panel" style="margin:20px 0"><h2>3. Sifatni baholash</h2>
      <p>Har bir o'quvchidan yuqori baholangan bitta kitob yashiriladi (leave-one-out), qolgan tarix asosida 10 ta tavsiya beriladi va yashirilgan kitob ro'yxatda bor-yo'qligi tekshiriladi.</p>
      <div id="evalBox"><p class="muted">Hisoblanmoqda…</p></div>
      <p class="small muted">HitRate@10 — yashirilgan kitob top-10 da bo'lish ulushi; NDCG@10 — uning o'rnini ham hisobga oladi; Qamrov — tavsiya qilingan noyob kitoblar ulushi; Xilma-xillik — ro'yxat ichidagi kitoblarning o'rtacha farqi (1 − kosinus). Ma'lumotlar: ${SIM.length} ta simulyatsiya qilingan o'quvchi.</p>
    </div>
  </div></section>`;
  setTimeout(() => {
    evalCache ??= evaluate(books, CATEGORIES, SIM);
    const mx = Math.max(...evalCache.map(r => r.hitRate));
    const box = $("#evalBox"); if (!box) return;
    box.innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Usul</th><th class="num">HitRate@10</th><th class="num">NDCG@10</th><th class="num">Qamrov</th><th class="num">Xilma-xillik</th></tr></thead><tbody>
      ${evalCache.map(r => `<tr${r.method === "hybrid" ? ' style="font-weight:700"' : ""}><td data-l="Usul">${r.name}</td><td class="num" data-l="HitRate@10">${(r.hitRate * 100).toFixed(1)}%</td><td class="num" data-l="NDCG@10">${r.ndcg.toFixed(3)}</td>
        <td class="num" data-l="Qamrov">${(r.coverage * 100).toFixed(0)}%</td><td class="num" data-l="Xilma-xillik">${r.diversity.toFixed(3)}</td></tr>`).join("")}</tbody></table></div>
      <h3 style="margin-top:20px">HitRate@10 taqqoslash</h3>${barRows(evalCache.map(r => [r.name, +(r.hitRate * 100).toFixed(1)]), mx * 100)}`;
  }, 30);
}

// ---------- Kitob oynasi ----------
function openBook(id) {
  const b = byId.get(id);
  if (!b) { toast("Kitob topilmadi", "bad"); return; }
  if (location.hash !== "#kitob-" + id) history.replaceState(null, "", "#kitob-" + id);
  drawBook(b);
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  store.view(id);
}
function drawBook(b) {
  const a = available(b.id), mine = store.hasLoan(b.id), fav = store.isFav(b.id), myR = store.s.ratings[b.id] || 0;
  const sims = rec.similar(b.id, 6);
  const why = s => {
    const o = byId.get(s.id);
    const common = b.tags.filter(t => o.tags.includes(t)).slice(0, 3);
    if (o.author === b.author) return "Shu muallifning boshqa asari";
    if (s.cf > s.content && s.cf > 0.1) return "Buni o'qiganlar ko'pincha o'qishgan";
    return common.length ? `Umumiy mavzu: ${common.join(", ")}` : `Bir xil yo'nalish: ${catName(o.cat)}`;
  };
  let action;
  if (mine) {
    const l = store.activeLoans().find(l => l.id === b.id);
    action = `<button class="btn accent" data-act="return">Qaytarish</button><span class="badge warn">Qaytarish muddati: ${fmtDate(l.due)}</span>`;
  } else if (a > 0) action = `<button class="btn primary" data-act="borrow">Band qilish (${LOAN_DAYS} kun)</button>`;
  else action = `<button class="btn" data-act="queue">${store.inQueue(b.id) ? "Navbatdan chiqish" : "Navbatga yozilish"}</button>`;
  dlg.innerHTML = `
    <button class="btn ghost close-x" data-act="close" aria-label="Yopish">✕</button>
    <div class="bk">
      <div>${coverHTML(b)}</div>
      <div>
        <div class="meta" style="margin-bottom:8px"><span class="badge">${esc(catName(b.cat))}</span>${availBadge(b.id)}</div>
        <h2 id="bkTitle">${esc(b.title)}</h2>
        <div class="muted" style="font-size:17px">${esc(b.author)}</div>
        <div class="meta" style="margin-top:8px"><span class="stars">${stars(rec.rating(b.id))}</span><span>${rec.rating(b.id).toFixed(1)} · ${rec.ratingCount(b.id)} ta baho · ${rec.popularity(b.id)} marta o'qilgan</span></div>
        <div class="actions">${action}
          <button class="btn" data-act="fav" aria-pressed="${fav}">${fav ? "♥ Sevimlilarda" : "♡ Sevimlilarga"}</button>
          <button class="btn ghost" data-act="share">Havolani nusxalash</button></div>
        <p>${esc(b.desc)}</p>
        <dl>
          <dt>Birinchi nashr</dt><dd>${yearLabel(b.year)}</dd>
          <dt>Til</dt><dd>${LANGS[b.lang] ?? esc(b.lang)}</dd>
          <dt>Javon kodi</dt><dd>${esc(b.shelf)}</dd>
          <dt>Nusxalar</dt><dd>${b.copies} ta, hozir mavjud: ${a}</dd>
        </dl>
        <div class="chips dark" aria-label="Kalit so'zlar">${b.tags.map(t => `<button class="chip" type="button" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>
        <div style="margin-top:18px"><b>Sizning bahoingiz:</b>
          <div class="rate" role="radiogroup" aria-label="Baho">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${myR === n}" aria-label="${n} yulduz" data-rate="${n}" class="${n <= myR ? "on" : ""}">★</button>`).join("")}
          ${myR ? `<button class="btn sm ghost" data-rate="0">Bahoni olib tashlash</button>` : ""}</div></div>
      </div>
    </div>
    <div class="sim-list"><h3>O'xshash kitoblar</h3>
      <div class="row-scroll">${sims.map(s => cardHTML(byId.get(s.id), { reason: why(s) })).join("")}</div></div>`;
}
dlg.addEventListener("click", async e => {
  if (e.target === dlg) { dlg.close(); return; }
  const t = e.target.closest("[data-act],[data-rate],[data-tag]");
  if (!t) return;
  const id = +location.hash.replace("#kitob-", "");
  const b = byId.get(id);
  if (!b) return;
  const needUser = () => { if (store.s.user) return false; toast("Avval kabinetga kiring", "bad"); dlg.close(); location.hash = "kabinet"; return true; };
  if (t.dataset.tag) { dlg.close(); goSearch(t.dataset.tag); return; }
  if (t.dataset.rate != null) { store.rate(id, +t.dataset.rate); toast(+t.dataset.rate ? "Baho saqlandi — tavsiyalar yangilandi" : "Baho olib tashlandi"); }
  else switch (t.dataset.act) {
    case "close": dlg.close(); return;
    case "borrow": if (needUser()) return; store.borrow(id); toast(`«${b.title}» band qilindi. Kutubxonadan ${b.shelf} javonidan oling.`); break;
    case "return": store.giveBack(id); toast("Kitob qaytarildi"); break;
    case "queue": if (needUser()) return; store.toggleQueue(id); toast(store.inQueue(id) ? "Navbatga yozildingiz — kitob bo'shaganda kabinetda ko'rinadi" : "Navbatdan chiqdingiz"); break;
    case "fav": toast(store.toggleFav(id) ? "Sevimlilarga qo'shildi" : "Sevimlilardan olib tashlandi"); break;
    case "share":
      try { await navigator.clipboard.writeText(location.href); toast("Havola nusxalandi"); }
      catch { toast("Nusxalab bo'lmadi", "bad"); }
      return;
  }
  drawBook(b);
});
dlg.addEventListener("close", () => {
  if (location.hash.startsWith("#kitob-")) history.replaceState(null, "", "#" + lastPage);
  route(true);
});

// ---------- Marshrutlash ----------
const PAGES = { bosh: pageHome, katalog: pageCatalog, tavsiyalar: pageRecs, kabinet: pageCabinet, statistika: pageStats, admin: pageAdmin, algoritm: pageAlgo };
function route(keepScroll = false) {
  const h = location.hash.slice(1) || "bosh";
  if (h.startsWith("kitob-")) {
    if (!app.innerHTML) { PAGES[lastPage](); renderHeader(lastPage); }
    openBook(+h.slice(6));
    return;
  }
  const page = PAGES[h] ? h : "bosh";
  const y = window.scrollY;
  if (page !== lastPage) editingId = null;
  lastPage = page;
  renderHeader(page);
  PAGES[page]();
  document.title = `${$("nav.main a[aria-current=page]")?.textContent ?? "Bosh sahifa"} — ARM Kutubxona`;
  if (keepScroll) window.scrollTo(0, y); else { window.scrollTo(0, 0); app.focus({ preventScroll: true }); }
}

store.onChange(() => {
  refreshCF();
  renderHeader(lastPage);
  if (!dlg.open && !location.hash.startsWith("#kitob-") && ["kabinet", "tavsiyalar", "bosh"].includes(lastPage)) route(true);
});
window.addEventListener("hashchange", () => route());
document.addEventListener("keydown", e => {
  if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    e.preventDefault();
    if (lastPage !== "katalog" && lastPage !== "bosh") { location.hash = "katalog"; setTimeout(() => $("#catQ")?.focus(), 0); }
    else ($("#heroQ") || $("#catQ"))?.focus();
  }
});
$("#themeBtn").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("arm-kutubxona.theme", next); } catch {}
});

rebuildAll();
route();
}
