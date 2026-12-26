// Test Parigi: carica i dati come nel browser e verifica classifica e tragitti.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.parigi;
assert.strictEqual(C.nils.length, 80);
const P = Object.assign({}, require("../src/data.js").DEFAULTS, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 50, budget: 1500, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "La Défense", perMonth: 20 }, { label: "Tennis", place: { sport: "tennis", name: "Tennis" }, perMonth: 4 },
          { label: "Volo", place: "Aeroporto Charles de Gaulle", perMonth: 1 }],
  prefs: { green: 20, nightlife: 0, quiet: 10 } };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5);
r.top.forEach((x, i) => { assert(!x.overBudget); if (i) assert(x.total >= r.top[i - 1].total); });
const leg = M.metroLeg({ lat: 48.8620, lon: 2.3470 }, { lat: 48.8920, lon: 2.2380 }, P);
assert(leg && leg.min > 10 && leg.min < 35, "Châtelet -> La Défense " + (leg && leg.min));
const leg2 = M.metroLeg({ lat: 48.8809, lon: 2.3553 }, { lat: 48.8414, lon: 2.3207 }, P);
assert(leg2 && leg2.min > 12 && leg2.min < 40, "Gare du Nord -> Montparnasse " + (leg2 && leg2.min));
console.log("Top:", r.top.map((x) => x.nil.name + " " + Math.round(x.total) + "€").join(", "));
console.log("Châtelet -> La Défense:", Math.round(leg.min), "min", leg.from, "->", leg.to);
console.log("Gare du Nord -> Montparnasse:", Math.round(leg2.min), "min", leg2.from, "->", leg2.to);
console.log("Tennis per la prima:", r.top[0].trips.find((t) => t.facility).facility);
console.log("Affitto 50 m² prima zona:", Math.round(r.top[0].housing), "€");
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
