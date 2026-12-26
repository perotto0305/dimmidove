"""Affitti per zona da fonti ufficiali: riscrive solo rentSqm nei file dati di Barcellona, Berlino, Parigi, Londra e Amsterdam.
Uso: python3 tools/build_rents.py <cartella>   (Milano: tools/build_milano_rents.py; New York resta com'è, da build_nyc.py)
La forma (quali zone costano di più) viene sempre da una fonte ufficiale per zona; il livello è quello degli annunci, spese escluse.
File nella cartella:
  ibb.pdf    IBB Wohnungsmarktbericht 2025, tabella Angebotsmieten 2012-2025 per Planungsraum (www.ibb.de)
  app.csv    "Carte des loyers" 2025, pred-app-mef-dhup.csv (data.gouv.fr, ANIL, Licence Ouverte 2.0)
  loyers.json  opendata.paris.fr, logement-encadrement-des-loyers
  ons.xlsx   ONS Price Index of Private Rents, monthly price statistics (OGL); voa.xls = London Datastore 29j80
  bcn_b37xv8wcjh.txt  tabella "Preu mitjà del lloguer d'habitatges" di portaldades.ajuntament.barcelona.cat (Incasòl, CC BY 4.0), righe con tabulazioni
  cad.json   Open Data BCN, est-cadastre-habitatges-superficie-mitjana 2026
  k_WHUURVRIJ_GEM.json, k_WOPP*_P.json, wijk.json  api.data.amsterdam.nl (BBGA "Wonen in Amsterdam" 2025, gebieden/wijken)
Gli affitti di partenza che servono come base (Londra dentro il borough, Amsterdam) sono quelli della versione BASE in git."""
import json, math, re, subprocess, sys
from collections import defaultdict
from pathlib import Path
ROOT, SRC = Path(__file__).resolve().parent.parent, Path(sys.argv[1])
BASE = "e88794c"
SIZE_EXP = 0.25   # l'affitto al m² scende con la metratura: (60 / m²)^0,25; media di quanto misurato a Parigi (0,14) e Londra (0,36)
num = lambda s: float(s.replace(".", "").replace(",", "."))
mean = lambda v: sum(v) / len(v)

def base(f): return subprocess.run(["git", "show", f"{BASE}:src/{f}"], cwd=ROOT, capture_output=True, text=True, check=True).stdout
def write(f, key, new):
    """key: espressione che trova l'identificativo della zona prima di rentSqm; new: identificativo -> €/m²"""
    p, seen = ROOT / "src" / f, []
    def sub(m): seen.append(m[2]); return f"{m[1]}{new[m[2]]:.1f}"
    s, n = re.subn(key + r'([\d.]+)', sub, p.read_text())
    assert n == len(new) == len(set(seen)), (f, n, len(new))
    p.write_text(s); v = sorted(new.values()); print(f"{f}: {n} zone, {v[0]:.1f} - {v[n // 2]:.1f} - {v[-1]:.1f}, media {mean(v):.1f}")

def berlin():
    subprocess.run(["pdftotext", "-layout", SRC / "ibb.pdf", SRC / "ibb.txt"], check=True)
    year, plr = None, defaultdict(dict)
    for l in (SRC / "ibb.txt").read_text().split("\n"):
        m = re.search(r"Angebotsmieten Berlin (20\d\d)", l)
        if m: year = int(m[1])
        m = re.match(r"\s*(\d{8})\s{2,}(.+?)\s{2,}(\d+,\d+)\s+([\d.]+)\s+\d+,\d+", l)
        if m: plr[year][m[1]] = (num(m[3]), int(num(m[4])))
    city = {y: sum(a * n for a, n in plr[y].values()) / sum(n for _, n in plr[y].values()) for y in (2024, 2025)}
    z, bez = defaultdict(list), defaultdict(list)   # due anni insieme, il 2024 riportato al livello del 2025: meno rumore dove gli annunci sono pochi
    for y in (2024, 2025):
        for k, (a, n) in plr[y].items():
            for g, i in ((z, k[:6]), (bez, k[:2])): g[i].append((a * city[2025] / city[y], n))
    w = lambda v: sum(a * n for a, n in v) / sum(n for _, n in v)
    new = {}
    for i in re.findall(r'"id":(\d+),"name"', (ROOT / "src/berlin_data.js").read_text()):
        k = i.zfill(6); n = sum(q for _, q in z[k]); t = n / (n + 30)
        new[i] = t * (w(z[k]) if z[k] else 0) + (1 - t) * w(bez[k[:2]])
    write("berlin_data.js", r'("id":(\d+),"name":"[^"]+","lat":[\d.]+,"lon":[\d.]+,"rentSqm":)', new)

