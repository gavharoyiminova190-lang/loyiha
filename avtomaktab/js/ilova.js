import { ulan, sorov, rejim, yangidan } from './ulanish.js';

const $ = s => document.querySelector(s);
const xom = Symbol(); // ishonchli HTML belgisi
const h = (q, ...v) => ({ [xom]: q.reduce((a, s, i) => a + uz(s) + (i < v.length ? chiqar(v[i]) : ''), '') });
const chiqar = v => Array.isArray(v) ? v.map(chiqar).join('') : v == null || v === false ? '' : typeof v === 'object' && xom in v ? v[xom]
  : uz(String(v)).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uz = t => t.replace(/([oOgG])'/g, '$1‘').replace(/'/g, '’');
const KUN = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], KUNLAR = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const HOLAT = { rejalashtirilgan: 'rejada', otkazildi: "o'tkazildi", kelmadi: 'kelmadi', bekor: 'bekor qilingan' };
const USUL = { naqd: 'naqd', karta: 'karta', otkazma: "o'tkazma" };
const AMAL = { mashgulot_yozildi: "Mashg'ulotga yozildi", mashgulot_bekor: "Mashg'ulot bekor qilindi", natija_kiritildi: 'Natija kiritildi', tolov_qabul: "To'lov qabul qilindi",
  oquvchi_qoshildi: "O'quvchi qo'shildi", hisob_bloklandi: 'Hisob bloklandi', parol_almashdi: 'Parol almashtirildi', ish_vaqti_ozgardi: "Ish vaqti o'zgardi",
  avtomobil_qoshildi: "Avtomobil qo'shildi", avtomobil_soz: 'Avtomobil soz', avtomobil_tamirda: "Avtomobil ta'mirga olindi" };
