"""Raggruppa le piste di padel di un file Overpass (out center tags) in circoli e scrive/aggiorna src/osm_sports.js."""
import json, math, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
city, src = sys.argv[1], Path(sys.argv[2])
def pt(e): c = e.get("center") or e; return c["lat"], c["lon"]
def km(a, b): return math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 111.32 * math.cos(math.radians(a[0])))
def addr(t): return " ".join(x for x in [t.get("addr:street"), t.get("addr:housenumber")] if x)
els = json.load(open(src))["elements"]
named = [(pt(e), e["tags"]) for e in els if e["tags"].get("name") and e["tags"].get("leisure") != "pitch"]
res = [{"c": "padel", "n": t["name"], "a": addr(t), "lat": round(p[0], 5), "lon": round(p[1], 5)} for p, t in named]
groups = []
for e in els:
    t = e["tags"]; p = pt(e)
    if t.get("name") and t.get("leisure") != "pitch": continue
    g = next((g for g in groups if km(g["p"], p) < 0.12), None)
    if g: g["n"] += 1; g["name"] = g["name"] or t.get("name"); g["addr"] = g["addr"] or addr(t)
    else: groups.append({"p": p, "n": 1, "name": t.get("name"), "addr": addr(t)})
for g in groups:
    if any(km(g["p"], (r["lat"], r["lon"])) < 0.15 for r in res): continue
    res.append({"c": "padel", "n": g["name"] or ("Piste di padel (%d campi)" % g["n"] if g["n"] > 1 else "Pista di padel"),
                "a": g["addr"] or "posizione da OpenStreetMap", "lat": round(g["p"][0], 5), "lon": round(g["p"][1], 5)})
dest = ROOT / "src" / "osm_sports.js"
data = {}
if dest.exists():
    txt = dest.read_text(encoding="utf-8"); data = json.loads(txt[txt.index("{"):txt.rindex("};") + 1])
data[city] = [r for r in data.get(city, []) if r["c"] != "padel"] + res
dest.write_text("// Da OpenStreetMap (© OpenStreetMap contributors, ODbL): padel e palestre per città.\n"
                "var OSM_SPORTS = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
                "if (typeof module !== \"undefined\") module.exports = { OSM_SPORTS: OSM_SPORTS };\n", encoding="utf-8")
print(city, "padel:", len(res), "di cui con nome:", sum(not r["n"].startswith(("Pist")) for r in res))
