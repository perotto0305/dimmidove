"""Raggruppa le NTA di New York nelle 59 Community District Tabulation Areas ufficiali (tools/nyc_areas.txt).

Il codice CDTA è l'inizio del codice NTA (BK0101 -> BK01). Uso: python3 tools/build_nyc_areas.py (serve shapely).
"""
import json
from pathlib import Path
from shapely.geometry import MultiPolygon, Polygon
from shapely.ops import unary_union
ROOT = Path(__file__).resolve().parent.parent
raw = (ROOT / "src/nyc_data.js").read_text(encoding="utf8")
nils = json.JSONDecoder().raw_decode(raw[raw.index("var NYC_DATA = ") + 15:])[0]["nils"]
K = 0.758  # coseno della latitudine: distanze confrontabili nelle due direzioni
LANDMARKS = ["Midtown", "Williamsburg", "Harlem", "Astoria", "Financial District", "Flushing", "Coney Island", "Park Slope", "Jamaica", "Upper West Side", "Riverdale", "Bay Ridge", "Rockaway", "North Shore", "South Shore", "Bushwick", "Flatbush", "Canarsie", "Throgs Neck", "Bayside", "Forest Hills", "Queens Village", "Washington Heights"]
def outline(ids):
    g = unary_union([Polygon([(q[1] * K, q[0]) for q in nils[i - 1]["poly"]]).buffer(.0008) for i in ids]).buffer(-.0008).simplify(.0003)
    gs = sorted(g.geoms if isinstance(g, MultiPolygon) else [g], key=lambda p: -p.area)
    return gs[0], [[[round(y, 4), round(x / K, 4)] for x, y in p.exterior.coords] for p in gs if p.area > 2e-6]
areas, used = [], set()
for l in (ROOT / "tools/nyc_areas.txt").read_text(encoding="utf8").splitlines():
    if not l.strip() or l.startswith("#"): continue
    code, names, *ref = l.split("|"); assert len(ref) == 4, l
    ids = [i for i, n in enumerate(nils, 1) if n["code"].startswith(code)]; assert ids, code
    used.update(ids); g, polys = outline(ids)
    c = g.centroid if g.contains(g.centroid) else g.representative_point()
    areas.append({"id": len(areas), "names": names.split("/"), "part": nils[ids[0] - 1]["boro"], "ref": dict(zip(("it", "en", "fr", "es"), ref)), "ids": ids, "polys": polys, "lat": round(c.y, 4), "lon": round(c.x / K, 4)})
assert len(used) == len(nils), [n["name"] for i, n in enumerate(nils, 1) if i not in used]
names = {a["names"][0] for a in areas}; assert not set(LANDMARKS) - names, set(LANDMARKS) - names
out = {"list": areas, "landmarks": LANDMARKS, "parts": ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"], "centreName": "Times Square", "outline": outline(range(1, len(nils) + 1))[1], "river": []}
(ROOT / "src/nyc_areas.js").write_text("// Generato da tools/build_nyc_areas.py dalle CDTA 2020 (NYC Planning).\nvar NYC_AREAS = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf8")
print(len(areas), "aree,", len(used), "zone")
