// Dati di Milano:
// - affitto €/m²/mese: quotazioni OMI 2025/2 dell'Agenzia delle Entrate, nostra elaborazione (tools/build_milano_rents.py):
//   differenze tra zone rilevate, livello portato agli annunci (stima)
// - centri dei quartieri: messi a mano, corretti dove cadevano fuori dal confine ufficiale (NIL, ds964)
// - accesso: minuti a piedi dal centro del quartiere alla fermata metro/passante più vicina (stima)
// - verde / movida / quiete: punteggi 1-5 soggettivi (stima)
var NIL_DATA = [
  // nome, lat, lon, affitto €/m², accesso min, verde, movida, quiete
  ["Duomo", 45.4640, 9.1905, 35.5, 3, 2, 4, 2],
  ["Brera", 45.4725, 9.1870, 35.9, 4, 2, 5, 2],
  ["Giardini Porta Venezia", 45.4745, 9.2010, 33.6, 4, 5, 3, 3],
  ["Guastalla", 45.4600, 9.2040, 31.0, 6, 3, 3, 3],
  ["Porta Vigentina - Porta Lodovica", 45.4515, 9.1960, 24.2, 6, 3, 3, 3],
  ["Ticinese", 45.4545, 9.1810, 24.0, 7, 3, 5, 2],
  ["Magenta - San Vittore", 45.4640, 9.1720, 27.4, 4, 2, 3, 3],
  ["Parco Sempione", 45.4730, 9.1760, 29.4, 5, 5, 3, 3],
  ["Garibaldi - Porta Nuova", 45.4820, 9.1890, 28.5, 4, 4, 4, 2],
  ["Stazione Centrale - Ponte Seveso", 45.4870, 9.2010, 21.8, 4, 1, 2, 1],
  ["Isola", 45.4890, 9.1880, 23.6, 5, 3, 5, 2],
  ["Maciachini - Maggiolina", 45.4980, 9.1950, 17.6, 6, 3, 2, 4],
  ["Greco - Segnano", 45.5036, 9.2094, 16.6, 8, 3, 1, 4],
  ["Niguarda - Ca' Granda", 45.5160, 9.1920, 16.6, 7, 4, 1, 4],
  ["Bicocca", 45.5150, 9.2100, 16.7, 5, 3, 2, 3],
  ["Viale Monza", 45.5125, 9.2255, 15.9, 4, 2, 2, 2],
  ["Adriano", 45.5170, 9.2400, 15.9, 14, 3, 1, 4],
  ["Padova - Turro - Crescenzago", 45.5017, 9.2340, 15.9, 6, 3, 2, 3],
  ["Loreto - Casoretto - NoLo", 45.4930, 9.2230, 17.3, 5, 2, 4, 2],
  ["Buenos Aires - Porta Venezia - Monforte", 45.4790, 9.2100, 23.6, 3, 2, 5, 2],
  ["Città Studi", 45.4780, 9.2300, 19.5, 5, 3, 3, 3],
  ["Lambrate - Ortica", 45.4830, 9.2450, 18.9, 7, 3, 3, 3],
  ["Cimiano - Rottole", 45.4980, 9.2490, 17.7, 6, 4, 1, 4],
  ["Parco Forlanini - Cavriano", 45.4680, 9.2560, 17.0, 12, 5, 1, 4],
  ["Corsica", 45.4640, 9.2311, 19.3, 9, 3, 2, 3],
  ["XXII Marzo", 45.4620, 9.2200, 21.1, 6, 3, 3, 3],
  ["Porta Romana", 45.4520, 9.2060, 22.3, 4, 2, 4, 3],
  ["Umbria - Molise - Calvairate", 45.4530, 9.2220, 17.7, 7, 2, 2, 3],
  ["Ortomercato", 45.4533, 9.2302, 17.7, 12, 1, 1, 3],
  ["Taliedo - Morsenchio - Forlanini", 45.4500, 9.2550, 16.8, 10, 3, 1, 4],
  ["Monlué - Ponte Lambro", 45.4400, 9.2650, 17.0, 15, 4, 1, 4],
  ["Rogoredo - Santa Giulia", 45.4370, 9.2380, 16.1, 7, 4, 1, 4],
  ["Lodi - Corvetto", 45.4410, 9.2200, 17.4, 4, 2, 2, 2],
  ["Scalo Romana", 45.4430, 9.2080, 17.6, 6, 2, 3, 3],
  ["Morivione", 45.4380, 9.2000, 17.5, 9, 3, 1, 4],
  ["Vigentino - Fatima", 45.4300, 9.2030, 17.5, 11, 3, 1, 4],
  ["Triulzo Superiore", 45.4290, 9.2470, 16.1, 14, 4, 1, 5],
  ["Chiaravalle", 45.4167, 9.2396, 16.4, 20, 5, 1, 5],
  ["Gratosoglio", 45.4130, 9.1730, 11.9, 8, 4, 1, 3],
  ["Stadera - Chiesa Rossa", 45.4330, 9.1800, 17.3, 6, 3, 1, 3],
  ["Tibaldi", 45.4430, 9.1820, 17.5, 7, 3, 2, 3],
  ["Navigli", 45.4500, 9.1720, 22.4, 6, 2, 5, 1],
  ["Porta Genova", 45.4560, 9.1680, 22.8, 4, 2, 5, 2],
  ["Barona", 45.4380, 9.1580, 17.4, 10, 4, 1, 4],
  ["Cantalupa", 45.4230, 9.1500, 17.4, 14, 4, 1, 4],
  ["Ronchetto sul Naviglio - Lodovico il Moro", 45.4400, 9.1400, 17.3, 11, 4, 1, 4],
  ["Giambellino", 45.4520, 9.1440, 17.2, 6, 3, 2, 3],
  ["Lorenteggio", 45.4560, 9.1300, 16.1, 5, 3, 1, 3],
  ["Bande Nere", 45.4620, 9.1420, 18.3, 4, 3, 2, 3],
  ["Washington", 45.4660, 9.1580, 23.2, 4, 2, 3, 3],
  ["Porta Magenta", 45.4660, 9.1650, 23.2, 4, 2, 3, 3],
  ["Pagano", 45.4700, 9.1600, 24.4, 3, 2, 3, 3],
  ["De Angeli - Monte Rosa", 45.4710, 9.1480, 22.9, 4, 3, 2, 4],
  ["Tre Torri (CityLife)", 45.4780, 9.1550, 33.1, 4, 5, 2, 4],
  ["Portello", 45.4860, 9.1500, 23.1, 6, 4, 2, 3],
  ["Selinunte", 45.4715, 9.1330, 18.4, 6, 3, 1, 3],
  ["San Siro - Ippodromi", 45.4800, 9.1210, 17.5, 7, 5, 1, 4],
  ["Bisceglie", 45.4560, 9.1130, 16.1, 5, 3, 1, 4],
  ["Quarto Cagnino", 45.4720, 9.1030, 15.9, 10, 4, 1, 4],
  ["Forze Armate", 45.4624, 9.1140, 16.0, 10, 3, 1, 4],
  ["Baggio", 45.4610, 9.0870, 14.1, 12, 4, 1, 4],
  ["Quinto Romano", 45.4800, 9.0820, 13.6, 14, 4, 1, 5],
  ["QT8", 45.4880, 9.1350, 17.2, 4, 5, 1, 4],
  ["Gallaratese - Lampugnano", 45.4970, 9.1180, 15.8, 5, 4, 1, 4],
  ["Trenno", 45.4920, 9.1020, 15.6, 12, 5, 1, 5],
  ["Figino", 45.4940, 9.0800, 15.4, 18, 5, 1, 5],
  ["Sarpi (Chinatown)", 45.4800, 9.1770, 23.7, 6, 2, 4, 2],
  ["Ghisolfa", 45.4900, 9.1630, 22.2, 7, 2, 2, 3],
  ["Villapizzone - Cagnola", 45.4980, 9.1520, 16.9, 6, 3, 1, 3],
  ["Maggiore - Musocco - Certosa", 45.5069, 9.1147, 17.6, 8, 3, 1, 3],
  ["Cascina Merlata", 45.5204, 9.1026, 19.1, 10, 4, 1, 4],
  ["Quarto Oggiaro", 45.5160, 9.1380, 11.8, 8, 3, 1, 3],
  ["Bovisa", 45.5040, 9.1640, 17.2, 5, 2, 2, 3],
  ["Farini", 45.4950, 9.1770, 22.0, 6, 2, 2, 3],
  ["Dergano", 45.5050, 9.1800, 17.2, 4, 2, 2, 3],
  ["Affori", 45.5180, 9.1720, 14.3, 4, 4, 1, 4],
  ["Bovisasca", 45.5175, 9.1568, 14.2, 12, 3, 1, 4],
  ["Comasina", 45.5264, 9.1600, 14.3, 5, 3, 1, 3],
  ["Bruzzano", 45.5292, 9.1720, 14.3, 8, 4, 1, 4]
].map(function (r, i) {
  return { id: i + 1, name: r[0], lat: r[1], lon: r[2], rentSqm: r[3], accessMin: r[4],
           green: r[5], nightlife: r[6], quiet: r[7] };
});

