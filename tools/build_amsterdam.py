"""Amsterdam: wijken ufficiali del Comune (maps.amsterdam.nl, INDELING_WIJK) con indicatori BBGA (api.data.amsterdam.nl),
prezzi di vendita al m² (mappa WONINGWAARDE_2025), tram e metro (TRAMMETRO_*_2026), treni NS (stazioni ProRail/PDOK) e
centri sportivi comunali (WFS sport). Legge i file scaricati in una cartella (argomento 1), scrive src/amsterdam_data.js.
Download: vedi README. In <cartella>/kc/ un CSV per indicatore BBGA."""
import base64, csv, heapq, json, math, re, sys
from collections import Counter, defaultdict
from pathlib import Path

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
RENT_CITY = 28.56   # €/m² al mese, affitti di mercato ad Amsterdam, Pararius Huurmonitor Q3 2026
RENT_EXP = 0.6      # l'affitto varia meno del prezzo di vendita: rapporto dei prezzi elevato a 0,6
MIN_POP = 1000
SKIP = {"S"}        # Weesp e Driemond: Comune di Amsterdam ma a 12 km dal centro
SKIP_WIJK = {"NQ"}  # Waterland: campagna, 40 km² con poche case sparse
KMH = {"metro": 45.0, "treno": 60.0}   # tra una fermata e l'altra, senza la sosta
DWELL = {"tram": 0.4, "metro": 0.5, "treno": 1.0}
TRANSFER = 4.0
TRAIN_WAIT = 4.0    # i treni passano meno spesso: attesa in più quando si sale
ONLY_EVENT = {"-"}  # fermate senza linee

# Treni NS dentro la città (sequenze delle fermate); stazione NS -> fermata tram/metro con cui coincide
NS = [["Amsterdam Sloterdijk", "Amsterdam Centraal", "Amsterdam Muiderpoort", "Amsterdam Science Park", "Diemen"],
      ["Amsterdam Centraal", "Amsterdam Amstel", "Duivendrecht", "Amsterdam Bijlmer ArenA", "Amsterdam Holendrecht"],
      ["Amsterdam Muiderpoort", "Amsterdam Amstel"],
      ["Amsterdam Sloterdijk", "Amsterdam Lelylaan", "Amsterdam Zuid", "Amsterdam RAI", "Duivendrecht"],
      ["Amsterdam RAI", "Diemen Zuid"]]
# Metro: sequenze delle stazioni (mappa GVB); i tram invece seguono i tracciati del Comune
EAST = ["Centraal Station", "Nieuwmarkt", "Waterlooplein", "Weesperplein", "Wibautstraat", "Amstelstation", "Spaklerweg"]
RING = ["Isolatorweg", "Station Sloterdijk", "Burg. De Vlugtlaan", "Jan van Galenstraat", "Postjesweg", "Station Lelylaan", "Heemstedestraat",
        "Henk Sneevlietweg", "Amstelveenseweg", "Station Zuid", "Station RAI", "Overamstel"]
GEIN = ["Van der Madeweg", "Station Duivendrecht", "Strandvliet", "Station Bijlmer ArenA", "Bullewijk", "Station Holendrecht", "Reigersbos", "Gein"]
METRO = {"50": RING + GEIN, "51": RING + EAST[::-1],
         "52": ["Noord", "Noorderpark", "Centraal Station", "Rokin", "Vijzelgracht", "De Pijp", "Europaplein", "Station Zuid"],
         "53": EAST + ["Van der Madeweg", "Venserpolder", "Station Diemen-Zuid", "Verrijn Stuartweg", "Station Ganzenhoef", "Kraaiennest", "Gaasperplas"],
         "54": EAST + GEIN}
