// Test New York: carica i dati come nel browser e verifica classifica e tempi della subway.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.newyork;
const P = Object.assign({}, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 50, budget: 3500, valueOfTimeHour: 25, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "Grand Central", perMonth: 22 }, { label: "Tennis", place: { sport: "tennis", name: "Tennis" }, perMonth: 4 },
          { label: "Volo", place: "Aeroporto JFK", perMonth: 1 }],
  prefs: { green: 20, nightlife: 0, quiet: 10, safety: 20 }, excludeUnsafe: true };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5);
r.top.forEach((x) => assert(x.nil.safety > 2 && !x.overBudget));
const D = Object.assign({}, require("../src/data.js").DEFAULTS, P);
const leg = M.metroLeg({ lat: 40.7580, lon: -73.9855 }, { lat: 40.6928, lon: -73.9903 }, D);
assert(leg && leg.min > 12 && leg.min < 35, "Times Sq -> Downtown Brooklyn " + (leg && leg.min));
// aree: ogni zona sta in una e una sola area, con testi in tutte le lingue
const seen = new Set();
C.areas.list.forEach((a) => {
  a.ids.forEach((id) => { assert(!seen.has(id), "zona in due aree: " + id); seen.add(id); });
  ["it", "en", "fr", "es"].forEach((l) => assert(a.ref[l], a.names + " senza testo " + l));
  assert(a.names.length && a.polys.length);
});
assert(C.nils.every((n) => seen.has(n.id)) && seen.size === C.nils.length, "zone senza area");
console.log("Top:", r.top.map((x) => x.nil.name + " $" + Math.round(x.total) + " (" + x.trips[0].oneWayMin + " min)").join(" | "));
console.log("Times Sq -> Downtown Brooklyn:", Math.round(leg.min), "min", leg.from, "->", leg.to);
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