// Luoghi predefiniti (coordinate approssimate). "hub" = raggiunto via treno/bus da una stazione.
var PLACES = {
  "Duomo": { lat: 45.4642, lon: 9.1900, egressMin: 2 },
  "Stazione Centrale": { lat: 45.4859, lon: 9.2040, egressMin: 3 },
  "Porta Garibaldi FS": { lat: 45.4846, lon: 9.1875, egressMin: 3 },
  "Cadorna FN": { lat: 45.4682, lon: 9.1755, egressMin: 3 },
  "Rogoredo FS (AV)": { lat: 45.4334, lon: 9.2389, egressMin: 3 },
  "Porta Nuova / Gae Aulenti": { lat: 45.4840, lon: 9.1900, egressMin: 4 },
  "Gioia 22 (Intesa Sanpaolo, via Melchiorre Gioia)": { lat: 45.4857, lon: 9.1950, egressMin: 4, old: true }, // nome di prima, per i profili già salvati
  "CityLife": { lat: 45.4780, lon: 9.1560, egressMin: 3 },
  "Politecnico Leonardo": { lat: 45.4780, lon: 9.2270, egressMin: 4, kind: "uni", addr: "piazza Leonardo da Vinci 32" },
  "Politecnico Bovisa": { lat: 45.5030, lon: 9.1560, egressMin: 6, kind: "uni", addr: "via La Masa 34, via Durando 10" },
  "Bocconi": { lat: 45.4500, lon: 9.1890, egressMin: 7, kind: "uni", addr: "via Sarfatti 25" },
  "Bicocca Università": { lat: 45.5140, lon: 9.2110, egressMin: 6, kind: "uni", addr: "piazza dell'Ateneo Nuovo 1" },
  "MIND / Rho Fiera": { lat: 45.5200, lon: 9.0870, egressMin: 6 },
  "Aeroporto Linate": { lat: 45.4490, lon: 9.2780, egressMin: 2 },
  "Aeroporto Malpensa": { hub: true, via: ["Cadorna FN", "Stazione Centrale"], extraMin: 52, extraCost: 13,
                          note: "Malpensa Express (~52 min, ~13 €; stima)" },
  "Aeroporto Bergamo Orio": { hub: true, via: ["Stazione Centrale"], extraMin: 55, extraCost: 10,
                              note: "bus da Centrale (~55 min, ~10 €; stima)" }
};

