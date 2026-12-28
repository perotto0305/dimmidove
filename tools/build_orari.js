// Orari veri nell'app: dai GTFS ufficiali calcola i tempi porta a porta del mattino e la frequenza delle linee -> src/orari.js
// Uso: node tools/build_orari.js <cartella con i .zip> [città ...]   (le città non indicate restano come sono nel file)
//
// Per ogni quartiere si parte ogni 3 minuti tra le 8 e le 9 di un giorno feriale e si prende la media: l'attesa di una linea rara pesa quindi per intero.
// Strato "b": solo bus (e tram, dove nell'app stanno con i bus). Strato "m": bus e metro insieme, salvato solo dove conviene di almeno 3 minuti.
// I minuti tra le stazioni della metro vengono riscritti nei file di rete della città (stesse stazioni, tempi dagli orari).
"use strict";
const fs = require("fs"), path = require("path"), extract = require("./orari_gtfs.js"), { M, CITIES, params } = require("./sim/load.js");
const DIR = process.argv[2], ONLY = process.argv.slice(3), OUT = process.env.OUT || path.join(__dirname, "../src/orari.js"); // OUT: file diverso, per calcolare più città insieme e unirle dopo
const ABC = "#$%&'()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~", NO = "!"; // niente " \ < >
let OLD = {};
const DEP0 = 480, DEP1 = 540, STEP = 3, CHANGE = 1;

// class: r = rete metro dell'app, s = superficie (casella "Bus/tram"), x = altri treni (solo insieme agli altri mezzi)
const tram = (t) => t === 0 || (t >= 900 && t < 1000), bus = (t) => t === 3 || (t >= 700 && t < 800) || t === 11, metro = (t) => t === 1 || (t >= 400 && t < 500), rail = (t) => t === 2 || (t >= 100 && t < 200);
const std = (n, t) => (tram(t) ? ["s", "tram"] : bus(t) ? ["s", "bus"] : metro(t) ? ["r", "metro"] : rail(t) ? ["x", "treno"] : null);
// Minuti tra la strada e il binario (acc, per ogni stazione, a salire e a scendere) e cambio minimo tra due treni (chg). Tram e bus: zero, si sale dalla strada.
// Parigi, Berlino e Barcellona: valori tipici di pathways.txt e transfers.txt nei loro orari ufficiali; New York: cambio da transfers.txt della MTA.
// Londra: differenza media misurata con il pianificatore di TfL (dic 2026). Dove manca una fonte (acc di Milano, New York, Amsterdam) media di Parigi e Berlino: STIMA.
const STATION = { milano: { metro: 1.7, treno: 2.1, chg: 2.5 }, barcellona: { metro: 1, treno: 1.5, chg: 1.6 }, newyork: { metro: 1.7, treno: 2.1, chg: 3 }, parigi: { metro: 1.4, treno: 1.7, chg: 2.5 },
  londra: { metro: 4, treno: 3, chg: 4, line: { DLR: 2 } }, amsterdam: { metro: 1.7, treno: 2.1, chg: 2.5 }, berlino: { metro: 2, treno: 2.5, chg: 2.5 } };
