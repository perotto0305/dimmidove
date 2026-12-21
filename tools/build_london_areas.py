"""Raggruppa i 552 MSOA di Londra in 89 aree riconoscibili (tools/london_areas.txt) e ricava il Tamigi dallo sfondo OSM.

Uso: python3 tools/build_london_areas.py src/london_data.js src/pwa/basemap_lon.jpg src/london_areas.js
Servono opencv-python-headless, shapely, numpy.
"""
import json, math, sys
from pathlib import Path
import cv2, numpy as np
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
src, base, out = sys.argv[1:4]
raw = open(src, encoding="utf8").read()
D = json.JSONDecoder().raw_decode(raw[raw.index("var LONDON_DATA = ") + 18:])[0]
N = {n["id"]: n for n in D["nils"]}
T = (Path(__file__).resolve().parent / "london_areas.txt").read_text(encoding="utf8")
# nomi più noti: scritti sulla mappa anche senza ingrandire, in quest'ordine
LANDMARKS = ["Camden Town", "Notting Hill", "Shoreditch", "Greenwich", "Brixton", "Wimbledon", "Wembley", "Stratford", "Hampstead", "Tottenham", "Richmond", "Crystal Palace", "Canary Wharf", "Clapham", "Ealing", "Walthamstow", "Hammersmith", "Finchley", "Hackney", "Streatham"]
own, areas = {}, []
for i, l in enumerate(q for q in T.splitlines() if q.strip() and not q.startswith("#")):
    nm, part, it, en, fr, es, ids = l.split("|"); L = []
    for t in ids.split():
        a, *b = t.split("-"); L += range(int(a), int(b[0] if b else a) + 1)
    for k in L:
        assert k not in own, (k, nm, areas[own[k]]["names"]); own[k] = i
    areas.append({"id": i, "names": nm.split("/"), "part": part, "ref": {"it": it, "en": en, "fr": fr, "es": es}, "ids": L})
miss = [f"{k}:{n['name']}" for k, n in N.items() if k not in own]
assert not miss, miss
def outline(ids):
    g = unary_union([Polygon([(q[1] * .62, q[0]) for q in N[k]["poly"]]).buffer(.0006) for k in ids]).buffer(-.0006).simplify(.0002)
    gs = sorted(g.geoms if isinstance(g, MultiPolygon) else [g], key=lambda p: -p.area)
    return g, [[[round(y, 4), round(x / .62, 4)] for x, y in p.exterior.coords] for p in gs if p.area > 2e-6]
for a in areas:
    g, a["polys"] = outline(a["ids"])
    p = g.representative_point() if not g.contains(g.centroid) else g.centroid
    a["lat"], a["lon"] = round(p.y, 4), round(p.x / .62, 4)
    if len(a["polys"]) > 1: print("area divisa:", a["names"], len(a["polys"]))
g, sil = outline(list(N))
# Tamigi: pixel d'acqua dello sfondo OSM (z13, tasselli 4088-4097 x 2719-2728)
im = cv2.imread(base); h, w = im.shape[:2]
hsv = np.abs(im.astype(np.int16) - np.array([223, 211, 170])).max(axis=2)
m = (hsv < 14).astype(np.uint8)
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))   # ricuce ponti e scritte
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(m)
big = [i for i in range(1, n) if st[i, 4] > 1500]; print('specchi d\'acqua', len(big))
def geo(x, y):
    X = 4088 + x / w * 10; Y = 2719 + y / h * 10
    return [round(math.degrees(math.atan(math.sinh(math.pi - 2 * math.pi * Y / 8192))), 4), round(X / 8192 * 360 - 180, 4)]
riv = []
for i in big:
    cs, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    riv += [[geo(*q[0]) for q in cv2.approxPolyDP(c, 1.2, True)] for c in cs if cv2.contourArea(c) > 60]
print(len(areas), "aree; fiume", sum(map(len, riv)), "punti")
open(out, "w", encoding="utf8").write("// Generato da tools/build_london_areas.py. Fiume: © OpenStreetMap contributors (ODbL).\nvar LONDON_AREAS = " + json.dumps({"list": areas, "landmarks": LANDMARKS, "outline": sil, "river": riv}, ensure_ascii=False, separators=(",", ":")) + ";\n")
