"""New York: quartieri (NTA 2020), affitti (Zillow ZORI per ZIP), sicurezza (denunce NYPD), metro (GTFS MTA),
impianti sportivi (NYC Parks). Legge i file scaricati in una cartella (argomento 1) e scrive src/nyc_data.js.
Download (vedi README): NTA 9nt8-h7nd, MODZCTA pri4-ifjk, NYPD 5uac-w243, Parks enfh-gkve e qnem-b8re
da data.cityofnewyork.us; ZORI da files.zillowstatic.com; GTFS da rrgtfsfeeds.s3.amazonaws.com."""
import base64, csv, heapq, json, math, sys
from collections import defaultdict
from pathlib import Path

sys.setrecursionlimit(10000)
SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
TYP_M2 = 65.0  # m² di un alloggio "tipico" Zillow (stima) per passare da $/mese a $/m²
TRANSFER, WALK_TRANSFER_WAIT = 4.0, 3.0

def ring_area(r):
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1])) / 2

def centroid(r):
    a = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    a /= 2
    return cy / (6 * a), cx / (6 * a)  # lat, lon

def inside(lat, lon, ring):
    c = False
    for i in range(len(ring)):
        x0, y0 = ring[i - 1]; x1, y1 = ring[i]
        if (y1 > lat) != (y0 > lat) and lon < (x0 - x1) * (lat - y1) / (y0 - y1) + x1: c = not c
    return c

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

def outer_rings(geom):
    polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
    return [[tuple(p) for p in poly[0]] for poly in polys]

def km(a, b):
    return math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 111.32 * math.cos(math.radians(40.7)))