const OUTR = { nypath: 1, njrail: 1, nylirr: 1, nymnr: 1 };
const CFG = {
  milano: { zips: ["m", "lomb"], kind: (n, t, z) => (z === "lomb" ? (bus(t) ? null : ["x", "treno"]) : std(n, t)), rail: (n) => n.replace(/^M/, "") },
  barcellona: { zips: ["tmb", "fgc", "cercanias", "tbx", "tbs", "amb"], kind: (n, t, z) => (z === "cercanias" ? (bus(t) ? null : /^R[124]/.test(n) && !/^R1\d/.test(n) ? ["r", "treno"] : ["x", "treno"]) : z === "fgc" ? ["r", "metro"] : t === 7 ? ["r", "metro"] : std(n, t)), rail: (n) => ({ S1: "L6", S2: "L6", S33: "L8", S4: "L8", S8: "L8" })[n] || n.replace(/^(L9|L10|R2)[NS]$/, "$1"), sum: { L6: 1, L8: 1 } },
  // New York: niente bus express (BxM, QM, SIM...), hanno un biglietto a parte molto più caro
// Verso il New Jersey e gli altri comuni (out) contano anche PATH, treni e bus del New Jersey, LIRR e Metro-North; dentro la città no, hanno un biglietto a parte
  newyork: { zips: ["nysub", "nym", "nyb", "nybx", "nyq", "nysi", "nybusco", "siferry"], out: ["nypath", "njrail", "njbus", "nylirr", "nymnr"], kind: (n, t, z) => (z === "siferry" ? ["x", "ferry"] : z === "njbus" ? ["s", "bus"] : OUTR[z] ? ["x", "treno"] : z === "nysub" ? ["r", "metro"] : /^(BXM|BM|QM|SIM|X)\d/i.test(n) ? null : ["s", "bus"]), rail: (n) => ({ S: "GS", H: "H", SIR: "SI" })[n] || n },
  parigi: { zips: ["idfm"], kind: (n, t) => (rail(t) && /^[A-E]$/.test(n) ? ["r", "treno"] : t === 6 || t === 7 ? null : /VAL$/.test(n) ? null : std(n, t)), rail: (n) => (/^[A-E]$/.test(n) ? "RER " + n : "M" + n.replace("B", "bis")) },
  amsterdam: { zips: ["nl"], kind: (n, t) => (tram(t) || metro(t) ? ["r", tram(t) ? "tram" : "metro"] : bus(t) ? ["s", "bus"] : rail(t) && !/euro|direct|nightjet|ice/i.test(n) ? ["r", "treno"] : null), rail: (n) => (/sprinter|intercity/i.test(n) ? "NS" : n) },
  // Berlino: U-Bahn e S-Bahn sono la rete dell'app (le linee S simili stanno insieme, come in tools/build_berlin.py); tram e bus stanno in superficie
  berlino: { zips: ["vbb"], kind: (n, t) => (/^U\d$/.test(n) ? ["r", "metro"] : /^S\d+$/.test(n) ? ["r", "treno"] : t === 1000 || t === 1200 || t === 400 || t === 109 ? null : std(n, t)), rail: (n) => { const g = { S25: "S2", S26: "S2", S42: "S41", S46: "S45", S47: "S45", S75: "S7", S85: "S8", S15: "S1" }[n] || n; return /^S\d+$/.test(n) ? { S41: "S41/S42", S2: "S2/S25/S26", S45: "S45/S46/S47", S7: "S7/S75", S8: "S8/S85" }[g] || g : n; } },
  // Overground ed Elizabeth non sono nel file di Londra: corse ricostruite dai tempi stimati della rete, un treno ogni N minuti (est)
  londra: { zips: ["lon"], est: { Overground: 10, Elizabeth: 5 }, kind: (n, t) => (t === 4 || t === 6 || t === 200 ? null : n === "Tram" ? ["s", "tram"] : /^(DLR|Bakerloo|Central|Circle|District|Hammersmith|Jubilee|Metropolitan|Northern|Piccadilly|Victoria|Waterloo)/.test(n) ? ["r", "metro"] : std(n, t)), rail: (n) => ({ "Hammersmith & City": "H&C", Metropolitan: "Met", "Waterloo & City": "W&C" })[n] || n }
};

