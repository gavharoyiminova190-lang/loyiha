// Kutubxona katalogi: dastlabki (seed) ma'lumotlar.
// Yil — asarning birinchi nashr etilgan yili (qadimiy asarlar uchun taxminiy yozilgan yili).

export const CATEGORIES = {
  uzadab: { name: "O'zbek adabiyoti", hue: 350 },
  jahon:  { name: "Jahon adabiyoti", hue: 20 },
  dastur: { name: "Dasturlash", hue: 215 },
  ai:     { name: "Sun'iy intellekt", hue: 265 },
  mat:    { name: "Matematika", hue: 190 },
  iqt:    { name: "Iqtisodiyot", hue: 40 },
  tarix:  { name: "Tarix va falsafa", hue: 0 },
  psix:   { name: "Psixologiya", hue: 300 },
  fiz:    { name: "Fizika va astronomiya", hue: 230 },
  meros:  { name: "Ilmiy meros", hue: 30 },
};

export const LANGS = { uz: "O'zbekcha", en: "Inglizcha", ru: "Ruscha" };

export const FACULTIES = {
  "Kompyuter injiniringi": ["dastur", "ai", "mat"],
  "Iqtisodiyot":           ["iqt", "mat", "psix"],
  "Filologiya":            ["uzadab", "jahon", "tarix"],
  "Tarix":                 ["tarix", "meros", "uzadab"],
  "Fizika-matematika":     ["fiz", "mat", "ai"],
  "Psixologiya":           ["psix", "jahon", "tarix"],
};