TYPO = {"Station Sloterdijjk": "Station Sloterdijk", "Cemtrumeiland": "Centrumeiland"}
SPORT = {"Tennis": "tennis", "Voetbal": "calcio", "Atletiek": "atletica", "Basketbal": "basket_volley", "Beach volleybal": "basket_volley"}
DAM = (52.3731, 4.8926)
METRO_COL = {"50": "#00854a", "51": "#f39200", "52": "#009fe3", "53": "#e2231a", "54": "#ffd100"}
TRAM_COL = ["#7d5ba6", "#c2578a", "#3f7f93", "#8a7a2f", "#5a78c2", "#a8613a", "#4d8f5b", "#94517a"]

def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.32 * math.cos(math.radians(52.37)))

def tram_min(d, a, b):
    """Minuti tra due fermate, tarati su orari veri di 5 linee (dic 2026): in centro, tra vie strette e pedoni, circa 11 km/h;
    fuori 22, fino a 30 sulle tratte lunghe in sede propria (es. IJburg)."""
    centre = max(km(a, DAM), km(b, DAM)) < 1.4
    return d / (11 if centre else 22 + 8 * max(0, min(1, (d - 0.5) / 0.5))) * 60 + DWELL["tram"]

def feats(n): return json.load(open(SRC / f"{n}.json", encoding="utf-8"))["features"]

def rings(g):
    return [g["coordinates"][0]] if g["type"] == "Polygon" else [p[0] for p in g["coordinates"]]

def area_c(r):
    a = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    return abs(a / 2), (cy / (3 * a), cx / (3 * a))

def inside(r, x, y):
    c = False
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c

def simplify(pts, tol):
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

def bbga(v, last=1):
    """Media degli ultimi `last` anni disponibili, per codice di zona."""
    by = defaultdict(dict)
    for r in csv.DictReader(open(SRC / "kc" / f"{v}.csv", encoding="utf-8")):
        if r["waarde"]: by[r["gebiedcode15"]][int(r["jaar"])] = float(r["waarde"])
    return {k: sum(d[y] for y in sorted(d)[-last:]) / len(sorted(d)[-last:]) for k, d in by.items()}

def ranks(vals):
    """Posizione 0-1 (1 = valore più alto); None se il dato manca."""
    s = sorted(v for v in vals if v is not None)
    return [None if v is None else (sum(x < v for x in s) + sum(x == v for x in s) / 2) / len(s) for v in vals]

def fifths(*cols):
    """Voto 1-5: media delle posizioni nei diversi indicatori, poi cinque gruppi uguali."""
    mix = []
    for row in zip(*cols):
        ok = [v for v in row if v is not None]
        mix.append(sum(ok) / len(ok) if ok else 0.5)
    return [min(5, 1 + int(p * 5)) for p in ranks(mix)]

def neg(vals): return [None if v is None else -v for v in vals]

