"""Affitti di Milano per quartiere dalle quotazioni OMI (Agenzia delle Entrate, 2025/2) pubblicate dal Comune (ds3024, ds3023, ds964).
Uso: python3 tools/build_milano_rents.py [cartella dei file scaricati]   riscrive affitti e centri in src/data.js
1) per ogni zona OMI: media tra "abitazioni civili" in stato normale e ottimo (centro della fascia min-max);
2) zone OMI -> quartieri (NIL) in proporzione alla superficie in comune (griglia di punti di circa 60 m);
3) l'OMI rileva i canoni dei contratti, più bassi degli annunci: tutto è moltiplicato per lo stesso numero, così la media dei quartieri
   resta LIVELLO, poi portato agli annunci con due coefficienti (vedi A e B). Le differenze tra zone OMI sono rilevate, il livello è stimato; dentro una zona OMI
   i quartieri hanno lo stesso valore (es. Affori, Comasina e Bruzzano).
4) i centri di quartiere finiti fuori dal proprio confine ufficiale vanno al baricentro del quartiere."""
import csv, json, re, sys, unicodedata, urllib.request
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
DL = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/omi/dl"); DL.mkdir(parents=True, exist_ok=True)
B = "https://dati.comune.milano.it/dataset/"
URL = {"loc.csv": B + "cac75735-6fee-4e46-813f-dc1a43c02b8e/resource/2b37b0fc-e7b5-4ba2-bd8b-073c987f19bf/download/quotazioni_omi_locazione_2025_2.csv",
       "zone.geojson": B + "02d8344e-9d79-4048-99bc-a5fbbd68e846/resource/ad93f018-fa80-4b6f-844f-e07936db1b94/download/zone_omi_2025_2.geojson",
       "nil.geojson": B + "e8e765fc-d882-40b8-95d8-16ff3d39eb7c/resource/9c4e0776-56fc-4f3d-8a90-f4992a3be426/download/ds964_nil_wm.geojson"}
for f, u in URL.items():
    if not (DL / f).exists(): (DL / f).write_bytes(urllib.request.urlopen(u, timeout=60).read())

# quartiere dell'app -> codice NIL ufficiale (l'ordine dell'app non segue i codici)
rows = re.findall(r'^\s*\["([^"]+)", (45\.\d+), (9\.\d+), ([\d.]+),', (ROOT / "src/data.js").read_text(), re.M)
NILID = dict(zip([r[0] for r in rows], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 18, 24, 25, 26, 27, 28, 29, 30, 31, 33, 35, 36, 37, 38, 32, 34, 41,
    42, 43, 44, 50, 46, 47, 48, 49, 53, 52, 0, 51, 68, 58, 59, 67, 57, 60, 0, 61, 56, 55, 62, 66, 65, 64, 63, 69, 70, 71, 72, 73, 76, 77, 78, 79, 80, 81, 82, 83]))

def polys(g): return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
def inside(g, x, y):
    for p in polys(g):
        hit = False
        for ring in p:
            for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:]):
                if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: hit = not hit
        if hit: return True
    return False
def box(g):
    pts = [q for p in polys(g) for q in p[0]]; return min(q[0] for q in pts), min(q[1] for q in pts), max(q[0] for q in pts), max(q[1] for q in pts)

num = lambda s: float(s.replace(",", "."))
val = {}
for r in csv.DictReader((DL / "loc.csv").open(encoding="utf-8-sig"), delimiter=";"):
    if r["Descr_Tipologia"] == "Abitazioni civili": val.setdefault(r["Zona"], {})[r["Stato"]] = (num(r["Loc_min"]), num(r["Loc_max"]))
# zone solo "ottimo" (nuove costruzioni): si usa la parte bassa della fascia; altrimenti media di normale e ottimo
rent = {z: (sum(v["NORMALE"]) + sum(v["OTTIMO"])) / 4 if "NORMALE" in v else sum(v["OTTIMO"]) / 2 for z, v in val.items()}
omi = [(f["properties"]["Zona"], f["geometry"], box(f["geometry"])) for f in json.loads((DL / "zone.geojson").read_text())["features"]]
nil = {f["properties"]["ID_NIL"]: f["geometry"] for f in json.loads((DL / "nil.geojson").read_text())["features"]}
def zone_at(x, y): return next((z for z, g, b in omi if b[0] <= x <= b[2] and b[1] <= y <= b[3] and inside(g, x, y)), None)
def mix(points):
    w = {}
    for x, y in points:
        z = zone_at(x, y)
        if z in rent: w[z] = w.get(z, 0) + 1
    return w
STEP, out, old = (0.0008, 0.00055), {}, {r[0]: float(r[3]) for r in rows}
for name, lat, lon, _ in rows:
    g, lat, lon, w = nil.get(NILID[name]), float(lat), float(lon), {}
    if g:
        x0, y0, x1, y1 = box(g); nx, ny = int((x1 - x0) / STEP[0]) + 1, int((y1 - y0) / STEP[1]) + 1
        w = mix((x, y) for i in range(nx) for j in range(ny) for x, y in [(x0 + i * STEP[0], y0 + j * STEP[1])] if inside(g, x, y))
    k = 1
    while sum(w.values()) < 5: # senza NIL proprio (Washington, Bisceglie) o fuori dalle quotazioni (zona agricola): cerchio attorno al centro, sempre più largo
        w = mix((lon + i * STEP[0], lat + j * STEP[1]) for i in range(-6 * k, 6 * k + 1) for j in range(-6 * k, 6 * k + 1) if i * i + j * j <= 36 * k * k); k += 1
    s = sum(w.values()); out[name] = (sum(rent[z] * n for z, n in w.items()) / s, sorted(((round(100 * n / s), z) for z, n in w.items()), reverse=True)[:3])
LIVELLO = 19.5 # €/m² al mese, media semplice dei 79 quartieri
F = LIVELLO / (sum(v[0] for v in out.values()) / len(out))
# Il divario tra contratti OMI e annunci cresce verso la periferia: due coefficienti, ricavati una volta (26/12/2026) dal confronto con le medie
# pubbliche degli annunci in 32 zone; errore medio per zona 8,9% -> 5,5% (verifica lasciando fuori una zona alla volta). Non contiene i valori degli annunci.
A, B = 2.582, 0.7055
ann = lambda v: A * (v * F) ** B
KEEP = {"Porta Magenta", "Barona", "Washington", "Bisceglie"} # quartieri dell'app disegnati apposta diversi dal NIL
js = (ROOT / "src/data.js").read_text()
for name, lat, lon, r in rows:
    g, la, lo = nil.get(NILID[name]), lat, lon
    if g and name not in KEEP and not inside(g, float(lon), float(lat)):
        x0, y0, x1, y1 = box(g); pts = [(x0 + (x1 - x0) * i / 60, y0 + (y1 - y0) * j / 60) for i in range(61) for j in range(61)]; pts = [p for p in pts if inside(g, *p)]
        cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        cx, cy = min(pts, key=lambda p: (p[0] - cx) ** 2 + (p[1] - cy) ** 2); la, lo = "%.4f" % cy, "%.4f" % cx
        print("centro spostato:", name, lat, lon, "->", la, lo)
    js = js.replace(f'["{name}", {lat}, {lon}, {r},', f'["{name}", {la}, {lo}, {ann(out[name][0]):.1f},')
(ROOT / "src/data.js").write_text(js)
print("fattore", round(F, 3))
for n, v in sorted(out.items(), key=lambda t: ann(t[1][0]) - old[t[0]]): print(f"{n[:34]:34} era {old[n]:4.1f}  ora {ann(v[0]):5.1f}  {v[1]}")
