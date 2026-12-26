"""Londra: MSOA 2021 entro 13 km da Charing Cross (London Datastore: confini, prezzi delle case, reati MPS per LSOA,
popolazione e densità dall'MSOA Atlas, locali notturni), nomi dei quartieri della House of Commons Library,
affitti VOA per borough (2019) aggiornati al 2026 con la media ONS di Londra, rete Tube/DLR/Overground/Elizabeth line
(tracciati di Oliver O'Brien, github.com/oobrien/vis, dati TfL/OSM). Legge la cartella dei download (argomento 1),
scrive src/london_data.js. File attesi: shp/msoa2021/*.shp, names.csv, hp_msoa.csv, voa_rent.xls, crime_lsoa.csv,
atlas.csv, nte.xls, lines.json, stations.json (vedi README)."""
import base64, csv, glob, heapq, json, math, re, sys
from collections import defaultdict, Counter
from pathlib import Path
import shapefile, xlrd
from pyproj import Transformer

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
CENTRE = (51.5074, -0.1278)  # Charing Cross
RADIUS = 13.0
LONDON_AVG_2026 = 2350  # ONS Price Index of Private Rents, Londra, ottobre 2026 (affitto medio £/mese)
SQM_2BED = 62  # superficie tipica di un bilocale (2 camere) a Londra, stima
BOX = (51.28, 51.72, -0.56, 0.30)
LINES = {  # nome nei dati -> (chiave breve, colore TfL, tipo)
    "Bakerloo": ("Bakerloo", "#b36305", "tube"), "Central": ("Central", "#e32017", "tube"), "Circle": ("Circle", "#ffd300", "tube"),
    "District": ("District", "#00782a", "tube"), "Hammersmith & City": ("H&C", "#f3a9bb", "tube"), "Jubilee": ("Jubilee", "#a0a5a9", "tube"),
    "Metropolitan": ("Met", "#9b0056", "tube"), "Northern": ("Northern", "#000000", "tube"), "Piccadilly": ("Piccadilly", "#003688", "tube"),
    "Victoria": ("Victoria", "#0098d4", "tube"), "Waterloo & City": ("W&C", "#95cdba", "tube"), "DLR": ("DLR", "#00a4a7", "dlr"),
    "London Overground": ("Overground", "#ee7c0e", "ovg"), "Elizabeth line": ("Elizabeth", "#6950a1", "liz"),
}
KMH = {"tube": 33.0, "dlr": 30.0, "ovg": 38.0, "liz": 55.0}
DWELL = {"tube": 0.5, "dlr": 0.5, "ovg": 0.6, "liz": 0.8}
TRANSFER = 4.0
PARKS = [  # (lat, lon, raggio km) grandi parchi e brughiere: per il voto "verde" (stima)
    (51.5073, -0.1657, 1.2), (51.5313, -0.1570, 0.7), (51.5608, -0.1631, 1.0), (51.4430, -0.2750, 2.0), (51.4791, -0.1569, 0.5),
    (51.4600, -0.1480, 0.5), (51.4769, 0.0005, 0.5), (51.5362, -0.0400, 0.6), (51.4330, -0.2330, 1.3), (51.4530, -0.1700, 0.4),
    (51.4340, -0.1500, 0.5), (51.4510, -0.1070, 0.4), (51.4430, -0.0770, 0.6), (51.4220, -0.0700, 0.5), (51.5715, -0.1040, 0.4),
    (51.5610, -0.0880, 0.3), (51.5580, -0.0270, 0.8), (51.5430, -0.0160, 0.7), (51.5560, 0.0300, 0.8), (51.5750, -0.0450, 0.6),
    (51.5940, -0.1290, 0.5), (51.5780, -0.1460, 0.4), (51.5394, -0.1608, 0.3), (51.5025, -0.2030, 0.3), (51.4787, -0.2956, 0.8),
    (51.4950, -0.2900, 0.4), (51.4110, -0.3350, 1.3), (51.4680, 0.0080, 0.6), (51.4830, -0.0830, 0.4), (51.4940, -0.0560, 0.3),
    (51.4580, -0.0670, 0.4), (51.5180, -0.0330, 0.3), (51.4210, -0.1220, 0.4), (51.3970, -0.1530, 0.8), (51.5200, -0.2390, 0.5),
    (51.4970, -0.1360, 0.25), (51.5045, -0.1430, 0.3), (51.4550, -0.2080, 0.4), (51.6000, -0.1800, 0.5), (51.4400, 0.0500, 0.6),
]
VIOLENT = ("VIOLENCE AGAINST THE PERSON", "ROBBERY", "SEXUAL OFFENCES")