def paris():
    ann = {}
    for l in (SRC / "app.csv").read_text(encoding="latin-1").split("\n"):
        c = l.replace('"', "").split(";")
        if len(c) > 7 and re.fullmatch(r"751\d\d", c[1]): ann[int(c[1][3:])] = num(c[6])
    assert len(ann) == 20
    ref = defaultdict(list)
    for r in json.load(open(SRC / "loyers.json")):
        if str(r["annee"]) == "2025" and int(r["piece"]) == 2 and r["meuble_txt"] == "non meublé": ref[int(r["id_quartier"])].append(float(r["ref"]))
    z = [(i, int(a)) for i, a in re.findall(r'"id":(\d+),"name":"[^"]+","arr":(\d+)', (ROOT / "src/paris_data.js").read_text())]
    m = {a: mean([mean(ref[int(i)]) for i, b in z if b == a]) for a in ann}
    CHARGES = 2.5   # gli annunci hanno le spese comprese, l'app le conta a parte (condoPerSqm)
    write("paris_data.js", r'("id":(\d+),"name":"[^"]+","arr":\d+,"lat":[\d.]+,"lon":[\d.]+,"rentSqm":)', {i: ann[a] * mean(ref[int(i)]) / m[a] - CHARGES for i, a in z})

def london():
    import openpyxl, xlrd
    rows = [r for r in openpyxl.load_workbook(SRC / "ons.xlsx", read_only=True)["Table 1"].iter_rows(values_only=True) if hasattr(r[0], "year") and str(r[1]).startswith("E09")]
    last = max(r[0] for r in rows)
    ons = {r[2]: r[15] for r in rows if r[0] == last and isinstance(r[15], (int, float))}   # "Rental price two bed"
    print(" ONS", last.date(), len(ons), "borough")
    s = xlrd.open_workbook(SRC / "voa.xls").sheet_by_name("Raw data"); voa, avg = {}, None
    for i in range(3, s.nrows):
        r = s.row_values(i)
        if r[0] == 2019 and r[1] == "Q1":
            if r[4] == "Two Bedroom" and isinstance(r[8], float): voa[r[3]] = r[8]
            if r[3].upper() == "LONDON" and r[4] == "All categories": avg = r[6]
    new = {}
    for c, b, v in re.findall(r'"code":"([^"]+)","name":"[^"]+","boro":"([^"]+)","lat":[\d.]+,"lon":-?[\d.]+,"rentSqm":([\d.]+)', base("london_data.js")):
        rel = float(v) * 62 / ((voa.get(b) or voa["LONDON"]) * 2350 / avg)   # variazione dentro il borough, dai prezzi delle case
        new[c] = ons.get(b, ons["Westminster"]) * rel / 62                    # City of London: pochi contratti, si usa Westminster
    write("london_data.js", r'("code":"([^"]+)","name":"[^"]+","boro":"[^"]+","lat":[\d.]+,"lon":-?[\d.]+,"rentSqm":)', new)