// [sarlavha, muallif, yil, kategoriya, til, teglar, tavsif]
const RAW = [
  ["O'tkan kunlar", "Abdulla Qodiriy", 1926, "uzadab", "uz", "roman tarixiy muhabbat Toshkent Marg'ilon Otabek Kumush", "O'zbek adabiyotidagi birinchi roman. XIX asr Turkistonidagi siyosiy kurashlar fonida Otabek va Kumushning fojiali muhabbati hikoya qilinadi."],
  ["Mehrobdan chayon", "Abdulla Qodiriy", 1929, "uzadab", "uz", "roman tarixiy Qo'qon xonligi satira muhabbat", "Qo'qon xonligi saroyidagi ikkiyuzlamachilik va zulm fonida Anvar bilan Raʼnoning muhabbati tasvirlangan tarixiy roman."],
  ["Kecha va kunduz", "Cho'lpon", 1936, "uzadab", "uz", "roman jadid ayol taqdiri mustamlaka", "Zebi ismli qizning ayanchli taqdiri orqali mustamlaka davri jamiyatining illatlarini ochib beruvchi roman."],
  ["Sarob", "Abdulla Qahhor", 1937, "uzadab", "uz", "roman psixologik ziyoli intelligentsiya", "Hayotda yo'lini topa olmagan ziyoli Saidiyning ichki kurashlari va ma'naviy inqirozi haqidagi psixologik roman."],
  ["Qutlug' qon", "Oybek", 1940, "uzadab", "uz", "roman tarixiy 1916 qo'zg'olon xalq", "1916-yilgi xalq qo'zg'oloni arafasidagi qishloq hayoti va Yo'lchining ijtimoiy uyg'onishi haqida roman."],
  ["Navoiy", "Oybek", 1944, "uzadab", "uz", "roman tarixiy biografik Alisher Navoiy Hirot temuriylar", "Alisher Navoiyning Hirotdagi hayoti, ijodi va davlat arbobi sifatidagi faoliyatini tasvirlovchi tarixiy-biografik roman."],
  ["Shum bola", "G'afur G'ulom", 1936, "uzadab", "uz", "qissa hajviy bolalik sarguzasht", "Uydan qochgan sho'x bolaning sarguzashtlari orqali eski Toshkent hayotini hazil-mutoyiba bilan ko'rsatuvchi qissa."],
  ["Sariq devni minib", "Xudoyberdi To'xtaboyev", 1968, "uzadab", "uz", "roman bolalar sarguzasht sehrli hajviy", "Sehrli qalpoqcha topib olgan Hoshimjonning kulgili va ibratli sarguzashtlari haqida bolalar romani."],
  ["Ufq", "Said Ahmad", 1974, "uzadab", "uz", "roman trilogiya urush qishloq", "Urush va urushdan keyingi yillardagi o'zbek qishlog'i hayoti, mehnat va sadoqat haqidagi trilogiya."],
  ["Ulug'bek xazinasi", "Odil Yoqubov", 1973, "uzadab", "uz", "roman tarixiy Ulug'bek astronomiya temuriylar ilm", "Mirzo Ulug'bekning so'nggi yillari va uning ilmiy merosini saqlab qolish uchun kurash haqida tarixiy roman."],
  ["Diyonat", "Odil Yoqubov", 1977, "uzadab", "uz", "roman axloq vijdon jamiyat", "Vijdon, halollik va mansab orasidagi tanlov haqida zamonaviy ijtimoiy-axloqiy roman."],
  ["Yulduzli tunlar", "Pirimqul Qodirov", 1978, "uzadab", "uz", "roman tarixiy Bobur temuriylar", "Zahiriddin Muhammad Boburning yoshligi, kurashlari va shoirlik qismati haqida tarixiy roman."],
  ["Dunyoning ishlari", "O'tkir Hoshimov", 1982, "uzadab", "uz", "qissa ona oila hikoyalar", "Ona mehri va oilaviy qadriyatlar haqida ta'sirli hikoyalardan tashkil topgan qissa."],
  ["Ikki eshik orasi", "O'tkir Hoshimov", 1986, "uzadab", "uz", "roman urush taqdir oila", "Urush yillari va undan keyingi davrda bir necha insonning chigal taqdirlari turli hikoyachilar tilidan bayon qilinadi."],
  ["Otamdan qolgan dalalar", "Tog'ay Murod", 1994, "uzadab", "uz", "roman qishloq paxta dehqon", "Paxta yakkahokimligi davridagi dehqon oilasining mashaqqatli hayoti haqida roman."],
  ["Xamsa", "Alisher Navoiy", 1485, "uzadab", "uz", "doston she'riyat mumtoz Farhod Shirin Layli Majnun", "Besh dostondan iborat mumtoz asar: Hayrat ul-abror, Farhod va Shirin, Layli va Majnun, Sabʼai sayyor, Saddi Iskandariy."],

  ["Jinoyat va jazo", "Fyodor Dostoyevskiy", 1866, "jahon", "uz", "roman psixologik falsafa vijdon rus", "Talaba Raskolnikovning qotillikdan keyingi ichki azoblari va vijdon bilan kurashi haqida falsafiy-psixologik roman."],
  ["Urush va tinchlik", "Lev Tolstoy", 1869, "jahon", "uz", "roman epopeya urush tarixiy rus Napoleon", "Napoleon urushlari davrida bir necha rus oilasining taqdirini qamrab olgan epik roman."],
  ["Chol va dengiz", "Ernest Xeminguey", 1952, "jahon", "uz", "qissa iroda dengiz baliqchi", "Keksa baliqchi Santyagoning ulkan baliq bilan kurashi orqali inson irodasi va matonati ulug'langan qissa."],
  ["1984", "Jorj Oruell", 1949, "jahon", "uz", "roman antiutopiya totalitarizm nazorat", "Hamma narsani kuzatib turuvchi totalitar davlatda erkinlik va haqiqat uchun kurash haqidagi antiutopiya."],
  ["Kichkina shahzoda", "Antuan de Sent-Ekzyuperi", 1943, "jahon", "uz", "ertak falsafiy do'stlik bolalik", "Boshqa sayyoradan kelgan bola orqali do'stlik, mehr va kattalar dunyosi haqida falsafiy ertak."],
  ["Alkimyogar", "Paulo Koelo", 1988, "jahon", "uz", "roman orzu sayohat falsafiy", "Cho'pon yigit Santyagoning o'z orzusi ortidan qilgan sayohati haqidagi falsafiy-ramziy roman."],
  ["Yuz yillik tanholik", "Gabriel Garsia Markes", 1967, "jahon", "uz", "roman sehrli realizm oila Lotin Amerikasi", "Buendia oilasining yetti avlodi tarixi orqali Lotin Amerikasining sehrli realizm uslubidagi manzarasi."],
  ["Asrga tatigulik kun", "Chingiz Aytmatov", 1980, "jahon", "uz", "roman xotira manqurt dasht", "Dasht temir yo'l bekatidagi bir kun orqali xotira, ajdodlar va manqurtlik muammosi ko'tarilgan roman."],
  ["Jamila", "Chingiz Aytmatov", 1958, "jahon", "uz", "qissa muhabbat qishloq urush", "Urush yillari qirg'iz qishlog'ida Jamila va Doniyorning muhabbati haqida lirik qissa."],
  ["Master i Margarita", "Mixail Bulgakov", 1967, "jahon", "ru", "roman satira tasavvuf Moskva", "1930-yillar Moskvasiga kelgan sirli Voland va Master bilan Margaritaning muhabbati haqidagi satirik-falsafiy roman."],

  ["Clean Code", "Robert C. Martin", 2008, "dastur", "en", "toza kod refaktoring dasturiy injiniring sifat", "O'qilishi oson, qo'llab-quvvatlanadigan kod yozish tamoyillari: nomlash, funksiyalar, testlar va refaktoring."],
  ["The Pragmatic Programmer", "Andrew Hunt, David Thomas", 1999, "dastur", "en", "dasturiy injiniring kasb amaliyot", "Professional dasturchining fikrlash tarzi, amaliy odatlari va kasbiy o'sish bo'yicha maslahatlar to'plami."],
  ["Introduction to Algorithms", "Thomas H. Cormen va boshq.", 1990, "dastur", "en", "algoritm ma'lumotlar tuzilmasi graf saralash murakkablik", "Algoritmlar va ma'lumotlar tuzilmalari bo'yicha fundamental darslik: saralash, graflar, dinamik dasturlash, murakkablik."],
  ["Grokking Algorithms", "Aditya Bhargava", 2016, "dastur", "en", "algoritm boshlang'ich rasmli qidiruv rekursiya", "Algoritmlarni rasmlar va oddiy misollar orqali tushuntiruvchi boshlang'ich darajadagi kitob."],
  ["Design Patterns", "Erich Gamma va boshq.", 1994, "dastur", "en", "loyihalash patternlar OOP arxitektura", "Obyektga yo'naltirilgan dasturlashdagi 23 ta klassik loyihalash shablonini tavsiflovchi kitob."],
  ["Structure and Interpretation of Computer Programs", "Harold Abelson, Gerald J. Sussman", 1985, "dastur", "en", "dasturlash nazariya funksional abstraksiya", "Abstraksiya, rekursiya va interpretatorlar orqali dasturlashning chuqur tamoyillarini o'rgatuvchi klassik darslik."],
  ["Code Complete", "Steve McConnell", 1993, "dastur", "en", "dasturiy injiniring kod qurish sifat", "Dasturiy ta'minotni qurish bosqichi bo'yicha keng qamrovli qo'llanma: loyihalash, kodlash, sinash va sifat."],
  ["Eloquent JavaScript", "Marijn Haverbeke", 2011, "dastur", "en", "javascript veb boshlang'ich brauzer", "JavaScript tilini noldan o'rgatuvchi, brauzer va Node.js bilan ishlashni ko'rsatuvchi kitob."],
  ["Python Crash Course", "Eric Matthes", 2015, "dastur", "en", "python boshlang'ich loyiha", "Python dasturlash tiliga amaliy loyihalar orqali tez kirish uchun boshlang'ich qo'llanma."],
  ["Fluent Python", "Luciano Ramalho", 2015, "dastur", "en", "python ilg'or idiomatik", "Python tilining chuqur imkoniyatlari va idiomatik kod yozish usullarini ochib beruvchi ilg'or darajadagi kitob."],
  ["Designing Data-Intensive Applications", "Martin Kleppmann", 2017, "dastur", "en", "ma'lumotlar bazasi taqsimlangan tizim arxitektura", "Ishonchli, kengaytiriladigan ma'lumotlar tizimlarini loyihalash: replikatsiya, bo'laklash, tranzaksiyalar."],
  ["Database System Concepts", "Abraham Silberschatz va boshq.", 1986, "dastur", "en", "ma'lumotlar bazasi sql relyatsion tranzaksiya", "Relyatsion ma'lumotlar bazalari, SQL, normallashtirish va tranzaksiyalarni boshqarish bo'yicha darslik."],
  ["Computer Networks", "Andrew S. Tanenbaum", 1981, "dastur", "en", "kompyuter tarmoqlari protokol internet", "Kompyuter tarmoqlarining qatlamli modeli, protokollar va internet arxitekturasi bo'yicha klassik darslik."],
  ["Operating System Concepts", "Abraham Silberschatz va boshq.", 1982, "dastur", "en", "operatsion tizim jarayon xotira", "Operatsion tizimlar asoslari: jarayonlar, rejalashtirish, xotirani boshqarish va fayl tizimlari."],

  ["Artificial Intelligence: A Modern Approach", "Stuart Russell, Peter Norvig", 1995, "ai", "en", "sun'iy intellekt agent qidiruv mantiq ehtimollik", "Sun'iy intellekt bo'yicha eng keng tarqalgan darslik: aqlli agentlar, qidiruv, mantiq, ehtimollik va o'rganish."],
  ["Deep Learning", "Ian Goodfellow, Yoshua Bengio, Aaron Courville", 2016, "ai", "en", "chuqur o'rganish neyron tarmoq mashinali o'rganish", "Chuqur neyron tarmoqlarning matematik asoslari va zamonaviy arxitekturalari bo'yicha fundamental kitob."],
  ["Pattern Recognition and Machine Learning", "Christopher M. Bishop", 2006, "ai", "en", "mashinali o'rganish ehtimollik bayes statistika", "Mashinali o'rganishning bayescha va ehtimollik yondashuvlariga asoslangan chuqur nazariy darsligi."],
  ["Hands-On Machine Learning with Scikit-Learn, Keras and TensorFlow", "Aurélien Géron", 2017, "ai", "en", "mashinali o'rganish python amaliy neyron tarmoq scikit-learn", "Scikit-Learn va TensorFlow yordamida mashinali o'rganish modellarini amalda qurish bo'yicha qo'llanma."],
  ["The Elements of Statistical Learning", "Trevor Hastie, Robert Tibshirani, Jerome Friedman", 2001, "ai", "en", "statistik o'rganish regressiya klassifikatsiya", "Regressiya, klassifikatsiya va ansambl usullarining statistik asoslarini yorituvchi ilg'or darslik."],
  ["Recommender Systems Handbook", "Francesco Ricci va boshq. (tahr.)", 2011, "ai", "en", "tavsiya tizimlari kollaborativ filtrlash kontent", "Tavsiya tizimlari bo'yicha qo'llanma: kollaborativ filtrlash, kontentga asoslangan va gibrid usullar, baholash."],
  ["Introduction to Information Retrieval", "Christopher D. Manning, Prabhakar Raghavan, Hinrich Schütze", 2008, "ai", "en", "axborot qidiruv indeks tf-idf qidiruv tizimi", "Qidiruv tizimlari asoslari: teskari indeks, TF-IDF, vektor modeli, reytinglash va baholash metrikalari."],
  ["Speech and Language Processing", "Daniel Jurafsky, James H. Martin", 2000, "ai", "en", "tabiiy til nlp lingvistika", "Tabiiy tilni qayta ishlash va nutqni tanish bo'yicha keng qamrovli darslik."],

  ["Al-kitob al-muxtasar fi hisob al-jabr val-muqobala", "Muhammad al-Xorazmiy", 820, "meros", "uz", "algebra tenglama matematika tarix", "Algebra fanining asosini solgan risola: chiziqli va kvadrat tenglamalarni yechish usullari bayon etilgan."],
  ["Tib qonunlari", "Abu Ali ibn Sino", 1025, "meros", "uz", "tibbiyot ensiklopediya tarix", "O'rta asrlar tibbiyotining qomusi; Sharq va G'arbda asrlar davomida asosiy tibbiy darslik bo'lib kelgan."],
  ["Devonu lug'otit turk", "Mahmud Koshg'ariy", 1074, "meros", "uz", "lug'at tilshunoslik turkiy tillar tarix", "Turkiy tillarning ilk qomusiy lug'ati: so'zlar, maqollar va xalq og'zaki ijodi namunalari jamlangan."],
  ["Qutadg'u bilig", "Yusuf Xos Hojib", 1069, "meros", "uz", "doston didaktik davlat boshqaruvi axloq", "Davlatni adolat bilan boshqarish va inson kamoloti haqidagi turkiy tildagi ilk yirik didaktik doston."],
  ["Boburnoma", "Zahiriddin Muhammad Bobur", 1530, "meros", "uz", "memuar tarix temuriylar Hindiston", "Boburning o'z hayoti, Movarounnahr, Afg'oniston va Hindiston tabiati va xalqlari haqidagi memuar asari."],

  ["Calculus", "Michael Spivak", 1967, "mat", "en", "matematik analiz limit hosila integral", "Matematik analizni qat'iy isbotlar orqali o'rgatuvchi klassik darslik."],
  ["Linear Algebra Done Right", "Sheldon Axler", 1995, "mat", "en", "chiziqli algebra vektor fazo operator", "Chiziqli algebrani determinantlarsiz, vektor fazolar va operatorlar orqali tushuntiruvchi darslik."],
  ["Concrete Mathematics", "Ronald Graham, Donald Knuth, Oren Patashnik", 1989, "mat", "en", "diskret matematika kombinatorika informatika", "Informatika uchun zarur bo'lgan diskret matematika: yig'indilar, rekurrent munosabatlar, kombinatorika."],
  ["Introduction to Probability", "Dimitri Bertsekas, John Tsitsiklis", 2002, "mat", "en", "ehtimollik statistika tasodifiy miqdor", "Ehtimollar nazariyasi asoslari: tasodifiy miqdorlar, taqsimotlar va limit teoremalari."],
  ["How to Solve It", "George Pólya", 1945, "mat", "en", "masala yechish evristika mantiq", "Matematik masalalarni yechishning bosqichma-bosqich evristik usullari haqidagi mashhur qo'llanma."],

  ["Economics", "Paul A. Samuelson", 1948, "iqt", "en", "iqtisodiyot makroiqtisodiyot mikroiqtisodiyot darslik", "Zamonaviy iqtisodiyot nazariyasining eng mashhur darsliklaridan biri: bozor, davlat va makroiqtisodiyot."],
  ["Principles of Economics", "N. Gregory Mankiw", 1997, "iqt", "en", "iqtisodiyot mikroiqtisodiyot bozor talab taklif", "Iqtisodiyotning asosiy tamoyillari: talab va taklif, raqobat, inflyatsiya va iqtisodiy o'sish."],
  ["Xalqlar boyligi", "Adam Smit", 1776, "iqt", "uz", "iqtisodiyot klassik bozor mehnat taqsimoti", "Klassik siyosiy iqtisodning asosi: mehnat taqsimoti, erkin bozor va boylik manbalari tahlili."],
  ["Capital in the Twenty-First Century", "Thomas Piketty", 2013, "iqt", "en", "iqtisodiyot tengsizlik kapital daromad", "So'nggi ikki asrdagi boylik va daromad tengsizligining tarixiy-statistik tahlili."],
  ["Freakonomics", "Steven D. Levitt, Stephen J. Dubner", 2005, "iqt", "en", "iqtisodiyot statistika qiziqarli tahlil", "Kundalik hayotdagi kutilmagan hodisalarni iqtisodiy fikrlash va ma'lumotlar orqali tushuntiruvchi kitob."],

  ["Sapiens: Insoniyatning qisqacha tarixi", "Yuval Noy Harari", 2011, "tarix", "uz", "tarix insoniyat madaniyat evolyutsiya", "Ovchi-teruvchilardan bugungi kungacha insoniyat tarixining kognitiv, agrar va ilmiy inqiloblari."],
  ["Guns, Germs, and Steel", "Jared Diamond", 1997, "tarix", "en", "tarix sivilizatsiya geografiya", "Nega turli qit'alardagi jamiyatlar turlicha rivojlangani haqida geografiya va ekologiyaga asoslangan tadqiqot."],

  ["Tez va sekin fikrlash", "Daniel Kaneman", 2011, "psix", "uz", "psixologiya qaror qabul qilish kognitiv xatolar", "Inson tafakkurining tez (intuitiv) va sekin (mantiqiy) tizimlari hamda qaror qabul qilishdagi xatolar."],
  ["Atomic Habits", "James Clear", 2018, "psix", "en", "odatlar shaxsiy rivojlanish motivatsiya", "Kichik odatlar orqali katta natijalarga erishish va yomon odatlardan qutulishning amaliy tizimi."],
  ["Hayot mazmunini izlab", "Viktor Frankl", 1946, "psix", "uz", "psixologiya ma'no logoterapiya", "Kontslager tajribasi asosida hayot mazmunini topish va logoterapiya g'oyalari bayon etilgan asar."],
  ["Deep Work", "Cal Newport", 2016, "psix", "en", "diqqat samaradorlik o'qish", "Chalg'imasdan chuqur diqqat bilan ishlash qobiliyatini rivojlantirish bo'yicha qo'llanma."],
  ["Do'st orttirish va odamlarga ta'sir qilish san'ati", "Deyl Karnegi", 1936, "psix", "uz", "muloqot shaxsiy rivojlanish munosabatlar", "Odamlar bilan samarali muloqot qilish va ishonch qozonish bo'yicha amaliy tavsiyalar."],

  ["The Feynman Lectures on Physics", "Richard Feynman, Robert Leighton, Matthew Sands", 1963, "fiz", "en", "fizika mexanika elektromagnetizm kvant", "Mexanika, elektromagnetizm va kvant fizikasi bo'yicha mashhur ma'ruzalar to'plami."],
  ["Vaqtning qisqacha tarixi", "Stiven Xoking", 1988, "fiz", "uz", "kosmologiya qora tuynuk koinot vaqt", "Koinotning paydo bo'lishi, qora tuynuklar va vaqt tabiati haqida keng o'quvchiga mo'ljallangan kitob."],
  ["Cosmos", "Carl Sagan", 1980, "fiz", "en", "astronomiya koinot ilm tarixi", "Koinot, yulduzlar va ilm-fan tarixi haqida ilmiy-ommabop asar."],
];

