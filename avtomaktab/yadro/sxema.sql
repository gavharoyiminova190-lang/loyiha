-- Avtomaktab: o'quvchilar va amaliy haydash jadvali. SQLite sxemasi.
-- PostgreSQL varianti (EXCLUDE cheklovi bilan): docs/postgresql_sxema.sql
PRAGMA foreign_keys = ON;

CREATE TABLE toifa (
  toifa_id INTEGER PRIMARY KEY, kod TEXT NOT NULL UNIQUE, nomi TEXT NOT NULL,
  amaliy_soat INTEGER NOT NULL CHECK (amaliy_soat > 0), narx INTEGER NOT NULL CHECK (narx >= 0));
CREATE TABLE guruh (
  guruh_id INTEGER PRIMARY KEY, nomi TEXT NOT NULL UNIQUE, toifa_id INTEGER NOT NULL REFERENCES toifa,
  boshlanish TEXT NOT NULL, tugash TEXT NOT NULL, CHECK (tugash > boshlanish));
CREATE TABLE foydalanuvchi (
  foydalanuvchi_id INTEGER PRIMARY KEY, login TEXT NOT NULL UNIQUE, parol_xesh TEXT NOT NULL,
  fio TEXT NOT NULL CHECK (length(fio) BETWEEN 3 AND 120),
  telefon TEXT NOT NULL UNIQUE CHECK (telefon GLOB '+998[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
  rol TEXT NOT NULL CHECK (rol IN ('oquvchi','instruktor','administrator','kassir','direktor')),
  faol INTEGER NOT NULL DEFAULT 1, xato_urinish INTEGER NOT NULL DEFAULT 0, blok_gacha TEXT);
CREATE TABLE oquvchi (
  oquvchi_id INTEGER PRIMARY KEY, foydalanuvchi_id INTEGER NOT NULL UNIQUE REFERENCES foydalanuvchi,
  guruh_id INTEGER NOT NULL REFERENCES guruh, tugilgan_sana TEXT NOT NULL, qabul_sana TEXT NOT NULL);
CREATE TABLE instruktor (
  instruktor_id INTEGER PRIMARY KEY, foydalanuvchi_id INTEGER NOT NULL UNIQUE REFERENCES foydalanuvchi,
  guvohnoma_raqami TEXT NOT NULL UNIQUE, staj_yil INTEGER NOT NULL CHECK (staj_yil >= 0));
CREATE TABLE instruktor_toifa (
  instruktor_id INTEGER NOT NULL REFERENCES instruktor, toifa_id INTEGER NOT NULL REFERENCES toifa,
  PRIMARY KEY (instruktor_id, toifa_id));
CREATE TABLE ish_vaqti (
  ish_vaqti_id INTEGER PRIMARY KEY, instruktor_id INTEGER NOT NULL REFERENCES instruktor,
  hafta_kuni INTEGER NOT NULL CHECK (hafta_kuni BETWEEN 1 AND 7),
  boshlanish TEXT NOT NULL, tugash TEXT NOT NULL,
  UNIQUE (instruktor_id, hafta_kuni), CHECK (tugash > boshlanish));
CREATE TABLE avtomobil (
  avtomobil_id INTEGER PRIMARY KEY, davlat_raqami TEXT NOT NULL UNIQUE, model TEXT NOT NULL,
  toifa_id INTEGER NOT NULL REFERENCES toifa, uzatma TEXT NOT NULL CHECK (uzatma IN ('mexanik','avtomat')),
  holat TEXT NOT NULL DEFAULT 'soz' CHECK (holat IN ('soz','tamirda')));
CREATE TABLE mashgulot (
  mashgulot_id INTEGER PRIMARY KEY, oquvchi_id INTEGER NOT NULL REFERENCES oquvchi,
  instruktor_id INTEGER NOT NULL REFERENCES instruktor, avtomobil_id INTEGER NOT NULL REFERENCES avtomobil,
  boshlanish TEXT NOT NULL, tugash TEXT NOT NULL,
  holat TEXT NOT NULL DEFAULT 'rejalashtirilgan' CHECK (holat IN ('rejalashtirilgan','otkazildi','kelmadi','bekor')),
  baho INTEGER CHECK (baho BETWEEN 1 AND 5), izoh TEXT CHECK (length(izoh) <= 300),
  CHECK (tugash > boshlanish), CHECK (baho IS NULL OR holat = 'otkazildi'));
CREATE TABLE tolov (
  tolov_id INTEGER PRIMARY KEY, oquvchi_id INTEGER NOT NULL REFERENCES oquvchi,
  kassir_id INTEGER NOT NULL REFERENCES foydalanuvchi, summa INTEGER NOT NULL CHECK (summa > 0),
  usul TEXT NOT NULL CHECK (usul IN ('naqd','karta','otkazma')), vaqt TEXT NOT NULL);
CREATE TABLE xabarnoma (
  xabarnoma_id INTEGER PRIMARY KEY, foydalanuvchi_id INTEGER NOT NULL REFERENCES foydalanuvchi,
  mashgulot_id INTEGER REFERENCES mashgulot, matn TEXT NOT NULL, yuborish_vaqti TEXT NOT NULL,
  oqildi INTEGER NOT NULL DEFAULT 0);
CREATE TABLE kutish_royxati (
  kutish_id INTEGER PRIMARY KEY, oquvchi_id INTEGER NOT NULL REFERENCES oquvchi,
  sanadan TEXT NOT NULL, sanagacha TEXT NOT NULL,
  holat TEXT NOT NULL DEFAULT 'kutmoqda' CHECK (holat IN ('kutmoqda','taklif','yopildi')), CHECK (sanagacha >= sanadan));
CREATE TABLE audit_jurnali (
  audit_id INTEGER PRIMARY KEY, foydalanuvchi_id INTEGER REFERENCES foydalanuvchi,
  amal TEXT NOT NULL, obyekt TEXT NOT NULL, vaqt TEXT NOT NULL);
CREATE TABLE seans (
  kalit_xesh TEXT PRIMARY KEY, foydalanuvchi_id INTEGER NOT NULL REFERENCES foydalanuvchi, tugaydi TEXT NOT NULL);

CREATE INDEX ix_mashgulot_vaqt ON mashgulot (boshlanish);
CREATE INDEX ix_mashgulot_oquvchi ON mashgulot (oquvchi_id);
CREATE INDEX ix_tolov_oquvchi ON tolov (oquvchi_id);

-- FT-05: o'quvchi, instruktor yoki avtomobil bir vaqtda ikki joyda bo'lolmaydi
CREATE TRIGGER band_qoshish BEFORE INSERT ON mashgulot WHEN NEW.holat <> 'bekor' BEGIN
  SELECT RAISE(ABORT, 'instruktor_band') WHERE EXISTS (SELECT 1 FROM mashgulot m WHERE m.holat <> 'bekor'
    AND m.instruktor_id = NEW.instruktor_id AND m.boshlanish < NEW.tugash AND m.tugash > NEW.boshlanish);
  SELECT RAISE(ABORT, 'avtomobil_band') WHERE EXISTS (SELECT 1 FROM mashgulot m WHERE m.holat <> 'bekor'
    AND m.avtomobil_id = NEW.avtomobil_id AND m.boshlanish < NEW.tugash AND m.tugash > NEW.boshlanish);
  SELECT RAISE(ABORT, 'oquvchi_band') WHERE EXISTS (SELECT 1 FROM mashgulot m WHERE m.holat <> 'bekor'
    AND m.oquvchi_id = NEW.oquvchi_id AND m.boshlanish < NEW.tugash AND m.tugash > NEW.boshlanish);
END;
CREATE TRIGGER band_ozgartirish BEFORE UPDATE OF boshlanish, tugash, holat, oquvchi_id, instruktor_id, avtomobil_id
ON mashgulot WHEN NEW.holat <> 'bekor' BEGIN
  SELECT RAISE(ABORT, 'vaqt_band') WHERE EXISTS (SELECT 1 FROM mashgulot m WHERE m.mashgulot_id <> NEW.mashgulot_id
    AND m.holat <> 'bekor' AND (m.instruktor_id = NEW.instruktor_id OR m.avtomobil_id = NEW.avtomobil_id
    OR m.oquvchi_id = NEW.oquvchi_id) AND m.boshlanish < NEW.tugash AND m.tugash > NEW.boshlanish);
END;
