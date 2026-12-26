// Test Barcellona: carica i dati come nel browser e verifica la classifica.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.barcellona;
const P = Object.assign({}, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 60, budget: 1400, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "22@ Poblenou", perMonth: 20 }, { label: "Padel", place: { sport: "padel", name: "Padel" }, perMonth: 4 },
          { label: "Volo", place: "Aeroporto El Prat T1", perMonth: 1 }],
  prefs: { green: 20, nightlife: 0, quiet: 10 } };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5);
r.top.forEach((x, i) => { assert(!x.overBudget); if (i) assert(x.total >= r.top[i - 1].total); });
const leg = M.metroLeg({ lat: 41.3870, lon: 2.1701 }, { lat: 41.4036, lon: 2.1744 }, Object.assign({}, require("../src/data.js").DEFAULTS, P));
assert(leg && leg.min > 8 && leg.min < 30, "Catalunya -> Sagrada Família " + (leg && leg.min));
console.log("Top:", r.top.map((x) => x.nil.name + " " + Math.round(x.total) + "€").join(", "));
console.log("Catalunya -> Sagrada Família:", Math.round(leg.min), "min", leg.from, "->", leg.to);
console.log("Padel per la prima:", r.top[0].trips.find((t) => t.facility).facility);
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
