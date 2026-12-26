"""Parigi: 80 quartieri amministrativi (opendata.paris.fr quartier_paris) con affitti di riferimento 2025
(logement-encadrement-des-loyers), rete metro + RER (data.iledefrance-mobilites.fr: emplacement-des-gares-idf e
traces-du-reseau-ferre-idf, tratti stazione-stazione con i colori ufficiali) e impianti sportivi (Data ES,
equipements.sports.gouv.fr, dipartimento 75). Legge i file scaricati in una cartella (argomento 1), scrive src/paris_data.js.
Download (export Opendatasoft, vedi README): quartiers.geojson, loyers.json, gares.json, traces.geojson, sports.json."""
import base64, heapq, json, math, re, sys
from collections import defaultdict
from pathlib import Path

SRC = Path(sys.argv[1])
ROOT = Path(__file__).resolve().parent.parent
# area della rete inclusa: Parigi + prima cintura (La Défense, Saint-Denis, Vincennes, Orly escluso)
BOX = (48.775, 48.95, 2.19, 2.50)
KMH = {"metro": 30.0, "m14": 45.0, "rer": 55.0}
DWELL = {"metro": 0.5, "m14": 0.5, "rer": 0.8}
TRANSFER = 4.0

def km(a, b):
    return math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.32 * math.cos(math.radians(48.86)))

def poly_len(c):
    return sum(km((p[1], p[0]), (q[1], q[0])) for p, q in zip(c, c[1:]))

def centroid(r):
    a = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    a /= 2
    return cy / (6 * a), cx / (6 * a)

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

# Centro abitato dei quartieri che comprendono i boschi (il baricentro cadrebbe nel Bois de Boulogne / Vincennes)
CENTER_FIX = {"Auteuil": (48.8478, 2.2640), "Muette": (48.8605, 2.2745), "Porte-Dauphine": (48.8712, 2.2810),
              "Bel-Air": (48.8396, 2.4003), "Picpus": (48.8410, 2.3955)}
# Stime 1-5 per arrondissement: verde, vita serale, quiete, sicurezza
ARR = {1: (3, 4, 2, 3), 2: (1, 4, 2, 3), 3: (2, 4, 2, 4), 4: (2, 4, 2, 4), 5: (4, 4, 3, 4), 6: (4, 4, 3, 5), 7: (4, 2, 4, 5),
       8: (3, 3, 3, 3), 9: (1, 4, 2, 3), 10: (2, 5, 2, 2), 11: (2, 5, 1, 3), 12: (4, 2, 4, 4), 13: (3, 2, 3, 3), 14: (4, 2, 4, 4),
       15: (3, 2, 4, 4), 16: (5, 1, 5, 5), 17: (3, 2, 4, 4), 18: (2, 4, 2, 2), 19: (4, 3, 3, 2), 20: (3, 3, 3, 3)}
FIX = {  # (verde, sera, quiete, sicurezza): None = valore dell'arrondissement
    "Halles": (None, 4, 1, 2), "Goutte-d'Or": (None, 3, 2, 1), "La Chapelle": (None, 3, 2, 1), "Clignancourt": (None, 5, 2, 2),
    "Grandes-Carrières": (3, 3, 3, 3), "Saint-Vincent-de-Paul": (None, 3, 2, 2), "Porte-Saint-Denis": (None, 5, 1, 2),
    "Porte-Saint-Martin": (None, 5, 2, 3), "Hôpital-Saint-Louis": (3, 5, 2, 3), "Pont-de-Flandre": (3, 2, 3, 2),
    "Villette": (4, 3, 3, 2), "Amérique": (5, 2, 4, 3), "Combat": (5, 4, 2, 2), "Belleville": (3, 5, 2, 2),
    "Folie-Méricourt": (None, 5, 1, 3), "Roquette": (None, 5, 1, 3), "Saint-Ambroise": (None, 4, 2, 3), "Sainte-Marguerite": (None, 3, 3, 3),
    "Archives": (None, 5, 2, 4), "Saint-Merri": (None, 5, 1, 3), "Arts-et-Métiers": (None, 5, 2, 3), "Enfants-Rouges": (None, 4, 2, 4),
    "Saint-Georges": (2, 5, 2, 3), "Rochechouart": (2, 4, 2, 3), "Sorbonne": (4, 5, 2, 4), "Saint-Germain-des-Prés": (3, 4, 3, 5),
    "Odéon": (5, 4, 3, 5), "Notre-Dame-des-Champs": (4, 3, 4, 5), "Jardin-des-Plantes": (5, 3, 3, 4), "Parc-de-Montsouris": (5, 1, 5, 4),
    "Montparnasse": (3, 4, 3, 4), "Gros-Caillou": (5, 2, 4, 5), "Ecole-Militaire": (5, 2, 4, 5), "Javel": (4, 1, 4, 4), "Bercy": (5, 2, 4, 4),
    "Père-Lachaise": (5, 2, 4, 3), "Champs-Elysées": (3, 4, 2, 3), "Plaine de Monceaux": (4, 2, 4, 4), "Batignolles": (4, 3, 3, 4),
    "Epinettes": (3, 2, 4, 3), "Muette": (5, 1, 5, 5), "Auteuil": (5, 1, 5, 5), "Porte-Dauphine": (5, 1, 5, 5), "Chaillot": (4, 2, 4, 4),
    "Bel-Air": (5, 1, 4, 4), "Picpus": (4, 1, 4, 4), "Quinze-Vingts": (3, 3, 3, 3), "Gare": (3, 2, 3, 3), "Maison-Blanche": (3, 2, 4, 3),
    "Saint-Fargeau": (3, 1, 4, 3), "Charonne": (3, 3, 3, 3),
}
SPORT = {
    "tennis": ["Court de tennis"], "padel": ["Piste de padel"],
    "palestra": ["Salle de musculation/cardiotraining", "Salle de cours collectifs", "Salle de culturisme"],
    "nuoto": ["Bassin sportif de natation", "Bassin ludique de natation"],
    "calcio": ["Terrain de football", "Terrain de soccer"],
    "basket_volley": ["Terrain de basket-ball", "Terrain de volley-ball", "Terrain de beach-volley"],
    "atletica": ["Stade d’athlétisme", "Piste d'athlétisme isolée"],
    "combattimento": ["Dojo / Salle d'arts martiaux", "Salle de boxe", "Salle d'escrime", "Salle de lutte"],
}
TYPE2C = {t: c for c, ts in SPORT.items() for t in ts}

