"""Costruisce src/metro.js dalla rete metropolitana ATM (open data Comune di Milano).

Fonti: ds535 fermate metro, ds533 sequenza fermate per percorso, ds539 percorsi (linea di ogni percorso).
Produce: elenco stazioni e matrice dei minuti tra ogni coppia di stazioni
(tempo di viaggio sui binari + 0,5 min di sosta per fermata + 4 min per ogni cambio di linea).
Uso: python3 tools/build_metro.py
"""
import csv, heapq, io, json, math, urllib.request
from pathlib import Path

BASE = "https://dati.comune.milano.it/dataset/"
FERMATE = BASE + "b7344a8f-0ef5-424b-a902-f7f06e32dd67/resource/0f4d4d05-b379-45a4-9a10-412a34708484/download/tpl_metrofermate.csv"
SEQ = BASE + "b8eb04e7-4e99-4ba7-9502-c2aecc4f7e11/resource/0555a0ae-9493-46ca-bc3d-65544f4e99b2/download/tpl_metrosequenza.csv"
PERC = BASE + "5d24ff16-26c7-4f3a-98dd-b5b8f0b65003/resource/f3ce3f16-0e13-4136-bbe1-d1b37b612f6f/download/tpl_metropercorsi.csv"
KMH, DWELL, TRANSFER = 36.0, 0.5, 4.0


def rows(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return list(csv.DictReader(io.StringIO(r.read().decode("utf-8-sig")), delimiter=";"))


def km(a, b):
    return math.hypot((a[0] - b[0]) * 110.57, (a[1] - b[1]) * 111.32 * math.cos(math.radians(45.47)))


def main():
    st = {r["id_amat"]: (float(r["LAT_Y_4326"]), float(r["LONG_X_4326"]), r["nome"].title()) for r in rows(FERMATE)}
    line_of = {r["percorso"]: r["linea"] for r in rows(PERC)}
    seq = {}
    for r in rows(SEQ):
        seq.setdefault(r["percorso"], []).append((int(r["num"]), r["id_ferm"]))
    adj = {}  # (stazione, linea) -> [(stazione, linea, minuti)]
    lines_at = {}
    for p, stops in seq.items():
        ln = line_of.get(p)
        stops = [s for _, s in sorted(stops) if s in st]
        for a, b in zip(stops, stops[1:]):
            t = km(st[a], st[b]) * 1.1 / KMH * 60 + DWELL
            adj.setdefault((a, ln), []).append((b, ln, t))
            lines_at.setdefault(a, set()).add(ln); lines_at.setdefault(b, set()).add(ln)
    for s, lns in lines_at.items():
        for l1 in lns:
            for l2 in lns:
                if l1 != l2:
                    adj.setdefault((s, l1), []).append((s, l2, TRANSFER))
    # stazioni di interscambio registrate come fermate diverse (es. Duomo M1 / Duomo M3): collegale a piedi
    for s1 in lines_at:
        for s2 in lines_at:
            if s1 != s2 and km(st[s1], st[s2]) < 0.35:
                for l1 in lines_at[s1]:
                    for l2 in lines_at[s2]:
                        adj.setdefault((s1, l1), []).append((s2, l2, TRANSFER + km(st[s1], st[s2]) * 1.3 / 4.8 * 60))
    ids = sorted(lines_at, key=lambda s: st[s][2])
    idx = {s: i for i, s in enumerate(ids)}
    M = []
    for s in ids:
        dist = {}
        pq = [(0.0, s, l) for l in lines_at[s]]
        best = {}
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best:
                continue
            best[(u, l)] = d
            if u not in dist or d < dist[u]:
                dist[u] = d
            for v, l2, w in adj.get((u, l), []):
                if (v, l2) not in best:
                    heapq.heappush(pq, (d + w, v, l2))
        M.append([round(dist.get(t, 999)) for t in ids])
    # tracciato di ogni linea: unione dei percorsi (sequenze di indici stazione), senza duplicati
    paths = {}
    for pc, stops in seq.items():
        ln = line_of.get(pc)
        sq = [idx[x] for _, x in sorted(stops) if x in idx]
        if len(sq) > 1:
            paths.setdefault(ln, [])
            key = tuple(sq)
            if not any(tuple(q) == key or tuple(reversed(q)) == key for q in paths[ln]):
                paths[ln].append(sq)
    stations = [{"n": st[s][2], "lat": round(st[s][0], 5), "lon": round(st[s][1], 5), "l": sorted(lines_at[s])} for s in ids]
    js = ("// Generato da tools/build_metro.py dagli open data ATM / Comune di Milano (ds535, ds533, ds539).\n"
          "// METRO_MIN[i][j] = minuti tra stazione i e j (binari + soste + cambi). Il passante ferroviario non è incluso.\n"
          "var METRO_STATIONS = " + json.dumps(stations, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "var METRO_MIN = " + json.dumps(M, separators=(",", ":")) + ";\n"
          "var METRO_PATHS = " + json.dumps(paths, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { METRO_STATIONS: METRO_STATIONS, METRO_MIN: METRO_MIN };\n")
    dest = Path(__file__).resolve().parent.parent / "src" / "metro.js"
    dest.write_text(js, encoding="utf-8")
    name = {st[s][2]: idx[s] for s in ids}
    def t(a, b): return M[name[a]][name[b]]
    print("scritto", dest, len(ids), "stazioni")
    for a, b in [("Duomo M3", "Sesto 1 Maggio Fs"), ("Bisceglie", "Duomo M1"), ("Cadorna Fn M2", "Loreto M1"), ("Lotto M5", "San Babila"), ("Comasina", "San Donato"), ("Lotto", "Linate Aeroporto"), ("San Siro Stadio", "Centrale Fs")]:
        if a in name and b in name: print(f"  {a} -> {b}: {t(a, b)} min")


if __name__ == "__main__":
    main()
