// Configurazione delle città. Ogni città ha quartieri, luoghi, comuni vicini, centri sportivi,
// rete di metro/treni, parametri (tariffe), confini della mappa.

var PLACES_BCN = {
  "Plaça de Catalunya": { lat: 41.3870, lon: 2.1701, egressMin: 2 },
  "Passeig de Gràcia": { lat: 41.3917, lon: 2.1649, egressMin: 2 },
  "Sagrada Família": { lat: 41.4036, lon: 2.1744, egressMin: 2 },
  "Sants Estació": { lat: 41.3793, lon: 2.1404, egressMin: 3 },
  "Estació de França": { lat: 41.3843, lon: 2.1838, egressMin: 3 },
  "Torre Glòries": { lat: 41.4034, lon: 2.1897, egressMin: 3 },
  "22@ Poblenou": { lat: 41.4036, lon: 2.1946, egressMin: 4 },
  "Diagonal Mar": { lat: 41.4100, lon: 2.2160, egressMin: 4 },
  "Barceloneta": { lat: 41.3807, lon: 2.1894, egressMin: 3 },
  "Torre Mapfre (Vila Olímpica)": { lat: 41.3878, lon: 2.1962, egressMin: 4 },
  "Zona Universitària": { lat: 41.3846, lon: 2.1135, egressMin: 4, kind: "uni", addr: "Diagonal, Les Corts" },
  "Universitat Pompeu Fabra (Ciutadella)": { lat: 41.3907, lon: 2.1910, egressMin: 4, kind: "uni", addr: "Carrer de Ramon Trias Fargas 25" },
  "Hospital Clínic": { lat: 41.3895, lon: 2.1520, egressMin: 3, kind: "hosp", addr: "Carrer de Villarroel 170" },
  "Camp Nou": { lat: 41.3809, lon: 2.1228, egressMin: 5 },
  "Fira Gran Via": { lat: 41.3546, lon: 2.1281, egressMin: 4 },
  "Aeroporto El Prat T1": { lat: 41.2889, lon: 2.0731, egressMin: 4 },
  "Aeroporto El Prat T2": { lat: 41.3036, lon: 2.0726, egressMin: 4 }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi da siti ufficiali; coordinate da dati comunali; Londra da fermate, codici postali e Wikipedia, circa 100 m)
