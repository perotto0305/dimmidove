"""Berlino: 143 Bezirksregionen (LOR 2021, gdi.berlin.de) con valore dei terreni (Bodenrichtwerte 2025, indirizzi di Wohnlagen 2024),
reati (Kriminalitätsatlas, PKS 2025, berlin.de/polizei) e voti di verde, vita serale e quiete da OpenStreetMap via Overture Maps.
Rete U-Bahn + S-Bahn dagli orari VBB (GTFS), già ridotti da tools/orari_gtfs.js.
Uso: python3 tools/build_berlin.py <cartella> → src/berlin_data.js
In <cartella>: bzr.json (LOR, WFS lor_2021 b_lor_bzr_2021), wl0..wl4.json (Wohnlagen, solo wol e bbox in UTM 33N), brw.json (WFS brw2025),
hz.xlsx (fallzahlen_hz-2016-2025.xlsx), places.json, lc.json, lu.json, sg.json (Overture, vedi tools/fetch_berlin_overture.py), vbb.json (orari_gtfs.js)."""
import base64, heapq, json, math, re, statistics, sys
from collections import defaultdict
from pathlib import Path

import openpyxl
from shapely import STRtree, wkt
from shapely.geometry import Point, shape
from shapely.ops import unary_union

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
RENT_CITY = 15.8     # €/m² al mese: affitto medio delle nuove locazioni 2025 (Wohnmarktreport 2026, Berlin Hyp e CBRE)
RENT_EXP = 0.2       # l'affitto varia meno del valore dei terreni
MIN_ADDR = 200       # sotto questo numero di indirizzi la zona è quasi senza case (foreste, aeroporto, aree industriali)
LAT0 = 52.52
KX, KY = 111.32 * math.cos(math.radians(LAT0)), 111.2


def utm33(e, n):
    """UTM 33N (ETRS89) -> lon, lat (serie di Krüger)."""
    a, f = 6378137.0, 1 / 298.257222101
    k0, E0 = 0.9996, 500000.0
    n_ = f / (2 - f)
    A = a / (1 + n_) * (1 + n_ ** 2 / 4 + n_ ** 4 / 64)
    b = [n_ / 2 - 2 * n_ ** 2 / 3 + 37 * n_ ** 3 / 96, n_ ** 2 / 48 + n_ ** 3 / 15, 17 * n_ ** 3 / 480]
    xi, eta = n / (k0 * A), (e - E0) / (k0 * A)
    xp = xi - sum(b[j] * math.sin(2 * (j + 1) * xi) * math.cosh(2 * (j + 1) * eta) for j in range(3))
    ep = eta - sum(b[j] * math.cos(2 * (j + 1) * xi) * math.sinh(2 * (j + 1) * eta) for j in range(3))
    chi = math.asin(math.sin(xp) / math.cosh(ep))
    d = [2 * n_ - 2 * n_ ** 2 / 3 - 2 * n_ ** 3, 7 * n_ ** 2 / 3 - 8 * n_ ** 3 / 5, 56 * n_ ** 3 / 15]
    lat = chi + sum(d[j] * math.sin(2 * (j + 1) * chi) for j in range(3))
    lon = math.radians(15) + math.atan2(math.sinh(ep), math.cos(xp))
    return math.degrees(lon), math.degrees(lat)


def km(a, b):
    return math.hypot((a[0] - b[0]) * KY, (a[1] - b[1]) * KX)


def flat(g):
    """lon/lat -> km (piano), per le aree."""
    from shapely.ops import transform
    return transform(lambda x, y, z=None: ((x - 13.4) * KX, (y - LAT0) * KY), g)


def simplify(g, tol=0.00018):
    return g.simplify(tol, preserve_topology=True)


def ranks(vals):
    s = sorted(v for v in vals if v is not None)
    return [None if v is None else (sum(x < v for x in s) + sum(x == v for x in s) / 2) / len(s) for v in vals]


def fifths(*cols):
    mix = []
    for row in zip(*cols):
        ok = [v for v in row if v is not None]
        mix.append(sum(ok) / len(ok) if ok else 0.5)
    return [min(5, 1 + int(p * 5)) for p in ranks(mix)]


