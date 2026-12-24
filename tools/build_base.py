"""Riferimenti per orientarsi sulla mappa (strade, acqua, parchi) → src/base.js

Fonte: OpenStreetMap (ODbL), presa dalla raccolta aperta Overture Maps su S3 (temi transportation e base), che la
pubblica in file da leggere a pezzi. Non si usano immagini di mappe: solo le forme, semplificate a circa 15 metri.

- strade: tre livelli (0 autostrade e tangenziali, 1 assi principali, 2 vie importanti); le doppie carreggiate diventano una linea
- acqua: fiumi, laghi e canali; parchi con un nome e più grandi di 7 ettari
- nomi delle vie più lunghe, con la direzione da seguire per scriverli

Uso: python3 tools/build_base.py <cartella di lavoro> [città ...]
     scarica una volta sola (raw_<città>.json nella cartella), poi scrive src/base.js.
Serve: node, shapely >= 2.1, pyarrow.
"""
import collections, json, math, os, re, subprocess, sys, warnings
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path

from shapely import make_valid, wkb
from shapely.geometry import LineString, Polygon
from shapely.ops import linemerge, transform, unary_union

warnings.filterwarnings("ignore", category=DeprecationWarning)
ROOT = Path(__file__).resolve().parent.parent
RELEASE = "2026-12-16.0"
BUCKET = f"overturemaps-us-west-2/release/{RELEASE}/"
THEMES = {"segment": "theme=transportation/type=segment", "water": "theme=base/type=water", "land_use": "theme=base/type=land_use"}
ROADS = {"motorway": 0, "trunk": 0, "primary": 1, "secondary": 2}
PARKS = ["park", "garden", "nature_reserve", "common"]
CELLS_JS = """const fs=require('fs'),A=require('./tools/sim/load.js').CITIES;
const M=new Function(fs.readFileSync('src/map3d.js','utf8')+';return MAP3D')(),o={};
for(const c in A){const m=M[c]||{};let a=m.cells?Object.values(m.cells).map(v=>Array.isArray(v[0][0])?v:[v]).flat():A[c].nils.map(n=>n.poly);
o[c]=a.concat(m.land||[])}console.log(JSON.stringify(o))"""


def bbox(cells):
    la, lo = [q[0] for p in cells for q in p], [q[1] for p in cells for q in p]
    return [min(lo) - 0.01, min(la) - 0.01, max(lo) + 0.01, max(la) + 0.01]


def fetch(boxes, work):
    import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
    s3 = fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
    out = collections.defaultdict(lambda: collections.defaultdict(list))

    def groups(a):  # i blocchi di un file che toccano una delle città
        t, path = a
        m = pq.ParquetFile(s3.open_input_file(path)).metadata
        col = {m.row_group(0).column(j).path_in_schema: j for j in range(m.num_columns)}
        for g in range(m.num_row_groups):
            st = {k: m.row_group(g).column(col["bbox." + k]).statistics for k in ("xmin", "xmax", "ymin", "ymax")}
            for c, b in boxes.items():
                if st["xmin"].min <= b[2] and st["xmax"].max >= b[0] and st["ymin"].min <= b[3] and st["ymax"].max >= b[1]:
                    yield c, t, path, g

    def read(a):
        c, t, path, g = a
        b, cols = boxes[c], ["bbox", "class", "subtype", "names", "geometry"] + (["subclass"] if t == "segment" else [])
        x = pq.ParquetFile(s3.open_input_file(path)).read_row_group(g, columns=cols)
        f = lambda k: pc.struct_field(x["bbox"], k)
        m = pc.and_(pc.and_(pc.less_equal(f("xmin"), b[2]), pc.greater_equal(f("xmax"), b[0])), pc.and_(pc.less_equal(f("ymin"), b[3]), pc.greater_equal(f("ymax"), b[1])))
        if t != "water":
            m = pc.and_(m, pc.is_in(x["class"], pa.array(list(ROADS) if t == "segment" else PARKS)))
        rows = x.filter(m).drop_columns(["bbox"]).to_pylist()
        return c, t, [{"c": r["class"], "s": r.get("subclass"), "st": r["subtype"], "n": (r["names"] or {}).get("primary"), "g": r["geometry"].hex()} for r in rows]

    files = [(t, f.path) for t, d in THEMES.items() for f in s3.get_file_info(fs.FileSelector(BUCKET + d)) if f.size]
    with ThreadPoolExecutor(24) as e:
        jobs = [j for l in e.map(lambda a: list(groups(a)), files) for j in l]
    with ThreadPoolExecutor(10) as e:
        for c, t, rows in e.map(read, jobs):
            out[c][t] += rows
    for c, d in out.items():
        (work / f"raw_{c}.json").write_text(json.dumps(d))


def flat(g):
    return [x for y in getattr(g, "geoms", [g]) for x in (flat(y) if hasattr(y, "geoms") else [y])]


def lines(g, least):
    return [l for l in flat(g) if l.geom_type == "LineString" and l.length > least]


def polys(g, least):
    return [p for p in flat(g) if p.geom_type == "Polygon" and p.area > least]


