// Casa per due: tempi e gusti di entrambi, una casa sola, chi sta peggio pesa di più.
const assert = require("assert"), { M, CITIES, params } = require("../tools/sim/load.js");
const C = CITIES.milano, P = Object.assign(params("milano"), { evo: M.EVO, centre: C.defaultPlace }), modes = { metro: true, bus: true, walk: true };
const me = (place, x) => Object.assign({ sqm: 60, budget: 1600, valueOfTimeHour: 15, modes: modes, trips: [{ label: "Lavoro", place: place, perMonth: 20 }], prefs: { safety: 10 } }, x);
const run = (p) => M.rank(p, C.nils, P, C.places, C.sports), of = (r, id) => r.all.find((x) => x.nil.id === id);
const A = me("Bicocca Università"), B = me("Bocconi"), a = run(A), b = run(B), ab = run(Object.assign({}, A, { mate: B })), ba = run(Object.assign({}, B, { mate: A }));
ab.all.forEach((x) => { const p = of(a, x.nil.id), q = of(b, x.nil.id);
  assert.strictEqual(x.housing, p.housing); assert(Math.abs(x.hours - p.hours - q.hours) < 1e-9); assert.strictEqual(x.trips.length, 2); assert(x.trips[0].who === 0 && x.trips[1].who === 1);
  assert(Math.abs(x.timeCost - p.timeCost - q.timeCost - Math.abs(p.timeCost - q.timeCost) / 2) < 1e-9); });
assert.deepStrictEqual(ab.top.map((x) => x.nil.id), ba.top.map((x) => x.nil.id), "l'ordine non dipende da chi invita");
const worst = (r) => Math.max.apply(null, r.people.map((q) => q.hours)); // il compromesso non lascia nessuno peggio che nella scelta dell'altro
assert(worst(ab.top[0]) <= Math.max(worst(of(ab, a.top[0].nil.id)), worst(of(ab, b.top[0].nil.id))));
const same = run(Object.assign({}, A, { mate: A })); assert(same.top[0].people[0].hours === same.top[0].people[1].hours);
console.log("OK", a.top[0].nil.name, "+", b.top[0].nil.name, "->", ab.top.map((x) => x.nil.name + " " + x.trips.map((t) => t.oneWayMin).join("/")).join(", "));
