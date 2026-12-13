// Katalog va simulyatsiya ma'lumotlarini Python tahlili uchun JSON ga eksport qiladi:
//   node tools/export.mjs
import { writeFileSync } from "node:fs";
import { SEED_BOOKS, CATEGORIES } from "../js/data.js";
import { generateInteractions } from "../js/interactions.js";
const dir = new URL("../data/", import.meta.url);
const books = SEED_BOOKS.map(b => ({ ...b, category: CATEGORIES[b.cat].name }));
writeFileSync(new URL("books.json", dir), JSON.stringify(books, null, 1));
writeFileSync(new URL("interactions.json", dir), JSON.stringify(generateInteractions(SEED_BOOKS), null, 0));
console.log(`books.json: ${books.length} ta kitob, interactions.json: ${generateInteractions(SEED_BOOKS).length} ta o'quvchi`);
