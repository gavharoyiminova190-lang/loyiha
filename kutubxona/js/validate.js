// Kitob ma'lumotlarini tekshirish (admin formasi va import uchun).
import { CATEGORIES, LANGS } from "./data.js";

export function validateBook(f) {
  const errors = {};
  const title = String(f.title ?? "").trim(), author = String(f.author ?? "").trim();
  const year = Number(f.year), copies = Number(f.copies ?? 1);
  const desc = String(f.desc ?? "").trim();
  const tags = String(f.tags ?? "").trim().split(/[\s,]+/).filter(Boolean).slice(0, 20);
  if (title.length < 2) errors.title = "Sarlavha kiritilishi shart";
  if (author.length < 2) errors.author = "Muallif kiritilishi shart";
  if (!Number.isInteger(year) || year < 1 || year > new Date().getFullYear()) errors.year = `1 dan ${new Date().getFullYear()} gacha butun son`;
  if (!Number.isInteger(copies) || copies < 1 || copies > 500) errors.copies = "1 dan 500 gacha";
  if (!CATEGORIES[f.cat]) errors.cat = "Kategoriya noto'g'ri";
  if (!LANGS[f.lang]) errors.lang = "Til noto'g'ri";
  if (!tags.length) errors.tags = "Kamida bitta kalit so'z";
  if (desc.length < 20) errors.desc = "Kamida 20 ta belgi";
  return { ok: !Object.keys(errors).length, errors, book: { title, author, year, copies, cat: f.cat, lang: f.lang, tags, desc } };
}