def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.32 * math.cos(math.radians(51.5)))

def poly_len(c):
    return sum(km((p[1], p[0]), (q[1], q[0])) for p, q in zip(c, c[1:]))

def centroid(r):
    a = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    a /= 2
    return cx / (6 * a), cy / (6 * a)

def simplify(pts, tol):
    if len(pts) < 4: return pts
    def d(p, a, b):
        ax, ay, bx, by, px, py = a[0], a[1], b[0], b[1], p[0], p[1]
        if (ax, ay) == (bx, by): return math.hypot(px - ax, py - ay)
        t = max(0, min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
        return math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))
    def rec(a, b):
        idx, dm = -1, 0
        for i in range(a + 1, b):
            dd = d(pts[i], pts[a], pts[b])
            if dd > dm: idx, dm = i, dd
        if dm > tol: return rec(a, idx)[:-1] + rec(idx, b)
        return [pts[a], pts[b]]
    return rec(0, len(pts) - 1)

def quint(vals, reverse=False):
    """valore -> 1..5 per quintili (5 = più alto, o più basso con reverse)"""
    s = sorted(vals.values())
    def q(v):
        r = sum(1 for x in s if x < v) / max(1, len(s) - 1)
        k = min(5, 1 + int(r * 5))
        return 6 - k if reverse else k
    return {k: q(v) for k, v in vals.items()}

