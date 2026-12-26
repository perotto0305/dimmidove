// Test Amsterdam: carica i dati come nel browser e verifica classifica, tragitti e traghetto sull'IJ.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.amsterdam;
assert.strictEqual(C.nils.length, 101);
C.nils.forEach((n) => {
  ["green", "nightlife", "quiet", "safety"].forEach((k) => assert(n[k] >= 1 && n[k] <= 5, n.name + " " + k));
  assert(n.rentSqm > 15 && n.rentSqm < 45 && n.poly.length > 3, n.name);
});
Object.values(C.places).forEach((p) => p.hub && p.via.forEach((v) => assert(C.places[v], "via sconosciuta: " + v)));
const P = Object.assign({}, require("../src/data.js").DEFAULTS, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 50, budget: 1800, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "Zuidas (Amsterdam Zuid)", perMonth: 20 }, { label: "Tennis", place: { sport: "tennis", name: "Tennis" }, perMonth: 4 },
          { label: "Volo", place: "Aeroporto Schiphol", perMonth: 1 }],
  prefs: { green: 20, nightlife: 0, quiet: 10 } };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5);
r.top.forEach((x, i) => { assert(!x.overBudget); if (i) assert(x.total >= r.top[i - 1].total); });
const pl = (n) => ({ lat: C.places[n].lat, lon: C.places[n].lon });
const leg = M.metroLeg(pl("Amsterdam Centraal"), pl("Zuidas (Amsterdam Zuid)"), P);
assert(leg.min > 11 && leg.min < 25, "Centraal -> Zuid " + leg.min);
const leg2 = M.metroLeg(pl("Leidseplein"), pl("Bijlmer ArenA"), P);
assert(leg2.min > 20 && leg2.min < 45, "Leidseplein -> Bijlmer " + leg2.min);
// in bici: da NDSM al centro si paga il traghetto, tra due punti a sud dell'IJ no
const bike = Object.assign({}, prof, { modes: { bike: true }, trips: [{ label: "x", place: "Dam (centro)", perMonth: 1 }] });
const min = (name) => M.rank(Object.assign({}, bike, { budget: 1e6 }), C.nils, P, C.places, C.sports).all.find((x) => x.nil.name.startsWith(name)).trips[0].oneWayMin;
const noFerry = (name) => { const Q = Object.assign({}, P, { ferry: null }); return M.rank(Object.assign({}, bike, { budget: 1e6 }), C.nils, Q, C.places, C.sports).all.find((x) => x.nil.name.startsWith(name)).trips[0].oneWayMin; };
C.nils.forEach((n) => { const nm = n.name, north = nm.endsWith("(Noord)"); assert.strictEqual(min(nm) - noFerry(nm), north ? 9 : 0, "traghetto " + nm); });
console.log("Top:", r.top.map((x) => x.nil.name + " " + Math.round(x.total) + "€").join(", "));
console.log("Centraal -> Zuid:", Math.round(leg.min), "min", leg.from, "->", leg.to);
console.log("Leidseplein -> Bijlmer:", Math.round(leg2.min), "min", leg2.from, "->", leg2.to);
console.log("Tennis per la prima:", r.top[0].trips.find((t) => t.facility).facility);
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