def city(c, cells, work):
    raw, b = json.loads((work / f"raw_{c}.json").read_text()), bbox(cells)
    kx, ky = 111320 * math.cos(math.radians((b[1] + b[3]) / 2)), 110574
    to = lambda x, y, z=None: ((x - b[0]) * kx, (y - b[1]) * ky)
    geo = lambda r: transform(to, wkb.loads(bytes.fromhex(r["g"])))
    clip = unary_union([make_valid(transform(to, Polygon([(q[1], q[0]) for q in p]))).buffer(30) for p in cells]).simplify(10)

    def pack(co):  # primo punto, poi differenze, in centomillesimi di grado dal bordo in basso a sinistra: [y, x, dy, dx, ...]
        out, py, px = [], 0, 0
        for x, y in co:
            iy, ix = round(y / ky * 1e5), round(x / kx * 1e5)
            out += [iy - py, ix - px]
            py, px = iy, ix
        return out

    seg, named = collections.defaultdict(list), collections.defaultdict(list)
    for r in raw["segment"]:
        if r["st"] != "road" or "link" in (r["s"] or ""):
            continue
        g = geo(r)
        seg[ROADS[r["c"]]].append(g)
        if r["n"]:
            named[re.sub(r" (Extérieur|Intérieur)$", "", r["n"])].append((ROADS[r["c"]], g))
    # una linea già coperta da un'altra vicina (l'altra carreggiata) si toglie: griglia di 400 m per cercare in fretta
    grid, roads = collections.defaultdict(list), [[], [], []]
    tiles = lambda g: [(i, j) for i in range(int(g.bounds[0] // 400), int(g.bounds[2] // 400) + 1) for j in range(int(g.bounds[1] // 400), int(g.bounds[3] // 400) + 1)]
    for t in (0, 1, 2):
        ls = sorted((l.simplify(8) for l in lines(linemerge([l for g in seg[t] for l in flat(g)]), 20)), key=lambda l: -l.length)
        for l in ls:
            near = {id(k): k for q in tiles(l) for k in grid[q]}.values()
            near = [k for k in near if k.intersects(l)]
            rest = l.difference(unary_union(near)) if near else l
            for s in lines(rest.intersection(clip), 160 if t < 2 else 240):
                s = s.simplify(15)
                roads[t].append(s)
                k = s.buffer(38, cap_style="flat", quad_segs=2)
                for q in tiles(k):
                    grid[q].append(k)
    wide, thin = [], []
    for r in raw["water"]:
        if r["st"] in ("ocean", "human_made", "wastewater") or r["c"] in ("swimming_pool", "wastewater", "ditch", "drain", "stream", "fountain"):
            continue
        g = geo(r)
        if "olygon" in g.geom_type:
            if g.area > 1500:
                wide.append(make_valid(g))
        elif r["c"] in ("river", "canal") and r["n"]:
            thin.append(g)
    water = polys(unary_union(wide).intersection(clip).simplify(12), 25000)
    canals = lines(linemerge([l for g in thin for l in flat(g)]).intersection(clip).difference(unary_union(water).buffer(25)), 500) if thin else []
    parks = collections.defaultdict(list)
    for r in raw["land_use"]:
        if r["n"]:
            g = geo(r)
            if "olygon" in g.geom_type and g.area > 70000:
                parks[r["n"]].append(make_valid(g))
    pk = sorted(((n, max(ps, key=lambda p: p.area).simplify(16)) for n, g in parks.items() for ps in [polys(unary_union(g).intersection(clip), 70000)] if ps), key=lambda x: -x[1].area)
    # nomi delle vie: al massimo tre punti lungo il tratto più lungo, ognuno con un secondo punto per la direzione
    names = []
    for n, l in named.items():
        whole = linemerge([x for _, g in l for x in flat(g)]).intersection(clip)
        ls = lines(whole, 0)
        if not ls:
            continue
        s, tot = max(ls, key=lambda x: x.length), sum(x.length for x in ls)
        t = min(a for a, _ in l)
        if tot < (1500 if t < 2 else 3000) or s.length < 400:
            continue
        spots = [0.5] if s.length < 1500 else [0.5, 0.2, 0.8]
        names.append((tot, [n, t] + pack([q.coords[0] for f in spots for q in (s.interpolate(max(0, s.length * f - 90)), s.interpolate(s.length * f + 90))])))
    names.sort(key=lambda x: -x[0])
    return {"o": [round(b[1], 5), round(b[0], 5)], "r": [[pack(l.coords) for l in x] for x in roads], "w": [pack(p.exterior.coords) for p in water],
            "c": [pack(l.simplify(14).coords) for l in canals], "p": [[n, pack(p.exterior.coords)] for n, p in pk], "n": [x[1] for x in names[:90]]}


def job(a):
    return a[0], city(*a)


if __name__ == "__main__":
    work = Path(sys.argv[1])
    cells = json.loads(subprocess.run(["node", "-e", CELLS_JS], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    todo = sys.argv[2:] or list(cells)
    miss = {c: bbox(cells[c]) for c in todo if not (work / f"raw_{c}.json").exists()}
    if miss:
        fetch(miss, work)
    out, dst = {}, ROOT / "src" / "base.js"
    if dst.exists():
        out = json.loads(dst.read_text().split("var BASE = ", 1)[1].rstrip().rstrip(";"))
    with ProcessPoolExecutor(3) as e:
        for c, o in e.map(job, [(c, cells[c], work) for c in todo]):
            out[c] = o
            print(c, "strade", [len(x) for x in o["r"]], "acqua", len(o["w"]) + len(o["c"]), "parchi", len(o["p"]), "vie", [n[0] for n in o["n"][:8]], len(json.dumps(o)) // 1024, "KB", flush=True)
    dst.write_text("// Generato da tools/build_base.py: strade, acqua e parchi da OpenStreetMap (ODbL), tramite Overture Maps " + RELEASE + ".\nvar BASE = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
