"""Rete metro / FGC / Rodalies di Barcellona: sequenze delle fermate scritte a mano dalle mappe ufficiali
(TMB, FGC, Rodalies) e agganciate alle stazioni di Open Data BCN (src/bcn_data.js).
Scrive src/bcn_metro.js con stazioni, matrice dei minuti tra stazioni e tracciati delle linee."""
import heapq, json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = json.loads(re.search(r"var BCN_DATA = (\{.*\});", (ROOT / "src" / "bcn_data.js").read_text(encoding="utf-8")).group(1))
KMH = {"metro": 33.0, "fgc": 36.0, "rod": 50.0}
DWELL = {"metro": 0.5, "fgc": 0.6, "rod": 1.0}
TRANSFER = 4.0

R = "RENFE - "; A = "Tren AEROPORT - "; F = "FGC - "
LINES = {
  "L1": ("metro", "#e3001b", [["Hospital de Bellvitge", "Bellvitge", "Av. Carrilet", "Rambla Just Oliveras", "Can Serra", "Florida", "Torrassa",
         "Santa Eulàlia", "Mercat Nou", "Plaça de Sants", "Hostafrancs", "Espanya", "Rocafort", "Urgell", "Universitat", "Catalunya",
         "Urquinaona", "Arc de Triomf", "Marina", "Glòries", "Clot", "Navas", "La Sagrera", "Fabra i Puig", "Sant Andreu", "Torras i Bages",
         "Trinitat Vella", "Baró de Viver", "Santa Coloma", "Fondo"]]),
  "L2": ("metro", "#9a3b97", [["Paral·lel", "Sant Antoni", "Universitat", "Passeig de Gràcia", "Tetuan", "Monumental", "Sagrada Família", "Encants",
         "Clot", "Bac de Roda", "Sant Martí", "La Pau", "Verneda", "Artigues | Sant Adrià", "Sant Roc", "Gorg", "Pep Ventura", "Badalona Pompeu Fabra"]]),
  "L3": ("metro", "#00a650", [["Zona Universitària", "Palau Reial", "Maria Cristina", "Les Corts", "Plaça del Centre", "Sants Estació", "Tarragona",
         "Espanya", "Poble Sec", "Paral·lel", "Drassanes", "Liceu", "Catalunya", "Passeig de Gràcia", "Diagonal", "Fontana", "Lesseps", "Vallcarca",
         "Penitents", "Vall d'Hebron", "Montbau", "Mundet", "Valldaura", "Canyelles", "Roquetes", "Trinitat Nova"]]),
  "L4": ("metro", "#ffc20e", [["Trinitat Nova", "Via Júlia", "Llucmajor", "Maragall", "Guinardó | Hospital de Sant Pau", "Alfons X", "Joanic", "Verdaguer",
         "Girona", "Passeig de Gràcia", "Urquinaona", "Jaume I", "Barceloneta", "Ciutadella | Vila Olímpica", "Bogatell", "Llacuna", "Poblenou",
         "Selva de Mar", "El Maresme | Fòrum", "Besòs Mar", "Besòs", "La Pau"]]),
  "L5": ("metro", "#0074b8", [["Cornellà Centre", "Gavarra", "Sant Ildefons", "Can Boixeres", "Can Vidalet", "Pubilla Cases", "Ernest Lluch", "Collblanc",
         "Badal", "Plaça de Sants", "Sants Estació", "Entença", "Hospital Clínic", "Diagonal", "Verdaguer", "Sagrada Família", "Sant Pau | Dos de Maig",
         "Camp de l'Arpa", "La Sagrera", "Congrés", "Maragall", "Virrei Amat", "Vilapicina", "Horta", "El Carmel", "El Coll | La Teixonera", "Vall d'Hebron"]]),
  "L9": ("metro", "#f28c00", [["Aeroport T1", "Aeroport T2", "Mas Blau", "Parc Nou", "Cèntric", "El Prat Estació", "Les Moreres", "Mercabarna",
         "Parc Logístic", "Fira", "Europa | Fira", "Can Tries | Gornal", "Torrassa", "Collblanc", "Zona Universitària"],
        ["La Sagrera", "Onze de Setembre", "Bon Pastor", "Can Peixauet", "Santa Rosa", "Fondo", "Església Major", "Singuerlín", "Can Zam"]]),
  "L10": ("metro", "#00a3e0", [["Collblanc", "Torrassa", "Can Tries | Gornal", "Provençana", "Ciutat de la Justícia", "Foneria", "Foc", "Zona Franca",
          "Port Comercial | La Factoria", "Ecoparc", "ZAL | Riu Vell"],
         ["La Sagrera", "Onze de Setembre", "Bon Pastor", "Llefià", "La Salut", "Gorg"]]),
  "L11": ("metro", "#8dc63f", [["Trinitat Nova", "Casa de l'Aigua", "Torre Baró | Vallbona", "Ciutat Meridiana", "Can Cuiàs"]]),
  "L6": ("fgc", "#7277be", [[F + x for x in ["CATALUNYA", "PROVENÇA", "GRÀCIA", "SANT GERVASI", "MUNTANER", "BONANOVA", "LES TRES TORRES", "SARRIÀ",
         "PEU FUNICULAR", "BAIXADOR DE VALLVIDRERA", "LES PLANES", "LA FLORESTA"]]]),
  "L7": ("fgc", "#a66a2e", [[F + x for x in ["CATALUNYA", "PROVENÇA", "GRÀCIA", "PLAÇA MOLINA<center>", "PADUA", "EL PUTXET", "AVINGUDA DEL TIBIDABO"]]]),
  "L12": ("fgc", "#b6a4d1", [[F + "SARRIÀ", F + "REINA ELISENDA"]]),
  "L8": ("fgc", "#e26ea6", [[F + x for x in ["ESPANYA", "MAGÒRIA-LA CAMPANA", "ILDEFONS CERDÀ", "EUROPA / FIRA", "GORNAL", "SANT JOSEP",
         "L'HOSPITALET-AV. CARRILET", "ALMEDA", "CORNELLÀ-RIERA", "SANT BOI", "MOLÍ NOU-CIUTAT COOPERATIVA", "COLÒNIA GÜELL",
         "SANTA COLOMA DE CERVELLÓ", "SANT VICENÇ DELS HORTS", "CAN ROS"]]]),
  "R1": ("rod", "#6fb5e0", [[R + x for x in ["L'HOSPITALET DE LLOBREGAT", "SANTS ESTACIÓ", "CATALUNYA", "ARC DE TRIOMF", "CLOT", "SANT ADRIÀ DEL BESÒS", "BADALONA"]]]),
  "R2": ("rod", "#00953b", [["Tren AEROPORT- AEROPORT"] + [A + x for x in ["PRAT DE LLOBREGAT", "BELLVITGE", "SANTS ESTACIÓ", "PASSEIG DE GRÀCIA", "CLOT", "SANT ANDREU COMTAL"]],
         [R + x for x in ["DE FRANÇA", "PASSEIG DE GRÀCIA", "SANTS ESTACIÓ", "BELLVITGE", "EL PRAT DE LLOBREGAT"]],
         [R + x for x in ["CLOT", "SANT ANDREU COMTAL", "MONTCADA I REIXAC"]]]),
  "R4": ("rod", "#f6a300", [[R + x for x in ["MOLINS DE REI", "ST. FELIU DE LLOBREGAT", "ST. JOAN DESPÍ", "CORNELLÀ", "L'HOSPITALET DE LLOBREGAT",
         "SANTS ESTACIÓ", "CATALUNYA", "ARC DE TRIOMF", "LA SAGRERA - MERIDIANA", "SANT ANDREU ARENAL", "TORRE BARÓ", "MONTCADA BIFURCACIÓ"]]]),
}

