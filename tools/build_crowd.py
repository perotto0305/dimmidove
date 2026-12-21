"""Affollamento per stazione e ora (giorni feriali) -> src/crowd.js.

Fonti aperte, senza chiave:
- Londra: https://api.tfl.gov.uk/crowding/{naptan} (presenze ogni 15 min in un giorno tipo, solo metropolitana)
- Parigi: Île-de-France Mobilités, validations-reseau-ferre-profils-horaires-par-jour-type (ingressi per ora, JOHV)
- New York: data.ny.gov 5wq4-mkjj, MTA Subway Hourly Ridership (ingressi per ora, mar-gio)
Milano pubblica solo medie annuali di rete (ATM, dati.comune.milano.it ds2953): testo fisso, nessun valore per ora.
Barcellona e Amsterdam: nessun dato aperto trovato, quindi non compaiono.

Ogni stazione = 24 numeri di due cifre (00-99), in percentuale dell'ora più piena della giornata.
Uso: python3 tools/build_crowd.py <cartella download>   (i file già scaricati si riusano)
"""
import gzip, json, math, re, sys, time, urllib.parse, urllib.request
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


if __name__ == "__main__":
    import subprocess
    # le stazioni si leggono dalle città già configurate, così i nomi coincidono
    js = "const w=global;w.window=w;" + "".join("require('vm').runInThisContext(require('fs').readFileSync(%s,'utf8'));" % json.dumps(str(ROOT / "src" / f)) for f in
          ("data.js", "i18n.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "amsterdam_data.js", "london_data.js", "london_areas.js", "osm_sports.js", "cities.js")) + \
         "const C=require('vm').runInThisContext('CITIES');const o={};for(const k of ['londra','parigi','newyork'])o[k]=C[k].metro.stations;process.stdout.write(JSON.stringify(o))"
    S = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    out = {}
    for k, f in (("newyork", newyork), ("parigi", paris), ("londra", london)):
        out[k] = f(S[k]); print(k, len(out[k]), "su", len(S[k]), flush=True)
    (ROOT / "src" / "crowd.js").write_text("// GENERATO da tools/build_crowd.py: affluenza oraria per stazione, % dell'ora più piena (feriali). Non modificare a mano.\nvar CROWD = " +
        json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