const K = Math.PI / 180, km = (a, b, c, d) => { const y = (a - c) * 111.2, x = (b - d) * 111.2 * Math.cos((a + c) / 2 * K); return Math.sqrt(x * x + y * y); };
function grid(pts) { // ricerca dei punti vicini
  const G = new Map(), k = (a, b) => Math.floor(a / 0.006) * 100003 + Math.floor(b / 0.006);
  pts.forEach((p, i) => { const h = k(p[0], p[1]); if (!G.has(h)) G.set(h, []); G.get(h).push(i); });
  return (lat, lon, r) => { const out = [], n = Math.ceil(r / 0.38); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) (G.get(k(lat + i * 0.006, lon + j * 0.006)) || []).forEach((q) => { const d = km(lat, lon, pts[q][0], pts[q][1]); if (d <= r) out.push([q, d]); }); return out; };
}
const enc2 = (v) => (v < 0 ? NO + NO : ABC[Math.floor(v / ABC.length)] + ABC[v % ABC.length]);

function network(feeds, cfg, sta) {
  const stops = [], trips = [], lines = [], lix = {}, seen = new Set();
  feeds.forEach(({ z, d }) => {
    const base = stops.length; d.stops.forEach((s) => stops.push(s));
    d.trips.forEach(([r, dir, a]) => {
      const R = d.routes[r], k = cfg.kind(R[0], R[1], z); if (!k || !R[0]) return;
      const id = k[1] + "|" + R[0]; if (lix[id] === undefined) { lix[id] = lines.length; lines.push({ n: R[0], k: k[1], c: k[0], at: {} }); }
      const st = []; for (let i = 0; i < a.length; i += 3) st.push([a[i] + base, a[i + 1], a[i + 2]]);
      const sig = lix[id] + ":" + st.map((s) => s[0] + "," + s[2]).join(";"); if (seen.has(sig)) return; seen.add(sig); // la stessa corsa pubblicata due volte conta una volta
      trips.push({ l: lix[id], st: st });
    });
  });
  // frequenza: partenze tra le 7:30 e le 9:30 nella stessa direzione alla fermata "tipica" della linea (mediana delle fermate)
  trips.forEach((t) => t.st.slice(0, -1).forEach((s, i) => { if (s[2] >= 450 && s[2] < 570) { const at = lines[t.l].at; const k = s[0] + "/" + t.st[i + 1][0]; at[k] = (at[k] || 0) + 1; } }));
  lines.forEach((l) => { const v = Object.values(l.at).sort((a, b) => a - b); l.h = v.length ? 120 / v[Math.floor(v.length / 2)] : 120; delete l.at; });
  return { stops: stops, trips: trips, lines: lines, sta: sta };
}

function estimated(net, C, est) {
  const ix = C.metro.stations.map((s) => net.stops.push([s.lat, s.lon, s.n]) - 1), min = C.metro.min;
  Object.keys(est).forEach((n) => {
    const l = net.lines.push({ n: n, k: "treno", c: "r", h: est[n], est: true }) - 1;
    C.metro.paths[n].forEach((p, pi) => [0, 1].forEach((back) => { const q = back ? p.slice().reverse() : p; for (let t = 420; t < 600; t += est[n]) { let c = t; const H = OLD.londra && OLD.londra.hop; net.trips.push({ l: l, st: q.map((s, i) => { if (i) c += H ? H[n][pi][back ? q.length - 1 - i : i - 1] : min[q[i - 1]][s]; return [ix[s], c, c]; }) }); } }));
  });
}