def km(a, b):
    return math.hypot((a["lat"] - b["lat"]) * 110.57, (a["lon"] - b["lon"]) * 111.32 * math.cos(math.radians(41.39)))

def tc(w):
    w = re.sub(r"(^|[\s'·(\-/])(\w)", lambda m: m.group(1) + m.group(2).upper(), w.lower())
    w = re.sub(r"\b(De|Del|Dels|La|Les|El|I|D'|L')\b", lambda m: m.group(1).lower(), w)
    return w[:1].upper() + w[1:]

def pretty(n):
    n = re.sub(r"<[^>]*>", "", n).strip()
    m = re.match(r"^FGC - (.+)$", n)
    if m: return tc(m.group(1)) + " (FGC)"
    m = re.match(r"^(?:RENFE|Tren \S+)\s*-\s*(.+)$", n)
    if m: return tc(m.group(1)) + " (Rodalies)"
    return n

def main():
    raw = {s["n"]: s for s in RAW["stations"]}
    adj, lines_at, used = {}, {}, set()
    for ln, (kind, _, segs) in LINES.items():
        for seg in segs:
            missing = [x for x in seg if x not in raw]
            if missing: print("  manca in", ln, missing)
            seg = [x for x in seg if x in raw]
            for a, b in zip(seg, seg[1:]):
                t = km(raw[a], raw[b]) * 1.15 / KMH[kind] * 60 + DWELL[kind]
                adj.setdefault((a, ln), []).append((b, ln, t)); adj.setdefault((b, ln), []).append((a, ln, t))
            for x in seg: lines_at.setdefault(x, set()).add(ln)
    for s, lns in lines_at.items():
        for l1 in lns:
            for l2 in lns:
                if l1 != l2: adj.setdefault((s, l1), []).append((s, l2, TRANSFER))
    for s1 in lines_at:
        for s2 in lines_at:
            d = km(raw[s1], raw[s2])
            if s1 != s2 and d < 0.4:
                for l1 in lines_at[s1]:
                    for l2 in lines_at[s2]:
                        adj.setdefault((s1, l1), []).append((s2, l2, TRANSFER + d * 1.3 / 4.8 * 60))
    ids = sorted(lines_at, key=pretty)
    idx = {s: i for i, s in enumerate(ids)}
    M = []
    for s in ids:
        dist, best, pq = {}, {}, [(0.0, s, l) for l in lines_at[s]]
        while pq:
            d, u, l = heapq.heappop(pq)
            if (u, l) in best: continue
            best[(u, l)] = d
            dist[u] = min(d, dist.get(u, 1e9))
            for v, l2, w in adj.get((u, l), []):
                if (v, l2) not in best: heapq.heappush(pq, (d + w, v, l2))
        M.append([round(dist.get(t, 999)) for t in ids])
    paths = {ln: [[idx[x] for x in seg if x in idx] for seg in segs] for ln, (_, _, segs) in LINES.items()}
    colors = {ln: c for ln, (_, c, _) in LINES.items()}
    stations = [{"n": pretty(s), "lat": raw[s]["lat"], "lon": raw[s]["lon"], "k": raw[s]["k"], "l": sorted(lines_at[s])} for s in ids]
    js = ("// Generato da tools/build_bcn_metro.py: stazioni Open Data BCN + sequenze delle fermate dalle mappe ufficiali TMB/FGC/Rodalies.\n"
          "// min[i][j] = minuti tra stazione i e j (binari + soste + cambi). Rodalies: solo le linee principali in città.\n"
          "var BCN_METRO = " + json.dumps({"stations": stations, "min": M, "paths": paths, "colors": colors}, ensure_ascii=False, separators=(",", ":")) + ";\n"
          "if (typeof module !== \"undefined\") module.exports = { BCN_METRO: BCN_METRO };\n")
    (ROOT / "src" / "bcn_metro.js").write_text(js, encoding="utf-8")
    name = {pretty(s): idx[s] for s in ids}
    print("scritto src/bcn_metro.js:", len(ids), "stazioni,", sum(len(v) for v in paths.values()), "tratti")
    for a, b in [("Catalunya", "Sagrada Família"), ("Aeroport T1", "Catalunya"), ("Zona Universitària", "Poblenou"), ("Sarrià (FGC)", "Barceloneta"),
                 ("Trinitat Nova", "Espanya"), ("Aeroport (Rodalies)", "Passeig de Gràcia"), ("Fondo", "Sants Estació")]:
        print(f"  {a} -> {b}: {M[name[a]][name[b]]} min")
    print("  non raggiungibili:", sum(1 for r in M for v in r if v >= 999))

if __name__ == "__main__":
    main()
