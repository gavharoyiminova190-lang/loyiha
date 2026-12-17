import * as M from './metrics.js';
import * as S from './store.js';
import { simulate, SSENARIY, FARAZ } from './sim.js';
import { cfdChart, dots, bars, setWidth, RAMP, SC } from './charts.js';

const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
let st = S.load(), warned = false;

export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v);
  }
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}
const num = (x, d = 1) => x == null ? '–' : x.toFixed(d).replace('.', ',');
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3800); };
const commit = () => { if (!S.save(st) && !warned) { warned = true; toast('Brauzer xotirasi yopiq. Ishni saqlash uchun “Eksport”dan foydalaning.'); } };

function move(id, to, focus) {
  const r = S.moveCard(st, id, to);
  if (r.ok) commit(); else toast(r.why);
  doska();
  if (focus) $(`[data-id="${id}"] .t`)?.focus();
}

function cardEl(c) {
  const col = S.curCol(c), i = M.IDX[col], now = Date.now();
  const days = (now - c.history.at(-1).at) / M.DAY, cyc = M.cycleTime(c);
  const info = col === 'bajarildi' ? `${num(cyc)} kunda tugadi` : days < 1 ? 'shu ustunda 1 kundan kam' : `shu ustunda ${Math.floor(days)} kun`;
  const n = el('div', { className: 'k', draggable: true, 'data-id': c.id,
    ondragstart: e => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; n.classList.add('drag'); },
    ondragend: () => n.classList.remove('drag') },
    el('button', { className: 't', type: 'button', onclick: () => edit(c), title: 'Kartani ochish' }, c.title),
    el('div', { className: 'm' }, [c.type, c.owner, info].filter(Boolean).join(' · ')),
    c.blocked && el('div', { className: 'x' }, 'To‘siq: ' + c.blocked),
    el('div', { className: 'mv' },
      i > 0 && el('button', { type: 'button', 'aria-label': `“${c.title}”ni ${M.COLS[i - 1].name} ustuniga qaytarish`, onclick: () => move(c.id, M.COLS[i - 1].id, true) }, '←'),
      i < 4 && el('button', { type: 'button', 'aria-label': `“${c.title}”ni ${M.COLS[i + 1].name} ustuniga o‘tkazish`, onclick: () => move(c.id, M.COLS[i + 1].id, true) }, '→')));
  return n;
}

function doska() {
  const x = $('.board')?.scrollLeft ?? 0;
  const cols = M.COLS.map(k => {
    let cards = st.cards.filter(c => S.curCol(c) === k.id);
    if (k.id === 'bajarildi') cards = cards.sort((a, b) => b.history.at(-1).at - a.history.at(-1).at);
    const lim = st.limits[k.id], full = lim > 0 && cards.length >= lim;
    const sec = el('section', { className: 'col', 'aria-label': `${k.name}, ${cards.length} ta karta`,
      ondragover: e => { e.preventDefault(); sec.classList.add(full ? 'no' : 'over'); },
      ondragleave: e => { if (!sec.contains(e.relatedTarget)) sec.classList.remove('over', 'no'); },
      ondrop: e => { e.preventDefault(); move(e.dataTransfer.getData('text/plain'), k.id); } },
      el('div', { className: 'ch' }, el('h2', {}, k.name),
        k.id in S.LIMITS
          ? el('label', { className: 'lim' }, `${cards.length} /`, el('input', { type: 'number', min: 0, max: 99, value: lim, title: '0: limitsiz', 'aria-label': `${k.name} WIP limiti (0: limitsiz)`,
            onchange: e => { const v = Math.round(+e.target.value); st.limits[k.id] = v >= 0 && v <= 99 ? v : lim; commit(); doska(); } }))
          : el('span', { className: 'lim' }, cards.length)),
      full && el('div', { className: 'full' }, cards.length > lim ? 'Limitdan oshgan' : 'Limit to‘ldi'),
      cards.length ? cards.map(cardEl) : el('p', { className: 'empty' }, k.id === 'reja' && !st.cards.length ? 'Birinchi kartani qo‘shing.' : 'Bu yerda karta yo‘q.'));
    return sec;
  });
  app.replaceChildren(
    el('div', { className: 'head' },
      el('div', {}, el('h1', {}, 'Doska'), el('p', {}, 'Kartani suring yoki ← → tugmalari bilan ko‘chiring. Ustun limiti to‘lsa, yangi karta kirmaydi.')),
      el('div', { className: 'acts' },
        el('button', { className: 'b p', onclick: () => edit() }, 'Karta qo‘shish'),
        el('button', { className: 'b', onclick: exportJson }, 'Eksport'),
        el('button', { className: 'b', onclick: importJson }, 'Import'),
        st.demo ? el('button', { className: 'b', onclick: () => { st = { cards: [], limits: { ...S.LIMITS }, demo: false }; commit(); doska(); } }, 'Bo‘sh doska ochish')
          : el('button', { className: 'b', onclick: () => ask('Namunani yuklash', 'Hozirgi doska o‘chib, o‘rniga namuna yuklanadi. Kerak bo‘lsa, avval eksport qiling.', 'Namunani yuklash', () => { st = S.demo(); commit(); doska(); }) }, 'Namunani yuklash'))),
    st.demo && el('p', { className: 'note' }, 'Bu namuna doska. Kartalar vaqti simulyatsiyadan olingan, haqiqiy jamoaniki emas.'),
    el('div', { className: 'board' }, cols));
  $('.board').scrollLeft = x;
}