SMALL = {"de", "du", "des", "la", "le", "les", "et", "sur", "en", "aux", "au", "d", "l"}
def tc(s):
    s = re.sub(r"\s+", " ", (s or "").strip())
    if not (s.isupper() or s.islower()): return s
    out = []
    for i, w in enumerate(re.split(r"([\s'\-])", s.lower())):
        out.append(w if (w in SMALL and i) else w[:1].upper() + w[1:])
    s = "".join(out)
    return re.sub(r"\b(Tc|Cs|As|Us|Ucpa|Rcf|Psg|Asptt|Cfa|Tep)\b", lambda m: m.group(1).upper(), s)

def main():
    # ---- quartieri e affitti di riferimento (2 locali, non arredato, media sulle epoche di costruzione)
    refs = defaultdict(list)
    for r in json.load(open(SRC / "loyers.json")):
        if r["piece"] in (2, "2") and r["meuble_txt"] == "non meublé":
            refs[int(r["id_quartier"])].append(float(r["ref"]))
    nils = []
    for f in json.load(open(SRC / "quartiers.geojson"))["features"]:
        p, g = f["properties"], f["geometry"]
        rings = g["coordinates"] if g["type"] == "Polygon" else [pp[0] for pp in g["coordinates"]]
        ring = [tuple(x) for x in max(rings, key=len)] if g["type"] == "Polygon" else [tuple(x) for x in max(rings, key=len)]
        if g["type"] == "Polygon": ring = [tuple(x) for x in g["coordinates"][0]]
        lat, lon = CENTER_FIX.get(p["l_qu"]) or centroid(ring)
        arr, name, qid = int(p["c_ar"]), p["l_qu"], int(p["c_qu"])
        base = ARR[arr]; fx = FIX.get(name, (None,) * 4)
        gr, ni, qu, sa = [fx[i] if fx[i] is not None else base[i] for i in range(4)]
        poly = [[round(y, 5), round(x, 5)] for x, y in simplify(ring, 0.00025)]
        rent = round(sum(refs[qid]) / len(refs[qid]), 1)
        nils.append({"id": qid, "name": f"{name} ({arr}e)", "arr": arr, "lat": round(lat, 5), "lon": round(lon, 5), "rentSqm": rent,
                     "green": gr, "nightlife": ni, "quiet": qu, "safety": sa, "poly": poly})
    nils.sort(key=lambda n: n["id"])

    # ---- rete metro + RER: tratti stazione-stazione, stazioni unite per zona di corrispondenza
    inbox = lambda la, lo: BOX[0] <= la <= BOX[1] and BOX[2] <= lo <= BOX[3]
    def lkey(res):
        m = re.match(r"METRO (\w+)$", res)
        if m: return "M" + m.group(1)
        m = re.match(r"RER (\w)$", res)
        return ("RER " + m.group(1)) if m else None
    st_by_pt, st_name, st_pos, st_lines, st_kind = {}, {}, {}, defaultdict(set), {}
    for s in json.load(open(SRC / "gares.json")):
        L = lkey(s["res_com"]); pt = s["geo_point_2d"]
        if not L or not inbox(pt["lat"], pt["lon"]): continue
        z = s.get("id_ref_zdc") or s["nom_gares"]
        st_by_pt[(round(pt["lon"], 6), round(pt["lat"], 6), L)] = z
        st_name.setdefault(z, s.get("nom_zdc") or s["nom_gares"]); st_pos.setdefault(z, []).append((pt["lat"], pt["lon"]))
        st_lines[z].add(L); st_kind[z] = "treno" if L.startswith("RER") and st_kind.get(z) != "metro" else "metro"
    def find(lon, lat, L):
        k = (round(lon, 6), round(lat, 6), L)
        if k in st_by_pt: return st_by_pt[k]
        best = None
        for (x, y, l2), z in st_by_pt.items():
            if l2 != L: continue
            d = km((lat, lon), (y, x))
            if d < 0.15 and (best is None or d < best[0]): best = (d, z)
        return best and best[1]
    # grafo dei tratti per linea: estremi = stazioni o punti di diramazione; si collegano le stazioni attraverso le diramazioni
    edges, colors, segs_by = defaultdict(dict), {}, defaultdict(list)
    for f in json.load(open(SRC / "traces.geojson"))["features"]:
        p = f["properties"]; L = lkey(p["res_com"])
        if not L: continue
        c = f["geometry"]["coordinates"]
        if f["geometry"]["type"] == "MultiLineString": c = [q for part in c for q in part]
        colors[L] = "#" + p["colourweb_hexa"].lower()
        segs_by[L].append(c)
    for L, segs in segs_by.items():
        kind = "m14" if L == "M14" else ("rer" if L.startswith("RER") else "metro")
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
    used = sorted({z for L in edges for (a, b) in edges[L] for z in (a, b)}, key=lambda z: st_name[z])
    idx = {z: i for i, z in enumerate(used)}
    adj = defaultdict(list)
    for L, es in edges.items():
        for (a, b), t in es.items(): adj[(a, L)].append((b, L, t))
    lines_at = defaultdict(set)
    for L, es in edges.items():
        for (a, b) in es: lines_at[a].add(L); lines_at[b].add(L)
    pos = {z: (sum(p[0] for p in st_pos[z]) / len(st_pos[z]), sum(p[1] for p in st_pos[z]) / len(st_pos[z])) for z in used}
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
    for s in used:
        best, dist, pq = {}, {}, [(0.0, s, l) for l in lines_at[s]]
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best[(u, l)] = d; dist[u] = min(d, dist.get(u, 1e9))
            for v, l2, w in adj[(u, l)]:
                if (v, l2) not in best: heapq.heappush(pq, (d + w, v, l2))
        for t in used:
            raw[idx[s] * n + idx[t]] = min(254, round(dist.get(t, 999))) if t in dist else 255
    # tracciati: catene di stazioni per linea (tra capolinea e diramazioni)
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
    stations = [{"n": st_name[z], "lat": round(pos[z][0], 5), "lon": round(pos[z][1], 5), "k": st_kind[z], "l": sorted(lines_at[z], key=lambda l: (len(l), l))} for z in used]

    # ---- impianti sportivi (Data ES)
    sports, keep = [], []
    for r in json.load(open(SRC / "sports.json")):
        c = TYPE2C.get(r.get("equip_type_name"))
        if not c or r.get("equip_y") is None: continue
        la, lo = float(r["equip_y"]), float(r["equip_x"])
        if any(k[0] == c and km((la, lo), k[1:]) < 0.05 for k in keep): continue
        keep.append((c, la, lo))
        sports.append({"c": c, "n": tc(r.get("inst_nom") or r.get("equip_nom") or ""), "a": tc(r.get("inst_adresse") or ""), "lat": round(la, 5), "lon": round(lo, 5)})

    data = {"nils": nils, "metro": {"stations": stations, "minB64": base64.b64encode(bytes(raw)).decode(), "paths": paths, "colors": colors}, "sports": sports}
    js = ("// Generato da tools/build_paris.py (opendata.paris.fr, Île-de-France Mobilités, Data ES).\n"
          "// rentSqm = affitti da tools/build_rents.py (fonti ufficiali per zona, livello degli annunci). green/nightlife/quiet/safety = STIME 1-5.\n"
          "var PARIS_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { PARIS_DATA: PARIS_DATA };\n")
    (ROOT / "src" / "paris_data.js").write_text(js, encoding="utf-8")
    print("scritto src/paris_data.js:", len(nils), "quartieri,", n, "stazioni,", sum(len(v) for v in edges.values()) // 2, "tratti,", len(sports), "impianti", round(len(js) / 1024), "KB")
    from collections import Counter
    print(" sport:", Counter(s["c"] for s in sports))
    print(" affitti €/m²:", min(x["rentSqm"] for x in nils), "-", max(x["rentSqm"] for x in nils))
    name = {stations[i]["n"]: i for i in range(n)}
    for a, b in [("Châtelet", "La Défense"), ("Gare du Nord", "Montparnasse"), ("Bastille", "Opéra"), ("Saint-Denis Université", "Bibliothèque François Mitterrand")]:
        ia = next((i for k, i in name.items() if k.startswith(a)), None); ib = next((i for k, i in name.items() if k.startswith(b)), None)
        print(f"  {a} -> {b}:", raw[ia * n + ib] if ia is not None and ib is not None else "?", "min")
    print("  non raggiungibili:", sum(1 for v in raw if v == 255))

if __name__ == "__main__":
    main()
