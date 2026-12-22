"""Riassunto dello stress test: python3 tools/sim/report.py <cartella con i json> [--casi]"""
import collections, json, sys
from pathlib import Path
D = Path(sys.argv[1]); C = ["milano", "barcellona", "londra", "parigi", "newyork", "amsterdam"]
R = {c: json.loads((D / (c + ".json")).read_text()) for c in C}
def q(a, p): a = sorted(a); return a[int(p * (len(a) - 1))] if a else 0
def share(a, f): return 100 * sum(1 for x in a if f(x)) / len(a) if a else 0
def table(rows):
    ok = [r for r in rows if r["n"]]; w = collections.Counter(r["top"] for r in ok); m = [max(r["main"]) for r in ok if r["main"]]
    return [("nessuna zona", share(rows, lambda r: not r["n"])), ("1a = affitto minimo", share(ok, lambda r: r["cheapest"])), ("1a nel 10% meno caro", share(ok, lambda r: r["rentPct"] <= .1)),
        ("1a nel 20% piu periferico", share(ok, lambda r: r["ctrPct"] >= .8)), ("sicurezza 1-2", share(ok, lambda r: r["safety"] <= 2)), ("tragitto mediano", q(m, .5)), ("tragitto>45", share(m, lambda x: x > 45)), ("tragitto>60", share(m, lambda x: x > 60)),
        (">45 evitabile (-15')", share([r for r in ok if r["main"]], lambda r: max(r["main"]) > 45 and r["bestMain"] <= max(r["main"]) - 15)), ("zone in 3% (mediana)", q([r["tie"] for r in ok], .5)), ("1a stabile a +-10% affitti", share(ok, lambda r: r["noise1"])), ("vera 1a tra le quasi pari", share(ok, lambda r: r.get("noiseTied"))), ("zone quasi pari (media)", sum(r.get("tied", 1) for r in ok) / max(1, len(ok))), ("resta tra le 5", share(ok, lambda r: r["noise5"])),
        ("peso delle 5 zone piu vincenti", 100 * sum(n for _, n in w.most_common(5)) / max(1, len(ok))), ("zone mai prime usate", len(w))]
def show(title, groups):
    print("\n##", title); T = {k: table(v) for k, v in groups.items() if v}; ks = list(T)
    print("%-32s" % "", *["%10s" % k[:10] for k in ks])
    for i in range(len(T[ks[0]])): print("%-32s" % T[ks[0]][i][0], *["%10.0f" % T[k][i][1] for k in ks])
show("per città", R); every = [r for c in C for r in R[c]]
show("per profilo", {k: [r for r in every if r["kind"] == k] for k in dict.fromkeys(r["kind"] for r in every)})
show("per peso del tempo", {str(v): [r for r in every if r["vot"] == v] for v in (8, 15, 25, 40)})
for c in C: print(c, collections.Counter(r["top"] for r in R[c] if r["n"]).most_common(8), "di", sum(1 for r in R[c] if r["n"]))
cp = [r for r in every if r["kind"].startswith("coppia") and r["n"]]
print("coppie: differenza tra i due >25 min", round(share(cp, lambda r: abs(r["mins"][0] - r["mins"][1]) > 25)), "%")
if "--casi" in sys.argv:
    for c in ("milano", "barcellona", "londra"):
        for r in [r for r in R[c] if r["n"] and r["ctrPct"] > .8 and r["safety"] <= 2][:6]: print(c, r["kind"], r["vot"], r["budget"], [(t["label"], t["place"]) for t in r["trips"]], "->", r["top"], r["mins"], r["housing"])