function ask(title, text, yes, fn) {
  dlg.replaceChildren(el('h2', { id: 'dlgT' }, title), el('p', { style: 'margin-bottom:16px' }, text),
    el('div', { className: 'acts' }, el('button', { className: 'b p', onclick: () => { dlg.close(); fn(); } }, yes), el('button', { className: 'b', onclick: () => dlg.close() }, 'Bekor qilish')));
  dlg.showModal();
}

function edit(c) {
  const f = { title: c?.title ?? '', type: c?.type ?? 'Maqola', owner: c?.owner ?? '', note: c?.note ?? '', blocked: c?.blocked ?? '' };
  const inp = (k, a = {}) => el('input', { name: k, value: f[k], ...a });
  const err = el('p', { className: 'err', role: 'alert' });
  const form = el('form', { className: 'f', onsubmit: e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(form));
    try {
      const n = S.newCard(v);
      if (c) Object.assign(c, { title: n.title, type: n.type, owner: n.owner, note: n.note, blocked: (v.blocked ?? '').trim().slice(0, 120) }); else st.cards.push(n);
      commit(); dlg.close(); doska();
    } catch (x) { err.textContent = x.message; }
  } },
    el('h2', { id: 'dlgT', style: 'margin:0' }, c ? 'Kartani tahrirlash' : 'Yangi karta'),
    el('label', {}, 'Nomi', inp('title', { maxLength: 120, autofocus: true })),
    el('label', {}, 'Turi', el('select', { name: 'type' }, S.TURLAR.map(t => el('option', { selected: t === f.type }, t)))),
    el('label', {}, 'Mas’ul', inp('owner', { maxLength: 40 })),
    el('label', {}, 'Izoh', el('textarea', { name: 'note', rows: 3, maxLength: 500, value: f.note })),
    c && el('label', {}, 'To‘siq sababi (bo‘sh bo‘lsa, to‘siq yo‘q)', inp('blocked', { maxLength: 120 })), err,
    el('div', { className: 'acts' }, el('button', { className: 'b p' }, c ? 'Saqlash' : 'Qo‘shish'), el('button', { className: 'b', type: 'button', onclick: () => dlg.close() }, 'Bekor qilish'),
      c && el('button', { className: 'b d', type: 'button', onclick: () => ask('Kartani o‘chirish', `“${c.title}” va uning tarixi o‘chiriladi. Buni qaytarib bo‘lmaydi.`, 'O‘chirish', () => { st.cards = st.cards.filter(x => x !== c); commit(); doska(); }) }, 'O‘chirish')));
  dlg.replaceChildren(form); dlg.showModal();
}