const som = n => Number(n).toLocaleString('ru-RU').replace(/[\s,]/g, '\u00a0') + " so'm";
const utc = s => new Date(s.slice(0, 10) + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const qosh = (s, n) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const hkun = s => (utc(s).getUTCDay() + 6) % 7;
const sana = s => `${+s.slice(8, 10)}-${OY[+s.slice(5, 7) - 1]}`;
const soat = m => `${m.boshlanish.slice(11)}–${m.tugash.slice(11)}`;
const yorliq = x => h`<span class="yorliq ${x}">${HOLAT[x] || (x === 'tamirda' ? "ta'mirda" : x)}</span>`;

const SAHIFA = {
  oquvchi: [['bosh', 'Bosh sahifa'], ['yozilish', 'Yozilish'], ['jadvalim', "Mashg'ulotlarim"], ['tolovim', "To'lovlarim"]],
  instruktor: [['kunim', 'Kunlik jadval'], ['ishvaqti', 'Ish vaqtim']],
  administrator: [['kunlik', 'Kunlik jadval'], ['oquvchilar', "O'quvchilar"], ['avtopark', 'Avtopark'], ['instruktorlar', 'Instruktorlar']],
  kassir: [['kassa', "To'lov qabul qilish"], ['tolovlar', "To'lovlar"]],
  direktor: [['hisobot', 'Oylik hisobot'], ['tolovlar', "To'lovlar"], ['kunlik', 'Kunlik jadval'], ['avtopark', 'Avtopark'], ['audit', 'Audit jurnali']],
};
let kalit = null, men = null, sahifa = '', H = {}, navbat = 0;
const eslab = { ol() { try { return sessionStorage.getItem('avtomaktab-kalit'); } catch { return null; } }, qoy(v) { try { v ? sessionStorage.setItem('avtomaktab-kalit', v) : sessionStorage.removeItem('avtomaktab-kalit'); } catch { /* */ } } };

class Rad extends Error {}
async function api(metod, yol, o = {}) {
  const { kod, javob } = await sorov(metod, yol, { ...o, kalit });
  if (kod === 401 && kalit) { kalit = null; eslab.qoy(null); kirish("Vaqt tugadi. Qaytadan kiring."); throw new Rad(''); }
  if (kod === 0 || kod >= 400) throw new Rad(javob.xato || 'Xato yuz berdi');
  return javob;
}
let taymer;
function xabarcha(t) { $('#xabarcha').innerHTML = h`<div>${t}</div>`[xom]; clearTimeout(taymer); taymer = setTimeout(() => $('#xabarcha').innerHTML = '', 4500); }
function oyna(ich) { const d = $('#oyna'); d.innerHTML = ich[xom]; if (!d.open) d.showModal(); return d; }
const yop = () => $('#oyna').open && $('#oyna').close();

// ---------- kirish ----------
const NAMUNA = [['oquvchi1', "O'quvchi"], ['instruktor1', 'Instruktor'], ['admin', 'Administrator'], ['kassir', 'Kassir'], ['direktor', 'Direktor']];
function kirish(xato = '') {
  men = null; yop();
  $('#ilova').innerHTML = h`<div class="kirish"><section class="yol"><div><h1>Haydash jadvali bitta joyda</h1>
    <p>O'quvchi bo'sh vaqtni o'zi tanlaydi, instruktor natijani shu zahoti kiritadi, bitta mashinaga ikki kishi yozilib qolmaydi.</p></div>
    <svg viewBox="0 0 600 260" aria-hidden="true"><path d="M250 0h100l250 260H0z" fill="#083f78"/><path d="M296 0h8l3 40h-14zM291 62h18l5 54h-28zM284 142h32l8 118h-48z" fill="#fff"/><path d="M250 0L0 260M350 0l250 260" stroke="#fff" stroke-width="5" fill="none"/></svg></section>
    <form class="shakl" data-shakl="kirish"><h1>Kirish</h1><div class="xato" role="alert">${xato}</div>
    <label>Login yoki telefon<input name="login" autocomplete="username" required placeholder="+998 90 123 45 67"></label>
    <label>Parol<input name="parol" type="password" autocomplete="current-password" required></label>
    <div class="amal"><button class="tugma">Kirish</button></div>
    <h2>Namunaviy hisoblar</h2><p class="xira">Bosing, login va parol o'zi yoziladi. Barcha ism va raqamlar o'ylab topilgan.</p>
    <div class="namunalar">${NAMUNA.map(([l, t]) => h`<button type="button" data-namuna="${l}">${t}</button>`)}</div></form></div>`[xom];
}

async function ichkari(s) {
  men = await api('GET', '/men');
  ochiq(s && SAHIFA[men.rol].some(x => x[0] === s) ? s : SAHIFA[men.rol][0][0]);
}
async function ochiq(s, yangilash = true) {
  sahifa = s; const n = ++navbat;
  if (location.hash.slice(1) !== s) history.replaceState(null, '', '#' + s);
  try {
    if (yangilash) men = await api('GET', '/men');
    const ich = await KORINISH[s]();
    if (n !== navbat) return; // foydalanuvchi boshqa sahifaga o'tib ketgan
    const fokus = document.activeElement?.dataset?.sahifa;
    $('#ilova').innerHTML = h`<div class="qobiq"><aside class="yon"><b>Avtomaktab</b><div class="kim">${men.fio}</div>
      <nav aria-label="Bo'limlar">${[...SAHIFA[men.rol], ['xabarlar', 'Xabarlar'], ['sozlama', 'Parol']].map(([k, t]) => h`<button data-sahifa="${k}" ${k === s ? h`aria-current="page"` : ''}>${t}${k === 'xabarlar' && men.yangi_xabar ? h`<span class="son">${men.yangi_xabar}</span>` : ''}</button>`)}</nav>
      <div class="oxir"><button data-amal="chiqish">Chiqish</button></div></aside>
      <main>${rejim === 'brauzer' && h`<div class="demo"><span>Namoyish rejimi: ma'lumotlar faqat shu brauzerda saqlanadi.</span><button class="tugma bosh" data-amal="yangidan">Boshidan boshlash</button></div>`}${ich}</main></div>`[xom];
    if (fokus) $(`[data-sahifa="${fokus}"]`)?.focus();
  } catch (e) { if (!(e instanceof Rad)) throw e; if (e.message) xabarcha(e.message); }
}

// ---------- ko'rinishlar ----------
const mashkarta = (m, qoshimcha) => h`<div class="karta qator"><div><b>${sana(m.boshlanish)}, ${KUNLAR[hkun(m.boshlanish)].toLowerCase()}, ${soat(m)}</b><div class="xira">${m.instruktor}, ${m.model} (${m.davlat_raqami})</div>${m.izoh && h`<div>${m.izoh}</div>`}</div><div class="qator">${m.baho && h`<b>baho ${m.baho}</b>`}${yorliq(m.holat)}${qoshimcha}</div></div>`;
const kunlar = (tanlangan, bosh) => h`<div class="kunlar" role="group" aria-label="Kun tanlash">${[...Array(7)].map((_, i) => { const d = qosh(bosh, i); return h`<button data-kun="${d}" aria-pressed="${d === tanlangan}">${KUN[hkun(d)]}<br><b>${+d.slice(8)}</b></button>`; })}</div>`;
const bugun = () => men.vaqt.slice(0, 10);
const jadvalcha = (bosh, qatorlar, bosh_matn) => qatorlar.length ? h`<div class="aylan"><table><thead><tr>${bosh.map(b => h`<th ${b[0] === '>' ? h`class="r"` : ''}>${b.replace('>', '')}</th>`)}</tr></thead><tbody>${qatorlar}</tbody></table></div>` : h`<p class="karta">${bosh_matn}</p>`;

function soatlar(o) {
  return h`<div class="karta"><div class="qator"><b>Amaliy soatlar</b><span>${o.otilgan} / ${o.reja}</span></div><div class="olchov"><i style="width:${o.otilgan / o.reja * 100}%"></i><i style="width:${o.rejada / o.reja * 100}%"></i></div>
    <span class="xira">O'tilgan ${o.otilgan}, rejada ${o.rejada}, qolgan ${o.qolgan} soat</span></div>`;
}
const pul = o => h`<div class="karta"><div class="qator"><b>To'lov qoldig'i</b><b>${som(o.qoldiq)}</b></div><div class="olchov"><i style="width:${Math.min(100, o.tolangan / o.narx * 100)}%"></i></div><span class="xira">To'langan ${som(o.tolangan)}. Bu ${o.yetadi} soatga yetadi.</span></div>`;

const KORINISH = {
  async bosh() {
    const o = men.oquvchi, m = (await api('GET', '/mashgulotlar')).filter(x => x.holat === 'rejalashtirilgan' && x.tugash > men.vaqt).reverse()[0];
    return h`<h1>Salom, ${men.fio}</h1><div class="ikki"><div class="keyingi">${m ? h`Keyingi mashg'ulot<b>${sana(m.boshlanish)}, ${m.boshlanish.slice(11)}</b>${m.instruktor}, ${m.model} (${m.davlat_raqami})` : h`<b>Rejada mashg'ulot yo'q</b>Bo'sh vaqtlardan birini tanlang.`}</div>
      <div class="roy">${soatlar(o)}${pul(o)}</div></div><div class="amal"><button class="tugma" data-sahifa="yozilish">Mashg'ulotga yozilish</button></div><p class="xira" style="margin-top:16px">Guruh ${o.guruh}, ${o.toifa} toifa</p>`;
  },
  async yozilish() {
    H.bosh ??= bugun(); H.kun ??= bugun();
    const s = H.slot = await api('GET', '/slotlar', { param: { sana: H.kun } });
    return h`<h1>Bo'sh vaqtlar</h1><div class="qator" style="margin-bottom:10px"><button class="tugma bosh" data-hafta="-7" ${H.bosh <= bugun() ? h`disabled` : ''}>Oldingi hafta</button><b>${sana(H.kun)}, ${KUNLAR[hkun(H.kun)].toLowerCase()}</b><button class="tugma bosh" data-hafta="7">Keyingi hafta</button></div>${kunlar(H.kun, H.bosh)}
      ${s.length ? h`<div class="slotlar">${s.map((x, i) => h`<button class="slot" data-slot="${i}"><b>${soat(x)}</b>${x.instruktor}<br><span class="xira">${x.model}, ${x.uzatma}</span></button>`)}</div>` : h`<div class="karta"><b>Bu kunda bo'sh vaqt yo'q.</b><p>Boshqa kunni tanlang yoki kutish ro'yxatiga yoziling. Joy bo'shasa, xabar keladi.</p><button class="tugma" data-amal="kutish">Shu kunni kutish</button></div>`}`;
  },
  async jadvalim() {
    const r = await api('GET', '/mashgulotlar'), k = r.filter(m => m.holat === 'rejalashtirilgan').reverse(), o = r.filter(m => m.holat !== 'rejalashtirilgan');
    return h`<h1>Mashg'ulotlarim</h1><h2>Rejada</h2><div class="roy">${k.length ? k.map(m => mashkarta(m, m.bekor_mumkin ? h`<button class="tugma xavf" data-bekor="${m.mashgulot_id}" data-nom="${sana(m.boshlanish)}, ${m.boshlanish.slice(11)}">Bekor qilish</button>` : m.soat_qoldi >= 0 && h`<span class="xira">${m.soat_qoldi} soat qoldi. Bekor qilish uchun administratorga ayting.</span>`)) : h`<p class="karta">Rejada mashg'ulot yo'q.</p>`}</div>
      <h2>O'tgan mashg'ulotlar</h2><div class="roy">${o.length ? o.map(m => mashkarta(m)) : h`<p class="karta">Hali mashg'ulot o'tilmagan.</p>`}</div>`;
  },
  async tolovim() {
    const t = await api('GET', '/tolovlar');
    return h`<h1>To'lovlarim</h1>${pul(men.oquvchi)}<h2>Qabul qilingan to'lovlar</h2>${jadvalcha(['Kvitansiya', 'Sana', 'Usul', '>Summa'], t.map(p => h`<tr><td>№ ${p.tolov_id}</td><td>${sana(p.vaqt)}</td><td>${USUL[p.usul]}</td><td class="r">${som(p.summa)}</td></tr>`), "To'lov qabul qilinmagan.")}`;
  },
  async kunim() {
    H.kun ??= bugun(); const r = (await api('GET', '/mashgulotlar', { param: { sana: H.kun } })).filter(m => m.holat !== 'bekor').reverse(); H.r = r;
    return h`<h1>Kunlik jadval</h1>${kunlar(H.kun, qosh(H.kun, -hkun(H.kun)))}<div class="amal" style="margin:0 0 14px"><button class="tugma bosh" data-sur="-7">Oldingi hafta</button><button class="tugma bosh" data-sur="7">Keyingi hafta</button></div>
      <div class="roy">${r.length ? r.map((m, i) => h`<div class="karta qator"><div><b>${soat(m)}, ${m.oquvchi}</b><div class="xira">${m.telefon}, ${m.model} (${m.davlat_raqami})</div>${m.izoh && h`<div>${m.izoh}</div>`}</div><div class="qator">${m.baho && h`<b>baho ${m.baho}</b>`}${yorliq(m.holat)}${m.natija_mumkin && h`<button class="tugma ${m.holat === 'rejalashtirilgan' ? '' : 'bosh'}" data-natija="${i}">${m.holat === 'rejalashtirilgan' ? 'Natija kiritish' : 'Tuzatish'}</button>`}</div></div>`) : h`<p class="karta">Bu kunda mashg'ulot yo'q.</p>`}</div>`;
  },
  async ishvaqti() {
    const v = Object.fromEntries((await api('GET', '/ish-vaqti')).map(k => [k.hafta_kuni, k]));
    return h`<h1>Ish vaqtim</h1><p>O'quvchilar faqat shu vaqtlarga yozila oladi. Oldin yozilgan mashg'ulotlar o'zgarmaydi.</p><form class="karta" data-shakl="ishvaqti">${KUNLAR.map((n, i) => { const k = v[i + 1]; return h`<div class="vaqt"><label><input type="checkbox" name="k${i + 1}" ${k ? h`checked` : ''}>${n}</label><input type="time" name="a${i + 1}" value="${k?.boshlanish || '08:00'}" aria-label="${n}, boshlanish"><input type="time" name="b${i + 1}" value="${k?.tugash || '18:00'}" aria-label="${n}, tugash"></div>`; })}<div class="xato" role="alert"></div><div class="amal"><button class="tugma">Saqlash</button></div></form>`;
  },
  async kunlik() {
    H.kun ??= bugun(); const [r, ins] = await Promise.all([api('GET', '/mashgulotlar', { param: { sana: H.kun } }), api('GET', '/instruktorlar')]);
    const d = hkun(H.kun) + 1, ish = ins.map(i => ({ ...i, v: i.ish_vaqti.find(k => k.hafta_kuni === d) })).filter(i => i.v || r.some(m => m.instruktor_id === i.instruktor_id && m.holat !== 'bekor'));
    const adm = men.rol === 'administrator', soatlar = [8, 10, 12, 14, 16, 18].map(x => String(x).padStart(2, '0') + ':00');
    const boshqa = r.filter(m => m.holat !== 'bekor' && !soatlar.includes(m.boshlanish.slice(11))).map(m => m.boshlanish.slice(11));
    const qat = [...new Set([...soatlar, ...boshqa])].sort();
    return h`<h1>Kunlik jadval</h1>${kunlar(H.kun, qosh(H.kun, -hkun(H.kun)))}<div class="amal" style="margin:0 0 14px"><button class="tugma bosh" data-sur="-7">Oldingi hafta</button><button class="tugma bosh" data-sur="7">Keyingi hafta</button>${adm && h`<button class="tugma" data-amal="yozdirish">O'quvchini yozish</button>`}</div>
      ${ish.length ? h`<div class="aylan"><table class="jadval"><thead><tr><th>Vaqt</th>${ish.map(i => h`<th>${i.fio}</th>`)}</tr></thead><tbody>${qat.map(s => h`<tr><th>${s}</th>${ish.map(i => { const m = r.find(m => m.instruktor_id === i.instruktor_id && m.holat !== 'bekor' && m.boshlanish.slice(11) === s); return m ? h`<td class="band"><b>${m.oquvchi}</b><br><span class="xira">${m.model}</span> ${yorliq(m.holat)}${adm && m.bekor_mumkin && h`<br><button class="tugma xavf" style="margin-top:6px" data-bekor="${m.mashgulot_id}" data-nom="${m.oquvchi}, ${m.boshlanish.slice(11)}">Bekor qilish</button>`}</td>` : !i.v || s < i.v.boshlanish || s >= i.v.tugash ? h`<td class="yoq">ish vaqti emas</td>` : h`<td>bo'sh</td>`; })}</tr>`)}</tbody></table></div>` : h`<p class="karta">Bu kunda instruktorlar ishlamaydi.</p>`}`;
  },
  async oquvchilar() {
    const [r, g] = await Promise.all([api('GET', '/oquvchilar'), api('GET', '/guruhlar')]); H.o = r;
    return h`<h1>O'quvchilar</h1><details class="karta" style="margin-bottom:18px"><summary><b>Yangi o'quvchi qo'shish</b></summary><form data-shakl="oquvchi"><div class="ikki"><label>F.I.Sh.<input name="fio" required maxlength="120"></label><label>Telefon<input name="telefon" required inputmode="tel" placeholder="+998 90 123 45 67"></label><label>Tug'ilgan sana<input type="date" name="tugilgan_sana" required></label><label>Guruh<select name="guruh_id">${g.map(x => h`<option value="${x.guruh_id}">${x.nomi} (${x.toifa} toifa, ${som(x.narx)})</option>`)}</select></label></div><div class="xato" role="alert"></div><div class="amal"><button class="tugma">Qo'shish</button></div></form></details>
      <label>Qidirish<input type="search" data-qidir placeholder="Ism, telefon yoki guruh"></label><div style="height:14px"></div>${jadvalcha(['F.I.Sh.', 'Telefon', 'Guruh', '>Soat', '>Kelmadi', '>Qoldiq'], r.map(o => h`<tr><td><b>${o.fio}</b></td><td>${o.telefon}</td><td>${o.guruh}</td><td class="r">${o.otilgan} / ${o.reja}</td><td class="r">${o.kelmadi}</td><td class="r">${o.qoldiq ? som(o.qoldiq) : "to'langan"}</td></tr>`), "O'quvchi yo'q.")}`;
  },
  async avtopark() {
    const r = await api('GET', '/avtomobillar'), adm = men.rol === 'administrator';
    return h`<h1>Avtopark</h1>${adm && h`<details class="karta" style="margin-bottom:18px"><summary><b>Avtomobil qo'shish</b></summary><form data-shakl="avtomobil"><div class="ikki"><label>Davlat raqami<input name="davlat_raqami" required placeholder="40A123BC"></label><label>Model<input name="model" required maxlength="40"></label><label>Toifa<select name="toifa"><option>B</option><option>A</option><option>C</option></select></label><label>Uzatma<select name="uzatma"><option>mexanik</option><option>avtomat</option></select></label></div><div class="xato" role="alert"></div><div class="amal"><button class="tugma">Qo'shish</button></div></form></details>`}
      <div class="roy">${r.map(a => h`<div class="karta qator"><div><b>${a.model}</b> ${a.davlat_raqami}<div class="xira">${a.toifa} toifa, ${a.uzatma}, rejada ${a.rejada} ta mashg'ulot</div></div><div class="qator">${yorliq(a.holat)}${adm && h`<button class="tugma bosh" data-avto="${a.avtomobil_id}" data-holat="${a.holat === 'soz' ? 'tamirda' : 'soz'}">${a.holat === 'soz' ? "Ta'mirga olish" : 'Soz deb belgilash'}</button>`}</div></div>`)}</div>`;
  },
  async instruktorlar() {
    const r = await api('GET', '/instruktorlar');
    return h`<h1>Instruktorlar</h1>${jadvalcha(['F.I.Sh.', 'Telefon', 'Toifa', '>Staj', 'Ish vaqti'], r.map(i => h`<tr><td><b>${i.fio}</b></td><td>${i.telefon}</td><td>${i.toifalar}</td><td class="r">${i.staj_yil} yil</td><td>${i.ish_vaqti.map(k => h`<div>${KUN[k.hafta_kuni - 1]} ${k.boshlanish}–${k.tugash}</div>`)}</td></tr>`), "Instruktor yo'q.")}`;
  },
  async kassa() {
    const r = H.o = (await api('GET', '/oquvchilar')).filter(o => o.qoldiq);
    return h`<h1>To'lov qabul qilish</h1>${r.length ? h`<form class="karta" style="max-width:560px" data-shakl="tolov"><label>O'quvchi<select name="oquvchi_id" data-tolov>${r.map(o => h`<option value="${o.oquvchi_id}">${o.fio} (${o.guruh}), qoldiq ${som(o.qoldiq)}</option>`)}</select></label><label>Summa, so'm<input name="summa" type="number" min="1" step="1" max="${r[0].qoldiq}" value="${r[0].qoldiq}" required></label><label>Usul<select name="usul"><option value="naqd">naqd</option><option value="karta">karta</option><option value="otkazma">o'tkazma</option></select></label><div class="xato" role="alert"></div><div class="amal"><button class="tugma">Qabul qilish</button></div></form>` : h`<p class="karta">Qarzdor o'quvchi yo'q.</p>`}`;
  },
  async tolovlar() {
    const t = await api('GET', '/tolovlar');
    return h`<h1>To'lovlar</h1>${jadvalcha(['№', 'Sana', "O'quvchi", 'Guruh', 'Usul', 'Kassir', '>Summa'], t.map(p => h`<tr><td>${p.tolov_id}</td><td>${sana(p.vaqt)}, ${p.vaqt.slice(11)}</td><td><b>${p.oquvchi}</b></td><td>${p.guruh}</td><td>${USUL[p.usul]}</td><td>${p.kassir}</td><td class="r">${som(p.summa)}</td></tr>`), "To'lov yo'q.")}`;
  },
  async hisobot() {
    H.oy ??= bugun().slice(0, 7); const r = H.hisobot = await api('GET', '/hisobotlar/oylik', { param: { oy: H.oy } }), k = Math.max(1, ...r.instruktorlar.map(i => i.soat)), x = r.holatlar, jami = x.otkazildi + x.kelmadi;
    return h`<h1>Oylik hisobot: ${OY[+r.oy.slice(5) - 1]} ${r.oy.slice(0, 4)}</h1><div class="qator" style="justify-content:flex-start;align-items:end;margin-bottom:18px"><label style="margin:0">Oy<input type="month" data-oy value="${r.oy}" max="${bugun().slice(0, 7)}"></label><button class="tugma bosh" data-amal="csv">Excel uchun yuklab olish (CSV)</button><button class="tugma bosh" data-amal="chop">Chop etish yoki PDF</button></div>
      <div class="korsat"><div>Tushum<b>${som(r.tushum)}</b></div><div>O'tilgan soat<b>${r.soat}</b></div><div>Kelmaganlar<b>${jami ? Math.round(x.kelmadi / jami * 100) : 0} %</b><span class="xira">${jami} tadan ${x.kelmadi} ta</span></div><div>Rejada<b>${x.rejalashtirilgan}</b><span class="xira">bekor qilingan ${x.bekor}</span></div><div>Yangi o'quvchi<b>${r.yangi_oquvchi}</b></div></div>
      <h2>Instruktorlar yuklamasi, soat</h2><div class="karta">${r.instruktorlar.map(i => h`<div class="ustun"><span>${i.fio}</span><i style="width:${i.soat / k * 100}%"></i><b>${i.soat}</b></div>`)}</div>
      <h2>Qarzdorlar</h2>${jadvalcha(["O'quvchi", 'Guruh', 'Telefon', ">To'langan", '>Qoldiq'], r.qarzdorlar.map(o => h`<tr><td><b>${o.fio}</b></td><td>${o.guruh}</td><td>${o.telefon}</td><td class="r">${som(o.tolangan)}</td><td class="r">${som(o.qoldiq)}</td></tr>`), "Qarzdor yo'q.")}`;
  },
  async audit() {
    const r = await api('GET', '/audit');
    return h`<h1>Audit jurnali</h1>${jadvalcha(['Vaqt', 'Kim', 'Amal', 'Obyekt'], r.map(a => h`<tr><td>${a.vaqt}</td><td>${a.fio}</td><td>${AMAL[a.amal] || a.amal}</td><td>${a.obyekt}</td></tr>`), "Hali yozuv yo'q. Yozilish, to'lov yoki natija kiritilganda shu yerda ko'rinadi.")}`;
  },
  async xabarlar() {
    const r = await api('GET', '/xabarlar'); if (men.yangi_xabar) { await api('POST', '/xabarlar/oqildi'); men.yangi_xabar = 0; }
    return h`<h1>Xabarlar</h1><div class="roy">${r.length ? r.map(x => h`<div class="karta">${x.oqildi ? x.matn : h`<b>${x.matn}</b>`}<div class="xira">${sana(x.yuborish_vaqti)}, ${x.yuborish_vaqti.slice(11)}</div></div>`) : h`<p class="karta">Xabar yo'q.</p>`}</div>`;
  },
  async sozlama() {
    return h`<h1>Parolni almashtirish</h1><form class="karta" style="max-width:460px" data-shakl="parol"><label>Amaldagi parol<input type="password" name="eski" required autocomplete="current-password"></label><label>Yangi parol, kamida 8 belgi<input type="password" name="yangi" minlength="8" required autocomplete="new-password"></label><div class="xato" role="alert"></div><div class="amal"><button class="tugma">Almashtirish</button></div></form>`;
  },
};

// ---------- amallar ----------
function natijaOynasi(m) {
  H.n = { id: m.mashgulot_id, holat: m.holat === 'rejalashtirilgan' ? null : m.holat, baho: m.baho };
  oyna(h`<form data-shakl="natija"><h2>${m.oquvchi}, ${soat(m)}</h2><label>O'quvchi keldimi?</label><div class="baho"><button type="button" data-n="otkazildi">Keldi</button><button type="button" data-n="kelmadi">Kelmadi</button></div>
    <div id="bahoqism"><label>Baho</label><div class="baho">${[1, 2, 3, 4, 5].map(b => h`<button type="button" data-b="${b}">${b}</button>`)}</div></div><label>Izoh<textarea name="izoh" rows="3" maxlength="300">${m.izoh}</textarea></label><div class="xato" role="alert"></div><div class="amal"><button class="tugma" id="nsaqla">Saqlash</button><button type="button" class="tugma bosh" data-amal="yop">Yopish</button></div></form>`); natijaHolat();
}
function natijaHolat() {
  document.querySelectorAll('[data-n]').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === H.n.holat)); document.querySelectorAll('[data-b]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === H.n.baho));
  $('#bahoqism').hidden = H.n.holat !== 'otkazildi'; $('#nsaqla').disabled = !(H.n.holat === 'kelmadi' || (H.n.holat && H.n.baho));
}
async function yozdirish() {
  const r = await api('GET', '/oquvchilar'); H.o = r;
  oyna(h`<form data-shakl="yozdirish"><h2>O'quvchini yozish: ${sana(H.kun)}</h2><label>O'quvchi<select name="oquvchi_id" data-yozdir>${r.map(o => h`<option value="${o.oquvchi_id}">${o.fio} (${o.guruh})</option>`)}</select></label><label>Bo'sh vaqt<select name="slot" id="yslot"></select></label><div class="xato" role="alert"></div><div class="amal"><button class="tugma">Yozish</button><button type="button" class="tugma bosh" data-amal="yop">Yopish</button></div></form>`); await yslotlar();
}
async function yslotlar() {
  H.slot = await api('GET', '/slotlar', { param: { sana: H.kun, oquvchi_id: $('[data-yozdir]').value } });
  $('#yslot').innerHTML = H.slot.length ? H.slot.map((s, i) => h`<option value="${i}">${soat(s)}, ${s.instruktor}, ${s.model}</option>`[xom]).join('') : h`<option value="">Bo'sh vaqt yo'q</option>`[xom];
}
function csv() {
  const r = H.hisobot, q = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const L = [['Oylik hisobot', r.oy], ['Tushum', r.tushum], ["O'tilgan soat", r.soat], ['Kelmagan', r.holatlar.kelmadi], [], ['Instruktor', 'Soat', 'Kelmadi', 'Rejada', "O'rtacha baho"], ...r.instruktorlar.map(i => [i.fio, i.soat, i.kelmadi, i.rejada, i.baho]), [], ["O'quvchi", 'Guruh', 'Telefon', "To'langan", 'Qoldiq'], ...r.qarzdorlar.map(o => [o.fio, o.guruh, o.telefon, o.tolangan, o.qoldiq])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + L.map(x => x.map(q).join(';')).join('\r\n')], { type: 'text/csv' })); a.download = `hisobot_${r.oy}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const AMALLAR = {
  async chiqish() { try { await api('POST', '/auth/logout'); } catch { /* */ } kalit = null; eslab.qoy(null); H = {}; history.replaceState(null, '', location.pathname); kirish(); },
  yangidan() { oyna(h`<h2>Boshidan boshlansinmi?</h2><p>Siz kiritgan barcha o'zgarishlar o'chadi, namunaviy ma'lumotlar qayta yaratiladi.</p><div class="amal"><button class="tugma xavf" data-amal="tozala">Ha, o'chirilsin</button><button class="tugma bosh" data-amal="yop">Yo'q</button></div>`); },
  tozala() { eslab.qoy(null); yangidan(); }, yop, csv, chop: () => print(), yozdirish,
  async kutish() { await api('POST', '/kutish', { tana: { sanadan: H.kun, sanagacha: H.kun } }); xabarcha("Kutish ro'yxatiga qo'shildingiz. Joy bo'shasa, xabar keladi."); },
  async band() { const s = H.tanlov; yop(); try { await api('POST', '/mashgulotlar', { tana: { boshlanish: s.boshlanish, instruktor_id: s.instruktor_id } }); xabarcha(`Yozildingiz: ${sana(s.boshlanish)}, ${soat(s)}`); ochiq('jadvalim'); } catch (e) { if (!(e instanceof Rad)) throw e; await ochiq('yozilish'); if (e.message) xabarcha(e.message); } },
  async bekorqil() { await api('DELETE', '/mashgulotlar/' + H.bekor); yop(); xabarcha("Mashg'ulot bekor qilindi."); ochiq(sahifa); },
};
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  try {
    if (d.sahifa) { H = {}; await ochiq(d.sahifa); scrollTo(0, 0); }
    else if (d.namuna) { const f = b.form; f.login.value = d.namuna; f.parol.value = 'namuna2026'; f.querySelector('.tugma').focus(); }
    else if (d.kun) { H.kun = d.kun; await ochiq(sahifa, false); $(`[data-kun="${d.kun}"]`)?.focus(); }
    else if (d.hafta) { H.bosh = qosh(H.bosh, +d.hafta); if (H.bosh < bugun()) H.bosh = bugun(); H.kun = H.bosh; await ochiq(sahifa, false); }
    else if (d.sur) { H.kun = qosh(H.kun, +d.sur); await ochiq(sahifa, false); }
    else if (d.slot) { const s = H.tanlov = H.slot[d.slot]; oyna(h`<h2>${sana(s.boshlanish)}, ${soat(s)}</h2><p>${s.instruktor}, ${s.model} (${s.davlat_raqami}), ${s.uzatma}</p><p class="xira">Mashg'ulotga 12 soat qolguncha o'zingiz bekor qila olasiz.</p><div class="amal"><button class="tugma" data-amal="band">Yozilish</button><button class="tugma bosh" data-amal="yop">Boshqa vaqt</button></div>`); }
    else if (d.bekor) { H.bekor = d.bekor; oyna(h`<h2>Mashg'ulot bekor qilinsinmi?</h2><p>${d.nom}. Bu vaqt boshqa o'quvchilarga ochiladi.</p><div class="amal"><button class="tugma xavf" data-amal="bekorqil">Ha, bekor qilinsin</button><button class="tugma bosh" data-amal="yop">Yo'q</button></div>`); }
    else if (d.natija) natijaOynasi(H.r[d.natija]);
    else if (d.n) { H.n.holat = d.n; natijaHolat(); } else if (d.b) { H.n.baho = +d.b; natijaHolat(); }
    else if (d.avto) { const j = await api('PATCH', '/avtomobillar/' + d.avto, { tana: { holat: d.holat } }); xabarcha(d.holat === 'soz' ? 'Avtomobil jadvalga qaytdi.' : j.rejada ? `Ta'mirga olindi. Diqqat: unga ${j.rejada} ta mashg'ulot yozilgan.` : "Ta'mirga olindi, yangi yozuvlarda chiqmaydi."); ochiq(sahifa); }
    else if (d.amal) await AMALLAR[d.amal]();
  } catch (x) { if (!(x instanceof Rad)) throw x; if (x.message) xabarcha(x.message); }
});
const SHAKL = {
  async kirish(t) { const j = await api('POST', '/auth/login', { tana: t }); kalit = j.kalit; eslab.qoy(kalit); H = {}; await ichkari(); },
  async ishvaqti(t) { await api('PUT', '/ish-vaqti', { tana: { kunlar: KUNLAR.flatMap((_, i) => t['k' + (i + 1)] ? [{ hafta_kuni: i + 1, boshlanish: t['a' + (i + 1)], tugash: t['b' + (i + 1)] }] : []) } }); xabarcha('Ish vaqti saqlandi.'); },
  async oquvchi(t) { const j = await api('POST', '/oquvchilar', { tana: t }); await ochiq('oquvchilar'); oyna(h`<h2>O'quvchi qo'shildi</h2><p>Login: <b>${j.login}</b><br>Vaqtinchalik parol: <b>${j.parol}</b></p><p class="xira">Parol faqat hozir ko'rsatiladi. Uni o'quvchiga bering.</p><div class="amal"><button class="tugma" data-amal="yop">Yopish</button></div>`); },
  async avtomobil(t) { await api('POST', '/avtomobillar', { tana: t }); xabarcha("Avtomobil qo'shildi."); ochiq('avtopark'); },
  async tolov(t) { const k = await api('POST', '/tolovlar', { tana: t }); await ochiq('kassa'); oyna(h`<h2>Kvitansiya № ${k.tolov_id}</h2><p>${k.oquvchi} (${k.guruh})<br>${k.vaqt}, ${USUL[k.usul]}<br>Qabul qildi: ${k.kassir}</p><p><b style="font-size:26px">${som(k.summa)}</b><br>Qoldiq: ${som(k.qoldiq)}</p><div class="amal"><button class="tugma" data-amal="yop">Yopish</button></div>`); },
  async natija(t) { await api('PATCH', `/mashgulotlar/${H.n.id}/natija`, { tana: { holat: H.n.holat, baho: H.n.baho, izoh: t.izoh } }); yop(); xabarcha('Natija saqlandi.'); ochiq(sahifa); },
  async yozdirish(t) { const s = H.slot[t.slot]; if (!s || t.slot === '') throw new Rad("Bo'sh vaqtni tanlang"); await api('POST', '/mashgulotlar', { tana: { oquvchi_id: t.oquvchi_id, boshlanish: s.boshlanish, instruktor_id: s.instruktor_id } }); yop(); xabarcha("O'quvchi yozildi."); ochiq(sahifa); },
  async parol(t) { await api('POST', '/auth/parol', { tana: t }); xabarcha('Parol almashtirildi.'); ochiq('sozlama'); },
};
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, joy = f.querySelector('.xato'), b = f.querySelector('.tugma'); if (b.disabled) return;
  if (joy) joy.textContent = ''; b.disabled = true;
  try { await SHAKL[f.dataset.shakl](Object.fromEntries(new FormData(f))); }
  catch (x) { if (!(x instanceof Rad)) throw x; if (joy) joy.textContent = uz(x.message); } finally { b.disabled = false; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if ('oy' in t.dataset && t.value) { H.oy = t.value; ochiq('hisobot', false); }
  if ('yozdir' in t.dataset) yslotlar().catch(x => xabarcha(x.message));
  if ('tolov' in t.dataset) { const o = H.o.find(o => o.oquvchi_id === +t.value), s = t.form.summa; s.max = s.value = o.qoldiq; }
});
document.addEventListener('input', e => {
  if (!('qidir' in e.target.dataset)) return; const q = uz(e.target.value.toLowerCase());
  document.querySelectorAll('main tbody tr').forEach(r => r.hidden = !r.textContent.toLowerCase().includes(q));
});

try {
  await ulan(t => { $('#ilova').innerHTML = h`<p class="yuklash" role="status">${t}</p>`[xom]; });
  kalit = eslab.ol();
  if (kalit) await ichkari(location.hash.slice(1)).catch(x => { if (!(x instanceof Rad)) throw x; }); else kirish();
} catch (e) {
  console.error(e);
  $('#ilova').innerHTML = h`<p class="yuklash">Dastur yuklanmadi. Internetni tekshirib, sahifani yangilang.</p>`[xom];
}
