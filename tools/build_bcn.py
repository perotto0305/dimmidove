"""Costruisce src/bcn.js con i dati di Barcellona dall'API ufficiale di Open Data BCN (CKAN datastore_search).

- barris: 73 quartieri con confini reali (dataset 20170706-districtes-barris)
- affitto stimato per barri: media cittadina (~17,5 €/m², contratti registrati Incasòl 2025)
  scalata con il reddito disponibile per persona del barri (dataset renda-disponible-llars-bcn, 2023)
- stazioni metro/FGC/Rodalies: dataset "transports" (ingressi raggruppati per nome stazione)
- centri sportivi: dataset equipament-esports
Uso: python3 tools/build_bcn.py
"""
import json, math, re, urllib.parse, urllib.request
from collections import defaultdict
from pathlib import Path

API = "https://opendata-ajuntament.barcelona.cat/data/api/3/action/datastore_search"
RES = {"barris": "b21fa550-56ea-4f4c-9adc-b8009381896e", "renda": "f18e28ed-dcee-4904-b350-52088201a7a0",
       "transports": "e07dec0d-4aeb-40f3-b987-e1f35e088ce2", "esports": "6409e71a-6c79-4d21-9c14-373dbd01f26d"}
CITY_AVG_SQM = 17.5


def ds(rid, limit=32000):
    url = API + "?" + urllib.parse.urlencode({"resource_id": rid, "limit": limit})
    with urllib.request.urlopen(url, timeout=120) as r:
        return json.load(r)["result"]["records"]


def parse_poly(wkt):
    rings = re.findall(r"\(([^()]+)\)", wkt)
    best = max(rings, key=len)  # anello esterno principale
    pts = [tuple(map(float, p.split())) for p in best.split(",")]
    return [(round(lat, 5), round(lon, 5)) for lon, lat in pts]


def simplify(pts, tol=0.00012):
    # Douglas-Peucker in gradi (tolleranza ~10 m)
    if len(pts) < 4:
        return pts
    def d(p, a, b):
        ax, ay, bx, by, px, py = a[1], a[0], b[1], b[0], p[1], p[0]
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


def centroid(pts):
    a = cx = cy = 0
    for (y0, x0), (y1, x1) in zip(pts, pts[1:] + pts[:1]):
        c = x0 * y1 - x1 * y0
        a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    a /= 2
    return (round(cy / (6 * a), 5), round(cx / (6 * a), 5))


def main():
    # reddito medio per barri (media delle sezioni censuarie)
    inc = defaultdict(list)
    for r in ds(RES["renda"]):
        inc[int(r["Codi_Barri"])].append(float(r["Import_Euros"]))
    inc = {k: sum(v) / len(v) for k, v in inc.items()}
    city_inc = sum(inc.values()) / len(inc)
    barris = []
    for r in ds(RES["barris"]):
        code = int(float(r["codi_barri"]))
        poly = simplify(parse_poly(r["geometria_wgs84"]))
        lat, lon = centroid(poly)
        ratio = inc.get(code, city_inc) / city_inc
        dkm = math.hypot((lat - 41.3870) * 110.57, (lon - 2.1700) * 111.32 * math.cos(math.radians(41.39)))
        central = max(0.85, min(1.15, 1.15 - 0.035 * dkm))  # più vicino al centro (Pl. Catalunya), più caro
        rent = max(11, min(27, CITY_AVG_SQM * ratio ** 0.5 * central))
        barris.append({"id": code, "name": r["nom_barri"], "district": r["nom_districte"], "lat": lat, "lon": lon,
                       "rentSqm": round(rent, 1), "income": round(inc.get(code, 0)), "poly": poly})
    barris.sort(key=lambda b: b["id"])
    # stazioni (metro, FGC, Rodalies): ingressi raggruppati per nome
    groups = defaultdict(list)
    kinds = {"Metro i línies urbanes FGC": "metro", "Ferrocarrils Generalitat (FGC)": "treno", "RENFE": "treno", "Tren a l'aeroport": "treno"}
    for r in ds(RES["transports"]):
        k = kinds.get(r["NOM_CAPA"])
        if not k: continue
        name = r["EQUIPAMENT"].split(" (")[0].split("-")[0].strip() if k == "metro" else r["EQUIPAMENT"].strip(" -")
        groups[(k, name)].append((float(r["LATITUD"]), float(r["LONGITUD"])))
    stations = [{"n": n, "k": k, "lat": round(sum(p[0] for p in ps) / len(ps), 5), "lon": round(sum(p[1] for p in ps) / len(ps), 5)}
                for (k, n), ps in groups.items()]
    # centri sportivi
    cat = {"Fitness": "palestra", "Culturisme": "palestra", "Tennis": "tennis", "Natació": "nuoto", "Futbol": "calcio",
           "Futbol sala": "calcio", "Bàsquet": "basket_volley", "Voleibol": "basket_volley", "Atletisme en pista": "atletica",
           "Arts marcials": "combattimento"}
    seen, sports = set(), []
    for r in ds(RES["esports"]):
        try:
            lat, lon = float(r["geo_epgs_4326_lat"]), float(r["geo_epgs_4326_lon"])
        except (TypeError, ValueError):
            continue
        cs = set()
        if r["secondary_filters_name"] in cat: cs.add(cat[r["secondary_filters_name"]])
        if re.search(r"p[àa]del", (r["name"] or "") + " " + (r["values_value"] or ""), re.I): cs.add("padel")
        for c in cs:
            key = (c, r["register_id"])
            if key in seen: continue
            seen.add(key)
            addr = " ".join(x for x in [r["addresses_road_name"], r["addresses_start_street_number"]] if x)
            sports.append({"c": c, "n": r["name"].strip(), "a": addr, "lat": round(lat, 5), "lon": round(lon, 5)})
    out = {"barris": barris, "stations": stations, "sports": sports}
    js = ("// Generato da tools/build_bcn.py da Open Data BCN (barris, reddito 2023, trasporti, equipaggiamenti sportivi).\n"
          "// rentSqm = affitti da tools/build_rents.py (fonti ufficiali per zona, livello degli annunci).\n"
          "var BCN_DATA = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { BCN_DATA: BCN_DATA };\n")
    dest = Path(__file__).resolve().parent.parent / "src" / "bcn_data.js"
    dest.write_text(js, encoding="utf-8")
    from collections import Counter
    print("scritto", dest, len(barris), "barris,", len(stations), "stazioni,", len(sports), "centri", Counter(s["c"] for s in sports))
    print("affitti min/max:", min(b["rentSqm"] for b in barris), max(b["rentSqm"] for b in barris))
    for b in sorted(barris, key=lambda b: b["rentSqm"])[::12]: print("  ", b["name"], b["rentSqm"])


if __name__ == "__main__":
    main()
