"""Affollamento per stazione e ora (giorni feriali) -> src/crowd.js.

Fonti aperte, senza chiave:
- Londra: https://api.tfl.gov.uk/crowding/{naptan} (presenze ogni 15 min in un giorno tipo, solo metropolitana)
- Parigi: Île-de-France Mobilités, validations-reseau-ferre-profils-horaires-par-jour-type (ingressi per ora, JOHV)
- New York: data.ny.gov 5wq4-mkjj, MTA Subway Hourly Ridership (ingressi per ora, mar-gio)
- Barcellona: data.renfe.com, viajeros por franja horaria (saliti ogni 30 min nelle stazioni Rodalies, 2018); la metro TMB non ha dati aperti:
  metro e FGC sono STIMATE dai treni vicini (CROWD_EST) e la card scrive "Dato stimato"
Valori di città (CROWD_ALL), usati dove manca la stazione e dichiarati come tali nella card:
- Milano: Regione Lombardia, Matrice OD2016 scenario 2020 (hyqr-mpe2, CC0), spostamenti in partenza dalle 16 zone di Milano;
  r = TPL ferro (treno, metro, tram extraurbano), b = TPL gomma
- Amsterdam: Translink, check-in per ora su tutti i mezzi dei Paesi Bassi, giorni feriali dell'ultimo anno

Ogni stazione = 24 numeri di due cifre (00-99), in percentuale dell'ora più piena della giornata.
Uso: python3 tools/build_crowd.py <cartella download>   (i file già scaricati si riusano)
"""
import csv, datetime, gzip, io, json, math, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TMP = Path(sys.argv[1]); TMP.mkdir(parents=True, exist_ok=True)


def get(name, url):
    f = TMP / name
    if f.exists(): return json.loads(f.read_text(encoding="utf-8"))
    for k in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "map-data/1.0"}), timeout=100) as r:
                raw = r.read()
            if raw[:2] == b"\x1f\x8b": raw = gzip.decompress(raw)
            raw = raw.decode("utf-8")
            data = json.loads(raw); f.write_text(raw, encoding="utf-8"); return data
        except urllib.error.HTTPError as e:
            if e.code == 404: f.write_text("null"); return None
            time.sleep(8 + 6 * k)
        except OSError:
            time.sleep(3 + 3 * k)
    raise RuntimeError(url)


def text(name, url):
    f = TMP / name
    if not f.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "map-data/1.0"}), timeout=100) as r: f.write_bytes(r.read())
    return f.read_text(encoding="utf-8-sig")


def km(a, b, c, d):
    return math.hypot((a - c) * 110.57, (b - d) * 111.32 * math.cos(math.radians(a)))


def pack(v):
    mx = max(v)
    return "".join("%02d" % min(99, round(x / mx * 99)) for x in v) if mx > 0 else None


def london(S):
    tube = get("tube.json", "https://api.tfl.gov.uk/StopPoint/Mode/tube")["stopPoints"]
    pts = {p["naptanId"]: p for p in tube if p["naptanId"].startswith("940GZZLU") and p.get("stopType") == "NaptanMetroStation"}
    def one(i): return i, get("tfl_%s.json" % i, "https://api.tfl.gov.uk/crowding/" + i)
    with ThreadPoolExecutor(4) as ex: got = dict(ex.map(one, pts))
    prof = {}
    for i, d in got.items():
        days = [x for x in (d or {}).get("daysOfWeek", []) if x["dayOfWeek"] in ("TUE", "WED", "THU") and len(x["timeBands"]) == 96]
        if not days: continue
        q = [sum(x["timeBands"][k]["percentageOfBaseLine"] for x in days) for k in range(96)]
        v = pack([sum(q[h * 4:h * 4 + 4]) for h in range(24)])
        if v: prof[i] = v  # tutte a zero = dato mancante (es. Colindale)
    tubelines = {"Victoria", "Piccadilly", "District", "Circle", "Met", "H&C", "Central", "Jubilee", "Bakerloo", "Northern", "W&C"}
    out = {}
    for s in S:
        if not tubelines & set(s["l"]): continue
        near = min(pts, key=lambda i: km(s["lat"], s["lon"], pts[i]["lat"], pts[i]["lon"]))
        if km(s["lat"], s["lon"], pts[near]["lat"], pts[near]["lon"]) < 0.25 and near in prof: out[s["n"]] = prof[near]
    return out


