// Orari veri (src/orari.js): dati coerenti con le città, tempi sensati, ripiego sulla stima quando mancano.
const assert = require("assert"), { M, CITIES, params } = require("../tools/sim/load.js");
Object.keys(CITIES).forEach((c) => {
  const C = CITIES[c], O = C.params.orari && C.params.orari.t; assert(O, c + ": mancano gli orari");
  const n = C.nils.length, a = (O.z ? O.z.length : n) + O.p.length;
  assert.strictEqual(O.b.length, n * a, c + " b"); assert.strictEqual(O.m.length, n * a); assert.strictEqual(O.bl.length, 2 * n * a); assert.strictEqual(O.ml.length, 2 * n * a);
  O.p.forEach((k) => assert(C.places[k], c + ": luogo sparito " + k));
  Object.keys(C.metro.paths).forEach((l) => { assert(O.hop[l], c + ": tratte " + l); C.metro.paths[l].forEach((q, i) => assert.strictEqual(O.hop[l][i].length, q.length - 1)); });
  const P = params(c), seen = { bus: 0, line: 0, mix: 0 }, prof = (modes) => ({ sqm: 50, budget: 0, valueOfTimeHour: 15, modes: modes, trips: O.p.slice(0, 6).map((k) => ({ label: k, place: k, perMonth: 20 })), prefs: {} });
  const run = (modes, Q) => M.rank(prof(modes), C.nils, Q || P, C.places, C.sports).all, by = {}; run({ metro: true }).forEach((x) => { by[x.nil.id] = x; });
  const both = {}; run({ metro: true, bus: true }).forEach((x) => { both[x.nil.id] = x; });
  run({ bus: true }).forEach((x) => x.trips.forEach((t, i) => {
    assert(t.oneWayMin >= 1 && t.oneWayMin < 400, c + " " + x.nil.name + " " + t.label + " " + t.oneWayMin);
    if (/^bus/.test(t.mode)) { seen.bus++; if (t.line) { seen.line++; assert(t.line.h >= 1 && t.line.h <= 60 && t.line.k <= 1 && t.line.n); } }
    const b = both[x.nil.id].trips[i]; if (/^(bus \+|treno)/.test(b.mode)) seen.mix++;
    assert(b.oneWayMin <= t.oneWayMin && b.oneWayMin <= by[x.nil.id].trips[i].oneWayMin, "più mezzi non possono allungare: " + c + " " + x.nil.name + " " + t.label);
  }));
  // bus e metro insieme, o treno: contati su tutti i luoghi (a Parigi sono pochi e un campione può non averne)
  const mixed = O.p.reduce((s, k) => s + C.nils.filter((z) => /^(bus \+|treno)/.test(M.bestLeg(z, k, { valueOfTimeHour: 15, modes: { metro: true, bus: true } }, P, C.places, []).mode)).length, 0);
  assert(seen.line > seen.bus * 0.2 && mixed > n * O.p.length * 0.01, c + JSON.stringify(seen) + mixed);
  // minuti tra strada e binario: uno per stazione, contati a salire e a scendere
  assert.strictEqual(O.acc.length, C.metro.stations.length, c + " acc"); assert(O.acc.every((v) => v >= 0 && v <= 50) && O.acc.some((v) => v > 0), c + " acc");
  { const z = C.nils.find((q) => M.metroLeg(q, C.places[O.p[0]], P)), a = M.metroLeg(z, C.places[O.p[0]], P), Q = Object.assign({}, P, { stationAcc: O.acc.map(() => 0) }), b = M.metroLeg(z, C.places[O.p[0]], Q); assert(a.min >= b.min && a.min - b.min <= 10, c + " accesso"); }
  // punto qualunque, vicino a un luogo noto: tempo simile; senza orari: stima
  const k = O.p[0], p = C.places[k], one = (pl, Q) => M.rank({ sqm: 50, budget: 0, valueOfTimeHour: 15, modes: { bus: true }, trips: [{ label: "x", place: pl, perMonth: 20 }], prefs: {} }, C.nils, Q || P, C.places, C.sports).all.slice().sort((q, r) => (q.nil.id < r.nil.id ? -1 : 1)).map((x) => x.trips[0].oneWayMin);
  const e = one(k), f = one({ lat: p.lat + 0.001, lon: p.lon, name: "punto" }), d = e.map((v, i) => Math.abs(v - f[i])).sort((q, r) => q - r);
  assert(d[d.length >> 1] <= 8, c + ": punto vicino, differenza mediana " + d[d.length >> 1]);
  assert(one(k, Object.assign({}, P, { orari: null })).every((v) => v > 0));
  console.log(c, "bus con linea", seen.line, "su", seen.bus, "| bus e metro o treno", seen.mix, "| punto vicino ±" + d[d.length >> 1]);
});
const mi = CITIES.milano, t = (z, k) => M.rank({ sqm: 50, budget: 0, valueOfTimeHour: 15, modes: { metro: true, bus: true }, trips: [{ label: "x", place: k, perMonth: 20 }], prefs: {} }, mi.nils.filter((n) => n.name.includes(z)), params("milano"), mi.places, mi.sports).all[0].trips[0];
const pas = t("Rogoredo", "Porta Garibaldi FS"); assert(pas.oneWayMin >= 15 && pas.oneWayMin <= 32, "Passante Rogoredo -> Garibaldi " + pas.oneWayMin);
// comuni fuori città: ogni minuto viene dagli orari, non dalla distanza (prima Hoboken era a 92 minuti da tutta New York)
const trip = (c, z, k, modes) => { const C = CITIES[c]; return M.rank({ sqm: 50, budget: 0, valueOfTimeHour: 15, modes: modes || { metro: true, bus: true }, trips: [{ label: "x", place: k, perMonth: 20 }], prefs: {} }, C.nils.filter((n) => n.name.includes(z)), params(c), C.places, C.sports).all[0]; };
[["newyork", "West Village", "Hoboken", 20, 45], ["newyork", "Financial District", "Jersey City", 12, 35], ["newyork", "Midtown South", "Newark", 30, 60], ["newyork", "Midtown South", "Hempstead", 55, 110], ["newyork", "St. George", "Wall Street / FiDi", 40, 70],
  ["barcellona", "Dreta de l'Eixample", "Sant Cugat del Vallès", 35, 65], ["barcellona", "Sants", "Sitges", 45, 80], ["parigi", "Saint-Germain-l'Auxerrois", "Versailles", 40, 75]].forEach(([c, z, k, lo, hi]) => {
  const m = trip(c, z, k).trips[0].oneWayMin; assert(m >= lo && m <= hi, z + " -> " + k + " " + m);
});
// l'Hudson non si attraversa a piedi, in bici costa il traghetto, in auto il tunnel
const HB = CITIES.newyork.places["Hoboken"], WV = CITIES.newyork.nils.find((n) => n.name === "West Village"), NP = params("newyork"), bare = Object.assign({}, NP, { ferry: null });
const leg = (m, Q) => M.bestLeg(WV, HB, { modes: m, valueOfTimeHour: 15 }, Q, CITIES.newyork.places, []);
assert.strictEqual(Math.round(leg({ bike: true }, NP).min - leg({ bike: true }, bare).min), 35); assert.strictEqual(Math.round(leg({ car: true }, NP).eur - leg({ car: true }, bare).eur), 8);
assert(!leg({ metro: true }, NP).ticket && leg({ metro: true }, NP).eur === 3.25, "PATH diretto: solo il suo biglietto");
// Londra: la metro profonda costa minuti anche a piedi (controprova con il pianificatore di TfL, dic 2026)
assert(M.stationAccess(CITIES.londra.metro.stations.findIndex((s) => /^Brixton/.test(s.n)), params("londra")) >= 3);
console.log("OK");
