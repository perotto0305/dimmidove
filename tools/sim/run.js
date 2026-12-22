// Stress test: migliaia di profili tipici per città. Uso: node tools/sim/run.js <città> <n> <file.json>
// Con MODEL=/percorso/model.js si prova una versione diversa del modello sugli stessi identici profili.
const fs = require("fs"), { M, CITIES: ALL, params } = require("./load.js");
const [, , city, N, out] = process.argv, C = ALL[city], P = params(city), nils = C.nils;
if (process.env.EVO) { P.evo = JSON.parse(process.env.EVO); P.centre = C.defaultPlace; } // es. EVO='{"life":8}'
let seed = 7; for (const ch of city) seed = seed * 31 + ch.charCodeAt(0) | 0;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], U = (a, b) => a + (b - a) * rnd(), chance = (p) => rnd() < p;
const quant = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))], med = quant(nils.map((n) => n.rentSqm), 0.5);
const UNI = { milano: ["Politecnico Leonardo", "Politecnico Bovisa", "Bocconi", "Bicocca Università"], barcellona: ["Zona Universitària", "Universitat Pompeu Fabra (Ciutadella)", "Hospital Clínic"], newyork: ["Columbia University", "NYU (Washington Square)"],
  parigi: ["Sorbonne (Quartier Latin)", "Sciences Po (Saint-Germain)", "Cité Universitaire"], londra: ["Imperial College (South Kensington)", "UCL (Bloomsbury)", "LSE (Holborn)", "King's College (Strand)", "Queen Mary (Mile End)"], amsterdam: ["UvA Roeterseiland", "UvA Science Park", "Vrije Universiteit (VU)", "HvA Amstelcampus"] }[city];
