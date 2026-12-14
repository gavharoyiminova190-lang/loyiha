// YouTube Video Manager — foydalanuvchi interfeysi.
// Ikki rejimda ishlaydi:
//   server — PHP API (api/videos.php) mavjud bo'lsa, ma'lumot bazadan olinadi, ko'rishlar serverda hisoblanadi;
//   demo   — GitHub Pages kabi statik hostingda data/videos.json dan o'qiladi.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = $("#app");
  const PER_PAGE = 12;
  const state = { mode: "demo", videos: [], categories: [], byId: new Map(), loaded: false, error: null };
  let player = null;

  // ---------- Yordamchilar ----------
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CYR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"j",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"x",ц:"s",ч:"ch",ш:"sh",щ:"sh",ъ:"",ь:"",ы:"i",э:"e",ю:"yu",я:"ya",ў:"o",қ:"q",ғ:"g",ҳ:"h" };
  const norm = s => String(s ?? "").toLowerCase().replace(/[а-яёўқғҳ]/g, c => CYR[c] ?? c)
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʻʼ‘’`'´]/g, "");
  const words = s => norm(s).split(/[^a-z0-9]+/).filter(w => w.length > 3);
  const fmtNum = n => n == null ? null : Number(n).toLocaleString("ru-RU").replace(/,/g, " ");
  const fmtDur = s => !s ? null : s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const fmtDate = d => { if (!d) return null; const x = new Date(String(d).replace(" ", "T")); return isNaN(x) ? null : `${String(x.getDate()).padStart(2, "0")}.${String(x.getMonth() + 1).padStart(2, "0")}.${x.getFullYear()}`; };
  const thumb = (id, q = "hqdefault") => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/${q}.jpg`;
  const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.display = "none", 3000); }

  // ---------- Ma'lumotlarni yuklash ----------
  async function load() {
    try {
      const r = await fetch("api/videos.php?all=1", { headers: { Accept: "application/json" } });
      const ct = r.headers.get("content-type") || "";
      if (r.ok && ct.includes("json")) {
        const j = await r.json();
        if (j.ok) { state.mode = "server"; return j; }
      }
    } catch { /* server yo'q — demo rejimga o'tamiz */ }
    const r = await fetch("data/videos.json");
    if (!r.ok) throw new Error("Ma'lumotlarni yuklab bo'lmadi");
    state.mode = "demo";
    return r.json();
  }
  function localViews(v) {
    if (state.mode === "server") return v.local_views;
    return v.local_views + (ls.get("vm.views", {})[v.youtube_id] || 0);
  }
  async function countView(v) {
    if (state.mode === "server") {
      try {
        const r = await fetch("api/view.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: v.youtube_id }) });
        const j = await r.json();
        if (j.ok) v.local_views = j.local_views;
      } catch {}
    } else {
      const seen = ls.get("vm.seen", {});
      if (Date.now() - (seen[v.youtube_id] || 0) > 30 * 60e3) {
        const views = ls.get("vm.views", {});
        views[v.youtube_id] = (views[v.youtube_id] || 0) + 1;
        seen[v.youtube_id] = Date.now();
        ls.set("vm.views", views); ls.set("vm.seen", seen);
      }
    }
  }

  // ---------- Qidiruv va tavsiya ----------
  function search(q) {
    const tokens = norm(q).split(/[^a-z0-9]+/).filter(Boolean);
    if (!tokens.length) return state.videos.map(v => ({ v, score: 0 }));
    const out = [];
    for (const v of state.videos) {
      const t = norm(v.title), ch = norm(v.channel), d = norm(v.description), c = norm(v.category_name);
      let score = 0, all = true;
      for (const tok of tokens) {
        const s = (t.includes(tok) ? 3 : 0) + (ch.includes(tok) ? 2 : 0) + (c.includes(tok) ? 1.5 : 0) + (d.includes(tok) ? 1 : 0);
        if (!s) { all = false; break; }
        score += s;
      }
      if (all) out.push({ v, score });
    }
    return out;
  }
  function related(video, limit = 8) {
    const base = new Set(words(`${video.title} ${video.description} ${video.channel}`));
    return state.videos.filter(v => v.id !== video.id).map(v => {
      const w = new Set(words(`${v.title} ${v.description} ${v.channel}`));
      let inter = 0; w.forEach(x => base.has(x) && inter++);
      const jac = inter / (new Set([...base, ...w]).size || 1);
      const same = v.category_id === video.category_id, chan = v.channel === video.channel;
      return { v, score: (same ? 1 : 0) + jac + (chan ? 0.3 : 0), why: chan ? "Shu kanaldan" : same ? `Shu kategoriya: ${v.category_name}` : "Mavzusi o'xshash" };
    }).sort((a, b) => b.score - a.score).slice(0, limit);
  }
  function highlight(text, q) {
    const toks = norm(q).split(/[^a-z0-9]+/).filter(t => t.length > 1);
    if (!toks.length) return esc(text);
    return String(text).split(/(\s+)/).map(w => toks.some(t => norm(w).includes(t)) ? `<mark>${esc(w)}</mark>` : esc(w)).join("");
  }

  // ---------- Komponentlar ----------
  function card(v, q = "") {
    const dur = fmtDur(v.duration_sec), date = fmtDate(v.created_at), views = localViews(v);
    return `<a class="vcard" href="#/video/${esc(v.youtube_id)}">
      <div class="thumb"><img src="${thumb(v.youtube_id)}" alt="" loading="lazy" width="480" height="360">
        ${dur ? `<span class="dur">${dur}</span>` : ""}
        <span class="play" aria-hidden="true"><svg width="54" height="54" viewBox="0 0 54 54"><circle cx="27" cy="27" r="27" fill="rgba(216,52,63,.92)"/><path d="M22 17l15 10-15 10z" fill="#fff"/></svg></span></div>
      <div class="vtitle">${highlight(v.title, q)}</div>
      <div class="vmeta"><span>${highlight(v.channel, q)}</span></div>
      <div class="vmeta"><span class="cat">${esc(v.category_name)}</span><span>${fmtNum(views)} marta ko'rildi</span>${date ? `<span>${date}</span>` : ""}</div>
    </a>`;
  }
  const skeleton = n => Array.from({ length: n }, () => `<div class="vcard" aria-hidden="true"><div class="thumb sk"></div><div class="sk" style="height:18px;width:90%"></div><div class="sk" style="height:14px;width:50%"></div></div>`).join("");

  // ---------- Sahifalar ----------
  function params() {
    const h = location.hash.replace(/^#\/?/, "");
    const qs = h.includes("?") ? h.slice(h.indexOf("?") + 1) : "";
    const p = new URLSearchParams(qs);
    return { q: p.get("q") || "", cat: p.get("cat") || "all", sort: p.get("sort") || "new", page: Math.max(1, +p.get("page") || 1) };
  }
  function setParams(next, replace = false) {
    const p = { ...params(), ...next };
    const qs = new URLSearchParams();
    if (p.q) qs.set("q", p.q);
    if (p.cat !== "all") qs.set("cat", p.cat);
    if (p.sort !== "new") qs.set("sort", p.sort);
    if (p.page > 1) qs.set("page", p.page);
    const h = "#/" + (qs.toString() ? "?" + qs : "");
    if (replace) { history.replaceState(null, "", h); route(); } else location.hash = h;
  }

  function pageHome() {
    const p = params();
    $("#q").value = p.q; $("#qClear").hidden = !p.q;
    const mosaic = state.videos.slice(0, 9);
    const channels = new Set(state.videos.map(v => v.channel)).size;
    const showHero = !p.q && p.cat === "all" && p.page === 1;
    app.innerHTML = `
      ${showHero ? `<section class="hero"><div class="wrap">
        <div>
          <h1>Foydali videolar — bir joyda, o'zbek tilida</h1>
          <p class="lead">Darsliklar, ilm-fan, texnologiya va boshqa yo'nalishlardagi saralangan YouTube videolari. Qidiring, kategoriya tanlang va shu yerning o'zida tomosha qiling.</p>
          <div class="hero-stats"><div><b>${state.videos.length}</b><span>video</span></div><div><b>${state.categories.length}</b><span>kategoriya</span></div><div><b>${channels}</b><span>kanal</span></div></div>
        </div>
        <div class="hero-mosaic" aria-label="Yangi qo'shilgan videolar">${mosaic.map(v => `<a href="#/video/${esc(v.youtube_id)}" aria-label="${esc(v.title)}" title="${esc(v.title)}"><img src="${thumb(v.youtube_id, "mqdefault")}" alt="" loading="lazy"></a>`).join("")}</div>
      </div></section>` : ""}
      <section class="wrap">
        <div class="toolbar">
          <div class="chips" role="group" aria-label="Kategoriyalar">
            <button class="chip" type="button" data-cat="all" aria-pressed="${p.cat === "all"}">Barchasi <small>${state.videos.length}</small></button>
            ${state.categories.map(c => `<button class="chip" type="button" data-cat="${esc(c.slug)}" aria-pressed="${p.cat === c.slug}">${esc(c.name)} <small>${c.videos}</small></button>`).join("")}
          </div>
          <label><span class="sr">Saralash</span><select id="sort">
            <option value="new">Avval yangilari</option><option value="popular">Ko'p ko'rilganlar</option><option value="old">Avval eskilari</option><option value="title">Nomi bo'yicha (A–Z)</option>
          </select></label>
        </div>
        <p class="count" id="count" aria-live="polite"></p>
        <div class="grid" id="grid">${skeleton(8)}</div>
        <nav class="pager" id="pager" aria-label="Sahifalar"></nav>
      </section>`;
    $("#sort").value = p.sort;
    $("#sort").addEventListener("change", e => setParams({ sort: e.target.value, page: 1 }));
    $$("[data-cat]").forEach(b => b.addEventListener("click", () => setParams({ cat: b.dataset.cat, page: 1 })));
    if (!state.loaded) return;   // yuklanish holati: skeleton ko'rinib turadi

    let list = search(p.q);
    if (p.cat !== "all") list = list.filter(x => x.v.category_slug === p.cat);
    const sorters = {
      new: (a, b) => (p.q ? b.score - a.score : 0) || String(b.v.created_at).localeCompare(String(a.v.created_at)) || b.v.id - a.v.id,
      old: (a, b) => String(a.v.created_at).localeCompare(String(b.v.created_at)) || a.v.id - b.v.id,
      popular: (a, b) => localViews(b.v) - localViews(a.v) || b.v.id - a.v.id,
      title: (a, b) => a.v.title.localeCompare(b.v.title),
    };
    list.sort(sorters[p.sort] || sorters.new);
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const page = Math.min(p.page, pages);
    const slice = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
    const catName = p.cat !== "all" ? state.categories.find(c => c.slug === p.cat)?.name : null;
    $("#count").textContent = list.length
      ? `${list.length} ta video${p.q ? ` «${p.q}» bo'yicha` : ""}${catName ? ` · ${catName}` : ""}${pages > 1 ? ` · ${page}/${pages}-sahifa` : ""}`
      : "";
    $("#grid").innerHTML = slice.length ? slice.map(x => card(x.v, p.q)).join("") : `<div class="empty" style="grid-column:1/-1">
        <div class="big" aria-hidden="true">🔍</div><h2>Hech narsa topilmadi</h2>
        <p class="muted">${p.q ? `«${esc(p.q)}» so'rovi bo'yicha` : "Bu kategoriyada"} video yo'q. So'zni qisqartiring yoki boshqa kategoriyani tanlang.</p>
        <button class="btn primary" type="button" id="resetAll">Barcha videolarni ko'rsatish</button></div>`;
    $("#resetAll")?.addEventListener("click", () => setParams({ q: "", cat: "all", page: 1 }));
    $("#pager").innerHTML = pages > 1 ? `
      <button class="btn" data-p="${page - 1}" ${page === 1 ? "disabled" : ""} aria-label="Oldingi sahifa">‹</button>
      ${Array.from({ length: pages }, (_, i) => `<button class="btn" data-p="${i + 1}" ${i + 1 === page ? 'aria-current="page"' : ""}>${i + 1}</button>`).join("")}
      <button class="btn" data-p="${page + 1}" ${page === pages ? "disabled" : ""} aria-label="Keyingi sahifa">›</button>` : "";
    $$("#pager [data-p]").forEach(b => b.addEventListener("click", () => { setParams({ page: +b.dataset.p }); }));
  }

  function pageVideo(id) {
    const v = state.byId.get(id);
    if (!v) {
      app.innerHTML = `<section class="wrap"><div class="empty" style="margin:40px 0"><div class="big">🎬</div><h2>Video topilmadi</h2>
        <p class="muted">Bu video o'chirilgan yoki havola noto'g'ri.</p><a class="btn primary" href="#/">Bosh sahifaga qaytish</a></div></section>`;
      return;
    }
    countView(v).then(() => { const el = $("#lv"); if (el) el.textContent = fmtNum(localViews(v)); });
    const rel = related(v);
    const date = fmtDate(v.created_at), pub = fmtDate(v.published_at), dur = fmtDur(v.duration_sec);
    app.innerHTML = `<div class="wrap watch">
      <div>
        <div class="player" id="player"><div class="player-msg" style="background-image:url('${thumb(v.youtube_id, "hqdefault")}')"><div>Pleyer yuklanmoqda…</div></div></div>
        <h1>${esc(v.title)}</h1>
        <div class="stat-row">
          <span><b>${esc(v.channel)}</b></span>
          <a class="badge" href="#/?cat=${esc(v.category_slug)}">${esc(v.category_name)}</a>
          <span><b id="lv">${fmtNum(localViews(v))}</b> marta ko'rildi (saytda)</span>
          ${v.yt_views != null ? `<span><b>${fmtNum(v.yt_views)}</b> YouTube'da</span>` : ""}
          ${dur ? `<span>Davomiyligi: <b>${dur}</b></span>` : ""}
          ${pub ? `<span>YouTube'ga yuklangan: ${pub}</span>` : ""}
          ${date ? `<span>Saytga qo'shilgan: ${date}</span>` : ""}
        </div>
        <div class="actions">
          <a class="btn" href="https://www.youtube.com/watch?v=${esc(v.youtube_id)}" target="_blank" rel="noopener">YouTube'da ochish ↗</a>
          <button class="btn" type="button" id="share">Havolani nusxalash</button>
          <a class="btn" href="#/">← Barcha videolar</a>
        </div>
        ${v.description ? `<div class="desc">${esc(v.description)}</div>` : ""}
      </div>
      <aside class="side" aria-label="Tavsiya etilgan videolar">
        <h2>Tavsiya etilgan videolar</h2>
        <div class="side-list">${rel.map(({ v: r, why }) => `<a class="rel" href="#/video/${esc(r.youtube_id)}">
          <div class="thumb"><img src="${thumb(r.youtube_id, "mqdefault")}" alt="" loading="lazy">${fmtDur(r.duration_sec) ? `<span class="dur">${fmtDur(r.duration_sec)}</span>` : ""}</div>
          <div><div class="vtitle">${esc(r.title)}</div><div class="vmeta">${esc(r.channel)}</div><div class="why">${esc(why)}</div></div></a>`).join("")}</div>
      </aside></div>`;
    document.title = `${v.title} — Video Manager`;
    $("#share").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); toast("Havola nusxalandi"); } catch { toast("Nusxalab bo'lmadi — manzil satridan nusxalang"); }
    });
    mountPlayer(v);
  }

  // YouTube iFrame API: xatolarni tushunarli xabarga aylantiramiz (US-07)
  const YT_ERRORS = {
    2: "Video ID noto'g'ri.",
    5: "Bu videoni brauzeringizda ijro etib bo'lmadi.",
    100: "Video topilmadi: u o'chirilgan yoki yopiq (private) qilingan.",
    101: "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan.",
    150: "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan.",
  };
  function playerError(v, text) {
    const box = $("#player");
    if (!box) return;
    box.innerHTML = `<div class="player-msg" style="background-image:url('${thumb(v.youtube_id)}')"><div>
      <p style="font-size:18px;font-weight:700;margin:0 0 8px">${esc(text)}</p>
      <a class="btn primary" href="https://www.youtube.com/watch?v=${esc(v.youtube_id)}" target="_blank" rel="noopener">YouTube'da ko'rish ↗</a></div></div>`;
  }
  let ytReady = null;
  function loadYT() {
    if (window.YT?.Player) return Promise.resolve();
    if (ytReady) return ytReady;
    ytReady = new Promise((res, rej) => {
      window.onYouTubeIframeAPIReady = res;
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = rej;
      document.head.append(s);
      setTimeout(() => rej(new Error("timeout")), 10000);
    });
    ytReady.catch(() => { ytReady = null; });
    return ytReady;
  }
  async function mountPlayer(v) {
    try { player?.destroy?.(); } catch {}
    try {
      await loadYT();
      if (!$("#player") || location.hash !== `#/video/${v.youtube_id}`) return;
      $("#player").innerHTML = '<div id="ytp"></div>';
      player = new YT.Player("ytp", {
        host: "https://www.youtube-nocookie.com",
        videoId: v.youtube_id,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: { onError: e => playerError(v, YT_ERRORS[e.data] || "Videoni ijro etishda xatolik yuz berdi.") },
      });
    } catch {
      playerError(v, "YouTube pleyerini yuklab bo'lmadi. Internet ulanishini tekshiring yoki videoni YouTube'da oching.");
    }
  }

  function pageAdminDemo() {
    app.innerHTML = `<section class="wrap" style="padding:32px 20px 48px;max-width:1000px">
      <h1 style="font-size:36px">Admin panel</h1>
      <p class="note">Siz hozir saytning <b>demo versiyasini</b> ko'ryapsiz (statik hosting, server yo'q). Admin panel xavfsizlik sababli faqat PHP + MySQL server versiyasida ishlaydi: parol xeshlangan holda saqlanadi, sessiya muddatli, har bir forma CSRF token bilan himoyalangan.</p>
      <div class="panel" style="margin-top:18px">
        <h2>Admin panel imkoniyatlari</h2>
        <ul>
          <li>Login va parol orqali kirish, 5 ta noto'g'ri urinishdan so'ng 15 daqiqaga bloklash</li>
          <li>YouTube havolasini qo'yib, sarlavha va kanalni avtomatik olish (YouTube Data API v3 yoki oEmbed, keshlangan)</li>
          <li>Videolarni qo'shish, tahrirlash va o'chirish (CRUD), qidiruv va sahifalash</li>
          <li>Kategoriyalarni boshqarish va statistika: videolar, kategoriyalar, ko'rishlar, eng ko'p ko'rilganlar</li>
        </ul>
        <p>O'rnatish yo'riqnomasi: <a href="https://github.com/gavharoyiminova190-lang/loyiha/tree/main/video#readme" target="_blank" rel="noopener">GitHub'dagi README</a>.</p>
      </div>
      <div class="shots">
        ${[["login", "Kirish sahifasi"], ["dashboard", "Boshqaruv paneli va statistika"], ["form", "Video qo'shish: har bir maydon tekshiriladi"]]
          .map(([f, c]) => `<figure><img src="screens/${f}.png" alt="${c}" loading="lazy" onerror="this.closest('figure').remove()"><figcaption>${c}</figcaption></figure>`).join("")}
      </div></section>`;
  }

  // ---------- Marshrutlash ----------
  function route() {
    const h = location.hash;
    const m = h.match(/^#\/video\/([A-Za-z0-9_-]{11})/);
    if (!m) { try { player?.destroy?.(); } catch {} player = null; document.title = "YouTube Video Manager — o'zbek tilidagi videokontent platformasi"; }
    if (state.error) {
      app.innerHTML = `<section class="wrap"><div class="empty" style="margin:40px 0"><div class="big">⚠️</div><h2>Ma'lumotlarni yuklab bo'lmadi</h2>
        <p class="muted">${esc(state.error)}</p><button class="btn primary" onclick="location.reload()">Qayta urinish</button></div></section>`;
      return;
    }
    if (m) { if (state.loaded) pageVideo(m[1]); else app.innerHTML = `<div class="wrap watch"><div class="player sk"></div></div>`; }
    else if (h === "#/admin") pageAdminDemo();
    else pageHome();
  }

  // ---------- Hodisalar ----------
  let tmr;
  $("#q").addEventListener("input", e => {
    $("#qClear").hidden = !e.target.value;
    clearTimeout(tmr);
    tmr = setTimeout(() => {
      const onHome = !/^#\/(video|admin)/.test(location.hash);
      if (onHome) setParams({ q: e.target.value.trim(), page: 1 }, true);
    }, 200);
  });
  $("#searchForm").addEventListener("submit", e => { e.preventDefault(); setParams({ q: $("#q").value.trim(), page: 1, cat: params().cat }); app.focus(); });
  $("#qClear").addEventListener("click", () => { $("#q").value = ""; $("#qClear").hidden = true; setParams({ q: "", page: 1 }); $("#q").focus(); });
  $("#themeBtn").addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("vm.theme", next); } catch {}
  });
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $("#q").focus(); }
  });
  window.addEventListener("hashchange", () => { route(); if (!location.hash.includes("?")) window.scrollTo(0, 0); });

  route();   // darhol skeleton (yuklanish holati)
  load().then(data => {
    state.videos = data.videos || [];
    state.categories = (data.categories || []).filter(c => +c.videos > 0 || state.mode === "server");
    state.byId = new Map(state.videos.map(v => [v.youtube_id, v]));
    state.loaded = true;
    if (state.mode === "demo") {
      $("#adminLink").setAttribute("href", "#/admin");
      $("#modeNote").innerHTML = `<span class="badge">Demo</span> Statik versiya · to'liq versiya: PHP + MySQL`;
    } else {
      $("#modeNote").textContent = "Server versiyasi · PHP";
    }
    route();
  }).catch(err => { state.error = err.message; route(); });
})();