// scansione delle corse in ordine di partenza: primo arrivo possibile a ogni fermata
function scanner(net, use, wk, span) { // span: minuti massimi tra la partenza e l'ultima salita
  const C = []; net.trips.forEach((t, ti) => { if (use.includes(net.lines[t.l].c)) for (let i = 1; i < t.st.length; i++) C.push([t.st[i - 1][2], t.st[i][1], t.st[i - 1][0], t.st[i][0], ti]); });
  C.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const n = C.length, dep = new Float32Array(n), arr = new Float32Array(n), from = new Int32Array(n), to = new Int32Array(n), tr = new Int32Array(n);
  C.forEach((c, i) => { dep[i] = c[0]; arr[i] = c[1]; from[i] = c[2]; to[i] = c[3]; tr[i] = c[4]; });
  const used = new Uint8Array(net.stops.length); for (let i = 0; i < n; i++) used[from[i]] = used[to[i]] = 1;
  // minuti tra strada e binario di ogni fermata: il più comodo tra i mezzi che la servono
  const acc = new Float32Array(net.stops.length).fill(1e9), sta = net.sta; net.trips.forEach((t) => { const l = net.lines[t.l]; if (!use.includes(l.c)) return; const v = (sta.line && sta.line[l.n]) || sta[l.k] || 0; t.st.forEach((s) => { if (v < acc[s[0]]) acc[s[0]] = v; }); });
  const chg = (s, q, w) => (acc[s] && acc[q] ? Math.max(sta.chg, w + CHANGE) : w + CHANGE + acc[s] + acc[q]); // tra due binari si resta in stazione, altrimenti si passa dalla strada
  const near = grid(net.stops), same = Float32Array.from(acc, (v) => (v && v < 1e8 ? sta.chg : CHANGE)), foot = net.stops.map((s, i) => (used[i] ? near(s[0], s[1], 0.35).filter((q) => used[q[0]] && q[0] !== i).map((q) => [q[0], chg(i, q[0], q[1] * wk)]) : []));
  const S = new Float32Array(net.stops.length), A = new Float32Array(net.stops.length), T = new Int32Array(net.trips.length), PB = new Int32Array(net.stops.length), PE = new Int32Array(net.stops.length), QB = new Int32Array(net.stops.length), QE = new Int32Array(net.stops.length);
  // access: [[fermata, minuti a piedi]] ; restituisce gli arrivi alle fermate (senza la camminata finale)
  const run = (access, t0) => {
    S.fill(1e9); A.fill(1e9); T.fill(-1); PB.fill(-1); QB.fill(-1);
    access.forEach(([s, w]) => { if (t0 + w < S[s]) S[s] = t0 + w; });
    let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (dep[m] < t0) lo = m + 1; else hi = m; }
    for (let i = lo; i < n; i++) {
      const t = tr[i]; if (T[t] < 0) { if (S[from[i]] > dep[i] || dep[i] > t0 + (span || 110)) continue; T[t] = i; }
      const q = to[i]; if (arr[i] >= A[q]) continue;
      A[q] = arr[i]; QB[q] = T[t]; QE[q] = i;
      if (arr[i] + same[q] < S[q]) { S[q] = arr[i] + same[q]; PB[q] = T[t]; PE[q] = i; }
      const f = foot[q]; for (let j = 0; j < f.length; j++) { const u = f[j][0], v = arr[i] + f[j][1]; if (v < S[u]) { S[u] = v; PB[u] = T[t]; PE[u] = i; } }
    }
    return A;
  };
  // le corse prese per arrivare alla fermata q: [[linea, minuti a bordo]]
  const legs = (q) => { const out = []; let b = QB[q], e = QE[q], g = 0; while (b >= 0 && g++ < 8) { const s = from[b]; out.unshift([net.trips[tr[b]].l, arr[e] - dep[b], s, to[e]]); b = PB[s]; e = PE[s]; } return out; };
  return { run: run, legs: legs, used: used, acc: acc, near: (p, r) => near(p.lat, p.lon, r).filter((q) => used[q[0]]) };
}

// punti di arrivo: i quartieri (a Londra e New York un campione ben distribuito) e i luoghi dell'app
function anchors(C) {
  const MAX = 110; let z = C.nils.map((n, i) => i);
  if (z.length > MAX) { const c = C.places[C.defaultPlace], d = C.nils.map((n) => km(n.lat, n.lon, c.lat, c.lon) + 1.5), best = new Float64Array(z.length).fill(1e9), pick = []; let k = d.indexOf(Math.min(...d)); // più fitti al centro
    while (pick.length < MAX) { pick.push(k); C.nils.forEach((n, i) => { best[i] = Math.min(best[i], km(n.lat, n.lon, C.nils[k].lat, C.nils[k].lon) / Math.sqrt(d[i])); }); k = best.indexOf(Math.max(...best)); } z = pick.sort((a, b) => a - b); }
  const p = Object.keys(C.places).filter((k) => !C.places[k].hub);
  return { z: z, p: p, pts: z.map((i) => C.nils[i]).concat(p.map((k) => C.places[k])) };
}