// Ko'p so'zli kalit iboralar bitta teg sifatida saqlanadi.
const PHRASES = ["ma'lumotlar tuzilmasi", "ma'lumotlar bazasi", "sun'iy intellekt", "mashinali o'rganish", "chuqur o'rganish",
  "neyron tarmoq", "taqsimlangan tizim", "dasturiy injiniring", "toza kod", "kompyuter tarmoqlari", "operatsion tizim",
  "tavsiya tizimlari", "kollaborativ filtrlash", "axborot qidiruv", "qidiruv tizimi", "tabiiy til", "matematik analiz",
  "chiziqli algebra", "vektor fazo", "diskret matematika", "tasodifiy miqdor", "masala yechish", "mehnat taqsimoti",
  "shaxsiy rivojlanish", "qaror qabul qilish", "kognitiv xatolar", "qora tuynuk", "ilm tarixi", "sehrli realizm",
  "Lotin Amerikasi", "davlat boshqaruvi", "turkiy tillar", "ayol taqdiri", "1916 qo'zg'olon", "Alisher Navoiy",
  "Qo'qon xonligi", "Farhod Shirin", "Layli Majnun", "statistik o'rganish", "kod qurish", "loyiha", "xalq og'zaki ijodi"];
function splitTags(str) {
  const words = str.split(" "), out = [];
  for (let i = 0; i < words.length; i++) {
    const hit = PHRASES.find(p => { const pw = p.split(" "); return pw.length > 1 && pw.every((w, k) => words[i + k] === w); });
    if (hit) { out.push(hit); i += hit.split(" ").length - 1; } else out.push(words[i]);
  }
  return out;
}

export const SEED_BOOKS = RAW.map(([title, author, year, cat, lang, tags, desc], i) => {
  const id = i + 1;
  const copies = 1 + ((id * 7) % 5);              // 1..5 nusxa
  return {
    id, title, author, year, cat, lang,
    tags: splitTags(tags),
    desc,
    copies,
    shelf: `${cat.toUpperCase()}-${String(id).padStart(3, "0")}`,
  };
});