// Parametri di costo (modificabili dall'interfaccia). Tariffe ATM: stime da verificare su atm.it.
var DEFAULTS = {
  ticket: 2.20,          // € biglietto urbano singolo
  monthlyPass: 39,       // € abbonamento mensile urbano
  carPerKm: 0.30,        // € carburante + usura
  metroWait: 3,          // attesa media in banchina
  metroWalkKm: 1.6,      // distanza massima a piedi da/verso una stazione metro
  busAccess: 4,          // minuti a piedi alla fermata bus/tram
  busWait: 6,            // attesa media bus/tram
  busKmh: 13,            // velocità commerciale bus/tram a Milano (stima)
  busTransfer: 6,        // un cambio per i tragitti oltre 4 km
  bikeKmh: 15,
  walkKmh: 4.8,
  carKmh: 18,
  carParkMin: 8,
  detour: 1.3,           // fattore percorso reale / linea d'aria
  condoPerSqm: 1.8       // spese condominiali stimate €/m²/mese
};

if (typeof module !== "undefined") module.exports = { NIL_DATA: NIL_DATA, PLACES: PLACES, DEFAULTS: DEFAULTS };

// Atenei, aziende e ospedali di Milano: indirizzi dai siti ufficiali o dai registri (dicembre 2026), coordinate dei numeri civici
// del Comune (ds634, CC BY 4.0). Per UniCredit, Accenture e Luxottica il civico non c'è: punto stimato tra quelli vicini.
[["uni", "Statale (Festa del Perdono)", 45.46035, 9.19397, "via Festa del Perdono 7"], ["uni", "Statale (Città Studi)", 45.47678, 9.23143, "via Celoria 18"],
 ["uni", "Statale (via Conservatorio)", 45.46577, 9.20269, "via Conservatorio 7"], ["uni", "Cattolica", 45.46287, 9.17674, "largo Gemelli 1"],
 ["uni", "IULM", 45.44265, 9.16375, "via Carlo Bo 1"], ["uni", "Vita-Salute San Raffaele", 45.50691, 9.26761, "via Olgettina 58"],
 ["uni", "Accademia di Brera", 45.47193, 9.18777, "via Brera 28"], ["uni", "Conservatorio Verdi", 45.46498, 9.20322, "via Conservatorio 12"],
 ["uni", "NABA", 45.44555, 9.17447, "via Darwin 20"], ["uni", "IED", 45.46100, 9.21046, "via Bezzecca 5"], ["uni", "Istituto Marangoni", 45.46749, 9.19432, "via Verri 4"],
 ["uni", "ACME", 45.47922, 9.17272, "via Cagnola 17"], ["uni", "Raffles", 45.47844, 9.20443, "via Casati 16"], ["uni", "SAE Institute", 45.47324, 9.24453, "via Trentacoste 14"],
 ["job", "A2A", 45.46254, 9.19751, "corso di Porta Vittoria 4"], ["job", "Accenture", 45.48243, 9.18520, "via Bonnet 10"], ["job", "Allianz", 45.47759, 9.15732, "piazza Tre Torri 3"],
 ["job", "Amazon", 45.48062, 9.18949, "viale Monte Grappa 3"], ["job", "Banco BPM", 45.46680, 9.19348, "piazza Meda 4"], ["job", "Deloitte", 45.45663, 9.18868, "via Santa Sofia 28"],
 ["job", "Edison", 45.46747, 9.17885, "foro Buonaparte 31"], ["job", "EY", 45.46584, 9.18281, "via Meravigli 12"], ["job", "Fastweb", 45.44297, 9.20376, "piazza Olivetti 1"],
 ["job", "Generali", 45.47799, 9.15562, "piazza Tre Torri 1"], ["job", "Google", 45.48611, 9.18963, "via Confalonieri 4"], ["job", "Intesa Sanpaolo", 45.48542, 9.19698, "via Melchiorre Gioia 22"],
 ["job", "KPMG", 45.48428, 9.19522, "via Pirelli 38"], ["job", "Luxottica", 45.46795, 9.17775, "piazzale Cadorna 3"], ["job", "Microsoft", 45.48175, 9.18330, "viale Pasubio 21"],
 ["job", "PwC", 45.47880, 9.15669, "piazza Tre Torri 2"], ["job", "Sky", 45.43289, 9.24096, "via Monte Penice 7"], ["job", "Snam", 45.44128, 9.20389, "via Vezza d'Oglio 6"],
 ["job", "UniCredit", 45.48360, 9.19030, "piazza Gae Aulenti 3"],
 ["hosp", "Ospedale Niguarda", 45.50923, 9.18868, "piazza Ospedale Maggiore 3"], ["hosp", "Policlinico", 45.46038, 9.19591, "via Francesco Sforza 28"],
 ["hosp", "Ospedale San Raffaele", 45.50606, 9.26785, "via Olgettina 60"], ["hosp", "Ospedale San Paolo", 45.43347, 9.15802, "via di Rudinì 8"],
 ["hosp", "Ospedale San Carlo", 45.46917, 9.11406, "via Pio II 3"], ["hosp", "Ospedale Sacco", 45.51753, 9.12018, "via G.B. Grassi 74"]
].forEach(function (s) { PLACES[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });

// Categorie sportive (dati in src/sports.js, generati da tools/fetch_sports.py)
var SPORT_LABELS = {
  palestra: "Palestra / fitness", tennis: "Tennis", padel: "Padel", nuoto: "Nuoto / piscina",
  calcio: "Calcio / calcetto", basket_volley: "Basket / volley", atletica: "Atletica / corsa",
  combattimento: "Boxe / arti marziali / scherma"
};
var SPORT_COLORS = {
  palestra: "#5b3fd1", tennis: "#8a6d00", padel: "#0f8b8d", nuoto: "#1f6fd1",
  calcio: "#2e7d32", basket_volley: "#e65100", atletica: "#8d3b72", combattimento: "#4e342e"
};
if (typeof module !== "undefined") { module.exports.SPORT_LABELS = SPORT_LABELS; module.exports.SPORT_COLORS = SPORT_COLORS; }

// Comuni dell'hinterland (centro del comune, coordinate approssimate). Per i mezzi si aggiunge un'attesa più lunga.
var COMUNI = {
  "Sesto San Giovanni": { lat: 45.535, lon: 9.234, egressMin: 8, comune: true },
  "Cinisello Balsamo": { lat: 45.556, lon: 9.215, egressMin: 8, comune: true },
  "Cologno Monzese": { lat: 45.53, lon: 9.278, egressMin: 8, comune: true },
  "Monza": { lat: 45.5845, lon: 9.2744, egressMin: 8, comune: true },
  "Vimodrone": { lat: 45.515, lon: 9.286, egressMin: 8, comune: true },
  "Segrate": { lat: 45.492, lon: 9.295, egressMin: 8, comune: true },
  "Cernusco sul Naviglio": { lat: 45.525, lon: 9.332, egressMin: 8, comune: true },
  "Pioltello": { lat: 45.499, lon: 9.329, egressMin: 8, comune: true },
  "Peschiera Borromeo": { lat: 45.43, lon: 9.311, egressMin: 8, comune: true },
  "San Donato Milanese": { lat: 45.417, lon: 9.269, egressMin: 8, comune: true },
  "San Giuliano Milanese": { lat: 45.396, lon: 9.29, egressMin: 8, comune: true },
  "Opera": { lat: 45.377, lon: 9.212, egressMin: 8, comune: true },
  "Rozzano": { lat: 45.38, lon: 9.158, egressMin: 8, comune: true },
  "Basiglio (Milano 3)": { lat: 45.359, lon: 9.16, egressMin: 8, comune: true },
  "Assago": { lat: 45.408, lon: 9.129, egressMin: 8, comune: true },
  "Buccinasco": { lat: 45.418, lon: 9.112, egressMin: 8, comune: true },
  "Corsico": { lat: 45.432, lon: 9.111, egressMin: 8, comune: true },
  "Cesano Boscone": { lat: 45.443, lon: 9.095, egressMin: 8, comune: true },
  "Trezzano sul Naviglio": { lat: 45.421, lon: 9.067, egressMin: 8, comune: true },
  "Settimo Milanese": { lat: 45.478, lon: 9.057, egressMin: 8, comune: true },
  "Pero": { lat: 45.51, lon: 9.087, egressMin: 8, comune: true },
  "Rho": { lat: 45.528, lon: 9.04, egressMin: 8, comune: true },
  "Lainate": { lat: 45.573, lon: 9.027, egressMin: 8, comune: true },
  "Bollate": { lat: 45.546, lon: 9.117, egressMin: 8, comune: true },
  "Novate Milanese": { lat: 45.532, lon: 9.137, egressMin: 8, comune: true },
  "Cormano": { lat: 45.542, lon: 9.169, egressMin: 8, comune: true },
  "Bresso": { lat: 45.539, lon: 9.188, egressMin: 8, comune: true },
  "Paderno Dugnano": { lat: 45.569, lon: 9.166, egressMin: 8, comune: true },
  "Legnano": { lat: 45.595, lon: 8.915, egressMin: 8, comune: true },
  "Pavia": { lat: 45.1847, lon: 9.1582, egressMin: 8, comune: true },
  "Lodi": { lat: 45.314, lon: 9.503, egressMin: 8, comune: true }
};
Object.keys(COMUNI).forEach(function (k) { PLACES[k] = COMUNI[k]; });
if (typeof module !== "undefined") module.exports.COMUNI = COMUNI;
// Sicurezza percepita 1-5 (3 = media cittadina). STIMA: non esistono dati aperti sui reati per NIL.
// Costruita da cronaca e indagini sulla percezione (es. zone citate spesso: Centrale, Corvetto, Quarto Oggiaro, San Siro, via Padova).
var SAFETY_MI = { 1: 3, 2: 4, 3: 4, 4: 4, 5: 4, 6: 3, 7: 4, 8: 4, 9: 3, 10: 1, 11: 3, 12: 4, 13: 3, 14: 3, 15: 4, 16: 2, 17: 3, 18: 2,
  19: 3, 20: 3, 21: 4, 22: 3, 23: 3, 24: 4, 25: 4, 26: 4, 27: 4, 28: 3, 29: 2, 30: 3, 31: 2, 32: 2, 33: 2, 34: 3, 35: 3, 36: 4, 37: 3,
  38: 3, 39: 2, 40: 3, 41: 4, 42: 3, 43: 3, 44: 3, 45: 3, 46: 3, 47: 2, 48: 2, 49: 4, 50: 4, 51: 5, 52: 5, 53: 4, 54: 5, 55: 4, 56: 4,
  57: 2, 58: 3, 59: 3, 60: 4, 61: 3, 62: 4, 63: 4, 64: 4, 65: 4, 66: 4, 67: 3, 68: 4, 69: 3, 70: 3, 71: 4, 72: 2, 73: 3, 74: 3, 75: 3,
  76: 3, 77: 2, 78: 2, 79: 3 };
NIL_DATA.forEach(function (n) { n.safety = SAFETY_MI[n.id] || 3; });