def main():
    T = Transformer.from_crs(27700, 4326, always_xy=True)
    hcl = {r["msoa21cd"]: r["msoa21hclnm"] for r in csv.DictReader(open(SRC / "names.csv", encoding="utf-8-sig"))}
    # ---- confini MSOA
    allm = {}
    for f in glob.glob(str(SRC / "shp/msoa2021/*.shp")):
        for sr in shapefile.Reader(f).iterShapeRecords():
            code, nm, _, boro = sr.record[:4]
            pts, parts = sr.shape.points, list(sr.shape.parts) + [len(sr.shape.points)]
            rings = [pts[parts[i]:parts[i + 1]] for i in range(len(parts) - 1)]
            ring = max(rings, key=len)
            ll = [T.transform(x, y) for x, y in ring]
            lon, lat = centroid(ll[:-1] if ll[0] == ll[-1] else ll)
            allm[code] = {"code": code, "nm": nm, "boro": boro, "lat": lat, "lon": lon, "ring": ll}
    sel = {c: m for c, m in allm.items() if km((m["lat"], m["lon"]), CENTRE) <= RADIUS}
    # ---- affitti: mediana VOA 2 camere per borough (Q1 2019) x aggiornamento ONS 2026, variazione interna dai prezzi delle case
    s = xlrd.open_workbook(SRC / "voa_rent.xls").sheet_by_name("Raw data")
    voa2, lon_avg = {}, None
    for i in range(3, s.nrows):
        r = s.row_values(i)
        if r[0] == 2019 and r[1] == "Q1":
            if r[4] == "Two Bedroom" and isinstance(r[8], float): voa2[r[3]] = r[8]
            if r[3].upper() == "LONDON" and r[4] == "All categories": lon_avg = r[6]
    F = LONDON_AVG_2026 / lon_avg
    hp = {}
    for r in csv.reader(open(SRC / "hp_msoa.csv", encoding="latin-1")):
        if len(r) > 4 and r[2] == "Year ending Sep 2017" and r[3] == "Median":
            try: hp[r[0]] = hp[r[1]] = float(r[4].replace(",", ""))
            except ValueError: pass
    # ---- vita serale: locali della night time economy (2017), densità -> quiete
    s = xlrd.open_workbook(SRC / "nte.xls").sheet_by_name("NTE businesses London MSOAs")
    nte = Counter()
    for i in range(4, s.nrows):
        r = s.row_values(i)
        if str(r[0]).startswith("E02") and isinstance(r[-1], float): nte[r[0]] += r[-1]; nte[r[1]] += r[-1]
    # ---- reati violenti degli ultimi 12 mesi per residente (LSOA -> MSOA dal nome, es. "Camden 001A" -> "Camden 001")
    name2code = {m["nm"]: c for c, m in allm.items()}
    pop, dens = {}, {}
    for r in csv.reader(open(SRC / "atlas.csv", encoding="latin-1")):
        if r[0].startswith("E02"):
            try: pop[r[0]] = pop[r[1]] = float(r[19]); dens[r[0]] = dens[r[1]] = float(r[112])
            except ValueError: pass
    rd = csv.reader(open(SRC / "crime_lsoa.csv", encoding="utf-8-sig")); h = next(rd)
    last12 = list(range(len(h) - 12, len(h)))
    viol = Counter()
    for r in rd:
        if r[3] in VIOLENT:
            c = name2code.get(r[1][:-1])
            if c: viol[c] += sum(int(float(r[j] or 0)) for j in last12)
    G0 = lambda d, c, dflt=None: d[c] if c in d else d.get(allm[c]["nm"], dflt)
    has = [c for c in allm if G0(nte, c) is not None and G0(hp, c) is not None and G0(pop, c) is not None]
    alias = {c: min(has, key=lambda c2: km((allm[c]["lat"], allm[c]["lon"]), (allm[c2]["lat"], allm[c2]["lon"])))
             for c in allm if c not in has}  # MSOA nuove del 2021: dati 2011 della MSOA vicina
    G = lambda d, c, dflt=None: G0(d, alias.get(c, c), dflt)
    print(" MSOA nuove del 2021 (dati della vicina):", len(alias))
    by_boro = defaultdict(list)
    for c, m in allm.items():
        if G(hp, c): by_boro[m["boro"]].append(G(hp, c))
    rel = {}
    for c, m in allm.items():
        vals = by_boro[m["boro"]]
        med = sorted(vals)[len(vals) // 2] if vals else None
        rel[c] = (G(hp, c) / med) ** 0.5 if (G(hp, c) and med) else 1.0
    for b in by_boro:  # media 1 per borough
        cs = [c for c in allm if allm[c]["boro"] == b]
        mu = sum(rel[c] for c in cs) / len(cs)
        for c in cs: rel[c] /= mu
    rate = {c: viol[c] / max(G(pop, c, 8000), 7000) for c in allm}
    safety = quint(rate, reverse=True)  # quintili su tutta Londra
    ntev = {c: math.log1p(G(nte, c, 0)) for c in sel}
    night = quint(ntev)
    dq = quint({c: G(dens, c, 80) for c in sel})
    nils = []
    for i, (c, m) in enumerate(sorted(sel.items(), key=lambda kv: kv[1]["nm"])):
        rent2 = voa2.get(m["boro"]) or voa2.get("LONDON")
        rentSqm = round(rent2 * F * rel[c] / SQM_2BED, 1)
        dpark = min(km((m["lat"], m["lon"]), (p[0], p[1])) - p[2] for p in PARKS)
        green = 5 if dpark < 0.3 else 4 if dpark < 0.9 else 3 if dpark < 1.6 else 2
        if km((m["lat"], m["lon"]), CENTRE) > 9 and green < 4: green += 1
        quiet = max(1, min(5, round(6 - (dq[c] + night[c]) / 2)))
        ll = [(round(x, 4), round(y, 4)) for x, y in simplify(m["ring"], 0.0006)]
        nm = hcl.get(c) or m["nm"]
        nils.append({"id": i + 1, "code": c, "name": nm, "boro": m["boro"], "lat": round(m["lat"], 5), "lon": round(m["lon"], 5),
                     "rentSqm": rentSqm, "green": green, "nightlife": night[c], "quiet": quiet, "safety": safety[c],
                     "poly": [[y, x] for x, y in ll]})
    dup = Counter(n["name"] for n in nils)
    for n in nils:
        if dup[n["name"]] > 1: n["name"] = n["name"] + " · " + n["boro"]
    # ---- rete: tratti per linea, stazioni agli estremi (entro 250 m), attraversando le diramazioni
    st = json.load(open(SRC / "stations.json"))["features"]
    inbox = lambda la, lo: BOX[0] <= la <= BOX[1] and BOX[2] <= lo <= BOX[3]
    st_pos, st_lines = {}, defaultdict(set)
    for f in st:
        p = f["properties"]; lo, la = f["geometry"]["coordinates"]
        if not inbox(la, lo): continue
        for l in p.get("lines", []):
            if l["name"] in LINES and not ("closed" in l and l["closed"] <= 2026) and l.get("opened", 0) <= 2026:
                st_lines[p["name"]].add(LINES[l["name"]][0])
                st_pos.setdefault(p["name"], []).append((la, lo))
    pos = {z: (sum(a for a, _ in v) / len(v), sum(b for _, b in v) / len(v)) for z, v in st_pos.items()}
    def find(lon, lat, L):
        best = None
        for z, (la, lo) in pos.items():
            if L not in st_lines[z]: continue
            d = km((lat, lon), (la, lo))
            if d < 0.25 and (best is None or d < best[0]): best = (d, z)
        return best and best[1]
    segs_by = defaultdict(list)
    for f in json.load(open(SRC / "lines.json"))["features"]:
        c = f["geometry"]["coordinates"]
        if f["geometry"]["type"] == "MultiLineString": c = [q for part in c for q in part]
        if not all(inbox(q[1], q[0]) for q in (c[0], c[-1])): continue
        for l in f["properties"]["lines"]:
            if l["name"] in LINES and not ("closed" in l and l["closed"] <= 2026) and l.get("opened", 0) <= 2026:
                segs_by[LINES[l["name"]][0]].append(c)
    kind_of = {v[0]: v[2] for v in LINES.values()}
    colors = {v[0]: v[1] for v in LINES.values()}
    edges = defaultdict(dict)
    for L, segs in segs_by.items():
        kind = kind_of[L]
        node = lambda q: (round(q[0], 4), round(q[1], 4))
        g, stn = defaultdict(list), {}
        for c in segs:
            a, b, d = node(c[0]), node(c[-1]), poly_len(c)
            g[a].append((b, d)); g[b].append((a, d))
            for q in (c[0], c[-1]):
                z = find(q[0], q[1], L)
                if z: stn[node(q)] = z
        for start, z0 in stn.items():
            best, pq = {}, [(0.0, start)]
            while pq:
                d, u = heapq.heappop(pq)
                if u in best: continue
                best[u] = d
                if u != start and u in stn:
                    z1 = stn[u]
                    if z1 != z0:
                        t = round(d / KMH[kind] * 60 + DWELL[kind], 2)
                        if t < edges[L].get((z0, z1), 1e9): edges[L][(z0, z1)] = edges[L][(z1, z0)] = t
                    continue
                for v, w in g[u]:
                    if v not in best: heapq.heappush(pq, (d + w, v))
    used = sorted({z for L in edges for (a, b) in edges[L] for z in (a, b)})
    idx = {z: i for i, z in enumerate(used)}
    adj = defaultdict(list)
    for L, es in edges.items():
        for (a, b), t in es.items(): adj[(a, L)].append((b, L, t))
    lines_at = defaultdict(set)
    for L, es in edges.items():
        for (a, b) in es: lines_at[a].add(L); lines_at[b].add(L)
    for z in used:
        for l1 in lines_at[z]:
            for l2 in lines_at[z]:
                if l1 != l2: adj[(z, l1)].append((z, l2, TRANSFER))
    for i, z1 in enumerate(used):
        for z2 in used[i + 1:]:
            d = km(pos[z1], pos[z2])
            if d < 0.3:
                w = TRANSFER + d * 1.3 / 4.8 * 60
                for l1 in lines_at[z1]:
                    for l2 in lines_at[z2]:
                        adj[(z1, l1)].append((z2, l2, w)); adj[(z2, l2)].append((z1, l1, w))
    n = len(used); raw = bytearray(n * n)
    for s0 in used:
        best, dist, pq = {}, {}, [(0.0, s0, l) for l in lines_at[s0]]
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best[(u, l)] = d; dist[u] = min(d, dist.get(u, 1e9))
            for v, l2, w in adj[(u, l)]:
                if (v, l2) not in best: heapq.heappush(pq, (d + w, v, l2))
        for t in used:
            raw[idx[s0] * n + idx[t]] = min(254, round(dist[t])) if t in dist else 255
    paths = {}
    for L, es in edges.items():
        nb = defaultdict(set)
        for (a, b) in es: nb[a].add(b)
        seen, segs = set(), []
        ends = [z for z in nb if len(nb[z]) != 2] or [next(iter(nb))]
        for e in ends:
            for nx in nb[e]:
                if (e, nx) in seen: continue
                seq, prev, cur = [e], e, nx
                while True:
                    seen.add((prev, cur)); seen.add((cur, prev)); seq.append(cur)
                    if len(nb[cur]) != 2: break
                    nxt = [x for x in nb[cur] if x != prev][0]
                    if (cur, nxt) in seen: break
                    prev, cur = cur, nxt
                segs.append([idx[z] for z in seq])
        paths[L] = segs
    order = list(colors)
    stations = [{"n": z, "lat": round(pos[z][0], 5), "lon": round(pos[z][1], 5),
                 "k": "treno" if lines_at[z] <= {"Overground", "Elizabeth"} else "metro",
                 "l": sorted(lines_at[z], key=order.index)} for z in used]
    data = {"nils": nils, "metro": {"stations": stations, "minB64": base64.b64encode(bytes(raw)).decode(), "paths": paths,
            "colors": {k: v for k, v in colors.items() if k in edges}}, "sports": []}
    js = ("// Generato da tools/build_london.py (London Datastore, House of Commons Library, VOA/ONS, oobrien/vis).\n"
          "// rentSqm = affitti da tools/build_rents.py (fonti ufficiali per zona, livello degli annunci). safety = reati violenti MPS. green = STIMA.\n"
          "var LONDON_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { LONDON_DATA: LONDON_DATA };\n")
    (ROOT / "src" / "london_data.js").write_text(js, encoding="utf-8")
    print("scritto src/london_data.js:", len(nils), "MSOA,", n, "stazioni,", sum(len(v) for v in edges.values()) // 2, "tratti,", round(len(js) / 1024), "KB")
    print(" fattore affitti 2019->2026:", round(F, 3), " media Londra VOA 2019:", lon_avg)
    rs = sorted(x["rentSqm"] for x in nils); print(" affitti £/m²:", rs[0], rs[len(rs) // 2], rs[-1])
    print(" sicurezza:", Counter(x["safety"] for x in nils), " verde:", Counter(x["green"] for x in nils))
    nm = {stations[i]["n"]: i for i in range(n)}
    for a, b in [("King's Cross St. Pancras", "Canary Wharf"), ("Oxford Circus", "Bank"), ("Paddington", "Liverpool Street"), ("Brixton", "Camden Town"), ("Stratford", "Heathrow Terminals 2 & 3")]:
        ia = next((i for k, i in nm.items() if k.startswith(a)), None); ib = next((i for k, i in nm.items() if k.startswith(b)), None)
        print(f"  {a} -> {b}:", raw[ia * n + ib] if ia is not None and ib is not None else "?", "min")
    print("  non raggiungibili:", sum(1 for v in raw if v == 255), "su", n * n)

if __name__ == "__main__":
    main()