// i file estratti restano in <cartella>/x2: rifare il calcolo non rilegge gli zip
async function load(z, box) { const f = path.join(DIR, "x2", z + ".json"); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f)); const d = await extract(path.join(DIR, z + ".zip"), box); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); return d; }

async function city(key) {
  const cfg = CFG[key], C = CITIES[key], P = params(key), wk = 1.25 / P.walkKmh * 60, B = C.bounds, all = C.nils.concat(Object.values(C.places).filter((p) => !p.hub));
  const box = [Math.min(B.latMin, ...all.map((p) => p.lat)) - 0.02, Math.max(B.latMax, ...all.map((p) => p.lat)) + 0.02, Math.min(B.lonMin, ...all.map((p) => p.lon)) - 0.03, Math.max(B.lonMax, ...all.map((p) => p.lon)) + 0.03];
  const feeds = await Promise.all(cfg.zips.concat(cfg.out || []).map(async (z) => ({ z: z, d: await load(z, box) })));
  const net = network(feeds.filter((f) => !(cfg.out || []).includes(f.z)), cfg, STATION[key]), netO = cfg.out ? network(feeds, cfg, STATION[key]) : net; feeds.forEach((f) => { f.date = f.d.date; f.d = null; });
  if (cfg.est) estimated(net, C, cfg.est);
  if (process.env.DEBUG) console.log(key, feeds.map((f) => f.z + " " + f.date).join(", "), "fermate", net.stops.length, "corse", net.trips.length);

  // 1. minuti tra le stazioni della rete dell'app
  const st = C.metro.stations, sr = scanner(net, "r", wk), at0 = st.map((s) => sr.near(s, 0.25)), stAcc = at0.map((a) => (a.length ? Math.min(...a.map((q) => sr.acc[q[0]])) : 0)), at = at0.map((a, i) => a.map((q) => [q[0], sr.acc[q[0]] - stAcc[i]])), old = C.metro.min, neu = old.map((r) => r.slice()), hours = []; for (let t = DEP0; t < DEP1; t += STEP) hours.push(t);
  let miss = 0;
  st.forEach((s, i) => {
    if (!at[i].length) { miss++; return; }
    const sum = new Float64Array(st.length), cnt = new Uint16Array(st.length);
    hours.forEach((t) => { const A = sr.run(at[i], t); st.forEach((_, j) => { let b = 1e9; at[j].forEach((q) => { if (A[q[0]] + q[1] < b) b = A[q[0]] + q[1]; }); if (b < 1e8) { sum[j] += b - t; cnt[j]++; } }); });
    st.forEach((_, j) => { if (i !== j && cnt[j] === hours.length) neu[i][j] = Math.min(250, Math.max(1, Math.round(sum[j] / cnt[j] - P.metroWait))); });
  });
  const diff = []; old.forEach((r, i) => r.forEach((v, j) => { if (i < j && v < 200 && neu[i][j] < 200) diff.push(neu[i][j] - v); })); diff.sort((a, b) => a - b);
  console.log(key, "stazioni senza orari", miss, "| minuti in più o in meno rispetto a prima: 10%", diff[diff.length * 0.1 | 0], "mediana", diff[diff.length >> 1], "90%", diff[diff.length * 0.9 | 0]);

  // minuti a bordo tra fermate vicine, linea per linea (mediana delle corse); dove l'orario non le ha, i tempi della rete
  const was = OLD[key] && OLD[key].hop, hopT = {}, byLn = {};
  st.forEach((s, i) => s.l.forEach((l) => (byLn[l] = byLn[l] || []).push(i)));
  const toSt = {}, stOf = (ln, q) => { const k = ln + "|" + q; if (toSt[k] === undefined) { let b = -1, bd = 0.3; byLn[ln].forEach((i) => { const d = km(net.stops[q][0], net.stops[q][1], st[i].lat, st[i].lon); if (d < bd) { bd = d; b = i; } }); toSt[k] = b; } return toSt[k]; };
  net.trips.forEach((tr) => { const l = net.lines[tr.l], ln = l.c === "r" && cfg.rail(l.n); if (!ln || !byLn[ln]) return; let u = -1, ut = 0; tr.st.forEach((q) => { const v = stOf(ln, q[0]); if (v < 0 || v === u) return; if (u >= 0) (hopT[ln + "|" + Math.min(u, v) + "|" + Math.max(u, v)] = hopT[ln + "|" + Math.min(u, v) + "|" + Math.max(u, v)] || []).push(q[1] - ut); u = v; ut = q[1]; }); });
  const hop = {}; let noHop = 0, nHop = 0;
  Object.keys(C.metro.paths).forEach((ln) => { hop[ln] = C.metro.paths[ln].map((q, pi) => q.slice(1).map((v, i) => { const u = q[i], h = hopT[ln + "|" + Math.min(u, v) + "|" + Math.max(u, v)]; nHop++; if (h) return Math.max(1, Math.round(h.sort((a, b) => a - b)[h.length >> 1])); noHop++; return was ? was[ln][pi][i] : Math.min(60, Math.max(1, Math.round(old[u][v]))); })); });
  console.log("   tratte senza orario", noHop, "su", nHop);

  // 2. porta a porta con bus/tram, e con tutti i mezzi
  // i comuni fuori città (comune) usano netO, che dove serve ha più linee
  const an = anchors(C), acc10 = stAcc.map((v) => Math.round(v * 10)), P2 = Object.assign({}, P, { metroMin: neu, stationAcc: acc10 });
  const layer = (net, use, rA, rE, far) => {
    const sc = scanner(net, use, wk, far && 175), eg = an.pts.map((p) => sc.near(p, rE).map((q) => [q[0], q[1] * wk + sc.acc[q[0]]]));
    return C.nils.map((n) => {
      const ac = sc.near(n, rA).map((q) => [q[0], q[1] * wk + sc.acc[q[0]]]), res = an.pts.map(() => []);
      hours.forEach((t) => { const A = sc.run(ac, t); an.pts.forEach((_, j) => { let b = 1e9, w = -1; eg[j].forEach((q) => { const v = A[q[0]] + q[1]; if (v < b) { b = v; w = q[0]; } }); res[j].push([b - t, b < 1e8 ? sc.legs(w) : null]); }); });
      // fuori città i treni possono avere buchi di un'ora: valgono le partenze che trovano una corsa, cioè chi esce di casa per prenderla
      return res.map((r) => { if (far) r = r.filter((q) => q[1]); if (!r.length || r.some((q) => !q[1])) return null; const m = r.reduce((s, q) => s + q[0], 0) / r.length; return { m: m, g: r.slice().sort((a, b) => Math.abs(a[0] - m) - Math.abs(b[0] - m))[0][1] }; });
    });
  };
  const lines = [], lix = {}, sheets = (net, tag, far) => {
  const LB = layer(net, "s", 0.9, 0.9, far), LA = layer(net, "rsx", P.metroWalkKm, far ? Math.max(1.3, P.metroWalkKm) : P.metroWalkKm, far), LR = far && layer(net, "rx", P.metroWalkKm, Math.max(1.3, P.metroWalkKm), far), main = (g, c) => { const v = g.filter((x) => c.includes(net.lines[x[0]].c)).sort((a, b) => b[1] - a[1])[0]; return v || null; };
  // treni: su un binario passano più linee, conta ogni treno utile tra le due stazioni e non la singola linea
  const both = {}, trains = (p, q) => { const k = p + ">" + q; if (both[k] === undefined) both[k] = net.trips.filter((t) => { if (net.lines[t.l].c === "s") return false; const i = t.st.findIndex((s) => s[0] === p); return i >= 0 && t.st[i][2] >= 450 && t.st[i][2] < 570 && t.st.some((s, j) => j > i && s[0] === q); }).length; return both[k]; };
  const lid = (g, ch) => { if (!g) return -1; let l = g[0]; if (net.lines[l].c !== "s") { const fe = net.lines[l].k === "ferry"; const h = Math.max(1, Math.min(60, Math.round(120 / Math.max(1, trains(g[2], g[3]))))); l = (fe ? "f" : "x") + h; if (lix[l] === undefined) { lix[l] = lines.length; lines.push(["", fe ? 4 : 2, h]); } } else l = tag + l; if (lix[l] === undefined) { lix[l] = lines.length; const q = net.lines[+l.slice(tag.length)]; lines.push([q.n, { bus: 0, tram: 1, treno: 2, metro: 3 }[q.k], Math.max(1, Math.min(60, Math.round(q.h)))]); } return lix[l] * 3 + Math.min(2, ch); };
  return { LB: LB, LA: LA, LR: LR, main: main, lid: lid, net: net }; }, IN = sheets(net, "a"), OUTS = an.pts.some((p) => p.comune) ? sheets(netO, netO === net ? "a" : "b", true) : IN;
  // un carattere arriva a 116 minuti in città (oltre l'ora a passi di due) e a tre ore verso i comuni fuori città (sempre a passi di due)
  let b = "", bl = "", m = "", ml = "", nMix = 0; const top = (p) => (p.comune ? 2 * (ABC.length - 1) : 60 + 2 * (ABC.length - 61)), ch = (v, p) => { if (v === null || v === undefined) return NO; return chr(p.comune ? v / 2 : v <= 60 ? v : 60 + (v - 60) / 2); }, chr = (v) => (v === null || v > ABC.length - 1 ? NO : ABC[Math.round(v)]), cmp = [];
  C.nils.forEach((n, i) => an.pts.forEach((p, j) => {
    const { LB, LA, LR, main, lid, net } = p.comune ? OUTS : IN, x = LB[i][j], y = p.comune && LR[i][j]; let a = LA[i][j];
    // fuori città, se il treno da solo ci mette al massimo 5 minuti in più che con il bus, vale il treno: lo può prendere anche chi non sceglie il bus
    if (y && a && main(a.g, "s") && y.m <= a.m + 5) a = y;
    const me = M.metroMinutes(n, p, P2), d = M.haversineKm(n, p), own = d < 0.6; let mix = null;
    b += ch(own ? Math.min(x ? x.m : 99, d * wk) : x && x.m, p); bl += enc2(own || !x || x.m > top(p) ? -1 : lid(main(x.g, "s"), x.g.length - 1));
    if (!own && a) { // fuori città vale anche una corsa della rete oltre le stazioni che l'app disegna (FGC per Sant Cugat, RER C per Versailles)
      const boat = a.g.find((q) => net.lines[q[0]].k === "ferry"), s = boat || main(a.g, p.comune ? "sx" : "s") || main(a.g, "x") || (p.comune && main(a.g, "r")), t = a.g.length - 1;
      // un treno serve anche a chi non ha scelto il bus: si confronta solo con la metro (con i bus lo confronta poi il modello)
      const best = Math.min(me === null ? 1e9 : me, x && !(s && net.lines[s[0]].c !== "s") ? x.m : 1e9); if (a.m <= best - 3 && s) mix = [a.m, lid(s, t)]; }
    if (mix) nMix++; m += ch(mix && mix[0], p); ml += enc2(mix && mix[0] <= top(p) ? mix[1] : -1);
    if (x && !own) cmp.push(x.m - (P.busAccess + P.busWait + d * P.detour / P.busKmh * 60 + (d > 4 ? P.busTransfer : 0) + Math.min(p.egressMin || 4, 4)));
  }));
  cmp.sort((x, y) => x - y); console.log("   bus veri contro stima: 10%", cmp[cmp.length * 0.1 | 0].toFixed(0), "mediana", cmp[cmp.length >> 1].toFixed(0), "90%", cmp[cmp.length * 0.9 | 0].toFixed(0), "| coppie con bus", cmp.length, "su", C.nils.length * an.pts.length, "| con bus e metro insieme", nMix, "| linee", lines.length);
  const freq = {}; net.lines.filter((l) => l.c === "r").forEach((l) => { const k = cfg.rail(l.n); if (C.metro.paths[k]) (freq[k] = freq[k] || []).push((l.est ? -1 : 1) / l.h); });
  const hw = {}; Object.keys(freq).forEach((k) => { const f = cfg.sum && cfg.sum[k] ? freq[k].reduce((a, b) => a + b, 0) : Math.max(...freq[k]); hw[k] = f < 0 ? Math.round(1 / f) : Math.max(1, Math.round(1 / f)); });
  console.log("   frequenza metro:", JSON.stringify(hw), "| senza:", Object.keys(C.metro.paths).filter((k) => !hw[k]).join(" "));
  if (lines.length * 3 >= ABC.length ** 2) throw new Error("troppe linee");
  saveRail(key, neu);
  return { date: feeds[0].date, z: an.z.length === C.nils.length ? 0 : an.z, p: an.p, lines: lines, rail: hw, hop: hop, acc: acc10, b: b, bl: bl, m: m, ml: ml, half: 1 };
}