function exportJson() {
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(st, null, 2)], { type: 'application/json' })), download: 'oqim-doska.json' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importJson() {
  const i = el('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    if (!i.files[0]) return;
    try { const n = S.parseBoard(await i.files[0].text()); ask('Doskani almashtirish', `Fayldagi ${n.cards.length} ta karta hozirgi doska o‘rniga yuklanadi.`, 'Almashtirish', () => { st = n; commit(); doska(); }); }
    catch (e) { toast(e.message); }
  } }); i.click();
}

const stat = (v, name, hint) => el('div', { className: 's' }, el('b', {}, v), el('em', {}, name), el('span', {}, hint));
const tbl = (head, rows) => el('div', { className: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, head.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, rows.map(r => el('tr', {}, r.map(x => el('td', {}, x)))))));

function metrika() {
  const now = Date.now(), s = M.summary(st.cards, now), done = st.cards.filter(c => M.doneAt(c) !== null);
  const head = el('div', { className: 'head' }, el('div', {}, el('h1', {}, 'Metrikalar'), el('p', {}, 'Barcha son doskadagi kartalar tarixidan hisoblanadi. Vaqt birligi: kun.')));
  const note = st.demo && el('p', { className: 'note' }, 'Namuna doska: raqamlar simulyatsiyadan olingan.');
  if (!done.length) return app.replaceChildren(head, el('p', { className: 'panel' }, 'Hali tugagan karta yo‘q. Birinchi karta “Bajarildi”ga yetgach, metrikalar shu yerda chiqadi.'));
  const rows = M.cfd(st.cards, s.from, now), daily = M.dailyThroughput(st.cards, s.from, now), left = s.total - s.done, f = M.forecast(daily, left);
  const full = app.clientWidth - 2 * parseFloat(getComputedStyle(app).paddingLeft) - 36, half = full >= 840 ? (full - 52) / 2 : full;
  setWidth(full); const cfdSvg = cfdChart(rows); setWidth(half);
  app.replaceChildren(head, note || '',
    el('div', { className: 'stats' },
      stat(num(s.leadMean), 'Lead time, kun', `85 foizi ${num(s.lead85)} kundan oshmagan`),
      stat(num(s.cycleMean), 'Cycle time, kun', `85 foizi ${num(s.cycle85)} kundan oshmagan`),
      stat(num(s.perWeek), 'Haftasiga tugagan karta', `jami ${s.done} ta, ${num(s.days, 0)} kunda`),
      stat(s.wip, 'Hozir ishda (WIP)', `o‘rtacha ${num(s.avgWip)}`)),
    el('div', { className: 'panel' }, el('h2', {}, 'Yig‘ma oqim diagrammasi'), el('p', {}, 'Qatlam kengaysa, shu bosqichda ish to‘planyapti. Hammasi parallel ko‘tarilsa, oqim barqaror.'),
      el('div', { className: 'leg' }, M.COLS.map((c, i) => el('span', {}, el('i', { style: 'background:' + RAMP[i] }), c.name))), cfdSvg,
      el('details', {}, el('summary', {}, 'Jadval ko‘rinishi'), tbl(['Kun', ...M.COLS.map(c => c.name)], rows.map((r, i) => [i, ...M.COLS.map(c => r[c.id])])))),
    el('div', { className: 'two' },
      el('div', { className: 'panel' }, el('h2', {}, 'Har bir kartaning cycle time’i'), el('p', {}, 'Punktir chiziq: kartalarning 85 foizi shu muddatdan oshmagan. Undan yuqoridagilarni retrospektivada ko‘ring.'),
        dots(done.map(c => ({ x: (M.doneAt(c) - s.from) / M.DAY, y: M.cycleTime(c), name: c.title })), s.cycle85)),
      el('div', { className: 'panel' }, el('h2', {}, 'Kunlik o‘tkazuvchanlik'), el('p', {}, 'Har kuni nechta karta tugagan.'), bars(daily))),
    el('div', { className: 'panel' }, el('h2', {}, 'Qolgan ish qachon tugaydi?'),
      el('p', { style: 'margin-bottom:0;color:inherit' }, !left ? 'Doskadagi hamma ish tugagan.' : f ? `Qolgan ${left} ta karta 50 foiz ehtimol bilan ${f.p50} kun ichida, 85 foiz ehtimol bilan ${f.p85} kun ichida tugaydi. Hisob o‘tgan kunlardagi tezlikdan 2000 marta tasodifiy tanlashga asoslangan.` : 'Bashorat uchun ma’lumot kam.')));
}