def build_zones():
    zones = []
    for f in json.load(open(SRC / "bzr.json"))["features"]:
        g = shape(f["geometry"]); p = f["properties"]
        zones.append({"id": p["bzr_id"], "name": p["bzr_name"], "bez": p["bez"].split(" - ")[-1], "g": g})
    tree = STRtree([z["g"] for z in zones])
    # indirizzi residenziali (Wohnlagen): dove vive la gente
    allp = []
    for i in range(5):
        for f in json.load(open(SRC / f"wl{i}.json"))["features"]:
            x, y = utm33(f["bbox"][0], f["bbox"][1])
            allp.append((x, y))
    print(" indirizzi:", len(allp))
    ix = tree.query([Point(p) for p in allp], predicate="within")
    where = {}
    for a, b in zip(*ix): where[a] = b
    per = defaultdict(list)
    for a, b in where.items(): per[b].append(allp[a])
    # valore dei terreni residenziali (W, M) vicino a ogni indirizzo
    brw = [(shape(f["geometry"]), f["properties"]["brw"]) for f in json.load(open(SRC / "brw.json"))["features"]
           if f["properties"]["nutzung"][:1] in "WM" and f["properties"]["brw"]]
    bt = STRtree([g for g, _ in brw])
    for zi, z in enumerate(zones):
        ps = per.get(zi, [])
        z["n"] = len(ps)
        if not ps: continue
        z["lon"], z["lat"] = sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)
        sample = ps[::max(1, len(ps) // 300)]
        vals = []
        for p in sample:
            hit = bt.query(Point(p), predicate="within")
            if len(hit): vals.append(statistics.mean(math.log(brw[h][1]) for h in hit))
        z["brw"] = math.exp(statistics.median(vals)) if vals else None
    # reati: media 2024 e 2025, solo i reati contro le persone e la casa (i furti dipendono dai visitatori)
    crime = defaultdict(list)
    for sheet in ("HZ_2024", "HZ_2025"):
        rows = list(openpyxl.load_workbook(SRC / "hz.xlsx", read_only=True)[sheet].iter_rows(values_only=True))
        hdr = [str(c).replace("\n", " ") if c else "" for c in rows[4]]
        col = lambda k: next(i for i, h in enumerate(hdr) if h.startswith(k))
        cs = [col("Raub"), col("Körper"), col("Freiheits"), col("Wohnraum"), col("Brand-"), col("Rauschgift")]
        for r in rows[5:]:
            if r[0] and re.fullmatch(r"\d{6}", str(r[0])) and all(isinstance(r[c], (int, float)) for c in cs):
                crime[str(r[0])].append(sum(r[c] for c in cs))
    for z in zones: z["crime"] = statistics.mean(crime[z["id"]]) if crime.get(z["id"]) else None
    return zones, tree


def land_stats(zones):
    """Verde, locali e strade per km² di ogni zona."""
    lc = [g for g in (wkt.loads(w) for k, w in json.load(open(SRC / "lc.json")) if k == "forest") if g.area * 111.2 * 68.4 < 300]   # il rilevamento satellitare ha anche un poligono enorme: si scarta
    lu = [wkt.loads(w) for k, w in json.load(open(SRC / "lu.json")) if k in ("park", "garden", "nature_reserve", "recreation_ground", "village_green")]
    green = unary_union([g.buffer(0) for g in lc + lu])
    sg = [(k, wkt.loads(w)) for k, w in json.load(open(SRC / "sg.json"))]
    st = STRtree([g for _, g in sg])
    W = {"motorway": 4, "trunk": 3, "primary": 2, "secondary": 1}
    pl = json.load(open(SRC / "places.json"))
    PW = {"bar": 1.0, "dance_club": 2.0, "nightlife_venue": 2.0, "restaurant": 0.5, "cafe": 0.3, "comedy_club": 1.0}
    pts = [(x, y, PW[c]) for x, y, c, *_ in pl if c in PW]
    pt = STRtree([Point(x, y) for x, y, _ in pts])
    for z in zones:
        g = z["g"]; area = flat(g).area
        z["area"] = area
        z["green"] = flat(g.intersection(green)).area / area
        road = 0
        for i in st.query(g, predicate="intersects"):
            k, s = sg[i]
            if k in W: road += W[k] * flat(s.intersection(g)).length
        z["road"] = road / area
        z["night"] = sum(pts[i][2] for i in pt.query(g, predicate="contains")) / area
    return zones


GROUP = {"S25": "S2", "S26": "S2", "S42": "S41", "S46": "S45", "S47": "S45", "S75": "S7", "S85": "S8", "S15": "S1"}
NAME = {"S41": "S41/S42", "S2": "S2/S25/S26", "S45": "S45/S46/S47", "S7": "S7/S75", "S8": "S8/S85"}
COLOR = {"U1": "#7dad4c", "U2": "#da421e", "U3": "#16683d", "U4": "#f0d722", "U5": "#7e5330", "U6": "#8c6dab", "U7": "#528dba", "U8": "#224f86", "U9": "#f3791d",
         "S1": "#dd6ca7", "S2": "#006f35", "S3": "#0066ad", "S41": "#a23b1e", "S45": "#cd9c53", "S5": "#eb7405", "S7": "#7f6ca9", "S8": "#55a822", "S9": "#8a1739"}
KMH_WALK, TRANSFER, DWELL = 4.8, 4.0, 0.5
BOX = (52.33, 52.68, 13.05, 13.78)


def build_net():
    d = json.load(open(SRC / "vbb.json"))
    routes, stops = d["routes"], d["stops"]
    def line_of(r):
        n = routes[r][0] or ""
        if re.fullmatch(r"U\d", n): return n
        if re.fullmatch(r"S\d+", n): return GROUP.get(n, n)
    clean = lambda n: re.sub(r"\s+Bhf$", "", re.sub(r"\s*\(Berlin\)(\s*\[.*\])?$", "", re.sub(r"^(S\+U|S|U)\s+", "", n))).strip()
    seg, pos, kind = defaultdict(list), defaultdict(list), {}
    for r, dr, a in d["trips"]:
        l = line_of(r)
        if not l: continue
        for i in range(0, len(a), 3):
            n = clean(stops[a[i]][2]); pos[n].append((stops[a[i]][0], stops[a[i]][1]))
            kind[n] = "metro" if (l[0] == "U" or kind.get(n) == "metro") else "treno"
        for i in range(0, len(a) - 3, 3):
            s0, s1 = clean(stops[a[i]][2]), clean(stops[a[i + 3]][2])
            if s0 != s1: seg[(l, s0, s1)].append(a[i + 4] - a[i + 2])
    P = {n: (statistics.median(p[0] for p in v), statistics.median(p[1] for p in v)) for n, v in pos.items()}
    edges = defaultdict(dict)
    for (l, a, b), v in seg.items():
        if km(P[a], P[b]) > 12 or km(P[a], (52.52, 13.405)) > 23 or km(P[b], (52.52, 13.405)) > 23: continue   # via Potsdam e le stazioni lontane
        t = round(max(1.0, statistics.median(v)) + DWELL, 2)
        k = (a, b)
        if t < edges[l].get(k, 1e9): edges[l][k] = edges[l][(b, a)] = t
    used = sorted({z for l in edges for e in edges[l] for z in e})
    idx = {z: i for i, z in enumerate(used)}
    lines_at = defaultdict(set)
    for l, es in edges.items():
        for a, b in es: lines_at[a].add(l); lines_at[b].add(l)
    adj = defaultdict(list)
    for l, es in edges.items():
        for (a, b), t in es.items(): adj[(a, l)].append((b, l, t))
    for z in used:
        for l1 in lines_at[z]:
            for l2 in lines_at[z]:
                if l1 != l2: adj[(z, l1)].append((z, l2, TRANSFER))
    for i, a in enumerate(used):
        for b in used[i + 1:]:
            d_ = km(P[a], P[b])
            if d_ < 0.3 and not (lines_at[a] & lines_at[b]):
                w = TRANSFER + d_ * 1.3 / KMH_WALK * 60
                for l1 in lines_at[a]:
                    for l2 in lines_at[b]: adj[(a, l1)].append((b, l2, w)); adj[(b, l2)].append((a, l1, w))
    n = len(used); raw = bytearray(n * n)
    for s in used:
        best, dist, pq = {}, {}, [(0.0, s, l) for l in lines_at[s]]
        while pq:
            dd, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best[(u, l)] = dd; dist[u] = min(dd, dist.get(u, 1e9))
            for v, l2, w in adj[(u, l)]:
                if (v, l2) not in best: heapq.heappush(pq, (dd + w, v, l2))
        for t in used: raw[idx[s] * n + idx[t]] = min(254, round(dist[t])) if t in dist else 255
    paths = {}
    for l, es in edges.items():
        nb = defaultdict(set)
        for (a, b) in es: nb[a].add(b)
        seen, segs = set(), []
        for e in [z for z in nb if len(nb[z]) != 2] or [next(iter(nb))]:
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
        paths[NAME.get(l, l)] = segs
    order = lambda l: (l[0] != "U", len(l), l)
    st = [{"n": z, "lat": round(P[z][0], 5), "lon": round(P[z][1], 5), "k": kind[z], "l": [NAME.get(x, x) for x in sorted(lines_at[z], key=order)]} for z in used]
    colors = {NAME.get(l, l): COLOR[l] for l in edges}
    print(f" rete: {n} stazioni, {sum(len(e) for e in edges.values()) // 2} tratti, non raggiungibili: {sum(v == 255 for v in raw)}")
    ix = {s["n"]: i for i, s in enumerate(st)}
    for a, b in [("Alexanderplatz", "Zoologischer Garten"), ("Hauptbahnhof", "Südkreuz"), ("Rathaus Spandau", "Ostkreuz"), ("Hermannplatz", "Wittenbergplatz")]:
        print(f"  {a} -> {b}:", raw[ix[a] * n + ix[b]] if a in ix and b in ix else "?")
    return {"stations": st, "minB64": base64.b64encode(bytes(raw)).decode(), "paths": paths, "colors": colors}


def main():
    zones, tree = build_zones()
    zones = land_stats(zones)
    keep = [z for z in zones if z["n"] >= MIN_ADDR and z.get("brw") and z["crime"] is not None]
    print(" poche case:", [(z["name"], z["n"]) for z in zones if z["n"] < 700])
    left = [f'{z["name"]} ({z["n"]})' for z in zones if z not in keep]
    print(" escluse:", ", ".join(left))
    col = lambda c: [z[c] for z in keep]
    safety = fifths(ranks([-c for c in col("crime")]))
    grn = fifths(ranks(col("green")))
    night = fifths(ranks(col("night")))
    quiet = fifths(ranks([-r for r in col("road")]), ranks([-n for n in col("night")]))
    raw = [z["brw"] ** RENT_EXP for z in keep]
    k = RENT_CITY / (sum(r * z["n"] for r, z in zip(raw, keep)) / sum(z["n"] for z in keep))
    nils = []
    for i, z in enumerate(keep):
        nils.append({"id": int(z["id"]), "name": f'{z["name"]} ({z["bez"]})', "lat": round(z["lat"], 5), "lon": round(z["lon"], 5),
                     "rentSqm": round(raw[i] * k, 1), "green": grn[i], "nightlife": night[i], "quiet": quiet[i], "safety": safety[i],
                     "poly": [[round(y, 5), round(x, 5)] for x, y in max(([g for g in (z["g"].geoms if z["g"].geom_type == "MultiPolygon" else [z["g"]])]), key=lambda g: g.area).simplify(0.00018).exterior.coords]})
    print(len(nils), "zone; affitti", min(n["rentSqm"] for n in nils), "-", max(n["rentSqm"] for n in nils))
    for n in sorted(nils, key=lambda n: -n["rentSqm"])[:6] + sorted(nils, key=lambda n: -n["rentSqm"])[-4:]:
        print(f"  {n['rentSqm']:5} sic{n['safety']} ver{n['green']} sera{n['nightlife']} qui{n['quiet']} {n['name']}")
    net = build_net()
    data = {"nils": nils, "metro": net}
    js = ("// Generato da tools/build_berlin.py (Geoportal Berlin / LOR 2021, Bodenrichtwerte 2025, Polizei Berlin, VBB, OpenStreetMap via Overture).\n"
          "// rentSqm = STIMA: affitto medio delle nuove locazioni 2025 (15,8 €/m²) variato con il valore dei terreni. Voti 1-5 = quintili.\n"
          "var BERLIN_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { BERLIN_DATA: BERLIN_DATA };\n")
    (ROOT / "src" / "berlin_data.js").write_text(js, encoding="utf-8")
    print("scritto src/berlin_data.js:", len(nils), "zone,", round(len(js) / 1024), "KB")


if __name__ == "__main__":
    main()
