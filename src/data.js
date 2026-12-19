// Dati del prototipo. TUTTI i valori qui sono STIME, non dati ufficiali:
// - centroidi NIL: coordinate approssimate a mano (errore tipico 200-500 m)
// - affitto €/m²/mese: stima calibrata sulla media cittadina 2026 (~22-23 €/m², fonte idealista)
//   e sulle fasce OMI per zona (centro > semicentro > periferia); da sostituire con le quotazioni OMI reali
// - accesso: minuti a piedi dal centro del quartiere alla fermata metro/passante più vicina (stima)
// - verde / movida / quiete: punteggi 1-5 soggettivi (stima)
// Per sostituirli con dati reali vedi README.md, sezione "Sostituire le stime con dati reali".
var NIL_DATA = [
  // nome, lat, lon, affitto €/m², accesso min, verde, movida, quiete
  ["Duomo", 45.4640, 9.1905, 33, 3, 2, 4, 2],
  ["Brera", 45.4725, 9.1870, 32, 4, 2, 5, 2],
  ["Giardini Porta Venezia", 45.4745, 9.2010, 30, 4, 5, 3, 3],
  ["Guastalla", 45.4600, 9.2040, 30, 6, 3, 3, 3],
  ["Porta Vigentina - Porta Lodovica", 45.4515, 9.1960, 26, 6, 3, 3, 3],
  ["Ticinese", 45.4545, 9.1810, 27, 7, 3, 5, 2],
  ["Magenta - San Vittore", 45.4640, 9.1720, 30, 4, 2, 3, 3],
  ["Parco Sempione", 45.4730, 9.1760, 30, 5, 5, 3, 3],
  ["Garibaldi - Porta Nuova", 45.4820, 9.1890, 31, 4, 4, 4, 2],
  ["Stazione Centrale - Ponte Seveso", 45.4870, 9.2010, 23, 4, 1, 2, 1],
  ["Isola", 45.4890, 9.1880, 27, 5, 3, 5, 2],
  ["Maciachini - Maggiolina", 45.4980, 9.1950, 21, 6, 3, 2, 4],
  ["Greco - Segnano", 45.5100, 9.2130, 18, 8, 3, 1, 4],
  ["Niguarda - Ca' Granda", 45.5160, 9.1920, 17, 7, 4, 1, 4],
  ["Bicocca", 45.5150, 9.2100, 20, 5, 3, 2, 3],
  ["Viale Monza", 45.5000, 9.2230, 19, 4, 2, 2, 2],
  ["Adriano", 45.5170, 9.2400, 16, 14, 3, 1, 4],
  ["Padova - Turro - Crescenzago", 45.5050, 9.2350, 18, 6, 3, 2, 3],
  ["Loreto - Casoretto - NoLo", 45.4930, 9.2230, 21, 5, 2, 4, 2],
  ["Buenos Aires - Porta Venezia - Monforte", 45.4790, 9.2100, 27, 3, 2, 5, 2],
  ["Città Studi", 45.4780, 9.2300, 22, 5, 3, 3, 3],
  ["Lambrate - Ortica", 45.4830, 9.2450, 19, 7, 3, 3, 3],
  ["Cimiano - Rottole", 45.4980, 9.2490, 17, 6, 4, 1, 4],
  ["Parco Forlanini - Cavriano", 45.4680, 9.2560, 16, 12, 5, 1, 4],
  ["Corsica", 45.4620, 9.2400, 19, 9, 3, 2, 3],
  ["XXII Marzo", 45.4620, 9.2200, 25, 6, 3, 3, 3],
  ["Porta Romana", 45.4520, 9.2060, 26, 4, 2, 4, 3],
  ["Umbria - Molise - Calvairate", 45.4530, 9.2220, 21, 7, 2, 2, 3],
  ["Ortomercato", 45.4430, 9.2400, 16, 12, 1, 1, 3],
  ["Taliedo - Morsenchio - Forlanini", 45.4500, 9.2550, 16, 10, 3, 1, 4],
  ["Monlué - Ponte Lambro", 45.4400, 9.2650, 13, 15, 4, 1, 4],
  ["Rogoredo - Santa Giulia", 45.4370, 9.2380, 18, 7, 4, 1, 4],
  ["Lodi - Corvetto", 45.4410, 9.2200, 18, 4, 2, 2, 2],
  ["Scalo Romana", 45.4430, 9.2080, 22, 6, 2, 3, 3],
  ["Morivione", 45.4380, 9.2000, 18, 9, 3, 1, 4],
  ["Vigentino - Fatima", 45.4300, 9.2030, 16, 11, 3, 1, 4],
  ["Triulzo Superiore", 45.4290, 9.2470, 14, 14, 4, 1, 5],
  ["Chiaravalle", 45.4180, 9.2350, 12, 20, 5, 1, 5],
  ["Gratosoglio", 45.4130, 9.1730, 13, 8, 4, 1, 3],
  ["Stadera - Chiesa Rossa", 45.4330, 9.1800, 16, 6, 3, 1, 3],
  ["Tibaldi", 45.4430, 9.1820, 21, 7, 3, 2, 3],
  ["Navigli", 45.4500, 9.1720, 24, 6, 2, 5, 1],
  ["Porta Genova", 45.4560, 9.1680, 26, 4, 2, 5, 2],
  ["Barona", 45.4380, 9.1580, 15, 10, 4, 1, 4],
  ["Cantalupa", 45.4230, 9.1500, 13, 14, 4, 1, 4],
  ["Ronchetto sul Naviglio - Lodovico il Moro", 45.4400, 9.1400, 14, 11, 4, 1, 4],
  ["Giambellino", 45.4520, 9.1440, 16, 6, 3, 2, 3],
  ["Lorenteggio", 45.4560, 9.1300, 16, 5, 3, 1, 3],
  ["Bande Nere", 45.4620, 9.1420, 19, 4, 3, 2, 3],
  ["Washington", 45.4660, 9.1580, 24, 4, 2, 3, 3],
  ["Porta Magenta", 45.4660, 9.1650, 27, 4, 2, 3, 3],
  ["Pagano", 45.4700, 9.1600, 27, 3, 2, 3, 3],
  ["De Angeli - Monte Rosa", 45.4710, 9.1480, 21, 4, 3, 2, 4],
  ["Tre Torri (CityLife)", 45.4780, 9.1550, 30, 4, 5, 2, 4],
  ["Portello", 45.4860, 9.1500, 23, 6, 4, 2, 3],
  ["Selinunte", 45.4715, 9.1330, 15, 6, 3, 1, 3],
  ["San Siro - Ippodromi", 45.4800, 9.1210, 18, 7, 5, 1, 4],
  ["Bisceglie", 45.4560, 9.1130, 15, 5, 3, 1, 4],
  ["Quarto Cagnino", 45.4720, 9.1030, 15, 10, 4, 1, 4],
  ["Forze Armate", 45.4630, 9.1000, 15, 10, 3, 1, 4],
  ["Baggio", 45.4610, 9.0870, 14, 12, 4, 1, 4],
  ["Quinto Romano", 45.4800, 9.0820, 13, 14, 4, 1, 5],
  ["QT8", 45.4880, 9.1350, 18, 4, 5, 1, 4],
  ["Gallaratese - Lampugnano", 45.4970, 9.1180, 16, 5, 4, 1, 4],
  ["Trenno", 45.4920, 9.1020, 14, 12, 5, 1, 5],
  ["Figino", 45.4940, 9.0800, 12, 18, 5, 1, 5],
  ["Sarpi (Chinatown)", 45.4800, 9.1770, 26, 6, 2, 4, 2],
  ["Ghisolfa", 45.4900, 9.1630, 21, 7, 2, 2, 3],
  ["Villapizzone - Cagnola", 45.4980, 9.1520, 17, 6, 3, 1, 3],
  ["Maggiore - Musocco - Certosa", 45.5050, 9.1450, 16, 8, 3, 1, 3],
  ["Cascina Merlata", 45.5150, 9.1080, 19, 10, 4, 1, 4],
  ["Quarto Oggiaro", 45.5160, 9.1380, 13, 8, 3, 1, 3],
  ["Bovisa", 45.5040, 9.1640, 19, 5, 2, 2, 3],
  ["Farini", 45.4950, 9.1770, 22, 6, 2, 2, 3],
  ["Dergano", 45.5050, 9.1800, 19, 4, 2, 2, 3],
  ["Affori", 45.5180, 9.1720, 16, 4, 4, 1, 4],
  ["Bovisasca", 45.5240, 9.1530, 13, 12, 3, 1, 4],
  ["Comasina", 45.5290, 9.1640, 13, 5, 3, 1, 3],
  ["Bruzzano", 45.5300, 9.1820, 14, 8, 4, 1, 4]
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
  "Gioia 22 (Intesa Sanpaolo, via Melchiorre Gioia)": { lat: 45.4857, lon: 9.1950, egressMin: 4 },
  "CityLife": { lat: 45.4780, lon: 9.1560, egressMin: 3 },
  "Politecnico Leonardo": { lat: 45.4780, lon: 9.2270, egressMin: 4 },
  "Politecnico Bovisa": { lat: 45.5030, lon: 9.1560, egressMin: 6 },
  "Bocconi": { lat: 45.4500, lon: 9.1890, egressMin: 7 },
  "Bicocca Università": { lat: 45.5140, lon: 9.2110, egressMin: 6 },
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