[["uni", "Universitat de Barcelona (edifici històric)", 41.38655, 2.164, "Gran Via de les Corts Catalanes 585"],
 ["uni", "UPC Campus Nord", 41.38932, 2.11623, "Carrer de Jordi Girona 31"],
 ["uni", "UPF Poblenou", 41.40368, 2.19353, "Carrer de Roc Boronat 138"],
 ["uni", "ESADE", 41.39372, 2.11448, "Avinguda de Pedralbes 60"],
 ["uni", "IESE", 41.39347, 2.10757, "Avinguda de Pearson 21"],
 ["uni", "UIC Barcelona", 41.40601, 2.12323, "Carrer de la Immaculada 22"],
 ["uni", "Elisava", 41.37847, 2.17605, "La Rambla 30"],
 ["uni", "IED Barcelona", 41.40539, 2.15496, "Carrer de Biada 11"],
 ["uni", "UOC", 41.40649, 2.19445, "Rambla del Poblenou 156"],
 ["job", "CaixaBank", 41.38767, 2.12655, "Avinguda Diagonal 621"],
 ["job", "Desigual", 41.36924, 2.18887, "Passeig del Mare Nostrum 15"],
 ["job", "Ajuntament de Barcelona", 41.38251, 2.17716, "Plaça de Sant Jaume 1"],
 ["job", "Barcelona Supercomputing Center", 41.38991, 2.11537, "Plaça d'Eusebi Güell 1"],
 ["hosp", "Hospital Vall d'Hebron", 41.42801, 2.14344, "Passeig de la Vall d'Hebron 119"],
 ["hosp", "Hospital de Sant Pau", 41.41506, 2.1758, "Carrer de Sant Quintí 89"],
 ["hosp", "Hospital del Mar", 41.38339, 2.19467, "Passeig Marítim 25"]
].forEach(function (s) { PLACES_BCN[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_BCN = {};
[["L'Hospitalet de Llobregat", 41.3597, 2.0997], ["Badalona", 41.4500, 2.2474], ["Sant Adrià de Besòs", 41.4306, 2.2185],
 ["Santa Coloma de Gramenet", 41.4516, 2.2081], ["Esplugues de Llobregat", 41.3770, 2.0880], ["Cornellà de Llobregat", 41.3550, 2.0700],
 ["Sant Joan Despí", 41.3680, 2.0570], ["Sant Just Desvern", 41.3830, 2.0750], ["El Prat de Llobregat", 41.3260, 2.0950],
 ["Sant Cugat del Vallès", 41.4720, 2.0860], ["Montcada i Reixac", 41.4830, 2.1880], ["Molins de Rei", 41.4140, 2.0160],
 ["Viladecans", 41.3160, 2.0140], ["Castelldefels", 41.2800, 1.9770], ["Sabadell", 41.5433, 2.1094], ["Terrassa", 41.5610, 2.0080],
 ["Mataró", 41.5381, 2.4447], ["Sitges", 41.2370, 1.8059]
].forEach(function (c) { COMUNI_BCN[c[0]] = { lat: c[1], lon: c[2], egressMin: 8, comune: true }; });
Object.keys(COMUNI_BCN).forEach(function (k) { PLACES_BCN[k] = COMUNI_BCN[k]; });

if (typeof MAP3D !== "undefined") NIL_DATA.forEach(function (n) { n.poly = MAP3D.milano.cells[n.id]; }); // confini ufficiali dei quartieri

var CITIES = {
  milano: {
    key: "milano", name: "Milano", currency: "€", defaultBudget: 1500, lang: "it",
    nils: NIL_DATA, places: PLACES, comuni: COMUNI, sports: SPORTS,
    metro: { stations: METRO_STATIONS, min: METRO_MIN, paths: METRO_PATHS },
    params: { refSqm: 65, sizeExp: 0.25 }, defaultPlace: "Duomo", stationWord: "metro", metroToggle: "Mostra le linee della metro",
    bounds: { latMin: 45.400, latMax: 45.542, lonMin: 9.060, lonMax: 9.290 },
    areaWord: "quartieri (NIL)",
    notes: {
      rent: "quotazioni OMI dell'Agenzia delle Entrate, 2° semestre 2025 (canoni di locazione, abitazioni civili), nostra elaborazione dalle 43 zone OMI ai quartieri. L'OMI misura i contratti e sta sotto gli annunci, soprattutto in periferia: i valori sono portati al livello degli annunci con due coefficienti (stima, errore medio per zona circa 5%). Quartieri della stessa zona OMI hanno lo stesso affitto. Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
      areas: "79 NIL residenziali con i confini ufficiali del Comune di Milano (PGT 2030, semplificati).",
      metro: "rete ATM M1-M5 (130 stazioni) e treni di Trenord, Passante compreso (linee S e regionali). Tempi medi dagli orari ufficiali (Comune di Milano e Regione Lombardia, dicembre 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
      bus: "orari ufficiali (Comune di Milano e Regione Lombardia, dicembre 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
      fares: "biglietto 2,20 €, mensile 39 € (verificare su atm.it). Malpensa Express e bus Orio sono stime.",
      safety: "stima (1-5): non esistono dati aperti sui reati per quartiere a Milano; costruita da cronaca e indagini sulla percezione.",
      sports: "open data del Comune di Milano (impianti censiti e impianti comunali in concessione). Mancano molte palestre e circoli privati, soprattutto di padel."
    }
  },
  barcellona: {
    key: "barcellona", name: "Barcellona", currency: "€", defaultBudget: 1500, lang: "ca",
    nils: BCN_DATA.barris.map(function (b) {
      return { id: b.id, name: b.name, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 6, green: 3, nightlife: 3, quiet: 3 };
    }),
    places: PLACES_BCN, comuni: COMUNI_BCN, sports: BCN_DATA.sports,
    metro: { stations: BCN_METRO.stations, min: BCN_METRO.min, paths: BCN_METRO.paths, colors: BCN_METRO.colors },
    params: { ticket: 1.26, monthlyPass: 21.35, busKmh: 12, refSqm: 60, sizeExp: 0.25 }, defaultPlace: "Plaça de Catalunya", stationWord: "stazione", metroToggle: "Mostra le linee di metro e treni",
    bounds: { latMin: 41.314, latMax: 41.471, lonMin: 2.064, lonMax: 2.232 },
    areaWord: "barris",
    notes: {
      rent: "affitto medio dei contratti registrati per barri (Incasòl, 2025 e 2026, dal Portal de Dades del Comune) diviso per la superficie media delle case del barri (Catasto 2026). I contratti stanno sotto gli annunci: tutti i valori sono alzati della stessa quota, circa il 29% (stima). Dove i contratti sono pochi il valore è meno sicuro. Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
      areas: "73 barris con i confini ufficiali (Open Data BCN).",
      metro: "metro L1-L5, L9, L10, L11, FGC (L6, L7, L8, L12) e linee Rodalies R1, R2, R4. Tempi medi dagli orari ufficiali (TMB, FGC, Renfe, TRAM e AMB, aprile e giugno 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
      bus: "orari ufficiali (TMB, FGC, Renfe, TRAM e AMB, aprile e giugno 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
      fares: "T-casual circa 1,26 € a viaggio e T-usual 21,35 € al mese, con lo sconto del 50% (verificare su tmb.cat).",
      safety: "stima (1-5): l'Enquesta de Victimització del Comune arriva solo ai 10 distretti (Ciutat Vella ha il tasso più alto); rivista per alcuni barris.",
      sports: "centri sportivi da Open Data BCN (equipaggiamenti sportivi) più i circoli di padel di OpenStreetMap (© OpenStreetMap contributors, ODbL)."
    }
  }
};
// Punteggi verde / vita serale / quiete per i barris: stime grossolane per distretto (1-5).
(function () {
  var byDistrict = {
    "Ciutat Vella": [2, 5, 1], "Eixample": [2, 4, 2], "Sants-Montjuïc": [4, 3, 3], "Les Corts": [3, 2, 4],
    "Sarrià-Sant Gervasi": [4, 3, 4], "Gràcia": [3, 5, 2], "Horta-Guinardó": [4, 2, 4], "Nou Barris": [3, 1, 3],
    "Sant Andreu": [3, 2, 4], "Sant Martí": [4, 3, 3]
  };
  // Sicurezza 1-5: STIMA. Base per distretto dall'Enquesta de Victimització 2024 (Ciutat Vella ha il tasso più alto,
  // Les Corts e Sarrià-Sant Gervasi tra i più bassi), corretta per alcuni barris citati spesso.
  var safeDistrict = { "Ciutat Vella": 2, "Les Corts": 4, "Sarrià-Sant Gervasi": 4 };
  var safeBarri = { 1: 1, 3: 2, 12: 2, 21: 5, 24: 5, 25: 4, 26: 4, 53: 2, 54: 2, 55: 2, 57: 2, 58: 2, 70: 2, 73: 3, 67: 4, 69: 4 };
  CITIES.barcellona.nils.forEach(function (n, i) {
    var b = BCN_DATA.barris[i], s = byDistrict[b.district] || [3, 3, 3];
    n.green = s[0]; n.nightlife = s[1]; n.quiet = s[2];
    n.safety = safeBarri[b.id] || safeDistrict[b.district] || 3;
  });
})();

// ---------------- New York ----------------
var PLACES_NYC = {
  "Times Square": { lat: 40.7580, lon: -73.9855, egressMin: 3 },
  "Grand Central": { lat: 40.7527, lon: -73.9772, egressMin: 3 },
  "Penn Station": { lat: 40.7506, lon: -73.9935, egressMin: 3 },
  "Rockefeller Center": { lat: 40.7587, lon: -73.9787, egressMin: 4 },
  "Hudson Yards": { lat: 40.7538, lon: -74.0020, egressMin: 4 },
  "Flatiron / Union Square": { lat: 40.7395, lon: -73.9897, egressMin: 4 },
  "Wall Street / FiDi": { lat: 40.7069, lon: -74.0113, egressMin: 3 },
  "World Trade Center": { lat: 40.7127, lon: -74.0134, egressMin: 3 },
  "Columbus Circle / Central Park": { lat: 40.7681, lon: -73.9819, egressMin: 3 },
  "Columbia University": { lat: 40.8075, lon: -73.9626, egressMin: 4, kind: "uni", addr: "116th St & Broadway" },
  "NYU (Washington Square)": { lat: 40.7295, lon: -73.9965, egressMin: 4, kind: "uni", addr: "Washington Square" },
  "Downtown Brooklyn": { lat: 40.6928, lon: -73.9903, egressMin: 4 },
  "Williamsburg (Bedford Av)": { lat: 40.7172, lon: -73.9566, egressMin: 3 },
  "Long Island City (Court Sq)": { lat: 40.7471, lon: -73.9456, egressMin: 3 },
  "Jamaica Station (AirTrain)": { lat: 40.6995, lon: -73.8079, egressMin: 3 },
  "Jackson Heights-Roosevelt Av": { lat: 40.7466, lon: -73.8913, egressMin: 3 },
  "Aeroporto JFK": { hub: true, via: ["Jamaica Station (AirTrain)"], extraMin: 15, extraCost: 8.75, note: "AirTrain JFK (~15 min, ~$8,75; stima)" },
  "Aeroporto LaGuardia": { hub: true, via: ["Jackson Heights-Roosevelt Av"], extraMin: 20, extraCost: 0, note: "bus Q70 LaGuardia Link (~20 min, gratis; stima)" },
  "Aeroporto Newark (EWR)": { hub: true, via: ["Penn Station"], extraMin: 35, extraCost: 16, note: "NJ Transit + AirTrain Newark (~35 min, ~$16; stima)" }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi da siti ufficiali; coordinate da dati comunali; Londra da fermate, codici postali e Wikipedia, circa 100 m)
[["uni", "The New School", 40.73559, -73.997, "66 W 12th St"],
 ["uni", "Fordham (Lincoln Center)", 40.77062, -73.98549, "113 W 60th St"],
 ["uni", "City College (CUNY)", 40.81942, -73.95017, "160 Convent Ave"],
 ["uni", "Hunter College", 40.76875, -73.96518, "695 Park Ave"],
 ["uni", "Baruch College", 40.74043, -73.98391, "55 Lexington Ave"],
 ["uni", "Pace University", 40.71168, -74.00543, "1 Pace Plaza"],
 ["uni", "Cooper Union", 40.72808, -73.99146, "30 Cooper Square"],
 ["uni", "FIT", 40.74722, -73.99487, "227 W 27th St"],
 ["uni", "Pratt Institute", 40.69191, -73.96396, "200 Willoughby Ave, Brooklyn"],
 ["job", "JPMorgan Chase", 40.75577, -73.9754, "270 Park Ave"],
 ["job", "Goldman Sachs", 40.71426, -74.01424, "200 West St"],
 ["job", "Morgan Stanley", 40.76022, -73.98534, "1585 Broadway"],
 ["job", "Citigroup", 40.72061, -74.01072, "388 Greenwich St"],
 ["job", "Google", 40.74084, -74.00197, "111 8th Ave"],
 ["job", "Meta", 40.73085, -73.9914, "770 Broadway"],
 ["job", "Amazon", 40.75127, -73.98272, "424 5th Ave"],
 ["job", "Pfizer", 40.75536, -74.00006, "66 Hudson Blvd E"],
 ["job", "Verizon", 40.75458, -73.98458, "1095 6th Ave"],
 ["job", "BlackRock", 40.75431, -73.99966, "50 Hudson Yards"],
 ["job", "American Express", 40.71392, -74.0147, "200 Vesey St"],
 ["hosp", "NYU Langone", 40.74231, -73.9743, "550 1st Ave"],
 ["hosp", "Bellevue Hospital", 40.73955, -73.97633, "462 1st Ave"],
 ["hosp", "Mount Sinai", 40.79032, -73.9521, "1468 Madison Ave"],
 ["hosp", "NewYork-Presbyterian / Weill Cornell", 40.76435, -73.95451, "525 E 68th St"],
 ["hosp", "Memorial Sloan Kettering", 40.76405, -73.95603, "1275 York Ave"]
].forEach(function (s) { PLACES_NYC[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_NYC = {};
// Il quarto numero è il biglietto in più, a tratta, di PATH, bus del New Jersey, Metro-North o LIRR (stima 2026; per i treni, abbonamento mensile diviso per i viaggi)
[["Jersey City", 40.7178, -74.0431, 3.25], ["Hoboken", 40.7440, -74.0324, 3.25], ["Newark", 40.7357, -74.1724, 3.25], ["Fort Lee", 40.8509, -73.9701, 5],
 ["Weehawken", 40.7696, -74.0204, 4], ["Yonkers", 40.9312, -73.8988, 6], ["New Rochelle", 40.9115, -73.7824, 6.5], ["White Plains", 41.0340, -73.7629, 7.5],
 ["Stamford", 41.0534, -73.5387, 9], ["Hempstead", 40.7062, -73.6187, 7], ["Great Neck", 40.8007, -73.7285, 6.5], ["Bayonne", 40.6687, -74.1143, 5.5]
].forEach(function (c) { COMUNI_NYC[c[0]] = { lat: c[1], lon: c[2], egressMin: 10, comune: true, fare: c[3] }; });
Object.keys(COMUNI_NYC).forEach(function (k) { PLACES_NYC[k] = COMUNI_NYC[k]; });
(function () {
  // matrice dei minuti tra stazioni: base64 di byte (255 = non raggiungibile)
  var m = NYC_DATA.metro, n = m.stations.length, raw;
  if (typeof atob === "function") { var b = atob(m.minB64); raw = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); }
  else raw = Uint8Array.from(Buffer.from(m.minB64, "base64"));
  m.min = [];
  for (var r = 0; r < n; r++) { var row = new Array(n); for (var c = 0; c < n; c++) { var v = raw[r * n + c]; row[c] = v === 255 ? 999 : v; } m.min.push(row); }
})();
var NYC_STYLE = { // verde, vita serale, quiete per borough (1-5, stima)
  "Manhattan": [2, 5, 1], "Brooklyn": [3, 4, 3], "Queens": [3, 2, 4], "Bronx": [3, 2, 3], "Staten Island": [4, 1, 5]
};
CITIES.newyork = {
  key: "newyork", name: "New York", currency: "$", defaultBudget: 3500,
  nils: NYC_DATA.nils.map(function (b, i) {
    var s = NYC_STYLE[b.boro] || [3, 3, 3], nm = b.name;
    var green = /Upper (East|West) Side|Park Slope|Prospect|Forest Hills|Riverdale|Battery Park/.test(nm) ? 4 : s[0];
    var night = /Williamsburg|Bushwick|East Village|Lower East Side|West Village|Greenwich|Chelsea|Astoria/.test(nm) ? 5 : s[1];
    return { id: i + 1, name: nm, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 6,
             green: green, nightlife: night, quiet: night >= 5 ? Math.min(s[2], 2) : s[2], safety: b.safety };
  }),
  places: PLACES_NYC, comuni: COMUNI_NYC, sports: NYC_DATA.sports,
  metro: { stations: NYC_DATA.metro.stations, min: NYC_DATA.metro.min, paths: NYC_DATA.metro.paths, colors: NYC_DATA.metro.colors },
  params: { ticket: 3.0, monthlyPass: 136, refSqm: 65, sizeExp: 0.25, busKmh: 12, condoPerSqm: 2.5, carPerKm: 0.45, metroWait: 4,
            // Hudson, baia e Narrows: a piedi e in bici serve un traghetto (a nord c'è il ponte Washington), in auto un tunnel o un ponte a pedaggio
            ferry: { min: 35, car: { min: 10, eur: 8 }, line: [[40.845, -73.957], [40.80, -73.985], [40.77, -74.008], [40.74, -74.019], [40.71, -74.025], [40.69, -74.030], [40.66, -74.045], [40.635, -74.055], [40.605, -74.045], [40.57, -74.030], [40.48, -74.000]] } },
  defaultPlace: "Times Square", stationWord: "subway", metroToggle: "Mostra le linee della subway",
  bounds: { latMin: 40.49, latMax: 40.92, lonMin: -74.26, lonMax: -73.70 },
  areaWord: "quartieri (NTA)", areas: NYC_AREAS,
  notes: {
    rent: "affitto tipico Zillow (ZORI, " + NYC_DATA.zoriMonth.slice(0, 7) + ") del codice postale in cui cade il centro del quartiere, diviso per 65 m² (alloggio tipico stimato). Dove Zillow non ha dati: mediana del borough. In dollari. Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
    areas: "197 quartieri residenziali (Neighborhood Tabulation Areas 2020, NYC Open Data) con i confini ufficiali, raggruppati nelle 59 Community District Tabulation Areas ufficiali. Un'area vale quanto la sua zona migliore nel budget.",
    metro: "subway (485 stazioni, linee express e Staten Island Railway comprese). Il traghetto di Staten Island è incluso. PATH, NJ Transit, LIRR e Metro-North contano solo verso i comuni fuori città, con un biglietto in più stimato. Tempi medi dagli orari ufficiali (MTA, ottobre e novembre 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
    bus: "orari ufficiali (MTA, ottobre e novembre 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi. Esclusi i bus express, che hanno un biglietto più caro.",
    fares: "corsa $3,00 (dal 2026), abbonamento 30 giorni circa $136 (verificare su mta.info). AirTrain JFK e treni per Newark sono stime.",
    sports: "impianti all'aperto dei parchi cittadini (NYC Parks: tennis, basket/volley, calcio, atletica). Palestre, piscine e padel privati non inclusi.",
    safety: "dati veri: crimini violenti denunciati alla NYPD nell'anno in corso (aggressioni gravi, rapine, violenze sessuali, omicidi) per abitante del codice postale, divisi in 5 fasce. Nei codici postali con pochi residenti (es. Midtown, Long Island City) il voto risulta più basso del reale."
  }
};
// ---------------- Parigi ----------------
var PLACES_PAR = {
  "Châtelet-Les Halles": { lat: 48.8620, lon: 2.3470, egressMin: 4 },
  "Opéra": { lat: 48.8710, lon: 2.3316, egressMin: 3 },
  "Champs-Élysées": { lat: 48.8698, lon: 2.3076, egressMin: 3 },
  "La Défense": { lat: 48.8920, lon: 2.2380, egressMin: 4 },
  "Gare du Nord": { lat: 48.8809, lon: 2.3553, egressMin: 3 },
  "Gare de l'Est": { lat: 48.8768, lon: 2.3592, egressMin: 3 },
  "Gare de Lyon": { lat: 48.8443, lon: 2.3740, egressMin: 3 },
  "Gare Montparnasse": { lat: 48.8414, lon: 2.3207, egressMin: 3 },
  "Gare Saint-Lazare": { lat: 48.8763, lon: 2.3253, egressMin: 3 },
  "République": { lat: 48.8675, lon: 2.3637, egressMin: 3 },
  "Bastille": { lat: 48.8530, lon: 2.3691, egressMin: 3 },
  "Sorbonne (Quartier Latin)": { lat: 48.8487, lon: 2.3431, egressMin: 4, kind: "uni", addr: "rue de la Sorbonne" },
  "Sciences Po (Saint-Germain)": { lat: 48.8541, lon: 2.3283, egressMin: 4, kind: "uni", addr: "27 rue Saint-Guillaume" },
  "Station F": { lat: 48.8341, lon: 2.3707, egressMin: 4 },
  "Montmartre (Abbesses)": { lat: 48.8844, lon: 2.3387, egressMin: 4 },
  "Bercy": { lat: 48.8382, lon: 2.3828, egressMin: 3 },
  "Tour Eiffel": { lat: 48.8584, lon: 2.2945, egressMin: 5 },
  "Hôpital Pitié-Salpêtrière": { lat: 48.8389, lon: 2.3644, egressMin: 4, kind: "hosp", addr: "47 boulevard de l'Hôpital" },
  "Cité Universitaire": { lat: 48.8200, lon: 2.3380, egressMin: 4, kind: "uni", addr: "boulevard Jourdan" },
  "Stade de France (Saint-Denis)": { lat: 48.9245, lon: 2.3601, egressMin: 5 },
  "Aeroporto Charles de Gaulle": { hub: true, via: ["Gare du Nord"], extraMin: 35, extraCost: 14, note: "RER B Charles de Gaulle (~35 min, ~14 €; stima)" },
  "Aeroporto Orly": { hub: true, via: ["Châtelet-Les Halles"], extraMin: 25, extraCost: 14, note: "metro 14 Orly (~25 min, ~14 €; stima)" }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi da siti ufficiali; coordinate da dati comunali; Londra da fermate, codici postali e Wikipedia, circa 100 m)
[["uni", "Sorbonne Université (Jussieu)", 48.84635, 2.35504, "4 place Jussieu"],
 ["uni", "Panthéon-Sorbonne", 48.84681, 2.34489, "12 place du Panthéon"],
 ["uni", "Université Paris Cité (Saints-Pères)", 48.85554, 2.33129, "45 rue des Saints-Pères"],
 ["uni", "ENS (rue d'Ulm)", 48.84229, 2.34429, "45 rue d'Ulm"],
 ["uni", "Paris-Dauphine", 48.8724, 2.27532, "1 place du Maréchal-de-Lattre-de-Tassigny"],
 ["uni", "ESCP", 48.8643, 2.38042, "79 avenue de la République"],
 ["uni", "Arts et Métiers", 48.83377, 2.35756, "151 boulevard de l'Hôpital"],
 ["uni", "Sorbonne Nouvelle", 48.84524, 2.39698, "8 avenue de Saint-Mandé"],
 ["job", "BNP Paribas", 48.87178, 2.33785, "16 boulevard des Italiens"],
 ["job", "LVMH", 48.86627, 2.30533, "22 avenue Montaigne"],
 ["job", "AXA", 48.8713, 2.31363, "25 avenue Matignon"],
 ["job", "Google France", 48.87695, 2.32998, "8 rue de Londres"],
 ["job", "Kering", 48.84932, 2.32204, "40 rue de Sèvres"],
 ["job", "Danone", 48.87257, 2.33493, "17 boulevard Haussmann"],
 ["job", "Publicis", 48.87279, 2.297, "133 avenue des Champs-Élysées"],
 ["job", "Hermès", 48.86888, 2.32172, "24 rue du Faubourg Saint-Honoré"],
 ["hosp", "Hôpital Georges-Pompidou", 48.83964, 2.27376, "20 rue Leblanc"],
 ["hosp", "Hôpital Necker", 48.84635, 2.31543, "149 rue de Sèvres"],
 ["hosp", "Hôpital Saint-Louis", 48.87291, 2.36979, "1 avenue Claude-Vellefaux"],
 ["hosp", "Hôpital Bichat", 48.89912, 2.33092, "46 rue Henri-Huchard"],
 ["hosp", "Hôpital Cochin", 48.83734, 2.33884, "27 rue du Faubourg Saint-Jacques"]
].forEach(function (s) { PLACES_PAR[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_PAR = {};
[["Boulogne-Billancourt", 48.8352, 2.2410], ["Neuilly-sur-Seine", 48.8846, 2.2697], ["Levallois-Perret", 48.8950, 2.2875], ["Issy-les-Moulineaux", 48.8245, 2.2700],
 ["Courbevoie", 48.8974, 2.2530], ["Nanterre", 48.8924, 2.2069], ["Clichy", 48.9045, 2.3060], ["Saint-Ouen", 48.9119, 2.3339], ["Saint-Denis", 48.9362, 2.3574],
 ["Pantin", 48.8944, 2.4093], ["Montreuil", 48.8638, 2.4485], ["Vincennes", 48.8475, 2.4390], ["Ivry-sur-Seine", 48.8157, 2.3849], ["Montrouge", 48.8163, 2.3163],
 ["Versailles", 48.8049, 2.1204]
].forEach(function (c) { COMUNI_PAR[c[0]] = { lat: c[1], lon: c[2], egressMin: 10, comune: true }; });
Object.keys(COMUNI_PAR).forEach(function (k) { PLACES_PAR[k] = COMUNI_PAR[k]; });
(function () { // matrice dei minuti tra stazioni: base64 di byte (255 = non raggiungibile)
  var m = PARIS_DATA.metro, n = m.stations.length, raw;
  if (typeof atob === "function") { var b = atob(m.minB64); raw = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); }
  else raw = Uint8Array.from(Buffer.from(m.minB64, "base64"));
  m.min = [];
  for (var r = 0; r < n; r++) { var row = new Array(n); for (var c = 0; c < n; c++) { var v = raw[r * n + c]; row[c] = v === 255 ? 999 : v; } m.min.push(row); }
})();
CITIES.parigi = {
  key: "parigi", name: "Parigi", currency: "€", defaultBudget: 1500,
  nils: PARIS_DATA.nils.map(function (b) {
    return { id: b.id, name: b.name, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 5,
             green: b.green, nightlife: b.nightlife, quiet: b.quiet, safety: b.safety };
  }),
  places: PLACES_PAR, comuni: COMUNI_PAR, sports: PARIS_DATA.sports,
  metro: { stations: PARIS_DATA.metro.stations, min: PARIS_DATA.metro.min, paths: PARIS_DATA.metro.paths, colors: PARIS_DATA.metro.colors },
  params: { ticket: 2.55, monthlyPass: 90.8, refSqm: 52, sizeExp: 0.15, busKmh: 11, condoPerSqm: 2.5 },
  defaultPlace: "Châtelet-Les Halles", stationWord: "stazione", metroToggle: "Mostra le linee di metro e RER",
  bounds: { latMin: 48.79, latMax: 48.935, lonMin: 2.20, lonMax: 2.50 },
  areaWord: "quartieri",
  notes: {
    rent: "affitti degli annunci 2025 per arrondissement, case non arredate (Carte des loyers del ministero: Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin), variati dentro l'arrondissement con il loyer de référence 2025 della Ville de Paris per quartiere. Le case arredate costano di più. Spese contate a parte (2,5 €/m²). Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
    areas: "80 quartieri amministrativi con i confini ufficiali (opendata.paris.fr).",
    metro: "metro 1-14 (con 3bis e 7bis) e RER A-E nella prima cintura. Tempi medi dagli orari ufficiali (Île-de-France Mobilités, giugno 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
    bus: "orari ufficiali (Île-de-France Mobilités, giugno 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
    fares: "biglietto metro-treno-RER 2,55 €, Navigo mensile 90,80 € (tariffe 2026, iledefrance-mobilites.fr). Biglietto per gli aeroporti 14 €.",
    safety: "stima (1-5) per arrondissement, rivista per alcuni quartieri (Goutte-d'Or, La Chapelle, Les Halles…): non esistono dati aperti sui reati per quartiere a Parigi.",
    sports: "censimento nazionale degli impianti sportivi Data ES (Ministero dello Sport), dipartimento 75: comprende anche palestre e circoli privati."
  }
};

// ---------------- Londra ----------------
var PLACES_LON = {
  "Charing Cross / Trafalgar Square": { lat: 51.5080, lon: -0.1247, egressMin: 3 },
  "Oxford Circus": { lat: 51.5152, lon: -0.1419, egressMin: 3 },
  "Bank / City of London": { lat: 51.5133, lon: -0.0890, egressMin: 3 },
  "Canary Wharf": { lat: 51.5054, lon: -0.0235, egressMin: 4 },
  "King's Cross St Pancras": { lat: 51.5308, lon: -0.1238, egressMin: 3 },
  "Liverpool Street": { lat: 51.5178, lon: -0.0823, egressMin: 3 },
  "Paddington": { lat: 51.5154, lon: -0.1755, egressMin: 3 },
  "Waterloo": { lat: 51.5031, lon: -0.1132, egressMin: 3 },
  "London Bridge": { lat: 51.5045, lon: -0.0865, egressMin: 3 },
  "Victoria": { lat: 51.4965, lon: -0.1447, egressMin: 3 },
  "Shoreditch (Old Street)": { lat: 51.5257, lon: -0.0875, egressMin: 4 },
  "Westminster": { lat: 51.5010, lon: -0.1254, egressMin: 3 },
  "Imperial College (South Kensington)": { lat: 51.4988, lon: -0.1749, egressMin: 5, kind: "uni", addr: "Exhibition Road" },
  "UCL (Bloomsbury)": { lat: 51.5246, lon: -0.1340, egressMin: 4, kind: "uni", addr: "Gower Street" },
  "LSE (Holborn)": { lat: 51.5144, lon: -0.1165, egressMin: 4, kind: "uni", addr: "Houghton Street" },
  "King's College (Strand)": { lat: 51.5115, lon: -0.1160, egressMin: 4, kind: "uni", addr: "Strand" },
  "Queen Mary (Mile End)": { lat: 51.5240, lon: -0.0400, egressMin: 4, kind: "uni", addr: "Mile End Road" },
  "Stratford (Westfield)": { lat: 51.5419, lon: -0.0034, egressMin: 4 },
  "Hammersmith": { lat: 51.4927, lon: -0.2240, egressMin: 3 },
  "Camden Town": { lat: 51.5392, lon: -0.1426, egressMin: 3 },
  "Brixton": { lat: 51.4627, lon: -0.1145, egressMin: 3 },
  "White City": { lat: 51.5120, lon: -0.2240, egressMin: 4 },
  "Wembley Stadium": { lat: 51.5560, lon: -0.2796, egressMin: 6 },
  "Aeroporto Heathrow": { lat: 51.4713, lon: -0.4524, egressMin: 6 },
  "Aeroporto London City": { lat: 51.5036, lon: 0.0488, egressMin: 4 },
  "Aeroporto Gatwick": { hub: true, via: ["Victoria"], extraMin: 32, extraCost: 22, note: "Gatwick Express da Victoria (~32 min, ~£22; stima)" },
  "Aeroporto Stansted": { hub: true, via: ["Liverpool Street"], extraMin: 50, extraCost: 24, note: "Stansted Express da Liverpool Street (~50 min, ~£24; stima)" }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi da siti ufficiali; coordinate da dati comunali; Londra da fermate, codici postali e Wikipedia, circa 100 m)
[["uni", "City St George's (Northampton Square)", 51.5279, -0.1025, "Northampton Square, EC1"],
 ["uni", "University of Westminster", 51.5172, -0.1426, "309 Regent Street"],
 ["uni", "Central Saint Martins", 51.5354, -0.1252, "Granary Square, King's Cross"],
 ["uni", "London Business School", 51.5261, -0.162, "Sussex Place, Regent's Park"],
 ["uni", "Birkbeck", 51.5219, -0.1302, "Malet Street"],
 ["uni", "Goldsmiths", 51.4743, -0.0354, "New Cross"],
 ["job", "HSBC", 51.5049, -0.0186, "8 Canada Square"],
 ["job", "Barclays", 51.5043, -0.0147, "1 Churchill Place"],
 ["job", "KPMG", 51.5043, -0.0175, "15 Canada Square"],
 ["job", "Google", 51.534, -0.126, "6 Pancras Square"],
 ["job", "Meta", 51.5254, -0.1406, "10 Brock Street"],
 ["job", "Amazon", 51.5216, -0.0786, "1 Principal Place"],
 ["job", "Deloitte", 51.5158, -0.1072, "1 New Street Square"],
 ["job", "PwC", 51.5076, -0.1232, "1 Embankment Place"],
 ["job", "Microsoft", 51.5197, -0.183, "2 Kingdom Street"],
 ["job", "Unilever", 51.5114, -0.1047, "100 Victoria Embankment"],
 ["job", "BP", 51.5072, -0.1355, "1 St James's Square"],
 ["job", "Shell", 51.5035, -0.1155, "Shell Centre, York Road"],
 ["job", "BBC", 51.5186, -0.1438, "Broadcasting House, Portland Place"],
 ["hosp", "St Thomas' Hospital", 51.499, -0.1185, "Westminster Bridge Road"],
 ["hosp", "Guy's Hospital", 51.5033, -0.0869, "Great Maze Pond"],
 ["hosp", "Royal London Hospital", 51.518, -0.0588, "Whitechapel Road"],
 ["hosp", "University College Hospital", 51.5246, -0.1357, "235 Euston Road"]
].forEach(function (s) { PLACES_LON[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_LON = {};
[["Croydon", 51.3762, -0.0982], ["Kingston upon Thames", 51.4123, -0.3007], ["Richmond", 51.4613, -0.3037], ["Ealing", 51.5130, -0.3089],
 ["Harrow", 51.5806, -0.3420], ["Wembley", 51.5524, -0.2963], ["Barnet", 51.6503, -0.2003], ["Enfield", 51.6522, -0.0808],
 ["Walthamstow", 51.5830, -0.0200], ["Ilford", 51.5590, 0.0741], ["Romford", 51.5754, 0.1834], ["Bromley", 51.4060, 0.0137],
 ["Sutton", 51.3618, -0.1945], ["Uxbridge", 51.5462, -0.4774], ["Watford", 51.6565, -0.3903]
].forEach(function (c) { COMUNI_LON[c[0]] = { lat: c[1], lon: c[2], egressMin: 10, comune: true }; });
Object.keys(COMUNI_LON).forEach(function (k) { PLACES_LON[k] = COMUNI_LON[k]; });
(function () { // matrice dei minuti tra stazioni: base64 di byte (255 = non raggiungibile)
  var m = LONDON_DATA.metro, n = m.stations.length, raw;
  if (typeof atob === "function") { var b = atob(m.minB64); raw = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); }
  else raw = Uint8Array.from(Buffer.from(m.minB64, "base64"));
  m.min = [];
  for (var r = 0; r < n; r++) { var row = new Array(n); for (var c = 0; c < n; c++) { var v = raw[r * n + c]; row[c] = v === 255 ? 999 : v; } m.min.push(row); }
})();
CITIES.londra = {
  key: "londra", name: "Londra", currency: "£", defaultBudget: 2000,
  nils: LONDON_DATA.nils.map(function (b) {
    return { id: b.id, name: b.name, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 6,
             green: b.green, nightlife: b.nightlife, quiet: b.quiet, safety: b.safety };
  }),
  places: PLACES_LON, comuni: COMUNI_LON, sports: LONDON_DATA.sports,
  metro: { stations: LONDON_DATA.metro.stations, min: LONDON_DATA.metro.min, paths: LONDON_DATA.metro.paths, colors: LONDON_DATA.metro.colors },
  params: { ticket: 3.6, monthlyPass: 171.7, refSqm: 62, sizeExp: 0.35, busKmh: 11, condoPerSqm: 2.5 },
  defaultPlace: "Charing Cross / Trafalgar Square", stationWord: "stazione", metroToggle: "Mostra le linee di Tube, DLR, Overground ed Elizabeth line",
  bounds: { latMin: 51.385, latMax: 51.63, lonMin: -0.33, lonMax: 0.08 },
  areaWord: "quartieri (MSOA)", areas: LONDON_AREAS,
  notes: {
    rent: "affitto medio ufficiale ONS di una casa con 2 camere per borough (novembre 2026), diviso per 62 m² e variato tra i quartieri dello stesso borough secondo i prezzi delle case (Land Registry, stima). In sterline. Council tax stimata a parte (2,5 £/m²). Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
    areas: "552 quartieri (MSOA 2021) entro 13 km da Charing Cross, con i confini ufficiali (London Datastore) e i nomi della House of Commons Library. Li raggruppiamo in 89 aree più riconoscibili: sono una nostra scelta, non un confine ufficiale; l'area vale quanto la sua zona migliore nel budget.",
    metro: "Tube (11 linee) e DLR dagli orari; London Overground ed Elizabeth line con tempi e frequenza stimati. Tracciati da TfL e OpenStreetMap (Oliver O'Brien). Treni nazionali non inclusi. Tempi medi dagli orari ufficiali (Bus Open Data Service, dicembre 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
    bus: "orari ufficiali (Bus Open Data Service, dicembre 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
    fares: "corsa Tube zone 1-2 £3,60 (ora di punta, marzo 2026), Travelcard mensile zone 1-2 £171,70 (tfl.gov.uk). Gatwick e Stansted Express sono stime.",
    safety: "dati veri: reati violenti (violenza alla persona, rapine, reati sessuali) denunciati alla Metropolitan Police negli ultimi 12 mesi, per abitante del quartiere, divisi in 5 fasce su tutta Londra. Nelle zone con pochi residenti e molti visitatori (West End, City, Canary Wharf) il voto risulta più basso del reale.",
    sports: "a Londra i centri sportivi non sono ancora inclusi."
  }
};

// ---------------- Amsterdam ----------------
var PLACES_AMS = {
  "Dam (centro)": { lat: 52.3731, lon: 4.8926, egressMin: 3 },
  "Amsterdam Centraal": { lat: 52.3789, lon: 4.9005, egressMin: 3 },
  "Zuidas (Amsterdam Zuid)": { lat: 52.3389, lon: 4.8730, egressMin: 4 },
  "Leidseplein": { lat: 52.3643, lon: 4.8828, egressMin: 3 },
  "Rembrandtplein": { lat: 52.3660, lon: 4.8966, egressMin: 3 },
  "Museumplein": { lat: 52.3579, lon: 4.8817, egressMin: 4 },
  "De Pijp (Albert Cuyp)": { lat: 52.3558, lon: 4.8916, egressMin: 3 },
  "Jordaan (Westermarkt)": { lat: 52.3744, lon: 4.8836, egressMin: 3 },
  "Oosterdok (Booking.com)": { lat: 52.3766, lon: 4.9085, egressMin: 4 },
  "Sloterdijk": { lat: 52.3889, lon: 4.8374, egressMin: 4 },
  "Lelylaan": { lat: 52.3578, lon: 4.8340, egressMin: 3 },
  "Amstel": { lat: 52.3464, lon: 4.9177, egressMin: 3 },
  "Bijlmer ArenA": { lat: 52.3120, lon: 4.9470, egressMin: 4 },
  "RAI": { lat: 52.3412, lon: 4.8885, egressMin: 4 },
  "UvA Roeterseiland": { lat: 52.3633, lon: 4.9119, egressMin: 4, kind: "uni", addr: "Nieuwe Achtergracht" },
  "UvA Science Park": { lat: 52.3556, lon: 4.9540, egressMin: 5, kind: "uni", addr: "Science Park" },
  "Vrije Universiteit (VU)": { lat: 52.3341, lon: 4.8655, egressMin: 4, kind: "uni", addr: "De Boelelaan 1105" },
  "HvA Amstelcampus": { lat: 52.3596, lon: 4.9087, egressMin: 3, kind: "uni", addr: "Wibautstraat" },
  "Amsterdam UMC (AMC)": { lat: 52.2947, lon: 4.9580, egressMin: 5, kind: "hosp", addr: "Meibergdreef 9" },
  "Amsterdam UMC (VUmc)": { lat: 52.3345, lon: 4.8600, egressMin: 4, kind: "hosp", addr: "De Boelelaan 1117" },
  "NDSM": { lat: 52.4010, lon: 4.8925, egressMin: 4 },
  "Vondelpark": { lat: 52.3580, lon: 4.8686, egressMin: 5 },
  "Aeroporto Schiphol": { hub: true, via: ["Zuidas (Amsterdam Zuid)", "Lelylaan", "Sloterdijk"], extraMin: 11, extraCost: 5, note: "treno NS per Schiphol (~11 min, ~5 €; stima)" },
  "Utrecht (stazione)": { hub: true, via: ["Amsterdam Centraal", "Zuidas (Amsterdam Zuid)", "Amstel"], extraMin: 27, extraCost: 10, note: "treno NS per Utrecht (~27 min, ~10 €; stima)" },
  "Haarlem (stazione)": { hub: true, via: ["Amsterdam Centraal", "Sloterdijk"], extraMin: 14, extraCost: 6, note: "treno NS per Haarlem (~14 min, ~6 €; stima)" },
  "Almere (stazione)": { hub: true, via: ["Amsterdam Centraal", "Zuidas (Amsterdam Zuid)"], extraMin: 22, extraCost: 7, note: "treno NS per Almere (~22 min, ~7 €; stima)" }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi da siti ufficiali; coordinate da dati comunali; Londra da fermate, codici postali e Wikipedia, circa 100 m)
[["uni", "Gerrit Rietveld Academie", 52.34192, 4.8597, "Fred. Roeskestraat 96"],
 ["uni", "Conservatorium van Amsterdam", 52.37596, 4.9089, "Oosterdokskade 151"],
 ["job", "Booking.com", 52.3766, 4.9085, "Oosterdokskade 65"],
 ["job", "ING", 52.31516, 4.94955, "Bijlmerdreef 106"],
 ["job", "ABN AMRO", 52.33732, 4.87413, "Gustav Mahlerlaan 10"],
 ["job", "Adyen", 52.37651, 4.90596, "Simon Carmiggeltstraat 6"],
 ["job", "Heineken", 52.35859, 4.89295, "Tweede Weteringplantsoen 21"],
 ["job", "Philips", 52.34444, 4.91665, "Amstelplein 2"],
 ["job", "Tommy Hilfiger", 52.39848, 4.8772, "Danzigerkade 101"],
 ["job", "Netflix", 52.34844, 4.85644, "Karperstraat 8"],
 ["job", "AkzoNobel", 52.34008, 4.87766, "Christian Neefestraat 2"],
 ["job", "Uber", 52.33924, 4.85584, "Burgerweeshuispad 301"],
 ["hosp", "OLVG Oost", 52.3584, 4.91692, "Oosterpark 9"],
 ["hosp", "OLVG West", 52.37126, 4.83919, "Jan Tooropstraat 164"],
 ["hosp", "BovenIJ ziekenhuis", 52.40446, 4.92222, "Statenjachtstraat 1"]
].forEach(function (s) { PLACES_AMS[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_AMS = {};
[["Amstelveen", 52.3030, 4.8580], ["Diemen", 52.3400, 4.9600], ["Duivendrecht", 52.3310, 4.9370], ["Ouderkerk aan de Amstel", 52.2950, 4.9130],
 ["Badhoevedorp", 52.3370, 4.7850], ["Hoofddorp", 52.3030, 4.6910], ["Zaandam", 52.4390, 4.8140], ["Weesp", 52.3070, 5.0420]
].forEach(function (c) { COMUNI_AMS[c[0]] = { lat: c[1], lon: c[2], egressMin: 10, comune: true }; });
Object.keys(COMUNI_AMS).forEach(function (k) { PLACES_AMS[k] = COMUNI_AMS[k]; });
(function () { // matrice dei minuti tra fermate: base64 di byte (255 = non raggiungibile)
  var m = AMSTERDAM_DATA.metro, n = m.stations.length, raw;
  if (typeof atob === "function") { var b = atob(m.minB64); raw = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); }
  else raw = Uint8Array.from(Buffer.from(m.minB64, "base64"));
  m.min = [];
  for (var r = 0; r < n; r++) { var row = new Array(n); for (var c = 0; c < n; c++) { var v = raw[r * n + c]; row[c] = v === 255 ? 999 : v; } m.min.push(row); }
})();
CITIES.amsterdam = {
  key: "amsterdam", name: "Amsterdam", currency: "€", defaultBudget: 1800,
  nils: AMSTERDAM_DATA.nils.map(function (b) {
    return { id: b.id, name: b.name, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 5,
             green: b.green, nightlife: b.nightlife, quiet: b.quiet, safety: b.safety };
  }),
  places: PLACES_AMS, comuni: COMUNI_AMS, sports: AMSTERDAM_DATA.sports,
  metro: { stations: AMSTERDAM_DATA.metro.stations, min: AMSTERDAM_DATA.metro.min, paths: AMSTERDAM_DATA.metro.paths, colors: AMSTERDAM_DATA.metro.colors },
  tramNet: true, bikeDefault: true, // rete a orari = tram + metro; la bici è accesa in partenza
  params: { ticket: 2.4, monthlyPass: 129, refSqm: 60, sizeExp: 0.25, busKmh: 16, condoPerSqm: 1.5, metroWalkKm: 1.2, metroWait: 4,
            // l'IJ divide Noord dal resto: a piedi e in bici si passa con il traghetto gratuito
            ferry: { min: 9, line: [[52.4260, 4.8000], [52.4140, 4.8500], [52.4030, 4.8780], [52.3960, 4.8900], [52.3870, 4.8935], [52.3822, 4.9010], [52.3805, 4.9100], [52.3818, 4.9250], [52.3805, 4.9450], [52.3815, 4.9600]] } },
  defaultPlace: "Dam (centro)", stationWord: "fermata", metroToggle: "Mostra le linee di tram, metro e treno",
  bounds: { latMin: 52.283, latMax: 52.430, lonMin: 4.735, lonMax: 5.025 },
  areaWord: "quartieri",
  notes: {
    rent: "stima: metà dall'affitto medio del mercato libero per quartiere (indagine del Comune Wonen in Amsterdam 2025, diviso per la metratura media stimata), metà dai prezzi di vendita al m² (Woningwaarde 2025). Il livello è quello degli annunci (28,56 €/m², Pararius, terzo trimestre 2026). Non vale per le case popolari. Spese stimate a parte (1,5 €/m²). Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
    areas: "101 quartieri (wijken) con i confini ufficiali del Comune. Fuori Weesp, Driemond e la campagna di Waterland, lontani dal centro, e le zone portuali quasi senza abitanti.",
    metro: "tram, metro (5 linee) e treni NS tra le stazioni della città. Tempi medi dagli orari ufficiali (GVB, NS e altri gestori, giugno 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
    bus: "orari ufficiali (GVB, NS e altri gestori, giugno 2026), minuti da porta a porta con attese e cambi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
    fares: "corsa media 2,40 € (1,16 € di base più 0,217 € al km), abbonamento mensile GVB 129 € (tariffe 2026). I treni per Schiphol, Utrecht, Haarlem e Almere sono stime. A piedi e in bici, per passare l'IJ si contano 9 minuti di traghetto gratuito.",
    safety: "dati veri: reati registrati dalla polizia per 1.000 abitanti (media degli ultimi 3 anni) e voto dei residenti alla sicurezza la sera (2025), dal Comune (BBGA). Le due classifiche pesano uguale e danno 5 fasce. In centro i molti visitatori alzano i reati per abitante.",
    prefs: "voti 1-5 da dati del Comune (BBGA): verde = giudizio dei residenti, distanza da un parco e superficie verde; vita serale = bar, ristoranti e hotel per km²; quiete = rumore del traffico, dei locali e del vicinato secondo i residenti.",
    sports: "impianti comunali (tennis, calcio, atletica, palazzetti, piscine). Palestre private e padel non sono ancora inclusi."
  }
};

// ---------------- Berlino ----------------
var PLACES_BER = {
  "Alexanderplatz": { lat: 52.5219, lon: 13.4132, egressMin: 3 },
  "Berlin Hauptbahnhof": { lat: 52.5250, lon: 13.3694, egressMin: 4 },
  "Potsdamer Platz": { lat: 52.5096, lon: 13.3759, egressMin: 3 },
  "Zoologischer Garten (Breitscheidplatz)": { lat: 52.5069, lon: 13.3320, egressMin: 3 },
  "Friedrichstraße": { lat: 52.5201, lon: 13.3870, egressMin: 3 },
  "Hackescher Markt": { lat: 52.5224, lon: 13.4023, egressMin: 3 },
  "Kottbusser Tor": { lat: 52.4990, lon: 13.4177, egressMin: 3 },
  "Warschauer Straße": { lat: 52.5058, lon: 13.4488, egressMin: 3 },
  "Ostkreuz": { lat: 52.5030, lon: 13.4693, egressMin: 4 },
  "Südkreuz": { lat: 52.4755, lon: 13.3653, egressMin: 4 },
  "Gesundbrunnen": { lat: 52.5487, lon: 13.3883, egressMin: 4 },
  "Schloßstraße (Steglitz)": { lat: 52.4563, lon: 13.3208, egressMin: 3 },
  "Rathaus Spandau": { lat: 52.5359, lon: 13.1999, egressMin: 3 },
  "Kollwitzplatz": { lat: 52.5354, lon: 13.4137, egressMin: 3 },
  "Tempelhofer Feld": { lat: 52.4730, lon: 13.4010, egressMin: 5 },
  "Adlershof (Wissenschaftsstadt)": { lat: 52.4350, lon: 13.5330, egressMin: 5 },
  "Aeroporto BER": { hub: true, via: ["Berlin Hauptbahnhof", "Ostkreuz", "Südkreuz"], extraMin: 30, extraCost: 4.7, note: "treno FEX o S9 per l'aeroporto BER (~30 min, ~4,70 €; stima)" },
  "Potsdam (stazione)": { hub: true, via: ["Zoologischer Garten", "Berlin Hauptbahnhof"], extraMin: 25, extraCost: 4.7, note: "treno regionale per Potsdam (~25 min, ~4,70 €; stima)" }
};
// atenei, aziende e ospedali per la scelta del posto (indirizzi dai siti ufficiali; coordinate da OpenStreetMap via Overture Maps, circa 100 m)
[["uni", "Technische Universität Berlin", 52.5123, 13.3270, "Straße des 17. Juni 135"],
 ["uni", "Humboldt-Universität (Mitte)", 52.5184, 13.3936, "Unter den Linden 6"],
 ["uni", "Freie Universität (Dahlem)", 52.4511, 13.2822, "Habelschwerdter Allee 45"],
 ["uni", "Universität der Künste", 52.5093, 13.3270, "Hardenbergstraße 33"],
 ["uni", "HTW Berlin (Wilhelminenhof)", 52.4571, 13.5260, "Wilhelminenhofstraße 75A"],
 ["uni", "Berliner Hochschule für Technik", 52.5449, 13.3522, "Luxemburger Straße 10"],
 ["uni", "Hertie School", 52.5128, 13.3894, "Friedrichstraße 180"],
 ["uni", "Berlin School of Economics and Law", 52.4855, 13.3378, "Badensche Straße 52"],
 ["job", "Zalando", 52.5068, 13.4408, "Valeska-Gert-Straße 5"],
 ["job", "Axel Springer", 52.5078, 13.3974, "Axel-Springer-Straße 65"],
 ["job", "Deutsche Bahn", 52.5096, 13.3753, "Potsdamer Platz 2"],
 ["job", "Delivery Hero", 52.5248, 13.3931, "Oranienburger Straße 70"],
 ["job", "Microsoft", 52.5168, 13.3905, "Unter den Linden 17"],
 ["job", "Rocket Internet", 52.5066, 13.3931, "Charlottenstraße 4"],
 ["job", "N26", 52.5174, 13.4172, "Voltairestraße 8"],
 ["job", "Siemens Energy", 52.5348, 13.2743, "Siemensdamm 50"],
 ["job", "Pfizer", 52.5054, 13.3739, "Linkstraße 10"],
 ["job", "Deutsche Welle", 52.5411, 13.3878, "Voltastraße 6"],
 ["hosp", "Charité Campus Mitte", 52.5265, 13.3796, "Charitéplatz 1"],
 ["hosp", "Charité Campus Virchow-Klinikum", 52.5424, 13.3451, "Augustenburger Platz 1"],
 ["hosp", "Charité Campus Benjamin Franklin", 52.4381, 13.3170, "Hindenburgdamm 30"],
 ["hosp", "Vivantes Klinikum Neukölln", 52.4378, 13.4597, "Rudower Straße 48"],
 ["hosp", "Vivantes Klinikum am Urban", 52.4941, 13.4087, "Dieffenbachstraße 1"],
 ["hosp", "Vivantes Klinikum im Friedrichshain", 52.5262, 13.4394, "Landsberger Allee 49"],
 ["hosp", "DRK Kliniken Westend", 52.5192, 13.2769, "Spandauer Damm 130"],
 ["hosp", "Helios Klinikum Berlin-Buch", 52.6307, 13.5110, "Schwanebecker Chaussee 50"]
].forEach(function (s) { PLACES_BER[s[1]] = { lat: s[2], lon: s[3], egressMin: 3, kind: s[0], addr: s[4], site: true }; });
var COMUNI_BER = {};
[["Potsdam", 52.3906, 13.0645], ["Teltow", 52.4000, 13.2700], ["Kleinmachnow", 52.4000, 13.2300], ["Falkensee", 52.5600, 13.0930],
 ["Hennigsdorf", 52.6370, 13.2060], ["Schönefeld", 52.3880, 13.5170], ["Ahrensfelde", 52.5790, 13.5650], ["Hoppegarten", 52.5170, 13.6900]
].forEach(function (c) { COMUNI_BER[c[0]] = { lat: c[1], lon: c[2], egressMin: 10, comune: true }; });
Object.keys(COMUNI_BER).forEach(function (k) { PLACES_BER[k] = COMUNI_BER[k]; });
(function () { // matrice dei minuti tra stazioni: base64 di byte (255 = non raggiungibile)
  var m = BERLIN_DATA.metro, n = m.stations.length, raw;
  if (typeof atob === "function") { var b = atob(m.minB64); raw = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); }
  else raw = Uint8Array.from(Buffer.from(m.minB64, "base64"));
  m.min = [];
  for (var r = 0; r < n; r++) { var row = new Array(n); for (var c = 0; c < n; c++) { var v = raw[r * n + c]; row[c] = v === 255 ? 999 : v; } m.min.push(row); }
})();
CITIES.berlino = {
  key: "berlino", name: "Berlino", currency: "€", defaultBudget: 1400,
  nils: BERLIN_DATA.nils.map(function (b) {
    return { id: b.id, name: b.name, lat: b.lat, lon: b.lon, rentSqm: b.rentSqm, poly: b.poly, accessMin: 5,
             green: b.green, nightlife: b.nightlife, quiet: b.quiet, safety: b.safety };
  }),
  places: PLACES_BER, comuni: COMUNI_BER, sports: [],
  metro: { stations: BERLIN_DATA.metro.stations, min: BERLIN_DATA.metro.min, paths: BERLIN_DATA.metro.paths, colors: BERLIN_DATA.metro.colors },
  params: { ticket: 3.8, monthlyPass: 63, refSqm: 65, sizeExp: 0.25, busKmh: 17, condoPerSqm: 2.7, metroWalkKm: 1.2, metroWait: 4 },
  defaultPlace: "Alexanderplatz", stationWord: "stazione", metroToggle: "Mostra le linee di U-Bahn e S-Bahn",
  bounds: { latMin: 52.33, latMax: 52.69, lonMin: 13.08, lonMax: 13.77 },
  areaWord: "quartieri",
  notes: {
    rent: "affitti richiesti negli annunci 2024 e 2025 per zona (IBB Wohnungsmarktbericht 2025, mediane per Planungsraum su dati VALUE Marktdatenbank), nostra media per quartiere, spese escluse. Dove gli annunci sono pochi il valore è avvicinato a quello del distretto. Nelle zone più economiche molti annunci possono essere di società pubbliche. Spese stimate a parte (2,7 €/m²). Al metro quadro le case piccole costano di più e le grandi di meno: ne teniamo conto (stima).",
    areas: "143 Bezirksregionen (LOR 2021) con i confini ufficiali del Senato di Berlino; sono ammesse le zone con almeno 200 indirizzi residenziali (Wohnlagen 2024).",
    metro: "U-Bahn (9 linee) e S-Bahn tra le stazioni della città. Tempi medi dagli orari ufficiali (VBB, dicembre 2026), giorno feriale, partenza tra le 8 e le 9, attese e cambi compresi.",
    bus: "orari ufficiali (VBB, dicembre 2026), minuti da porta a porta con attese e cambi, tram compresi. Frequenza nell'ora di punta: alta fino a 8 minuti tra una corsa e l'altra, media fino a 15, bassa oltre. Ritardi e traffico non inclusi.",
    fares: "corsa singola AB circa 3,80 € (stima), Deutschlandticket 63 € al mese (2026, vale su tutti i mezzi della città). Il treno per l'aeroporto BER e per Potsdam sono stime.",
    safety: "dati veri: reati contro le persone e la casa (rapine, lesioni, minacce, scasso, incendi, droga) ogni 100.000 abitanti, media 2024-2025, dal Kriminalitätsatlas della Polizia di Berlino. Divisi in 5 fasce. Nelle zone con molti visitatori (Mitte, Alexanderplatz) i reati per abitante risultano più alti.",
    prefs: "voti 1-5 da OpenStreetMap (via Overture Maps): verde = quota di parchi, giardini e boschi nella zona; vita serale = bar, locali e ristoranti per km²; quiete = poche strade grandi e pochi locali. Sono nostre misure, non giudizi dei residenti.",
    sports: "a Berlino i centri sportivi non sono ancora inclusi."
  }
};

// aziende note trovabili solo con la ricerca (src/aziende.js): uffici di OpenStreetMap, posizione da verificare; non compaiono nell'elenco corto
(function () {
  if (typeof AZIENDE === "undefined") return;
  Object.keys(AZIENDE).forEach(function (k) {
    var C = CITIES[k]; if (!C) return;
    var low = Object.keys(C.places).map(function (n) { return n.toLowerCase(); });
    AZIENDE[k].forEach(function (a) {
      var n = a[0].toLowerCase();
      if (low.some(function (p) { return p === n || p.indexOf(n + " ") === 0 || p.indexOf(n + " (") === 0; })) return;
      C.places[a[0]] = { lat: a[1], lon: a[2], egressMin: 3, kind: "job", addr: a[3], site: true, more: true };
    });
  });
})();

// Padel e palestre da OpenStreetMap: aggiunti ai centri della città, senza doppioni entro 150 m
(function () {
  if (typeof OSM_SPORTS === "undefined") return;
  function near(a, b) { var dy = (a.lat - b.lat) * 110.57, dx = (a.lon - b.lon) * 111.32 * Math.cos(a.lat * Math.PI / 180); return dx * dx + dy * dy < 0.0225; }
  Object.keys(OSM_SPORTS).forEach(function (k) {
    var C = CITIES[k]; if (!C) return;
    var extra = OSM_SPORTS[k].filter(function (f) { return !C.sports.some(function (g) { return g.c === f.c && near(f, g); }); });
    C.sports = C.sports.concat(extra);
    C.osmSports = extra.length;
  });
})();

// Testi localizzati delle città: nome, parola per la stazione, interruttore della mappa, fonti dei dati.
// L'italiano è in C.name / C.stationWord / C.metroToggle / C.notes; qui en, fr, es.
const _zm = NYC_DATA.zoriMonth.slice(0, 7);
CITIES.milano.loc = {
  en: { name: "Milan", station: "metro station", toggle: "Show the metro lines", notes: {
    rent: "OMI quotations from Agenzia delle Entrate, 2nd half of 2025 (rents, ordinary homes), our processing from the 43 OMI zones to neighbourhoods. OMI measures contracts and sits below listings, especially in the outskirts: two coefficients bring the values to listing level (estimate, average error per zone about 5%). Neighbourhoods in the same OMI zone share the same rent. Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "79 residential NILs (neighbourhoods) with the official City of Milan boundaries (PGT 2030, simplified).",
    metro: "ATM network M1-M5 (130 stations) and Trenord trains, Passante included (S and regional lines). Average times from official timetables (City of Milan and Lombardy Region, December 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (City of Milan and Lombardy Region, December 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "single ticket €2.20, monthly pass €39 (check atm.it). Malpensa Express and Orio bus are estimates.",
    safety: "estimate (1-5): there is no open data on crime by neighbourhood in Milan; built from news coverage and perception surveys.",
    sports: "City of Milan open data (listed facilities and municipal facilities under concession). Many private gyms and clubs are missing, especially padel." } },
  fr: { name: "Milan", station: "station de métro", toggle: "Afficher les lignes de métro", notes: {
    rent: "cotations OMI de l’Agenzia delle Entrate, 2e semestre 2025 (loyers, logements ordinaires), notre calcul des 43 zones OMI vers les quartiers. L’OMI mesure les contrats et reste sous les annonces, surtout en périphérie : deux coefficients ramènent les valeurs au niveau des annonces (estimation, erreur moyenne par zone d’environ 5 %). Les quartiers d’une même zone OMI ont le même loyer. Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "79 NIL résidentiels (quartiers) avec les limites officielles de la Ville de Milan (PGT 2030, simplifiées).",
    metro: "réseau ATM M1-M5 (130 stations) et trains Trenord, Passante compris (lignes S et régionales). Temps moyens d'après les horaires officiels (Ville de Milan et Région Lombardie, décembre 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (Ville de Milan et Région Lombardie, décembre 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "billet simple 2,20 €, abonnement mensuel 39 € (voir atm.it). Malpensa Express et bus d'Orio sont des estimations.",
    safety: "estimation (1-5) : il n'existe pas de données ouvertes sur la criminalité par quartier à Milan ; construite à partir de la presse et d'enquêtes de perception.",
    sports: "données ouvertes de la Ville de Milan (équipements recensés et équipements municipaux en concession). Beaucoup de salles et clubs privés manquent, surtout le padel." } },
  es: { name: "Milán", station: "estación de metro", toggle: "Mostrar las líneas de metro", notes: {
    rent: "cotizaciones OMI de la Agenzia delle Entrate, 2.º semestre de 2025 (alquileres, viviendas ordinarias), elaboración propia de las 43 zonas OMI a los barrios. La OMI mide los contratos y queda por debajo de los anuncios, sobre todo en la periferia: dos coeficientes llevan los valores al nivel de los anuncios (estimación, error medio por zona de un 5 %). Los barrios de una misma zona OMI tienen el mismo alquiler. Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "79 NIL residenciales (barrios) con los límites oficiales del Ayuntamiento de Milán (PGT 2030, simplificados).",
    metro: "red ATM M1-M5 (130 estaciones) y trenes de Trenord, Passante incluido (líneas S y regionales). Tiempos medios de los horarios oficiales (Ayuntamiento de Milán y Región de Lombardía, diciembre de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (Ayuntamiento de Milán y Región de Lombardía, diciembre de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "billete sencillo 2,20 €, abono mensual 39 € (consulta atm.it). Malpensa Express y el autobús de Orio son estimaciones.",
    safety: "estimación (1-5): no hay datos abiertos de criminalidad por barrio en Milán; construida a partir de la prensa y encuestas de percepción.",
    sports: "datos abiertos del Ayuntamiento de Milán (instalaciones censadas e instalaciones municipales en concesión). Faltan muchos gimnasios y clubes privados, sobre todo de pádel." } }
};
CITIES.barcellona.loc = {
  en: { name: "Barcelona", station: "station", toggle: "Show the metro and train lines", notes: {
    rent: "average rent of registered contracts per barri (Incasòl, 2025 and 2026, from the city's Portal de Dades) divided by the average home size in the barri (2026 land registry). Contracts sit below listings: all values are raised by the same share, about 29% (estimate). Where contracts are few, the value is less certain. Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "73 barris with official boundaries (Open Data BCN).",
    metro: "metro L1-L5, L9, L10, L11, FGC (L6, L7, L8, L12) and Rodalies lines R1, R2, R4. Average times from official timetables (TMB, FGC, Renfe, TRAM and AMB, April and June 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (TMB, FGC, Renfe, TRAM and AMB, April and June 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "T-casual about €1.26 a trip and T-usual €21.35 a month, with the 50% discount (check tmb.cat).",
    safety: "estimate (1-5): the City's Enquesta de Victimització only goes down to the 10 districts (Ciutat Vella has the highest rate); reviewed for some barris.",
    sports: "sports centres from Open Data BCN (sports facilities) plus the padel clubs from OpenStreetMap (© OpenStreetMap contributors, ODbL)." } },
  fr: { name: "Barcelone", station: "station", toggle: "Afficher les lignes de métro et de train", notes: {
    rent: "loyer moyen des contrats enregistrés par barri (Incasòl, 2025 et 2026, Portal de Dades de la Ville) divisé par la surface moyenne des logements du barri (cadastre 2026). Les contrats sont inférieurs aux annonces : toutes les valeurs sont relevées de la même part, environ 29 % (estimation). Là où les contrats sont rares, la valeur est moins sûre. Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "73 barris avec leurs limites officielles (Open Data BCN).",
    metro: "métro L1-L5, L9, L10, L11, FGC (L6, L7, L8, L12) et lignes Rodalies R1, R2, R4. Temps moyens d'après les horaires officiels (TMB, FGC, Renfe, TRAM et AMB, avril et juin 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (TMB, FGC, Renfe, TRAM et AMB, avril et juin 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "T-casual environ 1,26 € le trajet et T-usual 21,35 € par mois, avec la réduction de 50 % (voir tmb.cat).",
    safety: "estimation (1-5) : l'Enquesta de Victimització de la Ville ne descend qu'aux 10 districts (Ciutat Vella a le taux le plus élevé) ; revue pour certains barris.",
    sports: "centres sportifs d'Open Data BCN (équipements sportifs) et clubs de padel d'OpenStreetMap (© contributeurs OpenStreetMap, ODbL)." } },
  es: { name: "Barcelona", station: "estación", toggle: "Mostrar las líneas de metro y tren", notes: {
    rent: "alquiler medio de los contratos registrados por barrio (Incasòl, 2025 y 2026, Portal de Dades del Ayuntamiento) dividido entre la superficie media de las viviendas del barrio (Catastro 2026). Los contratos quedan por debajo de los anuncios: todos los valores se suben en la misma proporción, un 29 % (estimación). Donde hay pocos contratos el valor es menos seguro. Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "73 barrios con límites oficiales (Open Data BCN).",
    metro: "metro L1-L5, L9, L10, L11, FGC (L6, L7, L8, L12) y líneas de Rodalies R1, R2, R4. Tiempos medios de los horarios oficiales (TMB, FGC, Renfe, TRAM y AMB, abril y junio de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (TMB, FGC, Renfe, TRAM y AMB, abril y junio de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "T-casual unos 1,26 € por viaje y T-usual 21,35 € al mes, con el descuento del 50 % (consulta tmb.cat).",
    safety: "estimación (1-5): la Enquesta de Victimització del Ayuntamiento solo llega a los 10 distritos (Ciutat Vella tiene la tasa más alta); revisada en algunos barrios.",
    sports: "centros deportivos de Open Data BCN (equipamientos deportivos) más los clubes de pádel de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL)." } }
};
CITIES.newyork.loc = {
  en: { name: "New York", station: "subway station", toggle: "Show the subway lines", notes: {
    rent: "typical Zillow rent (ZORI, " + _zm + ") of the ZIP code containing the neighbourhood's centre, divided by 65 m² (an assumed typical flat). Where Zillow has no data: the borough median. In dollars. Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "197 residential neighbourhoods (2020 Neighborhood Tabulation Areas, NYC Open Data) with official boundaries, grouped into the 59 official Community District Tabulation Areas. An area scores as its best neighbourhood within budget.",
    metro: "subway (485 stations, express lines and Staten Island Railway included). The Staten Island Ferry is included. PATH, NJ Transit, LIRR and Metro-North only count towards towns outside the city, with an estimated extra fare. Average times from official timetables (MTA, October and November 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (MTA, October and November 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included. Express buses are excluded: they cost more.",
    fares: "single ride $3.00 (from 2026), 30-day pass about $136 (check mta.info). AirTrain JFK and trains to Newark are estimates.",
    safety: "real data: violent crimes reported to the NYPD this year (felony assault, robbery, sexual offences, homicide) per resident of the ZIP code, split into 5 bands. In ZIP codes with few residents (e.g. Midtown, Long Island City) the score is lower than reality.",
    sports: "outdoor facilities in city parks (NYC Parks: tennis, basketball/volleyball, football, athletics). Private gyms, pools and padel are not included." } },
  fr: { name: "New York", station: "station de métro", toggle: "Afficher les lignes du subway", notes: {
    rent: "loyer Zillow typique (ZORI, " + _zm + ") du code postal contenant le centre du quartier, divisé par 65 m² (un appartement type supposé). Sans donnée Zillow : la médiane de l'arrondissement. En dollars. Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "197 quartiers résidentiels (Neighborhood Tabulation Areas 2020, NYC Open Data) avec leurs limites officielles, regroupés dans les 59 Community District Tabulation Areas officielles. Un secteur vaut autant que sa meilleure zone dans le budget.",
    metro: "subway (485 stations, lignes express et Staten Island Railway compris). Le ferry de Staten Island est inclus. PATH, NJ Transit, LIRR et Metro-North ne comptent que vers les communes hors de la ville, avec un billet en plus estimé. Temps moyens d'après les horaires officiels (MTA, octobre et novembre 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (MTA, octobre et novembre 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus. Bus express exclus : ils coûtent plus cher.",
    fares: "trajet simple 3,00 $ (dès 2026), pass 30 jours environ 136 $ (voir mta.info). AirTrain JFK et les trains vers Newark sont des estimations.",
    safety: "données réelles : crimes violents signalés au NYPD cette année (agressions graves, vols avec violence, infractions sexuelles, homicides) par habitant du code postal, répartis en 5 tranches. Dans les codes postaux peu peuplés (Midtown, Long Island City) la note est inférieure à la réalité.",
    sports: "équipements de plein air des parcs de la ville (NYC Parks : tennis, basket/volley, football, athlétisme). Salles privées, piscines et padel ne sont pas inclus." } },
  es: { name: "Nueva York", station: "estación de metro", toggle: "Mostrar las líneas del subway", notes: {
    rent: "alquiler típico de Zillow (ZORI, " + _zm + ") del código postal que contiene el centro del barrio, dividido entre 65 m² (un piso típico supuesto). Donde Zillow no tiene datos: la mediana del distrito. En dólares. Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "197 barrios residenciales (Neighborhood Tabulation Areas 2020, NYC Open Data) con límites oficiales, agrupados en las 59 Community District Tabulation Areas oficiales. Un área vale lo que su mejor zona dentro del presupuesto.",
    metro: "subway (485 estaciones, líneas exprés y Staten Island Railway incluidos). El ferri de Staten Island está incluido. PATH, NJ Transit, LIRR y Metro-North solo cuentan hacia los municipios de fuera, con un billete extra estimado. Tiempos medios de los horarios oficiales (MTA, octubre y noviembre de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (MTA, octubre y noviembre de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos. Sin los autobuses exprés, que cuestan más.",
    fares: "viaje sencillo 3,00 $ (desde 2026), abono de 30 días unos 136 $ (consulta mta.info). AirTrain JFK y los trenes a Newark son estimaciones.",
    safety: "datos reales: delitos violentos denunciados al NYPD este año (agresión grave, robo con violencia, delitos sexuales, homicidio) por habitante del código postal, en 5 tramos. En códigos postales con pocos residentes (Midtown, Long Island City) la nota es inferior a la realidad.",
    sports: "instalaciones al aire libre de los parques de la ciudad (NYC Parks: tenis, baloncesto/voleibol, fútbol, atletismo). No incluye gimnasios privados, piscinas ni pádel." } }
};
CITIES.parigi.loc = {
  en: { name: "Paris", station: "station", toggle: "Show the metro and RER lines", notes: {
    rent: "2025 listing rents per arrondissement, unfurnished homes (the ministry's Carte des loyers: Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin), varied within each arrondissement using the Ville de Paris 2025 reference rent per quartier. Furnished homes cost more. Service charges counted separately (€2.5/m²). Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "80 administrative quartiers with official boundaries (opendata.paris.fr).",
    metro: "metro 1-14 (with 3bis and 7bis) and RER A-E in the inner ring. Average times from official timetables (Île-de-France Mobilités, June 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (Île-de-France Mobilités, June 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "metro-train-RER ticket €2.55, monthly Navigo €90.80 (2026 fares, iledefrance-mobilites.fr). Airport ticket €14.",
    safety: "estimate (1-5) per arrondissement, reviewed for some quartiers (Goutte-d'Or, La Chapelle, Les Halles…): there is no open crime data by neighbourhood in Paris.",
    sports: "national sports facilities census Data ES (Ministry of Sport), département 75: it includes private gyms and clubs." } },
  fr: { name: "Paris", station: "station", toggle: "Afficher les lignes de métro et de RER", notes: {
    rent: "loyers d'annonce 2025 par arrondissement, logements non meublés (Carte des loyers du ministère : Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin), modulés dans chaque arrondissement selon le loyer de référence 2025 de la Ville de Paris par quartier. Les meublés coûtent plus cher. Charges comptées à part (2,5 €/m²). Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "80 quartiers administratifs avec leurs limites officielles (opendata.paris.fr).",
    metro: "métro 1-14 (avec 3bis et 7bis) et RER A-E en petite couronne. Temps moyens d'après les horaires officiels (Île-de-France Mobilités, juin 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (Île-de-France Mobilités, juin 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "ticket métro-train-RER 2,55 €, Navigo mensuel 90,80 € (tarifs 2026, iledefrance-mobilites.fr). Billet aéroports 14 €.",
    safety: "estimation (1-5) par arrondissement, revue pour certains quartiers (Goutte-d'Or, La Chapelle, Les Halles…) : il n'existe pas de données ouvertes sur la délinquance par quartier à Paris.",
    sports: "recensement national des équipements sportifs Data ES (ministère des Sports), département 75 : il comprend aussi les salles et clubs privés." } },
  es: { name: "París", station: "estación", toggle: "Mostrar las líneas de metro y RER", notes: {
    rent: "alquileres de anuncios 2025 por arrondissement, viviendas sin amueblar (Carte des loyers del ministerio: Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin), ajustados dentro de cada arrondissement con el alquiler de referencia 2025 de la Ville de Paris por quartier. Las viviendas amuebladas cuestan más. Gastos contados aparte (2,5 €/m²). Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "80 quartiers administrativos con sus límites oficiales (opendata.paris.fr).",
    metro: "metro 1-14 (con 3bis y 7bis) y RER A-E en la primera corona. Tiempos medios de los horarios oficiales (Île-de-France Mobilités, junio de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (Île-de-France Mobilités, junio de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "billete metro-tren-RER 2,55 €, Navigo mensual 90,80 € (tarifas 2026, iledefrance-mobilites.fr). Billete a los aeropuertos 14 €.",
    safety: "estimación (1-5) por arrondissement, revisada en algunos quartiers (Goutte-d'Or, La Chapelle, Les Halles…): no hay datos abiertos de criminalidad por barrio en París.",
    sports: "censo nacional de instalaciones deportivas Data ES (Ministerio de Deportes), departamento 75: incluye también gimnasios y clubes privados." } }
};
CITIES.londra.loc = {
  en: { name: "London", station: "station", toggle: "Show the Tube, DLR, Overground and Elizabeth line", notes: {
    rent: "official ONS average rent of a two-bedroom home per borough (November 2026), divided by 62 m² and varied between neighbourhoods of the same borough using house prices (Land Registry, estimate). In pounds. Council tax estimated separately (£2.5/m²). Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "552 neighbourhoods (2021 MSOAs) within 13 km of Charing Cross, with official boundaries (London Datastore) and House of Commons Library names. We group them into 89 more recognisable areas: this is our own choice, not an official boundary; an area scores as its best zone within budget.",
    metro: "Tube (11 lines) and DLR from timetables; London Overground and Elizabeth line with estimated times and frequency. Tracks from TfL and OpenStreetMap (Oliver O'Brien). National Rail not included. Average times from official timetables (Bus Open Data Service, December 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (Bus Open Data Service, December 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "Tube single zones 1-2 £3.60 (peak, March 2026), monthly Travelcard zones 1-2 £171.70 (tfl.gov.uk). Gatwick and Stansted Express are estimates.",
    safety: "real data: violent crimes (violence against the person, robbery, sexual offences) reported to the Metropolitan Police in the last 12 months, per resident, in 5 bands across London. In areas with few residents and many visitors (West End, City, Canary Wharf) the score is lower than reality.",
    sports: "sports centres are not included in London yet." } },
  fr: { name: "Londres", station: "station", toggle: "Afficher le Tube, le DLR, l'Overground et l'Elizabeth line", notes: {
    rent: "loyer moyen officiel ONS d'un logement de deux chambres par borough (novembre 2026), divisé par 62 m² et modulé entre quartiers d'un même borough selon les prix immobiliers (Land Registry, estimation). En livres. Council tax estimée à part (2,5 £/m²). Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "552 quartiers (MSOA 2021) à moins de 13 km de Charing Cross, avec les limites officielles (London Datastore) et les noms de la House of Commons Library. Nous les regroupons en 89 secteurs plus reconnaissables : c'est notre choix, pas une limite officielle ; un secteur vaut autant que sa meilleure zone dans le budget.",
    metro: "Tube (11 lignes) et DLR d'après les horaires ; London Overground et Elizabeth line avec temps et fréquence estimés. Tracés TfL et OpenStreetMap (Oliver O'Brien). Trains nationaux non inclus. Temps moyens d'après les horaires officiels (Bus Open Data Service, décembre 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (Bus Open Data Service, décembre 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "trajet Tube zones 1-2 3,60 £ (heure de pointe, mars 2026), Travelcard mensuelle zones 1-2 171,70 £ (tfl.gov.uk). Gatwick et Stansted Express sont des estimations.",
    safety: "données réelles : crimes violents (atteintes aux personnes, vols avec violence, infractions sexuelles) signalés à la Metropolitan Police sur les 12 derniers mois, par habitant, en 5 tranches sur tout Londres. Dans les zones avec peu d'habitants et beaucoup de visiteurs (West End, City, Canary Wharf) la note est inférieure à la réalité.",
    sports: "les équipements sportifs ne sont pas encore inclus à Londres." } },
  es: { name: "Londres", station: "estación", toggle: "Mostrar el Tube, el DLR, el Overground y la Elizabeth line", notes: {
    rent: "alquiler medio oficial ONS de una vivienda de dos dormitorios por borough (noviembre de 2026), dividido entre 62 m² y ajustado entre barrios del mismo borough según los precios de la vivienda (Land Registry, estimación). En libras. Council tax estimada aparte (2,5 £/m²). Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "552 barrios (MSOA 2021) a menos de 13 km de Charing Cross, con límites oficiales (London Datastore) y nombres de la House of Commons Library. Los agrupamos en 89 áreas más reconocibles: es una elección nuestra, no un límite oficial; un área vale lo que su mejor zona dentro del presupuesto.",
    metro: "Tube (11 líneas) y DLR según los horarios; London Overground y Elizabeth line con tiempos y frecuencia estimados. Trazados de TfL y OpenStreetMap (Oliver O'Brien). Trenes nacionales no incluidos. Tiempos medios de los horarios oficiales (Bus Open Data Service, diciembre de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (Bus Open Data Service, diciembre de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "viaje Tube zonas 1-2 3,60 £ (hora punta, marzo de 2026), Travelcard mensual zonas 1-2 171,70 £ (tfl.gov.uk). Gatwick y Stansted Express son estimaciones.",
    safety: "datos reales: delitos violentos (violencia contra las personas, robos con violencia, delitos sexuales) denunciados a la Metropolitan Police en los últimos 12 meses, por habitante, en 5 tramos en todo Londres. En zonas con pocos residentes y muchos visitantes (West End, City, Canary Wharf) la nota es inferior a la realidad.",
    sports: "las instalaciones deportivas aún no están incluidas en Londres." } }
};
CITIES.amsterdam.loc = {
  en: { name: "Amsterdam", station: "stop", toggle: "Show tram, metro and train lines", notes: {
    rent: "estimate: half from the average free-market rent per neighbourhood (the city's survey Wonen in Amsterdam 2025, divided by the estimated average home size), half from sale prices per m² (Woningwaarde 2025). The level is that of listings (€28.56/m², Pararius, third quarter 2026). It does not apply to social housing. Service charges estimated separately (€1.5/m²). Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "101 neighbourhoods (wijken) with the city's official boundaries. Weesp, Driemond and rural Waterland, far from the centre, and port areas with almost no residents are left out.",
    metro: "trams, metro (5 lines) and NS trains between stations within the city. Average times from official timetables (GVB, NS and other operators, June 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (GVB, NS and other operators, June 2026), door-to-door minutes with waits and changes. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "average ride €2.40 (€1.16 base plus €0.217 per km), GVB monthly pass €129 (2026 fares). Trains to Schiphol, Utrecht, Haarlem and Almere are estimates. On foot and by bike, crossing the IJ counts 9 minutes for the free ferry.",
    safety: "real data: crimes recorded by the police per 1,000 residents (average of the last 3 years) and residents' own rating of evening safety (2025), from the city (BBGA). Both rankings weigh the same and give 5 bands. In the centre, the many visitors push up crime per resident.",
    prefs: "1-5 scores from city data (BBGA): green = residents' rating, distance to a park and green surface; nightlife = bars, restaurants and hotels per km²; quiet = noise from traffic, venues and the neighbourhood according to residents.",
    sports: "municipal facilities (tennis, football, athletics, sports halls, pools). Private gyms and padel are not included yet." } },
  fr: { name: "Amsterdam", station: "arrêt", toggle: "Afficher les lignes de tram, de métro et de train", notes: {
    rent: "estimation : moitié du loyer moyen du marché libre par quartier (enquête de la Ville Wonen in Amsterdam 2025, divisé par la surface moyenne estimée), moitié des prix de vente au m² (Woningwaarde 2025). Le niveau est celui des annonces (28,56 €/m², Pararius, troisième trimestre 2026). Ne vaut pas pour le logement social. Charges estimées à part (1,5 €/m²). Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "101 quartiers (wijken) avec les limites officielles de la Ville. Sans Weesp, Driemond et la campagne de Waterland, loin du centre, ni les zones portuaires presque sans habitants.",
    metro: "tram, métro (5 lignes) et trains NS entre les gares de la ville. Temps moyens d'après les horaires officiels (GVB, NS et autres exploitants, juin 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (GVB, NS et autres exploitants, juin 2026), minutes porte à porte avec attentes et correspondances. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "trajet moyen 2,40 € (1,16 € de base plus 0,217 € par km), abonnement mensuel GVB 129 € (tarifs 2026). Les trains pour Schiphol, Utrecht, Haarlem et Almere sont des estimations. À pied et à vélo, la traversée de l'IJ compte 9 minutes de ferry gratuit.",
    safety: "données réelles : délits enregistrés par la police pour 1 000 habitants (moyenne des 3 dernières années) et note des habitants sur la sécurité le soir (2025), fournis par la Ville (BBGA). Les deux classements pèsent autant et donnent 5 tranches. Dans le centre, les nombreux visiteurs font monter les délits par habitant.",
    prefs: "notes de 1 à 5 issues des données de la Ville (BBGA) : espaces verts = avis des habitants, distance d'un parc et surface verte ; vie nocturne = bars, restaurants et hôtels par km² ; calme = bruit de la circulation, des établissements et du voisinage selon les habitants.",
    sports: "équipements municipaux (tennis, football, athlétisme, gymnases, piscines). Les salles privées et le padel ne sont pas encore inclus." } },
  es: { name: "Ámsterdam", station: "parada", toggle: "Mostrar las líneas de tranvía, metro y tren", notes: {
    rent: "estimación: mitad del alquiler medio del mercado libre por barrio (encuesta municipal Wonen in Amsterdam 2025, dividido entre la superficie media estimada), mitad de los precios de venta por m² (Woningwaarde 2025). El nivel es el de los anuncios (28,56 €/m², Pararius, tercer trimestre de 2026). No vale para la vivienda social. Gastos estimados aparte (1,5 €/m²). Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "101 barrios (wijken) con los límites oficiales del Ayuntamiento. Quedan fuera Weesp, Driemond y la zona rural de Waterland, lejos del centro, y las zonas portuarias casi sin habitantes.",
    metro: "tranvía, metro (5 líneas) y trenes NS entre estaciones de la ciudad. Tiempos medios de los horarios oficiales (GVB, NS y otros operadores, junio de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (GVB, NS y otros operadores, junio de 2026), minutos de puerta a puerta con esperas y trasbordos. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "viaje medio 2,40 € (1,16 € de base más 0,217 € por km), abono mensual GVB 129 € (tarifas 2026). Los trenes a Schiphol, Utrecht, Haarlem y Almere son estimaciones. A pie y en bici, cruzar el IJ cuenta 9 minutos de ferry gratuito.",
    safety: "datos reales: delitos registrados por la policía por cada 1.000 habitantes (media de los últimos 3 años) y nota de los residentes a la seguridad por la noche (2025), del Ayuntamiento (BBGA). Las dos clasificaciones pesan igual y dan 5 tramos. En el centro, los muchos visitantes elevan los delitos por habitante.",
    prefs: "notas de 1 a 5 con datos del Ayuntamiento (BBGA): zonas verdes = opinión de los residentes, distancia a un parque y superficie verde; vida nocturna = bares, restaurantes y hoteles por km²; tranquilidad = ruido del tráfico, de los locales y del vecindario según los residentes.",
    sports: "instalaciones municipales (tenis, fútbol, atletismo, pabellones, piscinas). Los gimnasios privados y el pádel aún no están incluidos." } }
};
CITIES.berlino.loc = {
  en: { name: "Berlin", station: "station", toggle: "Show U-Bahn and S-Bahn lines", notes: {
    rent: "asking rents in 2024 and 2025 listings by area (IBB Wohnungsmarktbericht 2025, medians per Planungsraum from VALUE Marktdatenbank), our average per neighbourhood, excluding charges. Where listings are few, the value is moved towards the district's. In the cheapest areas many listings may come from public housing companies. Service charges estimated separately (€2.7/m²). Per square metre, small homes cost more and large ones less: we take this into account (estimate).",
    areas: "143 Bezirksregionen (LOR 2021) with the official boundaries of the Berlin Senate; only areas with at least 200 residential addresses (Wohnlagen 2024) are included.",
    metro: "U-Bahn (9 lines) and S-Bahn between stations within the city. Average times from official timetables (VBB, December 2026), weekday, leaving between 8 and 9 am, waits and changes included.",
    bus: "official timetables (VBB, December 2026), door-to-door minutes with waits and changes, trams included. Peak-hour frequency: high up to 8 minutes between services, medium up to 15, low beyond that. Delays and traffic not included.",
    fares: "single ticket AB about €3.80 (estimate), Deutschlandticket €63 a month (2026, valid on all public transport in the city). Trains to BER airport and Potsdam are estimates.",
    safety: "real data: crimes against people and homes (robbery, assault, threats, burglary, arson, drugs) per 100,000 residents, average 2024-2025, from the Kriminalitätsatlas of the Berlin Police. Split into 5 bands. In areas with many visitors (Mitte, Alexanderplatz) crime per resident looks higher.",
    prefs: "1-5 scores from OpenStreetMap (via Overture Maps): green = share of parks, gardens and woods in the area; nightlife = bars, clubs and restaurants per km²; quiet = few big roads and few venues. These are our own measures, not residents' opinions.",
    sports: "sports centres are not included in Berlin yet." } },
  fr: { name: "Berlin", station: "station", toggle: "Afficher les lignes de U-Bahn et de S-Bahn", notes: {
    rent: "loyers demandés dans les annonces 2024 et 2025 par zone (IBB Wohnungsmarktbericht 2025, médianes par Planungsraum d'après VALUE Marktdatenbank), notre moyenne par quartier, hors charges. Là où les annonces sont rares, la valeur est rapprochée de celle du district. Dans les zones les moins chères, beaucoup d'annonces peuvent venir de sociétés publiques. Charges estimées à part (2,7 €/m²). Au mètre carré, les petits logements coûtent plus cher et les grands moins : nous en tenons compte (estimation).",
    areas: "143 Bezirksregionen (LOR 2021) avec les limites officielles du Sénat de Berlin ; seules les zones d'au moins 200 adresses résidentielles (Wohnlagen 2024) sont incluses.",
    metro: "U-Bahn (9 lignes) et S-Bahn entre les stations de la ville. Temps moyens d'après les horaires officiels (VBB, décembre 2026), jour de semaine, départ entre 8 h et 9 h, attentes et correspondances comprises.",
    bus: "horaires officiels (VBB, décembre 2026), minutes porte à porte avec attentes et correspondances, tram compris. Fréquence aux heures de pointe : élevée jusqu'à 8 minutes entre deux passages, moyenne jusqu'à 15, faible au-delà. Retards et circulation non inclus.",
    fares: "ticket simple AB environ 3,80 € (estimation), Deutschlandticket 63 € par mois (2026, valable sur tous les transports de la ville). Les trains pour l'aéroport BER et Potsdam sont des estimations.",
    safety: "données réelles : délits contre les personnes et les logements (vols avec violence, coups, menaces, cambriolages, incendies, drogue) pour 100 000 habitants, moyenne 2024-2025, d'après le Kriminalitätsatlas de la police de Berlin. Répartis en 5 tranches. Dans les zones très fréquentées (Mitte, Alexanderplatz), les délits par habitant paraissent plus élevés.",
    prefs: "notes de 1 à 5 issues d'OpenStreetMap (via Overture Maps) : espaces verts = part de parcs, jardins et bois dans la zone ; vie nocturne = bars, clubs et restaurants par km² ; calme = peu de grandes routes et peu d'établissements. Ce sont nos propres mesures, pas l'avis des habitants.",
    sports: "les équipements sportifs ne sont pas encore inclus à Berlin." } },
  es: { name: "Berlín", station: "estación", toggle: "Mostrar las líneas de U-Bahn y S-Bahn", notes: {
    rent: "alquileres pedidos en anuncios de 2024 y 2025 por zona (IBB Wohnungsmarktbericht 2025, medianas por Planungsraum según VALUE Marktdatenbank), nuestra media por barrio, sin gastos. Donde hay pocos anuncios, el valor se acerca al del distrito. En las zonas más baratas muchos anuncios pueden ser de empresas públicas. Gastos estimados aparte (2,7 €/m²). Por metro cuadrado, las viviendas pequeñas cuestan más y las grandes menos: lo tenemos en cuenta (estimación).",
    areas: "143 Bezirksregionen (LOR 2021) con los límites oficiales del Senado de Berlín; solo se incluyen zonas con al menos 200 direcciones residenciales (Wohnlagen 2024).",
    metro: "U-Bahn (9 líneas) y S-Bahn entre estaciones de la ciudad. Tiempos medios de los horarios oficiales (VBB, diciembre de 2026), día laborable, salida entre las 8 y las 9, esperas y trasbordos incluidos.",
    bus: "horarios oficiales (VBB, diciembre de 2026), minutos de puerta a puerta con esperas y trasbordos, tranvía incluido. Frecuencia en hora punta: alta hasta 8 minutos entre servicios, media hasta 15, baja a partir de ahí. Retrasos y tráfico no incluidos.",
    fares: "billete sencillo AB unos 3,80 € (estimación), Deutschlandticket 63 € al mes (2026, válido en todo el transporte público de la ciudad). Los trenes al aeropuerto BER y a Potsdam son estimaciones.",
    safety: "datos reales: delitos contra las personas y las viviendas (robos con violencia, lesiones, amenazas, allanamientos, incendios, drogas) por cada 100.000 habitantes, media 2024-2025, del Kriminalitätsatlas de la Policía de Berlín. Divididos en 5 tramos. En zonas con muchos visitantes (Mitte, Alexanderplatz) los delitos por habitante parecen más altos.",
    prefs: "notas de 1 a 5 de OpenStreetMap (vía Overture Maps): zonas verdes = proporción de parques, jardines y bosques en la zona; vida nocturna = bares, clubes y restaurantes por km²; tranquilidad = pocas vías grandes y pocos locales. Son medidas nuestras, no opiniones de los residentes.",
    sports: "las instalaciones deportivas aún no están incluidas en Berlín." } }
};
// orari veri (src/orari.js, tools/build_orari.js): tempi dei mezzi porta a porta e frequenza delle linee
Object.keys(CITIES).forEach(function (k) {
  var C = CITIES[k], o = typeof ORARI !== "undefined" && ORARI[k];
  if (o) C.params.orari = { t: o, nils: C.nils, places: C.places };
});
if (typeof module !== "undefined") module.exports = { CITIES: CITIES };
