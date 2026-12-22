// Quanto conta un solo luogo? node tools/sim/one_place.js  (oggi e con l'evoluzione, sugli stessi casi)
const { M, CITIES: ALL, params } = require("./load.js"), EVO = process.env.EVO ? JSON.parse(process.env.EVO) : M.EVO, km = M.haversineKm;
for (const city of (process.argv[2] || "milano,barcellona,londra").split(",")) {
  const C = ALL[city], ctr = C.places[C.defaultPlace], ks = Object.keys(C.places).filter((k) => !C.places[k].hub && !/^Aeroport/.test(k)), inn = ks.filter((k) => !C.places[k].comune);
  const far = C.nils.map((n) => km(n, ctr)).sort((a, b) => a - b)[Math.floor(C.nils.length * .8)], q = C.nils.map((n) => n.rentSqm).sort((a, b) => a - b), med = q[q.length >> 1];
  for (const evo of (process.env.EVO ? [EVO] : [null, EVO])) {
    const P = Object.assign(params(city), { evo, centre: C.defaultPlace }), run = (trips) => M.rank({ sqm: 50, budget: Math.round(50 * med * 1.35), valueOfTimeHour: 15, topN: 5, modes: { metro: true, bus: true, walk: true }, trips, prefs: {} }, C.nils, P, C.places, C.sports).top[0].nil;
    let edge = 0, wins = {}, ch = 0, mv = 0, n = 0;
    ks.forEach((k) => { const z = run([{ label: "Lavoro", place: k, perMonth: 20 }]); if (km(z, ctr) >= far) edge++; wins[z.name] = (wins[z.name] || 0) + 1; });
    const step = city === "londra" ? 5 : 2;
    inn.filter((_, i) => i % step === 0).forEach((k) => { const z = run([{ label: "L", place: k, perMonth: 20 }]); ks.filter((_, i) => i % step === 1).forEach((f) => { if (f === k) return; const y = run([{ label: "L", place: k, perMonth: 20 }, { label: "A", place: f, perMonth: 4 }]); n++; if (y !== z) { ch++; mv += km(y, z); } }); });
    const w = Object.entries(wins).sort((a, b) => b[1] - a[1]);
    console.log(city, evo ? "NUOVO" : "OGGI ", "| un solo luogo:", ks.length, "casi, in periferia", Math.round(100 * edge / ks.length) + "%", "zone diverse", w.length, w.slice(0, 3).map((x) => x.join(" ")).join(", "), "| aggiungo 'amici' 4 volte: cambia la 1a", Math.round(100 * ch / n) + "%", "di", (mv / Math.max(1, ch)).toFixed(1), "km");
  }
}