def build_zones():
    pop, crime, eve = bbga("BEVTOTAAL"), bbga("VMISDRIJF_1000INW", 3), bbga("VVEILIGAVOND_R")
    green, park, cover, horeca = bbga("ORGROEN_R"), bbga("ORGAFSPARK_M"), bbga("ORGROEN_P"), bbga("BHLOCVKPHORECA")
    traffic, bars, noise = bbga("VKVERKEERSLAWAAI_R"), bbga("LHORECAOVERLAST_R"), bbga("VGELUID_P")
    blocks = defaultdict(list)
    for f in feats("buurt"):
        p = f["properties"]
        blocks[p["Wijkcode"]].append((pop.get(p["Buurtcode"], 0), max(rings(f["geometry"]), key=lambda r: area_c(r)[0])))
    price = [(area_c(r)[0], r, int(f["properties"]["SELECTIE"]), f["properties"]["LABEL"]) for f in feats("woz") for r in rings(f["geometry"])]
    box = [(min(q[0] for q in r), max(q[0] for q in r), min(q[1] for q in r), max(q[1] for q in r)) for _, r, _, _ in price]
    def price_at(x, y):
        hit = [(a, s, l) for (a, r, s, l), b in zip(price, box) if b[0] <= x <= b[1] and b[2] <= y <= b[3] and inside(r, x, y)]
        if not hit: return None
        _, s, l = min(hit)   # il poligono più piccolo sta dentro gli altri
        return 13800 if l.startswith(">") else sum(map(int, l.split("-"))) / 2
    out, left = [], []
    for f in feats("wijk"):
        p = f["properties"]; k = p["Wijkcode"]
        if k[0] in SKIP or k in SKIP_WIJK or pop.get(k, 0) < MIN_POP: left.append(f"{p['Wijk']} ({pop.get(k, 0):.0f})"); continue
        ring = max(rings(f["geometry"]), key=lambda r: area_c(r)[0])
        w = [(n, r) for n, r in blocks[k] if n > 0]
        tot = sum(n for n, _ in w)
        cs = [(n, area_c(r)[1]) for n, r in w]
        lat, lon = sum(n * c[0] for n, c in cs) / tot, sum(n * c[1] for n, c in cs) / tot
        num = den = 0   # prezzo medio: griglia di punti in ogni buurt, pesata per gli abitanti
        for n, r in w:
            xs, ys = [q[0] for q in r], [q[1] for q in r]; v = []
            for i in range(8):
                for j in range(8):
                    x = min(xs) + (i + .5) / 8 * (max(xs) - min(xs)); y = min(ys) + (j + .5) / 8 * (max(ys) - min(ys))
                    if inside(r, x, y):
                        z = price_at(x, y)
                        if z: v.append(z)
            if v: num += n * sum(v) / len(v); den += n
        a = p["Oppervlakte_m2"] / 1e6
        out.append({"k": k, "name": f"{p['Wijk']} ({p['Stadsdeel']})", "lat": lat, "lon": lon, "pop": pop[k], "price": num / den if den else None,
                    "sd": p["Stadsdeel"], "crime": crime.get(k), "eve": eve.get(k), "greenR": green.get(k), "park": park.get(k), "cover": cover.get(k), "hor": horeca.get(k, 0) / a,
                    "traffic": traffic.get(k), "bars": bars.get(k), "noise": noise.get(k),
                    "poly": [[round(y, 5), round(x, 5)] for x, y in simplify(ring, 0.00018)]})
    miss = [z["name"] for z in out if z["price"] is None]
    if miss: print(" senza prezzo:", miss)
    out = [z for z in out if z["price"]]
    col = lambda c: [z[c] for z in out]
    safety = fifths(ranks(neg(col("crime"))), ranks(col("eve")))
    grn = fifths(ranks(col("greenR")), ranks(neg(col("park"))), ranks(col("cover")))
    night = fifths(ranks(col("hor")))
    quiet = fifths(ranks(col("traffic")), ranks(col("bars")), ranks(neg(col("noise"))))
    low = sorted(col("price"))[len(out) // 20]   # sotto il 5% più basso il dato è poco affidabile (poche vendite)
    raw = [max(low, z["price"]) ** RENT_EXP for z in out]
    k = RENT_CITY / (sum(r * z["pop"] for r, z in zip(raw, out)) / sum(col("pop")))
    print(" escluse:", ", ".join(left))
    by = defaultdict(list)
    for z, r in zip(out, raw): by[z["sd"]].append((r * k, z["pop"]))
    print(" affitto medio €/m²:", {s: round(sum(a * b for a, b in v) / sum(b for _, b in v), 1) for s, v in by.items()})
    for c in ("crime", "eve", "greenR", "park", "traffic", "bars", "noise"):
        n = sum(v is None for v in col(c))
        if n: print(f" {c}: manca in {n} zone")
    return [{"id": i + 1, "name": z["name"], "lat": round(z["lat"], 5), "lon": round(z["lon"], 5), "rentSqm": round(raw[i] * k, 1),
             "green": grn[i], "nightlife": night[i], "quiet": quiet[i], "safety": safety[i], "poly": z["poly"]} for i, z in enumerate(out)]

def build_net():
    lines_of = lambda s: {x.strip() for x in s.split("|")} - ONLY_EVENT
    stops, by_line, metro = [], defaultdict(list), {}
    for kind in ("Metro", "Tram"):
        for f in feats("punten"):
            p, c = f["properties"], f["geometry"]["coordinates"]; ls = lines_of(p["Lijn"]) - set(METRO_COL)
            if p["Modaliteit"] != kind or (kind == "Tram" and not ls): continue
            name = re.sub(r" station$", "", p["Naam"].strip()); name = TYPO.get(name, name); pos = (c[1], c[0])
            i = next((i for i, x in enumerate(stops) if x["n"] == name and km(x["pos"], pos) < 0.45), None)   # tram e metro nella stessa stazione
            if i is None: stops.append({"n": name, "pos": pos, "metro": kind == "Metro"}); i = len(stops) - 1
            if kind == "Metro": metro[name] = i
            else:
                stops[i].setdefault("tram", pos)
                for l in ls:
                    if i not in by_line[l]: by_line[l].append(i)
    graph = defaultdict(lambda: defaultdict(list))
    for f in feats("lijnen"):
        g = f["geometry"]
        for part in ([g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]):
            pts = [(round(y, 5), round(x, 5)) for x, y in part]
            for l in lines_of(f["properties"]["Lijn"]):
                for a, b in zip(pts, pts[1:]):
                    d = km(a, b); graph[l][a].append((b, d)); graph[l][b].append((a, d))
    edges = defaultdict(dict)
    def link(l, a, b, t):
        if t < edges[l].get((a, b), 1e9): edges[l][(a, b)] = edges[l][(b, a)] = round(t, 2)
    for l, seq in METRO.items():
        for a, b in zip(seq, seq[1:]): link(l, metro[a], metro[b], km(stops[metro[a]]["pos"], stops[metro[b]]["pos"]) * 1.1 / KMH["metro"] * 60 + DWELL["metro"])
    for l, ids in sorted(by_line.items()):
        g = graph[l]
        if not g: print("  linea senza tracciato:", l); continue
        for a in list(g):   # piccoli vuoti tra i tratti
            if len(g[a]) == 1:
                for b in list(g):
                    if b != a and km(a, b) < 0.06 and all(b != q for q, _ in g[a]): g[a].append((b, km(a, b))); g[b].append((a, km(a, b)))
        # ogni fermata sta su tutti i nodi vicini al suo punto (i due binari possono essere separati)
        at = defaultdict(set); near = {}
        for i in ids:
            ds = sorted((km(stops[i]["tram"], q), q) for q in g)
            if ds[0][0] > 0.25: continue
            near[i] = [q for d, q in ds if d <= max(ds[0][0] + 0.02, 0.05)]
            for q in near[i]: at[q].add(i)
        for i in near:
            best, pq = {}, [(0.0, q) for q in near[i]]
            while pq:
                d, u = heapq.heappop(pq)
                if u in best: continue
                best[u] = d
                other = at[u] - {i} if u in at else set()
                if other:
                    for j in other:
                        link(l, i, j, tram_min(max(d, km(stops[i]["tram"], stops[j]["tram"])), stops[i]["tram"], stops[j]["tram"]))
                    continue
                for v, w in g[u]:
                    if v not in best: heapq.heappush(pq, (d + w, v))
        # dove il tracciato ha un buco si unisce la coppia di fermate più vicina
        while True:
            seen, todo = set(), [ids[0]]
            while todo:
                u = todo.pop(); seen.add(u); todo += [b for (a, b) in edges[l] if a == u and b not in seen]
            rest = [i for i in ids if i not in seen]
            if not rest: break
            d, a, b = min((km(stops[a]["tram"], stops[b]["tram"]), a, b) for a in seen for b in rest)
            print(f"  linea {l}: unite {stops[a]['n']} e {stops[b]['n']} ({d:.2f} km)")
            if d > 1.5: print("    troppo lontane, lasciate staccate"); break
            link(l, a, b, tram_min(d * 1.1, stops[a]["tram"], stops[b]["tram"]))
    # treni NS: coincidono con la stazione di metro/tram entro 350 m, altrimenti stazione nuova
    ns = {}
    for f in feats("stations"):
        n, c = f["properties"]["naam"], f["geometry"]["coordinates"]
        if not any(n in s for s in NS): continue
        near = [i for i, s in enumerate(stops) if s["metro"] and km(s["pos"], (c[1], c[0])) < 0.35]
        if near: ns[n] = min(near, key=lambda i: km(stops[i]["pos"], (c[1], c[0])))
        else: stops.append({"n": n, "pos": (c[1], c[0]), "metro": False, "treno": True}); ns[n] = len(stops) - 1
    for s in NS:
        for a, b in zip(s, s[1:]): link("NS", ns[a], ns[b], km(stops[ns[a]]["pos"], stops[ns[b]]["pos"]) * 1.1 / KMH["treno"] * 60 + DWELL["treno"])
    lines_at = defaultdict(set)
    for l, es in edges.items():
        for a, _ in es: lines_at[a].add(l)
    used = sorted(lines_at, key=lambda i: stops[i]["n"]); idx = {s: i for i, s in enumerate(used)}
    adj = defaultdict(list)
    for l, es in edges.items():
        for (a, b), t in es.items(): adj[(a, l)].append((b, l, t))
    chg = lambda l: TRANSFER + (TRAIN_WAIT if l == "NS" else 0)
    for i, a in enumerate(used):
        for l1 in lines_at[a]:
            for l2 in lines_at[a]:
                if l1 != l2: adj[(a, l1)].append((a, l2, chg(l2)))
        for b in used[i + 1:]:
            d = km(stops[a]["pos"], stops[b]["pos"])
            if d < 0.4:
                walk = d * 1.3 / 4.8 * 60
                for l1 in lines_at[a]:
                    for l2 in lines_at[b]: adj[(a, l1)].append((b, l2, chg(l2) + walk)); adj[(b, l2)].append((a, l1, chg(l1) + walk))
    n = len(used); raw = bytearray([255]) * (n * n)
    for s in used:
        best, dist, pq = {}, {}, [(TRAIN_WAIT if l == "NS" else 0.0, s, l) for l in lines_at[s]]
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best[(u, l)] = d; dist[u] = min(d, dist.get(u, 1e9))
            for v, l2, w in adj[(u, l)]:
                if (v, l2) not in best: heapq.heappush(pq, (d + w, v, l2))
        for t, d in dist.items(): raw[idx[s] * n + idx[t]] = 0 if s == t else min(254, round(d))
    paths, colors = {}, dict(METRO_COL, NS="#2b3a8c")
    order = lambda l: (l not in METRO_COL, l == "NS", int(l) if l.isdigit() else 999)
    trams = [l for l in sorted(edges, key=order) if l not in colors]
    for i, l in enumerate(trams): colors[l] = TRAM_COL[i % len(TRAM_COL)]
    for l in sorted(edges, key=order):
        nb = defaultdict(set)
        for a, b in edges[l]: nb[a].add(b)
        seen, segs = set(), []
        for e in [z for z in nb if len(nb[z]) != 2] or [next(iter(nb))]:
            for nx in sorted(nb[e]):
                if (e, nx) in seen: continue
                seq, prev, cur = [e], e, nx
                while True:
                    seen |= {(prev, cur), (cur, prev)}; seq.append(cur)
                    nxt = [x for x in nb[cur] if x != prev]
                    if len(nb[cur]) != 2 or (cur, nxt[0]) in seen: break
                    prev, cur = cur, nxt[0]
                segs.append([idx[z] for z in seq])
        paths[l] = segs
    st = [{"n": stops[z]["n"], "lat": round(stops[z]["pos"][0], 5), "lon": round(stops[z]["pos"][1], 5),
           "k": "treno" if stops[z].get("treno") else "metro", "l": sorted(lines_at[z], key=order)} for z in used]
    print(f" rete: {n} fermate, {len(edges)} linee, coppie non raggiungibili: {sum(v == 255 for v in raw)}")
    print("  tratti per linea:", {l: len(s) for l, s in paths.items()})
    ix = {s["n"]: i for i, s in enumerate(st)}
    for a, b in [("Centraal Station", "Station Zuid"), ("Noord", "Station Zuid"), ("Centraal Station", "Gaasperplas"), ("Isolatorweg", "Gein"), ("Centraal Station", "Station Sloterdijk"), ("Centraal Station", "Amstelstation"), ("Centraal Station", "Leidseplein"), ("Centraal Station", "Museumplein"), ("Centraal Station", "Centrumeiland"), ("Dam", "Leidseplein")]:
        if a in ix and b in ix: print(f"  {a} -> {b}: {raw[ix[a] * n + ix[b]]} min")
        else: print("  nome non trovato:", a, b)
    return {"stations": st, "minB64": base64.b64encode(bytes(raw)).decode(), "paths": paths, "colors": colors}

def build_sports():
    out, seen = [], {}
    zones = [(f["properties"]["Wijk"], max(rings(f["geometry"]), key=lambda r: area_c(r)[0])) for f in feats("wijk")]
    where = lambda la, lo: next((n for n, r in zones if inside(r, lo, la)), "")
    for f in feats("velden"):
        p = f["properties"]; c = SPORT.get(p["sportfunctie"])
        if not c: continue
        _, (la, lo) = area_c(max(rings(f["geometry"]), key=lambda r: area_c(r)[0]))
        name = (p.get("park_naam") or p.get("name") or "").strip()
        if not name: name = {"tennis": "Tennisbanen", "calcio": "Voetbalveld", "basket_volley": "Sportveld", "atletica": "Atletiekbaan"}[c] + " " + where(la, lo)
        seen.setdefault((c, name), []).append((la, lo))
    for (c, name), pts in seen.items():   # un centro per sport e parco sportivo
        out.append({"c": c, "n": name, "a": "", "lat": sum(q[0] for q in pts) / len(pts), "lon": sum(q[1] for q in pts) / len(pts)})
    for f in feats("binnen"):
        if f["properties"]["type"] != "Sporthal" or not f["geometry"]: continue
        lo, la = f["geometry"]["coordinates"][:2]; out.append({"c": "basket_volley", "n": f["properties"]["naam"].strip(), "a": f["properties"].get("postcode") or "", "lat": la, "lon": lo})
    for f in feats("zwem"):
        if not f["geometry"]: continue
        p = f["properties"]; lo, la = f["geometry"]["coordinates"][:2]
        out.append({"c": "nuoto", "n": p["naam"].strip(), "a": p.get("adres") or "", "lat": la, "lon": lo})
    for s in out: s["a"] = s["a"] if re.search(r"[a-z]", s["a"]) else where(s["lat"], s["lon"])
    for s in out: s["lat"], s["lon"] = round(s["lat"], 5), round(s["lon"], 5)
    return out

def main():
    nils, net, sports = build_zones(), build_net(), build_sports()
    js = ("// Generato da tools/build_amsterdam.py (Gemeente Amsterdam: maps.amsterdam.nl e BBGA; ProRail/PDOK).\n"
          "// rentSqm = affitti da tools/build_rents.py (fonti ufficiali per zona, livello degli annunci). Voti 1-5 = quintili di dati ufficiali.\n"
          "var AMSTERDAM_DATA = " + json.dumps({"nils": nils, "metro": net, "sports": sports}, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { AMSTERDAM_DATA: AMSTERDAM_DATA };\n")
    (ROOT / "src" / "amsterdam_data.js").write_text(js, encoding="utf-8")
    print("scritto src/amsterdam_data.js:", len(nils), "quartieri,", len(sports), "centri sportivi", dict(Counter(s["c"] for s in sports)), round(len(js) / 1024), "KB")
    for z in sorted(nils, key=lambda z: -z["rentSqm"]): print(f"  {z['rentSqm']:5} sic{z['safety']} ver{z['green']} sera{z['nightlife']} qui{z['quiet']} {z['name']}")

if __name__ == "__main__":
    main()