def newyork(S):
    q = {"$select": "station_complex,latitude,longitude,date_extract_hh(transit_timestamp) as h,sum(ridership) as r",
         "$where": "transit_timestamp >= '2025-10-06' and transit_timestamp < '2025-10-25' and transit_mode='subway' and date_extract_dow(transit_timestamp) in(2,3,4)",
         "$group": "station_complex,latitude,longitude,h", "$limit": "20000"}
    c = {}
    for r in get("nyc.json", "https://data.ny.gov/resource/5wq4-mkjj.json?" + urllib.parse.urlencode(q)):
        c.setdefault((float(r["latitude"]), float(r["longitude"])), [0] * 24)[int(r["h"])] += float(r["r"])
    out = {}
    for s in S:
        k = min(c, key=lambda p: km(s["lat"], s["lon"], *p))
        if km(s["lat"], s["lon"], *k) < 0.2: out[s["n"]] = pack(c[k])
    return {k: v for k, v in out.items() if v}


def paris(S):
    rows = get("paris.json", "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/validations-reseau-ferre-profils-horaires-par-jour-type-1er-trimestre/exports/json?" +
               urllib.parse.urlencode({"where": "cat_jour='JOHV'"}))
    # le validazioni hanno l'id della zona di interscambio (ida): la posizione viene dall'elenco delle stazioni
    pos = {}
    for g in get("gare.json", "https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets/emplacement-des-gares-idf/exports/json"):
        for f in ("id_ref_zdc", "id_ref_zda"): pos.setdefault(str(g[f]).split(".")[0], (g["geo_point_2d"]["lat"], g["geo_point_2d"]["lon"]))
    c = {}
    for r in rows:
        m = re.match(r"(\d+)H-(\d+)H", r["trnc_horr_60"] or ""); i = str(r["ida"]).split(".")[0]
        if m and i in pos: c.setdefault(i, {}).setdefault((r["code_stif_res"], r["code_stif_arret"]), [0] * 24)[int(m[1]) % 24] += r["pourcentage_validations"] or 0
    out = {}
    for s in S:
        k = min(c, key=lambda i: km(s["lat"], s["lon"], *pos[i]))
        if km(s["lat"], s["lon"], *pos[k]) < 0.2: out[s["n"]] = pack([sum(v[h] for v in c[k].values()) for h in range(24)])
    miss = [s["n"] for s in S if s["n"] not in out]
    print("Parigi senza dato:", len(miss), miss[:40])
    return {k: v for k, v in out.items() if v}


# stazione dell'app -> nome nel file Renfe
RENFE = {"Aeroport": "AEROPORT", "Arc de Triomf": "ARC DE TRIOMF", "Badalona": "BADALONA", "Bellvitge": "BELLVITGE", "Catalunya": "PLAÇA  DE CATALUNYA", "Clot": "BARCELONA-CLOT-ARAGO",
         "Cornellà": "CORNELLA", "De França": "BARCELONA-ESTACIO DE FRANÇA", "El Prat de Llobregat": "EL PRAT DE LLOBREGAT", "Prat de Llobregat": "EL PRAT DE LLOBREGAT",
         "L'Hospitalet de Llobregat": "L'HOSPITALET DE LLOBREGAT", "La Sagrera - Meridiana": "LA SAGRERA-MERIDIANA", "Molins de Rei": "MOLINS DE REI", "Montcada Bifurcació": "MONTCADA-BIFURCACIO",
         "Montcada i Reixac": "MONTCADA I REIXAC", "Passeig de Gràcia": "BARCELONA-PASSEIG DE GRACIA", "Sant Adrià del Besòs": "SANT ADRIA DE BESOS", "Sant Andreu Arenal": "SANT ANDREU ARENAL",
         "Sant Andreu Comtal": "BARCELONA-SANT ANDREU COMTAL", "Sants Estació": "BARCELONA-SANTS", "St. Feliu de Llobregat": "SANT FELIU DE LLOBREGAT", "St. Joan Despí": "SANT JOAN DESPI", "Torre Baró": "TORRE DEL BARO"}


