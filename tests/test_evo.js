// Evoluzione 1: senza P.evo nulla cambia; con P.evo la somma delle voci torna e le tre correzioni agiscono.
const assert = require("assert"), { M, CITIES: ALL, params } = require("../tools/sim/load.js");
for (const city in ALL) {
  const C = ALL[city], P = params(city), prof = { sqm: 50, budget: 0, valueOfTimeHour: 15, topN: 5, modes: { metro: true, bus: true, walk: true }, prefs: {}, trips: [{ label: "Lavoro", place: C.defaultPlace, perMonth: 20 }] };
  const a = M.rank(prof, C.nils, P, C.places, C.sports), b = M.rank(prof, C.nils, Object.assign({ evo: M.EVO, centre: C.defaultPlace }, P), C.places, C.sports);
  assert(a.all.every((x) => x.place === 0));
  b.all.forEach((x, i) => {
    assert(Math.abs(x.total - (x.housing + x.timeCost + x.transport - x.prefBonus + x.place)) < 1e-6 && isFinite(x.total));
    assert(x.place >= 0 && x.timeCost >= a.all[i].timeCost - 1e-9 && x.hours === a.all[i].hours);
    if (x.trips[0].oneWayMin < 40) assert(Math.abs(x.timeCost - a.all[i].timeCost) < 1e-9);
  });
  const none = M.rank(Object.assign({}, prof, { trips: [] }), C.nils, Object.assign({ evo: M.EVO, centre: C.defaultPlace }, P), C.places, C.sports);
  assert(none.all.every((x) => x.place === 0), "senza luoghi niente voce Posizione");
  console.log(city, "1a prima:", a.top[0].nil.name, "| dopo:", b.top[0].nil.name);
}
console.log("OK");
