const assert = require("assert");
const { NIL_DATA, PLACES } = require("../src/data.js");
const M = require("../src/model.js");
const { SPORTS } = require("../src/sports.js");
const prof = {
  sqm: 50, budget: 1500, valueOfTimeHour: 15, topN: 5,
  modes: { metro: true, bus: true, bike: false, walk: true, car: false },
  trips: [
    { label: "Lavoro", place: "Duomo", perMonth: 20 },
    { label: "Tennis", place: { sport: "tennis", name: "Tennis" }, perMonth: 8 },
    { label: "Padel", place: { sport: "padel", name: "Padel" }, perMonth: 4 },
    { label: "Rientro mensile", place: "Aeroporto Malpensa", perMonth: 1 }
  ],
  prefs: { green: 25, nightlife: 0, quiet: 15 }
};
const res = M.rank(prof, NIL_DATA, {}, PLACES, SPORTS);
assert(res.top.length === 5);
for (let i = 1; i < res.top.length; i++) assert(res.top[i].total >= res.top[i-1].total);
assert(res.eligible.every(r => r.housing <= 1500));
// più tempo di viaggio per una zona lontana rispetto al centro
const duomo = res.all.find(r => r.nil.name === "Duomo"), figino = res.all.find(r => r.nil.name === "Figino");
assert(figino.hours > duomo.hours && figino.housing < duomo.housing);
// abbonamento conviene oltre 39/2.2 tratte
assert(res.all.every(r => r.transport >= 0));
res.top.forEach((r, i) => {
  console.log(`${i+1}. ${r.nil.name}: totale ${M.fmtEur(r.total)} | casa ${M.fmtEur(r.housing)} | ${M.fmtH(r.hours)} (${M.fmtEur(r.timeCost)}) | trasporti ${M.fmtEur(r.transport)} | pref ${M.fmtEur(r.prefBonus)}`);
  r.trips.forEach(t => console.log(`     ${t.label}: ${t.mode}, ${t.oneWayMin} min ${t.facility||''}`));
  r.why.forEach(w => console.log("   - " + w));
});
console.log("OK, idonee:", res.eligible.length, "/", res.all.length);
// solo a piedi: deve comunque classificare le zone
const walkOnly = M.rank(Object.assign({}, prof, { modes: { metro: false, bus: false, walk: true, bike: false, car: false } }), NIL_DATA, {}, PLACES, SPORTS);
assert(walkOnly.top.length === 5 && walkOnly.top[0].transport === 13 * 2);
console.log("Solo a piedi:", walkOnly.top.map(r => r.nil.name + " " + M.fmtH(r.hours)).join(", "));

// metro reale: Duomo -> Sesto 1 Maggio deve essere ragionevole (20-45 min) e Sesto deve battere il bus
const P = Object.assign({}, require("../src/data.js").DEFAULTS);
const mm = M.metroLeg({ lat: 45.4642, lon: 9.1900 }, { lat: 45.5410, lon: 9.2390 }, P);
assert(mm && mm.min > 20 && mm.min < 45, JSON.stringify(mm));
console.log("Duomo -> Sesto in metro:", Math.round(mm.min), "min", mm.from, "->", mm.to);
const busOnly = M.rank(Object.assign({}, prof, { modes: { metro: false, bus: true, walk: true, bike: false, car: false } }), NIL_DATA, {}, PLACES, SPORTS);
const metroOnly = M.rank(Object.assign({}, prof, { modes: { metro: true, bus: false, walk: true, bike: false, car: false } }), NIL_DATA, {}, PLACES, SPORTS);
console.log("Solo bus:", busOnly.top.slice(0,3).map(r => r.nil.name).join(", "), "| Solo metro:", metroOnly.top.slice(0,3).map(r => r.nil.name).join(", "));