const P = { writers: 2, perDay: 1.5, switchLoss: 10 };
const avgRun = sc => {
  const a = Array.from({ length: 100 }, (_, i) => { const { cards, end } = simulate(sc, i + 1, { writers: P.writers, perDay: P.perDay, switchLoss: P.switchLoss / 100 });
    return [M.mean(cards.map(M.totalTime)), M.mean(cards.map(M.cycleTime)), M.avgWip(cards, 0, end), end / M.DAY]; });
  return a[0].map((_, i) => M.mean(a.map(r => r[i])));
};
function tajriba() {
  const out = el('div');
  const draw = () => {
    const r = Object.entries(SSENARIY).map(([k, sc]) => [sc.name, ...avgRun(sc)]), max = Math.max(...r.map(x => x[1]));
    out.replaceChildren(el('div', { className: 'panel' }, el('h2', {}, 'G‘oyadan tayyor maqolagacha o‘rtacha necha kun?'),
      el('div', { style: 'margin:14px 0' }, r.map((x, i) => el('div', { style: 'margin-bottom:12px' }, el('div', {}, x[0], ': ', el('b', {}, num(x[1]) + ' kun')), el('div', { style: `height:18px;border-radius:0 4px 4px 0;background:${SC[i]};width:${x[1] / max * 100}%` })))),
      tbl(['Ssenariy', 'Umumiy vaqt, kun', 'Cycle time, kun', 'O‘rtacha WIP', '30 ta karta, kun'], r.map(x => [x[0], ...x.slice(1).map(v => num(v))]))));
  };
  const rg = (k, name, min, max, step, u) => { const o = el('output', {}, lbl(P[k]) + u); return el('label', {}, name, o, el('input', { type: 'range', min, max, step, value: P[k], oninput: e => { P[k] = +e.target.value; o.textContent = lbl(P[k]) + u; draw(); } })); };
  app.replaceChildren(el('div', { className: 'head' }, el('div', {}, el('h1', {}, 'Tajriba: WIP limiti nimani o‘zgartiradi?'), el('p', {}, '30 ta maqola, 1 muharrir. Har ssenariy 100 marta hisoblanadi va o‘rtachasi olinadi. Bu model, haqiqiy jamoa o‘lchovi emas.'))),
    el('div', { className: 'panel ctl' }, rg('writers', 'Mualliflar soni', 2, 4, 1, ''), rg('perDay', 'Kuniga yangi mavzu', 0.5, 3, 0.5, ''), rg('switchLoss', 'Ish almashtirish yo‘qotishi', 0, 25, 5, '%')), out,
    el('div', { className: 'panel' }, el('h2', {}, 'Ssenariylar'), el('p', { style: 'margin-bottom:0' }, `Limitsiz: har kim birdaniga ${FARAZ.maxParallel} tagacha kartani yuritadi. WIP limiti: Tayyor 4, Jarayonda 2, Tekshiruv 2. Uchinchisida Tekshiruv limiti 3 va bo‘sh qolgan muallif hamkasbining matnini tekshiradi.`)));
  draw();
}

const lbl = v => String(v).replace('.', ',');
const pages = { doska, metrika, tajriba };
function route() {
  const k = location.hash.slice(1), p = Object.hasOwn(pages, k) ? k : 'doska';
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  pages[p]();
}
let rt; addEventListener('resize', () => { if (location.hash !== '#metrika') return; clearTimeout(rt); rt = setTimeout(metrika, 200); });
addEventListener('hashchange', () => { if (location.hash === '#app') return; route(); scrollTo(0, 0); });
route();