// budget di uno studente per la casa, valuta locale (ordine di grandezza di una stanza)
const STUD = { milano: [500, 850], barcellona: [450, 800], newyork: [1000, 1700], parigi: [600, 1000], londra: [750, 1200], amsterdam: [650, 1100] }[city];
const keys = Object.keys(C.places), hubs = keys.filter((k) => C.places[k].hub), towns = keys.filter((k) => C.places[k].comune), inCity = keys.filter((k) => !C.places[k].hub && !C.places[k].comune), jobs = inCity.filter((k) => !UNI.includes(k) && !/^Aeroport/.test(k));
const sports = [...new Set((C.sports || []).map((s) => s.c))], ctr = C.places[C.defaultPlace], km = M.haversineKm;
const T = (label, place, perMonth) => ({ label, place, perMonth });
const KINDS = {
  "ufficio, solo lavoro": () => ({ sqm: U(40, 65), f: U(.8, 1.7), trips: [T("Lavoro", pick(jobs), 20)] }),
  "ufficio + vita sociale": () => ({ sqm: U(40, 65), f: U(.8, 1.7), trips: [T("Lavoro", pick(jobs), 20), T("Amici", pick(inCity), 6)].concat(sports.length ? [T("Sport", { sport: pick(sports) }, 8)] : []) }),
  "ibrido (2-3 giorni)": () => ({ sqm: U(45, 75), f: U(.8, 1.6), trips: [T("Lavoro", pick(jobs), 10), T("Amici", pick(inCity), 6)] }),
  "lavoro fuori città": () => ({ sqm: U(45, 70), f: U(.8, 1.6), trips: [T("Lavoro", pick(towns), 20)].concat(chance(.5) ? [T("Amici", pick(inCity), 6)] : []) }),
  "coppia, due lavori": () => { const a = pick(jobs); let b = pick(jobs.concat(towns)); while (b === a) b = pick(jobs); return { sqm: U(60, 85), f: U(.9, 1.6), couple: true, trips: [T("Lavoro A", a, 20), T("Lavoro B", b, 20)] }; },
  "famiglia": () => ({ sqm: U(80, 110), f: U(.9, 1.5), pref: { green: 20, quiet: 20, safety: 20, nightlife: 0 }, trips: [T("Lavoro", pick(jobs), 18), T("Nonni", pick(inCity.concat(towns)), 6)] }),
  "studente": () => ({ sqm: U(25, 35), budget: U(STUD[0], STUD[1]), trips: [T("Università", pick(UNI), 18), T("Amici", pick(inCity), 8)] }),
  "viaggia spesso": () => ({ sqm: U(40, 60), f: U(.9, 1.7), trips: [T("Lavoro", pick(jobs), 12), T("Volo", pick(hubs.length ? hubs : inCity), 5)] })
};
const byCtr = nils.map((n) => km(n, ctr)).sort((a, b) => a - b), pct = (sorted, v) => sorted.findIndex((x) => x >= v) / (sorted.length - 1), byRent = nils.map((n) => n.rentSqm).sort((a, b) => a - b);
const rows = [], names = Object.keys(KINDS);
for (let i = 0; i < +N; i++) {
  const kind = names[i % names.length], k = KINDS[kind](), sqm = Math.round(k.sqm / 5) * 5;
  const budget = Math.round((k.budget || sqm * (med + P.condoPerSqm) * k.f) / 50) * 50;
  const some = () => (chance(.6) ? 0 : pick([10, 20, 40]));
  const prof = { sqm, budget, valueOfTimeHour: pick([8, 15, 15, 25, 40]), topN: 5, couple: !!k.couple, trips: k.trips, carParkingPerTrip: 0, excludeUnsafe: false, avoid: [],
    modes: { metro: true, bus: true, walk: true, bike: chance(city === "amsterdam" ? .9 : .2), car: false }, prefs: k.pref || { green: some(), nightlife: some(), quiet: some(), safety: some() || +process.env.SAFE0 || 0 } }; // SAFE0 = peso della sicurezza per chi non sceglie nulla
  const noise = nils.map(() => 1 + (rnd() + rnd() + rnd() - 1.5) * 0.2), r = M.rank(prof, nils, P, C.places, C.sports), b = r.top[0];
  const row = { kind, vot: prof.valueOfTimeHour, sqm, budget, prefs: prof.prefs, trips: prof.trips, n: r.eligible.length };
  if (b) {
    const mins = b.trips.map((t) => t.oneWayMin), main = b.trips.filter((t) => t.perMonth >= 10).map((t) => t.oneWayMin), e = r.eligible;
    const main0 = prof.trips[0], d0 = typeof main0.place === "string" && !C.places[main0.place].hub ? km(b.nil, C.places[main0.place]) : null;
    // incertezza sugli affitti (circa ±10%): quante volte la 1ª resta 1ª o nelle prime 5
    const ix = new Map(nils.map((n, j) => [n.id, j])), e2 = r.all.filter((x) => !x.excluded).map((x) => ({ id: x.nil.id, h: x.rent * noise[ix.get(x.nil.id)] + x.condo, t: x.total + x.rent * (noise[ix.get(x.nil.id)] - 1) })).filter((x) => x.h <= budget).sort((a, c) => a.t - c.t);
    Object.assign(row, { top: b.nil.name, safety: b.nil.safety || 3, ctrKm: +km(b.nil, ctr).toFixed(2), ctrPct: +pct(byCtr, km(b.nil, ctr)).toFixed(3), rentPct: +pct(byRent, b.nil.rentSqm).toFixed(3), housing: Math.round(b.housing), total: Math.round(b.total), hours: +b.hours.toFixed(1), main, mins, d0: d0 === null ? null : +d0.toFixed(2),
      rent: Math.round(b.rent), tot0: b.housing + b.timeCost + b.transport - b.prefBonus, cheapest: b === r.ref.cheapest, cheapRank: e.slice().sort((p, q) => p.housing - q.housing).indexOf(b) / Math.max(1, e.length - 1),
      tied: r.tied ? r.tied.length : 1, noiseTied: e2.length && r.tied ? r.tied.some((x) => x.nil.id === e2[0].id) : false, tie: e.filter((x) => x.total <= b.total * 1.03).length, spread: Math.max(...r.top.map((x) => km(x.nil, b.nil))), top5: r.top.map((x) => x.nil.name), noise1: e2.length ? e2[0].id === b.nil.id : false, noise5: e2.slice(0, 5).some((x) => x.id === b.nil.id),
      bestMain: Math.min(...e.map((x) => Math.max(...x.trips.filter((t) => t.perMonth >= 10).map((t) => t.oneWayMin)))) });
  }
  rows.push(row);
}
fs.writeFileSync(out, JSON.stringify(rows)); console.log(city, rows.length);
