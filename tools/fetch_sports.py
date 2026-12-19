"""Scarica i centri sportivi dagli open data del Comune di Milano e scrive src/sports.js.

Fonti (dati.comune.milano.it):
- ds34  "Sport: localizzazione degli impianti sportivi" (circa 1.000 impianti, con tipo di attività)
- ds2941 "Impianti sportivi comunali in concessione" (Milanosport e concessionari, con elenco attività: include il padel)
Uso: python3 tools/fetch_sports.py
"""
import csv, io, json, math, urllib.request
from pathlib import Path

DS34 = "https://dati.comune.milano.it/dataset/c613f251-6f66-4320-8cac-6ee08d8fd2ef/resource/84aad4be-2f30-4fba-99dd-ac34bb138044/download/ds34_impianti_sportivi_final.csv"
CONC = "https://dati.comune.milano.it/dataset/b0e5fe66-489c-4991-a3ab-50b888dcef9a/resource/0fbeee7c-e2a3-4265-b18f-10a82950159c/download/impianti-in-concessione_febb_2025milanosport_.csv"

# categoria app -> parole chiave nelle attività
CATS = {
    "palestra": ["FITNESS", "PALESTRA", "BODY BUILDING", "CALISTHENICS"],
    "tennis": ["TENNIS"],
    "padel": ["PADEL"],
    "nuoto": ["NUOTO", "PISCINA", "CENTRO BALNEARE"],
    "calcio": ["CALCIO"],
    "basket_volley": ["PALLACANESTRO", "PALLAVOLO", "BASKET", "BEACH VOLLEY"],
    "atletica": ["ATLETICA"],
    "combattimento": ["BOXE", "ARTI MARZIALI", "SPORT DA COMBATTIMENTO", "SCHERMA"],
}
EXCLUDE = {"TENNIS TAVOLO", "FITNESS ACQUATICO"}


def get(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode("utf-8-sig")


def cats_of(text):
    acts = {a.strip().upper() for a in text.replace(";", ",").split(",") if a.strip()}
    acts -= EXCLUDE
    return [c for c, kws in CATS.items() if any(k in a for a in acts for k in kws)]


def km(a, b):
    dy = (a[0] - b[0]) * 110.57
    dx = (a[1] - b[1]) * 111.32 * math.cos(math.radians(45.47))
    return math.hypot(dx, dy)


def main():
    items = []
    for row in csv.DictReader(io.StringIO(get(DS34)), delimiter=";"):
        try:
            lat, lon = float(row["LAT_Y_4326"]), float(row["LONG_X_4326"])
        except ValueError:
            continue
        name = row["Nome"].strip()
        if name == "NON ATTRIBUITO":
            name = "Impianto sportivo"
        for c in cats_of(row["info"]):
            items.append({"c": c, "n": name.title(), "a": " ".join(row["Indirizzo"].split()).title(), "lat": lat, "lon": lon})
    for row in csv.DictReader(io.StringIO(get(CONC)), delimiter=";"):
        try:
            lat, lon = float(row["LAT_Y_4326"]), float(row["LONG_X_4326"])
        except ValueError:
            continue
        name = row["Denominazione Impianto"].strip()
        if name in ("IMPIANTO SPORTIVO", ""):
            name = row["Denominazione Concessionario"].strip()
        for c in cats_of(row["Attività svolta nel centro sportivo"]):
            items.append({"c": c, "n": name.title(), "a": row["Indirizzo"].title(), "lat": lat, "lon": lon})
    # togli i doppioni (stessa categoria entro 80 m)
    out = []
    for it in items:
        if any(o["c"] == it["c"] and km((o["lat"], o["lon"]), (it["lat"], it["lon"])) < 0.08 for o in out):
            continue
        it["lat"], it["lon"] = round(it["lat"], 5), round(it["lon"], 5)
        out.append(it)
    counts = {c: sum(1 for o in out if o["c"] == c) for c in CATS}
    js = ("// Generato da tools/fetch_sports.py dagli open data del Comune di Milano (ds34, ds2941).\n"
          "// Non include palestre e circoli privati non censiti dal Comune.\n"
          "var SPORTS = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { SPORTS: SPORTS };\n")
    dest = Path(__file__).resolve().parent.parent / "src" / "sports.js"
    dest.write_text(js, encoding="utf-8")
    print("scritto", dest, len(out), "impianti", counts)


if __name__ == "__main__":
    main()