// i minuti tra stazioni stanno nei file di rete della città
function saveRail(key, neu) {
  const f = path.join(__dirname, "../src", { milano: "metro.js", barcellona: "bcn_metro.js", newyork: "nyc_data.js", parigi: "paris_data.js", londra: "london_data.js", amsterdam: "amsterdam_data.js", berlino: "berlin_data.js" }[key]); let t = fs.readFileSync(f, "utf8");
  if (/"minB64":"/.test(t)) t = t.replace(/("minB64":")[^"]*"/, (_, a) => a + Buffer.from(neu.flat().map((v) => (v > 250 ? 255 : v))).toString("base64") + '"');
  else if (key === "milano") t = t.replace(/var METRO_MIN = .*;/, "var METRO_MIN = " + JSON.stringify(neu) + ";");
  else { const i = t.indexOf('"min":['), j = t.indexOf("]]", i); t = t.slice(0, i) + '"min":' + JSON.stringify(neu) + t.slice(j + 2); }
  if (!process.env.DRY) fs.writeFileSync(f, t);
}

(async () => {
  const old = OLD = fs.existsSync(OUT) ? require(OUT).ORARI : {};
  for (const k of ONLY.length ? ONLY : Object.keys(CFG)) old[k] = await city(k);
  if (process.env.DRY) return;
  fs.writeFileSync(OUT, "// GENERATO da tools/build_orari.js dagli orari ufficiali (GTFS): non modificare a mano.\n// b, m = minuti medi porta a porta partendo tra le 8 e le 9 (un carattere a coppia quartiere-punto; con half: oltre i 60 a passi di due; verso i comuni fuori città divisi per due); bl, ml = linea principale e cambi (due caratteri); rail = minuti tra un treno e l'altro (negativi: stimati); hop = minuti tra le fermate di ogni linea; acc = decimi di minuto tra la strada e il binario di ogni stazione.\nvar ORARI = " + JSON.stringify(old) + ";\nif (typeof module !== \"undefined\") module.exports = { ORARI: ORARI };\n");
  console.log("scritto", OUT, Math.round(fs.statSync(OUT).size / 1024), "KB");
})();
