"""Forme per la mappa in rilievo → src/map3d.js

- Milano: confini ufficiali dei quartieri (NIL, ds964 del Comune) assegnati alle zone di src/data.js.
  Dove due zone cadono nello stesso NIL (Porta Magenta, Forze Armate) il NIL è diviso a metà tra i due centri.
  I NIL senza una zona nostra (parchi e aree agricole) finiscono in "land", disegnati come terreno.
- Londra: aree e zone sul Tamigi senza l'acqua, così le rive restano visibili anche in rilievo.

Uso: python3 tools/build_map3d.py <cartella con nil.geojson> (se manca, lo scarica). Serve shapely >= 2.1.
"""
import json, math, subprocess, sys, urllib.request
from pathlib import Path
import shapely
from shapely.geometry import Point, Polygon, shape

ROOT = Path(__file__).resolve().parent.parent
URL = ("https://dati.comune.milano.it/dataset/e8e765fc-d882-40b8-95d8-16ff3d39eb7c/resource/"
       "9c4e0776-56fc-4f3d-8a90-f4992a3be426/download/ds964_nil_wm.geojson")
JS = """const {CITIES:A}=require('./tools/sim/load.js');const L=A.londra;
console.log(JSON.stringify({mi:A.milano.nils.map(n=>[n.id,n.name,n.lat,n.lon]),
 lz:L.nils.map(n=>[n.id,n.poly]),la:L.areas.list.map(a=>[a.id,a.polys]),river:L.areas.river}))"""


def parts(g, min_area):
    return [p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > min_area]


def ring(p, back):
    return [[round(v, 5) for v in back(x, y)] for x, y in p.exterior.coords[:-1]]


def milano(zones, folder):
    f = folder / "nil.geojson"
    if not f.exists():
        urllib.request.urlretrieve(URL, f)
    k = math.cos(math.radians(45.47)) * 111320
    back = lambda x, y: (y / 110570, x / k)
    nil = [(q["properties"]["NIL"], shapely.transform(shape(q["geometry"]), lambda c: c[:, :2] * [k, 110570]).buffer(0))
           for q in json.loads(f.read_text())["features"]]
    owner = {}
    for zid, name, lat, lon in zones:
        p = Point(lon * k, lat * 110570)
        i = next(i for i, (_, g) in enumerate(nil) if g.contains(p))
        if i not in owner:
            owner[i] = (zid, p)
            continue
        q, (n, g) = owner[i][1], nil[i]  # stesso NIL: ognuno tiene la metà più vicina al suo centro
        d = p.distance(q); ux, uy = (p.x - q.x) / d * 3e4, (p.y - q.y) / d * 3e4; mx, my = (p.x + q.x) / 2, (p.y + q.y) / 2
        half = Polygon([(mx - uy, my + ux), (mx + uy, my - ux), (mx + uy + ux, my - ux + uy), (mx - uy + ux, my + ux + uy)])
        nil[i] = (n, g.difference(half)); nil.append((name, g.intersection(half))); owner[len(nil) - 1] = (zid, p)
        print("NIL diviso:", n, "->", name)
    simple = shapely.coverage_simplify([g for _, g in nil], 55)
    cells, land = {}, []
    for i, g in enumerate(simple):
        ps = sorted(parts(g, 2e4), key=lambda p: -p.area)
        if i in owner:
            cells[owner[i][0]] = ring(ps[0], back)
        else:
            land += [ring(p, back) for p in ps]
    assert len(cells) == len(zones)
    return {"cells": cells, "land": land}


def londra(d):
    water = shapely.union_all([Polygon([(b, a) for a, b in r]).buffer(0) for r in d["river"]]).buffer(0.0006)
    back = lambda x, y: (y, x)
    def cut(polys):
        out, hit = [], False
        for p in polys:
            g = Polygon([(b, a) for a, b in p]).buffer(0)
            if g.intersects(water):
                hit = True; g = g.difference(water).simplify(0.00015)
            out += [ring(q, back) for q in parts(g, 4e-6)]
        return out if hit and out else None
    return {"areas": {i: c for i, p in d["la"] if (c := cut(p))}, "zones": {i: c for i, p in d["lz"] if (c := cut([p]))}}


if __name__ == "__main__":
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp")
    d = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    out = {"milano": milano(d["mi"], folder), "londra": londra(d)}
    js = ("// Generato da tools/build_map3d.py: confini dei NIL di Milano (Comune di Milano, ds964) e rive del Tamigi per la mappa in rilievo.\n"
          "var MAP3D = " + json.dumps(out, separators=(",", ":")) + ";\n")
    (ROOT / "src/map3d.js").write_text(js, encoding="utf-8")
    print(len(js) // 1024, "KB", len(out["londra"]["areas"]), "aree e", len(out["londra"]["zones"]), "zone sul Tamigi")
