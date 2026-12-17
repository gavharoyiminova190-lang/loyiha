-- Avtomaktab: o'quvchilar va amaliy haydash jadvali (8-variant)
-- MBBT: PostgreSQL 16
DROP SCHEMA IF EXISTS avtomaktab CASCADE;
CREATE SCHEMA avtomaktab;
SET search_path TO avtomaktab, public;
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA public;

CREATE TABLE toifa (
    toifa_id     SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    kod          VARCHAR(3)    NOT NULL UNIQUE,
    nomi         VARCHAR(60)   NOT NULL,
    amaliy_soat  SMALLINT      NOT NULL CHECK (amaliy_soat > 0),
    narx         NUMERIC(12,2) NOT NULL CHECK (narx >= 0)
);

CREATE TABLE guruh (
    guruh_id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nomi         VARCHAR(20) NOT NULL UNIQUE,
    toifa_id     SMALLINT    NOT NULL REFERENCES toifa,
    boshlanish   DATE        NOT NULL,
    tugash       DATE        NOT NULL,
    CHECK (tugash > boshlanish)
);

CREATE TABLE foydalanuvchi (
    foydalanuvchi_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login        VARCHAR(40)  NOT NULL UNIQUE,
    parol_xesh   VARCHAR(255) NOT NULL,
    fio          VARCHAR(120) NOT NULL,
    telefon      VARCHAR(13)  NOT NULL UNIQUE CHECK (telefon ~ '^\+998[0-9]{9}$'),
    rol          VARCHAR(15)  NOT NULL
                 CHECK (rol IN ('oquvchi','instruktor','administrator','kassir','direktor')),
    faol         BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE oquvchi (
    oquvchi_id   INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    foydalanuvchi_id INTEGER NOT NULL UNIQUE REFERENCES foydalanuvchi,   -- 1:1
    guruh_id     INTEGER NOT NULL REFERENCES guruh,
    tugilgan_sana DATE   NOT NULL,
    qabul_sana   DATE    NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE instruktor (
    instruktor_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    foydalanuvchi_id INTEGER NOT NULL UNIQUE REFERENCES foydalanuvchi,   -- 1:1
    guvohnoma_raqami VARCHAR(12) NOT NULL UNIQUE,
    staj_yil     SMALLINT NOT NULL CHECK (staj_yil >= 0)
);

-- M:N bog'lanish (instruktor - toifa) oraliq jadval orqali yechiladi
CREATE TABLE instruktor_toifa (
    instruktor_id INTEGER  NOT NULL REFERENCES instruktor ON DELETE CASCADE,
    toifa_id      SMALLINT NOT NULL REFERENCES toifa,
    PRIMARY KEY (instruktor_id, toifa_id)
);

CREATE TABLE ish_vaqti (
    ish_vaqti_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    instruktor_id INTEGER  NOT NULL REFERENCES instruktor ON DELETE CASCADE,
    hafta_kuni    SMALLINT NOT NULL CHECK (hafta_kuni BETWEEN 1 AND 7),
    boshlanish    TIME     NOT NULL,
    tugash        TIME     NOT NULL,
    UNIQUE (instruktor_id, hafta_kuni, boshlanish),
    CHECK (tugash > boshlanish)
);

CREATE TABLE avtomobil (
    avtomobil_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    davlat_raqami VARCHAR(10) NOT NULL UNIQUE,
    model         VARCHAR(40) NOT NULL,
    toifa_id      SMALLINT    NOT NULL REFERENCES toifa,
    uzatma        VARCHAR(10) NOT NULL CHECK (uzatma IN ('mexanik','avtomat')),
    holat         VARCHAR(10) NOT NULL DEFAULT 'soz' CHECK (holat IN ('soz','tamirda'))
);

CREATE TABLE mashgulot (
    mashgulot_id  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    oquvchi_id    INTEGER   NOT NULL REFERENCES oquvchi,
    instruktor_id INTEGER   NOT NULL REFERENCES instruktor,
    avtomobil_id  INTEGER   NOT NULL REFERENCES avtomobil,
    boshlanish    TIMESTAMP NOT NULL,
    tugash        TIMESTAMP NOT NULL,
    holat         VARCHAR(16) NOT NULL DEFAULT 'rejalashtirilgan'
                  CHECK (holat IN ('rejalashtirilgan','otkazildi','kelmadi','bekor')),
    baho          SMALLINT CHECK (baho BETWEEN 1 AND 5),
    izoh          VARCHAR(300),
    CHECK (tugash > boshlanish),
    CHECK (baho IS NULL OR holat = 'otkazildi'),
    -- FT-05: bitta instruktor, avtomobil yoki o'quvchi bir vaqtda ikki joyda bo'lolmaydi
    CONSTRAINT instruktor_band EXCLUDE USING gist
        (instruktor_id WITH =, tsrange(boshlanish, tugash) WITH &&) WHERE (holat <> 'bekor'),
    CONSTRAINT avtomobil_band EXCLUDE USING gist
        (avtomobil_id WITH =, tsrange(boshlanish, tugash) WITH &&) WHERE (holat <> 'bekor'),
    CONSTRAINT oquvchi_band EXCLUDE USING gist
        (oquvchi_id WITH =, tsrange(boshlanish, tugash) WITH &&) WHERE (holat <> 'bekor')
);

CREATE TABLE tolov (
    tolov_id     INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    oquvchi_id   INTEGER NOT NULL REFERENCES oquvchi,
    kassir_id    INTEGER NOT NULL REFERENCES foydalanuvchi,
    summa        NUMERIC(12,2) NOT NULL CHECK (summa > 0),
    usul         VARCHAR(10) NOT NULL CHECK (usul IN ('naqd','karta','otkazma')),
    sana         DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE xabarnoma (
    xabarnoma_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    foydalanuvchi_id INTEGER NOT NULL REFERENCES foydalanuvchi,
    mashgulot_id INTEGER REFERENCES mashgulot ON DELETE CASCADE,
    kanal        VARCHAR(10) NOT NULL CHECK (kanal IN ('sms','push')),
    matn         VARCHAR(300) NOT NULL,
    yuborish_vaqti TIMESTAMP NOT NULL,
    holat        VARCHAR(12) NOT NULL DEFAULT 'navbatda'
                 CHECK (holat IN ('navbatda','yetkazildi','xato'))
);

CREATE TABLE kutish_royxati (
    kutish_id    INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    oquvchi_id   INTEGER NOT NULL REFERENCES oquvchi,
    sanadan      DATE NOT NULL,
    sanagacha    DATE NOT NULL,
    holat        VARCHAR(12) NOT NULL DEFAULT 'kutmoqda'
                 CHECK (holat IN ('kutmoqda','taklif','yopildi')),
    CHECK (sanagacha >= sanadan)
);

CREATE TABLE audit_jurnali (
    audit_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    foydalanuvchi_id INTEGER NOT NULL REFERENCES foydalanuvchi,
    amal         VARCHAR(40) NOT NULL,
    obyekt       VARCHAR(60) NOT NULL,
    vaqt         TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_mashgulot_boshlanish ON mashgulot (boshlanish);
CREATE INDEX ix_tolov_oquvchi ON tolov (oquvchi_id);
