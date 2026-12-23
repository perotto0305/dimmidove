// Passo 1 degli orari: da un file GTFS (.zip) estrae le corse di un giorno feriale normale, fascia 7-10:30, dentro un riquadro.
// Uso da build_orari.js; il risultato è { date, routes: [[nome, tipo, gestore]], stops: [[lat, lon, nome]], trips: [[linea, direzione, [fermata, arrivo, partenza, ...]]] }
"use strict";
const { spawn, execFileSync } = require("child_process"), readline = require("readline");
const T0 = 7 * 60, T1 = 10.5 * 60;

function cells(line) { // le virgolette ci sono quasi sempre solo nei nomi: il caso semplice è molto più veloce
  if (line.indexOf('"') < 0) return line.split(",");
  const out = []; let q = false, s = "";
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { s += '"'; i++; } else q = !q; } else if (c === "," && !q) { out.push(s); s = ""; } else s += c;
  }
  out.push(s); return out;
}
// legge un file della cartella compressa riga per riga: f(riga) riceve le colonne chieste, nell'ordine
function read(zip, file, cols, f) {
  return new Promise((ok, no) => {
    const p = spawn("unzip", ["-p", zip, file]), rl = readline.createInterface({ input: p.stdout, crlfDelay: Infinity }); let ix = null;
    rl.on("line", (l) => {
      if (!l) return;
      const c = cells(l);
      if (!ix) { const h = c.map((x) => x.replace(/^\uFEFF/, "").trim()); ix = cols.map((k) => h.indexOf(k)); return; }
      f(ix.map((i) => (i < 0 || c[i] === undefined ? "" : c[i].trim())));
    });
    rl.on("close", ok); p.on("error", no);
  });
}
const min = (t) => { const a = t.split(":"); return +a[0] * 60 + +a[1] + (+a[2] || 0) / 60; };

module.exports = async function extract(zip, box, opt) {
  opt = opt || {};
  const names = execFileSync("unzip", ["-Z1", zip]).toString().split("\n"), has = (f) => names.includes(f);
  // servizi attivi per data
  const cal = [], ex = {}, DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  if (has("calendar.txt")) await read(zip, "calendar.txt", ["service_id", "start_date", "end_date"].concat(DAYS), (r) => cal.push(r));
  if (has("calendar_dates.txt")) await read(zip, "calendar_dates.txt", ["service_id", "date", "exception_type"], (r) => { (ex[r[1]] = ex[r[1]] || []).push([r[0], r[2]]); });
  const active = (d) => {
    const dt = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6))), s = new Set(cal.filter((r) => r[1] <= d && d <= r[2] && r[3 + dt.getUTCDay()] === "1").map((r) => r[0]));
    (ex[d] || []).forEach(([k, t]) => { if (t === "1") s.add(k); else s.delete(k); }); return s;
  };
  const trips = [], perService = {};
  await read(zip, "trips.txt", ["trip_id", "service_id", "route_id", "direction_id"], (r) => { trips.push(r); perService[r[1]] = (perService[r[1]] || 0) + 1; });
  // il giorno: tra i martedì, mercoledì e giovedì coperti, quello con più corse (evita feste e scioperi)
  const all = Object.keys(ex).concat(cal.flatMap((r) => [r[1], r[2]])).sort(), days = [];
  for (let t = Date.UTC(+all[0].slice(0, 4), +all[0].slice(4, 6) - 1, +all[0].slice(6)), n = 0; n < 2400; t += 864e5, n++) {
    const D = new Date(t), d = D.toISOString().slice(0, 10).replace(/-/g, ""); if (d > all[all.length - 1]) break;
    if ([2, 3, 4].includes(D.getUTCDay()) && (!opt.from || d >= opt.from)) days.push(d);
  }
  const count = (d) => { let n = 0; active(d).forEach((k) => { n += perService[k] || 0; }); return n; };
  const sc = days.map((d) => [d, count(d)]), top = Math.max(...sc.map((x) => x[1])), date = sc.find((x) => x[1] >= top * 0.97)[0], on = active(date);
  const routes = [], rix = {}, stops = [], six = {};
  await read(zip, "routes.txt", ["route_id", "route_short_name", "route_long_name", "route_type", "agency_id"], (r) => { if (!opt.route || opt.route(r)) { rix[r[0]] = routes.length; routes.push([r[1] || r[2], +r[3], r[4]]); } });
  await read(zip, "stops.txt", ["stop_id", "stop_name", "stop_lat", "stop_lon"], (r) => { const a = +r[2], b = +r[3]; if (a > box[0] && a < box[1] && b > box[2] && b < box[3]) { six[r[0]] = stops.length; stops.push([a, b, r[1]]); } });
  const tix = new Map(); trips.forEach((r) => { if (on.has(r[1]) && rix[r[2]] !== undefined) tix.set(r[0], [rix[r[2]], +r[3] || 0, []]); });
  await read(zip, "stop_times.txt", ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"], (r) => {
    const t = tix.get(r[0]), s = six[r[3]]; if (!t || s === undefined) return;
    t[2].push([+r[4], s, r[1] ? min(r[1]) : NaN, r[2] ? min(r[2]) : NaN]);
  });
  const freq = {}; if (has("frequencies.txt")) await read(zip, "frequencies.txt", ["trip_id", "start_time", "end_time", "headway_secs"], (r) => { (freq[r[0]] = freq[r[0]] || []).push([min(r[1]), min(r[2]), +r[3] / 60]); });
  const out = [], push = (t, st, shift) => { const a = []; st.forEach((q) => { const u = q[2] + shift, v = q[3] + shift; if (v >= T0 && u <= T1) a.push(q[1], +u.toFixed(2), +v.toFixed(2)); }); if (a.length >= 6) out.push([t[0], t[1], a]); };
  tix.forEach((t, id) => {
    const st = t[2].sort((a, b) => a[0] - b[0]);
    // fermate senza orario: si interpola tra quelle che ce l'hanno
    for (let i = 0; i < st.length; i++) if (isNaN(st[i][2])) { let j = i; while (j < st.length && isNaN(st[j][2])) j++; if (!i || j >= st.length) { st[i][2] = st[i][3] = i ? st[i - 1][3] : -1e4; continue; } const a = st[i - 1][3], b = st[j][2], n = j - i + 1; for (let k = i; k < j; k++) st[k][2] = st[k][3] = a + (b - a) * (k - i + 1) / n; }
    if (st.length < 2) return;
    if (freq[id]) freq[id].forEach(([a, b, h]) => { for (let x = a; x < b; x += h) push(t, st, x - st[0][3]); }); else push(t, st, 0);
  });
  return { date: date, routes: routes, stops: stops, trips: out };
};
module.exports.T0 = T0; module.exports.T1 = T1;
if (require.main === module) { // prova: node tools/orari_gtfs.js file.zip lat0 lat1 lon0 lon1 uscita.json
  const a = process.argv.slice(2); module.exports(a[0], a.slice(1, 5).map(Number)).then((r) => { require("fs").writeFileSync(a[5], JSON.stringify(r)); console.log(a[0].split("/").pop(), r.date, "linee", r.routes.length, "fermate", r.stops.length, "corse", r.trips.length); });
}