def barcelona():
    LEVEL = 19.3   # €/m² degli annunci, media semplice dei dieci distretti (nov. 2026): un solo numero, le differenze tra barri sono tutte di Incasòl
    ALIAS = {"el Poble-sec": "el Poble Sec - AEI Parc Montjuïc", "la Marina del Prat Vermell": "la Marina del Prat Vermell - AEI Zona Franca", "Sant Andreu": "Sant Andreu (Barri)"}
    n = lambda x: None if x in ("-", "") else num(x)
    t = [l.split("\t") for l in (SRC / "bcn_b37xv8wcjh.txt").read_text().split("\n") if l.count("\t") > 5]
    rent = {r[0]: [q for q in map(n, r[-2:]) if q] or [q for q in map(n, r[-6:]) if q] for r in t}
    area = defaultdict(list)
    for r in json.load(open(SRC / "cad.json"))["result"]["records"]: area[int(r["Codi_barri"])].append(float(r["Sup_mitjana_m2"]))
    z = re.findall(r'"id":(\d+),"name":"([^"]+)","district":"([^"]+)"', (ROOT / "src/bcn_data.js").read_text()); v, by = {}, defaultdict(list)
    for i, name, d in z:
        q = rent.get(ALIAS.get(name, name)) or []
        if q: v[i] = mean(q) / (mean(area[int(i)]) ** (1 - SIZE_EXP) * 60 ** SIZE_EXP); by[d].append(v[i])
    for i, name, d in z:
        if i not in v: v[i] = min(by[d]); print(" senza contratti:", name, "-> valore più basso del distretto")
    old = dict(re.findall(r'"id":(\d+),"name":"[^"]+","district":"[^"]+","lat":[\d.]+,"lon":[\d.]+,"rentSqm":([\d.]+)', base("bcn_data.js")))
    m0, m1 = mean([float(x) for x in old.values()]), mean(list(v.values())); by = defaultdict(list)
    for i, name, d in z:   # mai oltre il 30% dalla stima da reddito e centralità: i barri con pochi contratti o quasi solo case pubbliche (Can Peguera) escono dalla scala
        e = float(old[i]) / m0 * m1; v[i] = min(max(v[i], e * 0.7), e * 1.3); by[d].append(v[i])
    k = LEVEL / mean([mean(q) for q in by.values()]); print(" contratti -> annunci: x", round(k, 2))
    write("bcn_data.js", r'("id":(\d+),"name":"[^"]+","district":"[^"]+","lat":[\d.]+,"lon":[\d.]+,"rentSqm":)', {i: q * k for i, q in v.items()})

def amsterdam():
    K = lambda v: {x["gebiedcode15"]: x["waarde"] for x in json.load(open(SRC / f"k_{v}.json"))["_embedded"]["kerncijfers"] if x["jaar"] == 2025}
    rent, mid = K("WHUURVRIJ_GEM"), {"0040": 32, "4060": 50, "6080": 70, "80100": 90, "100PLUS": 130}
    share = {k: K(f"WOPP{k}_P") for k in mid}
    code = {x["naam"]: x["code"] for x in json.load(open(SRC / "wijk.json"))["_embedded"]["wijken"]}
    old = re.findall(r'"id":(\d+),"name":"([^"]+) \([^)]+\)","lat":[\d.]+,"lon":[\d.]+,"rentSqm":([\d.]+)', base("amsterdam_data.js")); g = {}
    for i, name, v in old:   # media geometrica tra il sondaggio del Comune (affitto libero / metratura) e la stima dai prezzi di vendita
        c = code[name]; tot = sum(share[k].get(c) or 0 for k in mid); a = sum(mid[k] * (share[k].get(c) or 0) for k in mid) / tot
        g[i] = math.sqrt(float(v) * rent[c] / (a ** (1 - SIZE_EXP) * 60 ** SIZE_EXP))
    k = mean([float(v) for *_, v in old]) / mean(list(g.values()))   # stesso livello medio di BASE (Pararius Q3 2026, 28,56 €/m² pesato per gli abitanti)
    write("amsterdam_data.js", r'("id":(\d+),"name":"[^"]+","lat":[\d.]+,"lon":[\d.]+,"rentSqm":)', {i: v * k for i, v in g.items()})

for f in (berlin, paris, london, barcelona, amsterdam): f()
