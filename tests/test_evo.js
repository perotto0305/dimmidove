// Evoluzione del modello: senza P.evo nulla cambia; con P.evo la somma delle voci torna e le tre correzioni agiscono.
const assert = require("assert"), { M, CITIES: ALL, params } = require("../tools/sim/load.js");
for (const city in ALL) {
  const C = ALL[city], P = params(city), prof = { sqm: 50, budget: 0, valueOfTimeHour: 15, topN: 5, modes: { metro: true, bus: true, walk: true }, prefs: {}, trips: [{ label: "Lavoro", place: C.defaultPlace, perMonth: 20 }] };
  const a = M.rank(prof, C.nils, P, C.places, C.sports), b = M.rank(prof, C.nils, Object.assign({ evo: M.EVO, centre: C.defaultPlace }, P), C.places, C.sports);
  assert(a.all.every((x) => x.place === 0));
  b.all.forEach((x, i) => {
    assert(Math.abs(x.total - (x.housing + x.timeCost + x.transport - x.prefBonus + x.place)) < 1e-6 && isFinite(x.total));
    assert(x.timeCost >= a.all[i].timeCost - 1e-9 && x.hours === a.all[i].hours);
    assert(x.timeCost < 3 * a.all[i].timeCost + 1e-9);
  });
  assert(Math.abs(b.all.reduce((s, x) => s + x.place, 0)) < 60 * b.all.length, "la voce Posizione è centrata sul quartiere medio");
  assert(b.tied[0] === b.top[0] && M.beats(b.top[0], b.top[0]) === 1 && Math.abs(M.beats(b.all[0], b.all[1]) + M.beats(b.all[1], b.all[0]) - 1) < 1e-6);
  const safe = M.rank(Object.assign({}, prof, { prefs: { safety: 10 } }), C.nils, Object.assign({ evo: M.EVO, centre: C.defaultPlace }, P), C.places, C.sports);
  safe.all.forEach((x) => { const s = x.nil.safety || 3; assert(s < 3 ? x.prefBonus < 0 : s > 3 ? x.prefBonus > 0 : x.prefBonus === 0); });
  const none = M.rank(Object.assign({}, prof, { trips: [] }), C.nils, Object.assign({ evo: M.EVO, centre: C.defaultPlace }, P), C.places, C.sports);
  assert(none.all.every((x) => x.place === 0), "senza luoghi niente voce Posizione");
  console.log(city, "1a prima:", a.top[0].nil.name, "| dopo:", b.top[0].nil.name);
}
console.log("OK");
