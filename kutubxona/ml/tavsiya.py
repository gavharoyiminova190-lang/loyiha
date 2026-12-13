"""
ARM Kutubxona — tavsiya modelining Python (scikit-learn) versiyasi.

Veb-ilovadagi JavaScript modelini mustaqil tekshirish va BMI uchun tajriba o'tkazish
maqsadida yozilgan. Ishga tushirish (kutubxona/ papkasidan):

    node tools/export.mjs        # data/books.json va data/interactions.json yaratadi
    python3 ml/tavsiya.py

Natija: usullar bo'yicha HitRate@10, NDCG@10, qamrov va xilma-xillik jadvali.
"""
import json
import math
import random
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

DATA = Path(__file__).resolve().parent.parent / "data"
K = 10
W = dict(content=0.35, cf=0.50, pop=0.10, faculty=0.05, lam=0.75)
FACULTIES = {
    "Kompyuter injiniringi": ["dastur", "ai", "mat"],
    "Iqtisodiyot": ["iqt", "mat", "psix"],
    "Filologiya": ["uzadab", "jahon", "tarix"],
    "Tarix": ["tarix", "meros", "uzadab"],
    "Fizika-matematika": ["fiz", "mat", "ai"],
    "Psixologiya": ["psix", "jahon", "tarix"],
}

# ---------- 1. Ma'lumot ----------
books = pd.DataFrame(json.loads((DATA / "books.json").read_text(encoding="utf-8")))
users = json.loads((DATA / "interactions.json").read_text(encoding="utf-8"))
idx = {bid: i for i, bid in enumerate(books["id"])}
N = len(books)
print(f"Kitoblar: {N}, o'quvchilar: {len(users)}, o'zaro ta'sirlar: {sum(len(u['items']) for u in users)}")

# ---------- 2. Kontent modeli: TF-IDF + kosinus ----------
def doc(row):
    tags = " ".join(t.replace(" ", "_") for t in row["tags"])
    author = " ".join("a_" + w for w in row["author"].replace(",", " ").split())
    return " ".join([row["title"]] * 2 + [author] * 2 + [tags] * 2 + ["c_" + row["cat"]] * 2 + [row["desc"]])

tfidf = TfidfVectorizer(sublinear_tf=True, token_pattern=r"(?u)[\w']+")
X = tfidf.fit_transform(books.apply(doc, axis=1).str.lower())
S_content = cosine_similarity(X)
print(f"TF-IDF lug'ati: {len(tfidf.vocabulary_)} ta atama")

# ---------- 3. Kollaborativ model (item-based) ----------
def build_cf(user_list):
    M = np.zeros((len(user_list), N))
    for u, us in enumerate(user_list):
        for it in us["items"]:
            M[u, idx[it["id"]]] = 1
    co = M.T @ M                                   # birga o'qilganlar soni
    cnt = np.diag(co).copy()
    denom = np.sqrt(np.outer(cnt, cnt))
    with np.errstate(divide="ignore", invalid="ignore"):
        sim = np.where(denom > 0, co / denom, 0) * (co / (co + 3))
    np.fill_diagonal(sim, 0)
    pop = cnt / max(cnt.max(), 1)
    fac = {}
    for f in FACULTIES:
        rows = [u for u, us in enumerate(user_list) if us["faculty"] == f]
        c = M[rows].sum(axis=0) if rows else np.zeros(N)
        fac[f] = c / max(c.max(), 1)
    return sim, pop, fac

# ---------- 4. Tavsiya funksiyasi ----------
def recommend(profile, faculty, S_cf, pop, fac, method="hybrid", k=K):
    hist = [(idx[i], w) for i, w in profile]
    seen = {i for i, _ in hist}
    wsum = sum(abs(w) for _, w in hist) or 1
    c = sum(w * S_content[i] for i, w in hist) / wsum
    f = sum(w * S_cf[i] for i, w in hist) / wsum
    cand = [j for j in range(N) if j not in seen]
    mc = max(c[cand].max(), 1e-9)
    mf = max(f[cand].max(), 1e-9)
    if method == "popular":
        score = pop
    elif method == "content":
        score = c
    elif method == "cf":
        score = f
    else:
        score = W["content"] * c / mc + W["cf"] * f / mf + W["pop"] * pop + W["faculty"] * fac[faculty]
    ranked = sorted(cand, key=lambda j: -score[j])
    if method != "hybrid":
        return ranked[:k]
    pool, picked, top = ranked[: k * 4], [], score[ranked[0]] or 1
    while len(picked) < k and pool:                 # MMR diversifikatsiyasi
        best = max(pool, key=lambda j: W["lam"] * score[j] / top
                   - (1 - W["lam"]) * (max(S_content[j, p] for p in picked) if picked else 0))
        picked.append(best)
        pool.remove(best)
    return picked

# ---------- 5. Baholash: leave-one-out ----------
# Eslatma: tasodifiy tanlov JavaScript versiyasidan boshqa generatorda bajariladi,
# shuning uchun raqamlar veb-ilovadagidan biroz farq qilishi tabiiy.
rnd = random.Random(7)
held, train = {}, []
for u, us in enumerate(users):
    good = [it for it in us["items"] if it["rating"] >= 4]
    if len(us["items"]) >= 4 and good:
        h = rnd.choice(good)
        held[u] = h["id"]
        train.append({**us, "items": [it for it in us["items"] if it["id"] != h["id"]]})
    else:
        train.append(us)
S_cf, pop, fac = build_cf(train)

rows = []
for method, name in [("popular", "Mashhurlik"), ("content", "Kontent (TF-IDF)"),
                     ("cf", "Kollaborativ (item-CF)"), ("hybrid", "Gibrid + MMR")]:
    hits = ndcg = div = 0.0
    covered = set()
    for u, target in held.items():
        prof = [(it["id"], (it["rating"] - 2.5) / 2.5) for it in train[u]["items"]]
        recs = recommend(prof, train[u]["faculty"], S_cf, pop, fac, method)
        covered.update(recs)
        t = idx[target]
        if t in recs:
            hits += 1
            ndcg += 1 / math.log2(recs.index(t) + 2)
        pairs = [(a, b) for i, a in enumerate(recs) for b in recs[i + 1:]]
        div += np.mean([1 - S_content[a, b] for a, b in pairs])
    n = len(held)
    rows.append(dict(usul=name, HitRate10=hits / n, NDCG10=ndcg / n, qamrov=len(covered) / N, xilma_xillik=div / n))

res = pd.DataFrame(rows).set_index("usul")
print("\nBaholash natijalari (leave-one-out, k=10):")
print(res.round(3).to_string())

# ---------- 6. Namuna: «O'tkan kunlar» ga o'xshash kitoblar ----------
i = idx[1]
sim = sorted(((S_content[i, j] * 0.65 + S_cf[i, j] * 0.35, j) for j in range(N) if j != i), reverse=True)[:5]
print("\n«O'tkan kunlar» ga o'xshash:")
for s, j in sim:
    print(f"  {s:.3f}  {books.iloc[j]['title']} — {books.iloc[j]['author']}")
