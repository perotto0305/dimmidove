"""Padel e palestre da OpenStreetMap (Overpass) per Milano e Barcellona -> src/osm_sports.js.
Le piste di padel senza nome vengono raggruppate (entro 120 m) e prendono il nome del centro sportivo più vicino."""
import json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "https://overpass-api.de/api/interpreter"
BBOX = {"milano": (45.38, 9.03, 45.55, 9.31), "barcellona": (41.30, 2.05, 41.48, 2.25), "newyork": (40.49, -74.26, 40.92, -73.70)}

CACHE = Path("/tmp/osmcache"); CACHE.mkdir(exist_ok=True)

def q(body):
    import hashlib
    f = CACHE / (hashlib.md5(body.encode()).hexdigest() + ".json")
    if f.exists(): return json.loads(f.read_text())
    data = urllib.parse.urlencode({"data": "[out:json][timeout:90];" + body + "out center tags;"}).encode()
    req = urllib.request.Request(URL, data=data, headers={"User-Agent": "DimmiDove-prototype/1.0"})
    for k in range(5):
        try:
            el = json.load(urllib.request.urlopen(req, timeout=120))["elements"]
            f.write_text(json.dumps(el)); return el
        except Exception as e:
            print("  riprovo:", body[:40], e); time.sleep(20 * (k + 1))
    sys.exit("Overpass non risponde")

def pt(e):
    c = e.get("center") or e
    return c["lat"], c["lon"]

def km(a, b):
    return math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 111.32 * math.cos(math.radians(a[0])))

def addr(t):
    s = " ".join(x for x in [t.get("addr:street"), t.get("addr:housenumber")] if x)
    return s

def main():
    out = {}
    for city, (s, w, n, e) in BBOX.items():
        bb = f"({s},{w},{n},{e})"
        padel = q(f'(nwr["sport"~"padel"]{bb};);')
        time.sleep(2)
        centres = q(f'(nwr["leisure"="sports_centre"]["name"]{bb};nwr["club"="sport"]["name"]{bb};);')
        time.sleep(2)
        gyms = q(f'(nwr["leisure"="fitness_centre"]{bb};);')
        named = [(pt(c), c["tags"]) for c in centres]
        res = []
        # padel: elementi con nome + gruppi di piste senza nome
        loose = []
        for el in padel:
            t = el["tags"]; p = pt(el)
            if t.get("name") and t.get("leisure") != "pitch":
                res.append({"c": "padel", "n": t["name"], "a": addr(t), "lat": round(p[0], 5), "lon": round(p[1], 5)})
            else:
                loose.append((p, t))
        groups = []
        for p, t in loose:
            g = next((g for g in groups if km(g["p"], p) < 0.12), None)
            if g: g["n"] += 1; g["names"].append(t.get("name")); g["addr"] = g["addr"] or addr(t)
            else: groups.append({"p": p, "n": 1, "names": [t.get("name")], "addr": addr(t)})
        for g in groups:
            if any(km(g["p"], (r["lat"], r["lon"])) < 0.15 for r in res): continue
            near = min(named, key=lambda x: km(x[0], g["p"]), default=None)
            nm = next((x for x in g["names"] if x), None)
            if not nm and near and km(near[0], g["p"]) < 0.25: nm = near[1]["name"]
            nm = nm or ("Piste di padel" if g["n"] > 1 else "Pista di padel")
            res.append({"c": "padel", "n": nm, "a": g["addr"] or (addr(near[1]) if near and km(near[0], g["p"]) < 0.25 else ""),
                        "lat": round(g["p"][0], 5), "lon": round(g["p"][1], 5)})
        for el in gyms:
            t = el["tags"]; p = pt(el)
            if not t.get("name"): continue
            res.append({"c": "palestra", "n": t["name"], "a": addr(t), "lat": round(p[0], 5), "lon": round(p[1], 5)})
        out[city] = res
        print(city, "padel:", sum(r["c"] == "padel" for r in res), "palestre:", sum(r["c"] == "palestra" for r in res))
    js = ("// Generato da tools/fetch_osm_sports.py da OpenStreetMap (© OpenStreetMap contributors, ODbL): padel e palestre.\n"
          "var OSM_SPORTS = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { OSM_SPORTS: OSM_SPORTS };\n")
    (ROOT / "src" / "osm_sports.js").write_text(js, encoding="utf-8")

if __name__ == "__main__":
    main()
