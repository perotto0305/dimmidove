// Test Londra: carica i dati come nel browser e verifica classifica, tragitti e sport senza centri.
const fs = require("fs"), path = require("path"), assert = require("assert");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "osm_sports.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(__dirname, "../src", f), "utf8").replace(/if \(typeof module[^\n]*/g, ""));
global.window = globalThis;
const M = require("../src/model.js");
const C = CITIES.londra;
assert(C.nils.length > 500);
const P = Object.assign({}, require("../src/data.js").DEFAULTS, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min });
const prof = { sqm: 50, budget: 2000, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, walk: true, bike: false, car: false }, carParkingPerTrip: 0,
  trips: [{ label: "Lavoro", place: "Canary Wharf", perMonth: 20 }, { label: "Università", place: "UCL (Bloomsbury)", perMonth: 8 },
          { label: "Palestra", place: { sport: "palestra", name: "Palestra" }, perMonth: 8 }, { label: "Volo", place: "Aeroporto Gatwick", perMonth: 1 }],
  prefs: { green: 20, nightlife: 0, quiet: 10 } };
const r = M.rank(prof, C.nils, P, C.places, C.sports);
assert.strictEqual(r.top.length, 5, "classifica vuota: lo sport senza centri non deve escludere le zone");
r.top.forEach((x, i) => { if (i) assert(x.total >= r.top[i - 1].total); });
const leg = M.metroLeg({ lat: 51.5308, lon: -0.1238 }, { lat: 51.5054, lon: -0.0235 }, P);
assert(leg && leg.min > 12 && leg.min < 40, "King's Cross -> Canary Wharf " + (leg && leg.min));
const leg2 = M.metroLeg({ lat: 51.4627, lon: -0.1145 }, { lat: 51.5152, lon: -0.1419 }, P);
assert(leg2 && leg2.min > 8 && leg2.min < 30, "Brixton -> Oxford Circus " + (leg2 && leg2.min));
// aeroporti con più stazioni: ognuno parte dalla stazione comoda per chi ci abita vicino
const air = (lat, lon, a) => M.bestLeg({ id: "x", lat: lat, lon: lon }, "Aeroporto " + a, prof, P, C.places, []);
const from = (lat, lon, a, st, lo, hi) => { const l = air(lat, lon, a); assert(l.hub.note.includes("da " + st), a + ": " + l.mode); assert(l.min > lo && l.min < hi, a + " " + l.min); };
from(51.4600, -0.1680, "Gatwick", "Clapham Junction", 28, 50);
from(51.5000, -0.0900, "Gatwick", "London Bridge", 32, 50);
from(51.5290, -0.1290, "Luton", "St Pancras", 36, 55);
from(51.5510, -0.1960, "Luton", "West Hampstead", 36, 55);
from(51.5150, -0.0780, "Stansted", "Liverpool Street", 50, 65);
from(51.5860, -0.0700, "Stansted", "Tottenham Hale", 38, 60);
// aree: ogni zona sta in una e una sola area, con testi in tutte le lingue
const seen = new Set();
C.areas.list.forEach((a) => {
  a.ids.forEach((id) => { assert(!seen.has(id), "zona in due aree: " + id); seen.add(id); });
  ["it", "en", "fr", "es"].forEach((l) => assert(a.ref[l], a.names + " senza testo " + l));
  assert(a.names.length && a.polys.length);
});
assert(C.nils.every((n) => seen.has(n.id)) && seen.size === C.nils.length, "zone senza area");
console.log("Top:", r.top.map((x) => x.nil.name + " £" + Math.round(x.total)).join(", "));
console.log("King's Cross -> Canary Wharf:", Math.round(leg.min), "min", leg.from, "->", leg.to);
console.log("Brixton -> Oxford Circus:", Math.round(leg2.min), "min", leg2.from, "->", leg2.to);
console.log("Affitto 50 m² prima zona: £" + Math.round(r.top[0].housing));
console.log("OK, idonei:", r.eligible.length, "/", r.all.length);
