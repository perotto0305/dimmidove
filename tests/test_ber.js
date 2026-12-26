// Test Berlino: carica i dati come nel browser e verifica zone, classifica, tragitti U-Bahn/S-Bahn e luoghi.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.berlino;
assert(C.nils.length >= 140 && C.nils.length <= 143, "zone " + C.nils.length);
C.nils.forEach((n) => {
  ["green", "nightlife", "quiet", "safety"].forEach((k) => assert(n[k] >= 1 && n[k] <= 5, n.name + " " + k));
  assert(n.rentSqm > 10 && n.rentSqm < 30 && n.poly.length > 3, n.name);
  assert(n.lat > C.bounds.latMin && n.lat < C.bounds.latMax && n.lon > C.bounds.lonMin && n.lon < C.bounds.lonMax, "fuori dai confini " + n.name);
});
Object.values(C.places).forEach((p) => p.hub && p.via.forEach((v) => assert(C.metro.stations.some((s) => s.n === v) || C.places[v], "via sconosciuta: " + v)));
const P = Object.assign({}, require("../src/data.js").DEFAULTS, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 50, budget: 1400, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "Zalando", perMonth: 20 }, { label: "Volo", place: "Aeroporto BER", perMonth: 1 }],
  prefs: { green: 20, nightlife: 10, quiet: 0 } };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5);
r.top.forEach((x, i) => { assert(!x.overBudget); if (i) assert(x.total >= r.top[i - 1].total); });
const pl = (n) => ({ lat: C.places[n].lat, lon: C.places[n].lon });
const leg = M.metroLeg(pl("Alexanderplatz"), pl("Zoologischer Garten (Breitscheidplatz)"), P);
assert(leg.min > 8 && leg.min < 22, "Alexanderplatz -> Zoo " + leg.min);
const leg2 = M.metroLeg(pl("Rathaus Spandau"), pl("Ostkreuz"), P);
assert(leg2.min > 30 && leg2.min < 60, "Spandau -> Ostkreuz " + leg2.min);
console.log("Top:", r.top.map((x) => x.nil.name + " " + Math.round(x.total) + "€").join(", "));
console.log("Alexanderplatz -> Zoo:", Math.round(leg.min), "min;", "Spandau -> Ostkreuz:", Math.round(leg2.min), "min");
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
