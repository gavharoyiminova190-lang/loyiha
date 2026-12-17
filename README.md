# loyiha
# Yakuniy loyiha — 1-karta: Imtihon bali bashoratchisi

import math, random
from collections import deque
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.tree import DecisionTreeRegressor, DecisionTreeClassifier
from sklearn.neighbors import KNeighborsRegressor, KNeighborsClassifier
from sklearn.metrics import mean_absolute_error, accuracy_score
from sklearn.feature_extraction.text import TfidfVectorizer, CountVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import os

print("data papkasidagi fayllar:", sorted(os.listdir("data")))

# 1-qadam. Karta
KARTA = 1
print("Karta:", KARTA)

# 2-qadam. Ma'lumot
df = pd.read_csv("data/imtihon.csv")
print("Qatorlar soni:", len(df))
print("Ustunlar:", list(df.columns))
print(df.head())

# 3-qadam. Model
X = df[df.columns[:-1]]   # oxirgisidan boshqa hamma ustunlar
y = df[df.columns[-1]]    # oxirgi ustun — ball
print("X ustunlari:", list(X.columns), "| y:", y.name)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

model_lr = LinearRegression()
model_lr.fit(X_train, y_train)

model_dt = DecisionTreeRegressor(max_depth=4, random_state=42)
model_dt.fit(X_train, y_train)
print("Ikkala model o'rgatildi")

# 4-qadam. Tekshirish
mae_lr = mean_absolute_error(y_test, model_lr.predict(X_test))
mae_dt = mean_absolute_error(y_test, model_dt.predict(X_test))
print("LinearRegression MAE:", round(mae_lr, 2))
print("DecisionTree MAE:", round(mae_dt, 2))

if mae_lr <= mae_dt:
    model = model_lr
    metrika = float(mae_lr)
    metrika_nomi = "MAE (LinearRegression), o'rtacha xato ballda"
else:
    model = model_dt
    metrika = float(mae_dt)
    metrika_nomi = "MAE (DecisionTreeRegressor), o'rtacha xato ballda"
print(metrika_nomi, "=", metrika)

# 5-qadam. ishlat funksiyasi
def ishlat(a, b):
    kirish = pd.DataFrame([[a, b]], columns=X.columns)
    natija = model.predict(kirish)[0]
    return float(natija)

print("ishlat(5, 80) =", ishlat(5, 80))

# 6-qadam. Model qayerda adashadi?
natija = X_test.copy()
natija["haqiqiy"] = y_test
natija["bashorat"] = model.predict(X_test).round(1)
natija["xato"] = (natija["haqiqiy"] - natija["bashorat"]).abs().round(1)

eng_katta = natija.sort_values("xato", ascending=False).head(3)
print(eng_katta)

xatolar = eng_katta.to_dict("records")
print(len(xatolar), "ta xato misol")

---

## 📋 Oqim: Kanban doskasi (mustaqil ta'lim)

WIP limitli doska, oqim metrikalari, o'zbekcha qo'llanma, 6 ta topshiriq hisoboti va taqdimot — [`oqim/`](oqim/) papkasida.

Jonli demo: https://gavharoyiminova190-lang.github.io/loyiha/oqim/

## 🎬 YouTube Video Manager

YouTube API asosida videokontentni boshqarish platformasi (PHP + MySQL) — [`video/`](video/) papkasida.

Jonli demo: https://gavharoyiminova190-lang.github.io/loyiha/video/

## 📚 ARM Kutubxona (BMI loyihasi)

Universitet kutubxonasi uchun kitob qidirish va tavsiya tizimi — [`kutubxona/`](kutubxona/) papkasida.

Jonli demo: https://gavharoyiminova190-lang.github.io/loyiha/kutubxona/

## 🌐 Veb-versiya

`index.html` — imtihon bali bashoratchisining brauzerda ishlaydigan versiyasi.
O'qish soati, davomat va uyqu soatini kiritasiz, chiziqli regressiya modeli esa ballni bashorat qiladi.

Sayt havolasi: https://gavharoyiminova190-lang.github.io/loyiha/

## 🚗 Avtomaktab: haydash jadvali

Avtomaktab o‘quvchilari, instruktorlari va avtomobillari uchun axborot tizimi — [`avtomaktab/`](avtomaktab/) papkasida.

Jonli sayt: https://gavharoyiminova190-lang.github.io/loyiha/avtomaktab/