def barcellona(S):
    c = {}
    raw = text("renfe.csv", "https://data.renfe.com/dataset/9190f983-e138-42da-901a-b37205562fe4/resource/1417396e-4d6a-466a-a987-03d07aa92bed/download/barcelona_viajeros_por_franja_csv.csv")
    for r in csv.DictReader(io.StringIO(raw), delimiter=";"):
        c.setdefault(r["NOMBRE_ESTACION"], [0] * 24)[int(r["TRAMO_HORARIO"][:2]) % 24] += int(r["VIAJEROS_SUBIDOS"])
    out = {s["n"]: pack(c[RENFE[s["n"][:-11]]]) for s in S if s["n"].endswith(" (Rodalies)")}
    # metro e FGC: STIMA, media dei profili Rodalies pesata con 1/distanza² (senza l'aeroporto, che ha orari suoi).
    # Prova togliendo una stazione Rodalies alla volta: errore medio 11 punti (18 usando la media di tutte).
    near = {RENFE[s["n"][:-11]]: s for s in S if s["n"] in out and not s["n"].startswith("Aeroport")}
    est = {}
    for s in S:
        if s["n"] in out: continue
        w = {n: 1 / (km(s["lat"], s["lon"], q["lat"], q["lon"]) + 0.3) ** 2 for n, q in near.items()}
        est[s["n"]] = pack([sum(w[n] * c[n][h] / max(c[n]) for n in w) for h in range(24)])
    return out, est


def milano():
    mot = ("lav", "stu", "occ", "aff", "rit")
    q = {"$select": "fascia_oraria," + ",".join("+".join("sum(%s_%s)" % (m, k) for m in mot) + " as " + k for k in ("ferro", "gomma")),
         "$where": "prov_orig='MI' and zona_orig like 'MILANO %'", "$group": "fascia_oraria"}
    rows = {int(r["fascia_oraria"][:2]): r for r in get("milano.json", "https://www.dati.lombardia.it/resource/hyqr-mpe2.json?" + urllib.parse.urlencode(q))}
    return {k: pack([float(rows[h][f]) for h in range(24)]) for k, f in (("r", "ferro"), ("b", "gomma"))}


def amsterdam():
    d = datetime.date.today().strftime("%Y%m%d"); h = [0] * 24
    raw = text("translink.csv", "https://translink.nl/open-data-files/2025_2026/%s_Instappers_per_uur_export_V3.csv" % d)
    rows = [(datetime.date.fromisoformat(r["Datum"][:10]), int(r["Uur"]), float(r["Aantal_check_ins"])) for r in csv.DictReader(io.StringIO(raw))]
    last = max(r[0] for r in rows)
    for day, u, n in rows:
        if day > last - datetime.timedelta(365) and day.weekday() < 5: h[u] += n
    print("Translink fino al", last)
    return {"r": pack(h), "b": pack(h)}


if __name__ == "__main__":
    import subprocess
    # le stazioni si leggono dalle città già configurate, così i nomi coincidono
    js = "const w=global;w.window=w;" + "".join("require('vm').runInThisContext(require('fs').readFileSync(%s,'utf8'));" % json.dumps(str(ROOT / "src" / f)) for f in
          ("data.js", "i18n.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "amsterdam_data.js", "london_data.js", "london_areas.js", "osm_sports.js", "cities.js")) + \
         "const C=require('vm').runInThisContext('CITIES');const o={};for(const k of ['londra','parigi','newyork','barcellona'])o[k]=C[k].metro.stations;process.stdout.write(JSON.stringify(o))"
    S = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    out = {}
    for k, f in (("newyork", newyork), ("parigi", paris), ("londra", london)):
        out[k] = f(S[k]); print(k, len(out[k]), "su", len(S[k]), flush=True)
    out["barcellona"], est = barcellona(S["barcellona"]); print("barcellona", len(out["barcellona"]), "stazioni Rodalies,", len(est), "stimate")
    every = {"milano": milano(), "amsterdam": amsterdam()}
    (ROOT / "src" / "crowd.js").write_text("// GENERATO da tools/build_crowd.py: affluenza oraria per stazione, % dell'ora più piena (feriali). Non modificare a mano.\nvar CROWD = " +
        json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n// valori di tutta la città (Amsterdam: di tutto il Paese). r = treni e metro, b = bus\nvar CROWD_ALL = " + json.dumps(every, separators=(",", ":")) + ";\n// stime per stazione (metodo in build_crowd.py)\nvar CROWD_EST = " + json.dumps({"barcellona": est}, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