def main():
    # ---- ZIP (MODZCTA): popolazione, affitto ZORI, crimini violenti
    zips = []
    for f in json.load(open(SRC / "zcta.geojson"))["features"]:
        p = f["properties"]
        if not f["geometry"]: continue
        zips.append({"zip": p["modzcta"], "pop": float(p["pop_est"] or 0), "rings": outer_rings(f["geometry"]), "crimes": 0})
    zori = {}
    with open(SRC / "zori.csv", newline="") as fh:
        rd = csv.reader(fh); head = next(rd)
        for r in rd:
            if r[3] != "zip" or r[5] != "NY": continue
            vals = [v for v in r[9:] if v]
            if vals: zori[r[2].zfill(5)] = float(vals[-1])
    last_month = head[-1]
    def zip_at(lat, lon):
        for z in zips:
            if any(inside(lat, lon, rg) for rg in z["rings"]): return z
        return None
    for c in json.load(open(SRC / "crimes.json")):
        z = zip_at(float(c["latitude"]), float(c["longitude"]))
        if z: z["crimes"] += 1
    for z in zips:
        z["rate"] = z["crimes"] / z["pop"] * 1000 if z["pop"] > 2000 else None
    # ---- quartieri residenziali (ntatype 0)
    nils = []
    for f in json.load(open(SRC / "nta.geojson"))["features"]:
        p = f["properties"]
        if p["ntatype"] != "0": continue
        ring = max(outer_rings(f["geometry"]), key=lambda r: abs(ring_area(r)))
        lat, lon = centroid(ring)
        z = zip_at(lat, lon)
        nils.append({"code": p["nta2020"], "name": p["ntaname"], "boro": p["boroname"], "lat": round(lat, 5), "lon": round(lon, 5),
                     "zip": z["zip"] if z else None, "rate": z["rate"] if z else None,
                     "zori": zori.get(z["zip"]) if z else None,
                     "poly": [[round(y, 5), round(x, 5)] for x, y in simplify(ring, 0.0004)]})
    # affitto mancante: mediana del borough
    by_boro = defaultdict(list)
    for n in nils:
        if n["zori"]: by_boro[n["boro"]].append(n["zori"])
    for n in nils:
        est = not n["zori"]
        if est: n["zori"] = sorted(by_boro[n["boro"]])[len(by_boro[n["boro"]]) // 2]
        n["rentSqm"] = round(n["zori"] / TYP_M2, 1); n["rentNote"] = "mediana borough" if est else "ZIP " + n["zip"]
    # sicurezza 1-5 dai quintili del tasso di crimini violenti per 1000 abitanti (5 = più sicuro)
    rates = sorted(n["rate"] for n in nils if n["rate"] is not None)
    q = [rates[int(len(rates) * k / 5)] for k in range(1, 5)]
    for n in nils:
        r = n["rate"] if n["rate"] is not None else rates[len(rates) // 2]
        n["safety"] = 5 - sum(r > t for t in q)
    # ---- metro (GTFS)
    G = SRC / "gtfs"
    stops = {r["stop_id"]: r for r in csv.DictReader(open(G / "stops.txt"))}
    parent = {sid: (r["parent_station"] or sid) for sid, r in stops.items()}
    routes = {r["route_id"]: r for r in csv.DictReader(open(G / "routes.txt"))}
    trips = {r["trip_id"]: r for r in csv.DictReader(open(G / "trips.txt"))}
    seqs = defaultdict(list)
    for r in csv.DictReader(open(G / "stop_times.txt")):
        seqs[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], r["arrival_time"]))
    def mins(t):
        h, m, s = map(int, t.split(":")); return h * 60 + m + s / 60
    rep = {}
    for tid, st in seqs.items():
        tr = trips[tid]
        if "Weekday" not in tr["service_id"] and "WKD" not in tr["service_id"]: continue
        st.sort(); t0 = mins(st[0][2])
        if not (7 * 60 <= t0 <= 20 * 60): continue
        key = tr["route_id"]
        if key not in rep or len(st) > len(rep[key]): rep[key] = st
    if not rep:  # nomi dei servizi diversi: prendi comunque il viaggio più lungo per linea
        for tid, st in seqs.items():
            st.sort(); key = trips[tid]["route_id"]
            if key not in rep or len(st) > len(rep[key]): rep[key] = st
    adj = defaultdict(list); lines_at = defaultdict(set); paths = {}
    for rt, st in rep.items():
        ps = [parent[s] for _, s, _ in st]
        paths[rt] = ps
        for (a, ta), (b, tb) in zip([(parent[s], mins(t)) for _, s, t in st], [(parent[s], mins(t)) for _, s, t in st][1:]):
            w = max(0.5, tb - ta)
            adj[(a, rt)].append((b, rt, w)); adj[(b, rt)].append((a, rt, w))
            lines_at[a].add(rt); lines_at[b].add(rt)
    for s, ls in lines_at.items():
        for l1 in ls:
            for l2 in ls:
                if l1 != l2: adj[(s, l1)].append((s, l2, TRANSFER))
    for r in csv.DictReader(open(G / "transfers.txt")):
        a, b = parent[r["from_stop_id"]], parent[r["to_stop_id"]]
        if a == b or a not in lines_at or b not in lines_at: continue
        w = float(r["min_transfer_time"] or 180) / 60 + WALK_TRANSFER_WAIT
        for l1 in lines_at[a]:
            for l2 in lines_at[b]: adj[(a, l1)].append((b, l2, w))
    ids = sorted(lines_at, key=lambda s: stops[s]["stop_name"])
    idx = {s: i for i, s in enumerate(ids)}
    rows = bytearray()
    for s in ids:
        best, dist, pq = set(), {}, [(0.0, s, l) for l in lines_at[s]]
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best.add((u, l)); dist[u] = min(d, dist.get(u, 1e9))
            for v, l2, w in adj[(u, l)]:
                if (v, l2) not in best: heapq.heappush(pq, (d + w, v, l2))
        rows += bytes(min(254, round(dist[t])) if t in dist else 255 for t in ids)
    def rname(s):
        ls = sorted(lines_at[s], key=lambda r: int(routes[r].get("route_sort_order") or 99))
        return f'{stops[s]["stop_name"]} ({" ".join(routes[r]["route_short_name"] for r in ls)})'
    stations = [{"n": rname(s), "lat": round(float(stops[s]["stop_lat"]), 5), "lon": round(float(stops[s]["stop_lon"]), 5),
                 "l": sorted(lines_at[s])} for s in ids]
    colors = {rt: "#" + (routes[rt]["route_color"] or "808183") for rt in paths}
    # ---- impianti sportivi NYC Parks (un punto per parco e sport)
    pname = {r["gispropnum"]: r.get("signname") or r.get("name311") for r in json.load(open(SRC / "parks.json"))}
    sport_of = [("tennis", "tennis"), ("basketball", "basket_volley"), ("volleyball", "basket_volley"),
                ("regulation_soccer", "calcio"), ("nonregulation_soccer", "calcio"), ("track_and_field", "atletica")]
    agg = {}
    for r in json.load(open(SRC / "ath.json")):
        if r.get("featurestatus") not in (None, "Active") or not r.get("multipolygon"): continue
        pt = r["multipolygon"]["coordinates"][0][0][0]
        for fld, cat in sport_of:
            if r.get(fld) in (True, "true"):
                k = (r.get("gispropnum"), cat)
                if k not in agg: agg[k] = {"c": cat, "n": pname.get(r.get("gispropnum")) or "Impianto NYC Parks", "a": "NYC Parks", "lat": round(pt[1], 5), "lon": round(pt[0], 5)}
    sports = list(agg.values())
    out = {"nils": [{k: n[k] for k in ("code", "name", "boro", "lat", "lon", "rentSqm", "rentNote", "safety", "poly")} for n in nils],
           "metro": {"stations": stations, "minB64": base64.b64encode(bytes(rows)).decode(), "paths": {rt: [[idx[s] for s in ps if s in idx]] for rt, ps in paths.items()}, "colors": colors},
           "sports": sports, "zoriMonth": last_month}
    js = ("// Generato da tools/build_nyc.py (NYC Open Data, Zillow ZORI, NYPD, MTA GTFS, NYC Parks).\n"
          "// rentSqm = affitto tipico Zillow del ZIP / 65 m² (STIMA). safety = quintili dei crimini violenti per abitante nel ZIP (NYPD, anno in corso).\n"
          "var NYC_DATA = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { NYC_DATA: NYC_DATA };\n")
    (ROOT / "src" / "nyc_data.js").write_text(js, encoding="utf-8")
    print("NTA:", len(nils), "stazioni:", len(ids), "linee:", len(paths), "sport:", len(sports), "ZORI:", last_month, "KB:", len(js) // 1024)
    rs = sorted(nils, key=lambda n: n["rentSqm"]); print(" affitto min", rs[0]["name"], rs[0]["rentSqm"], "max", rs[-1]["name"], rs[-1]["rentSqm"])
    nm = {stops[s]["stop_name"] + str(sorted(lines_at[s])): idx[s] for s in ids}
    def find(name): return next(i for i, s in enumerate(ids) if stops[s]["stop_name"] == name)
    for a, b in [("Times Sq-42 St", "Atlantic Av-Barclays Ctr"), ("Bedford Av", "Grand Central-42 St"), ("Flushing-Main St", "Wall St")]:
        try: print(f"  {a} -> {b}: {rows[find(a) * len(ids) + find(b)]} min")
        except StopIteration: print("  non trovato", a, b)
    print(" sicurezza:", {k: sum(n['safety'] == k for n in nils) for k in range(1, 6)})

if __name__ == "__main__":
    main()
