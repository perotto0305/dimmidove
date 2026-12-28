// Modello di costo mensile per quartiere.
// costo totale = affitto + spese + tempo di viaggio valorizzato in € + costi di trasporto - bonus preferenze
(function (root) {
  var D = root.DEFAULTS || (typeof require !== "undefined" ? require("./data.js").DEFAULTS : {});
  var MS = root.METRO_STATIONS || (typeof require !== "undefined" ? require("./metro.js").METRO_STATIONS : []);
  var MM = root.METRO_MIN || (typeof require !== "undefined" ? require("./metro.js").METRO_MIN : []);

  // Nome di una zona nelle spiegazioni: la pagina può cambiarlo (es. aggiungere l'area a Londra).
  var zoneName = function (n) { return n.name; };
  function setZoneName(f) { zoneName = f; }

  // La rete metro attiva: quella della città scelta (P.metroStations / P.metroMin) oppure Milano.
  function net(P) {
    return { S: (P && P.metroStations) || MS, M: (P && P.metroStations) ? P.metroMin : MM };
  }
  // Traghetto: minuti in più a piedi e in bici se il tragitto attraversa l'acqua (es. l'IJ ad Amsterdam).
  // P.ferry = { line: [[lat, lon], ...], min: minuti di attesa e traversata, car: { min, eur } per tunnel e ponti a pedaggio in auto }
  function ferryMin(a, b, P) {
    if (!P || !P.ferry) return 0;
    var L = P.ferry.line, p = [a.lat, a.lon], q = [b.lat, b.lon];
    function side(o, u, v) { return (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]); }
    var cross = 0;
    for (var i = 1; i < L.length; i++) {
      var c = L[i - 1], d = L[i];
      if (side(p, q, c) > 0 !== side(p, q, d) > 0 && side(c, d, p) > 0 !== side(c, d, q) > 0) cross++;
    }
    return cross % 2 ? P.ferry.min : 0;
  }
  // Stazioni raggiungibili a piedi da un punto (le k più vicine entro maxKm).
  // le stazioni vicine a un punto non cambiano: si calcolano una volta (a Londra era il 90% del tempo di ogni tocco)
  var nearMemo = new WeakMap();
  function nearStations(pt, k, maxKm, S) {
    var m = nearMemo.get(S), key = pt.lat + "," + pt.lon + "," + k + "," + maxKm;
    if (!m || m.size > 20000) nearMemo.set(S, m = new Map());
    if (!m.has(key)) m.set(key, findStations(pt, k, maxKm, S));
    return m.get(key);
  }
  function findStations(pt, k, maxKm, S) {
    var list = [];
    for (var i = 0; i < S.length; i++) {
      var d = haversineKm(pt, S[i]);
      if (d <= maxKm) list.push({ i: i, d: d });
    }
    return list.sort(function (a, b) { return a.d - b.d; }).slice(0, k);
  }
  function nearestMetro(pt, P) {
    P = P || D;
    var S = net(P).S, n = nearStations(pt, 1, 99, S)[0];
    return n ? { name: S[n.i].n, km: n.d, min: Math.round(n.d * 1.25 / P.walkKmh * 60) } : null;
  }
  // Miglior tragitto in metro: a piedi alla stazione, attesa, rete (cambi inclusi), a piedi a destinazione.
  // Senza matrice dei tempi (es. Barcellona) il tratto in treno è stimato dalla distanza tra le stazioni.
  // minuti tra la strada e il binario di una stazione (scale, tornelli, corridoi), da tools/build_orari.js
  function stationAccess(i, P) {
    var a = P.stationAcc || (P.orari && P.orari.t.acc);
    return a ? a[i] / 10 : 0;
  }
  function metroLeg(o, dest, P) {
    var N = net(P), A = nearStations(o, 4, P.metroWalkKm, N.S), B = nearStations(dest, 4, P.metroWalkKm, N.S), best = null;
    var wk = 1.25 / P.walkKmh * 60, fA = {}, fB = {};
    A.forEach(function (a) { fA[a.i] = ferryMin(o, N.S[a.i], P); });
    B.forEach(function (b) { fB[b.i] = ferryMin(dest, N.S[b.i], P); });
    A.forEach(function (a) {
      B.forEach(function (b) {
        if (a.i === b.i) return;
        var ride;
        if (N.M) { ride = N.M[a.i][b.i]; if (ride >= 999) return; }
        else {
          var dd = haversineKm(N.S[a.i], N.S[b.i]);
          ride = dd * 1.25 / (P.metroApproxKmh || 28) * 60 + (dd > 2.5 ? (P.metroTransfer || 4) : 0);
        }
        var walkA = a.d * wk + fA[a.i] + stationAccess(a.i, P), walkB = b.d * wk + fB[b.i] + stationAccess(b.i, P);
        var t = walkA + P.metroWait + ride + walkB;
        if (!best || t < best.min) best = { min: t, from: N.S[a.i].n, to: N.S[b.i].n, walk: walkA + walkB, fi: a.i, ti: b.i };
      });
    });
    return best;
  }

  // minuti porta a porta con la sola metro (null se non ci si arriva)
  function metroMinutes(o, dest, P) { var m = metroLeg(o, dest, P); return m ? m.min : null; }

  function haversineKm(a, b) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  // ---------- orari veri (src/orari.js): minuti porta a porta del mattino dai quartieri a molti punti della città
  // P.orari = { t: ORARI[città], nils: i quartieri nello stesso ordine del file, places: i luoghi }. Senza orari, bus e tram si stimano dalla distanza.
  var ABC = "#$%&'()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";
  var ttMemo = new WeakMap();
  function timetable(P) {
    if (!P.orari) return null;
    var O = P.orari.t;
    var m = ttMemo.get(O);
    if (!m) {
      var row = {}, all = P.orari.nils; all.forEach(function (n, i) { row[n.id] = i; });
      var pts = (O.z || all.map(function (n, i) { return i; })).map(function (i) { return all[i]; }).concat(O.p.map(function (k) { return P.orari.places[k]; }));
      ttMemo.set(O, m = { O: O, row: row, pts: pts, near: {}, far: pts.map(function (p) { return !!p.comune; }) });
    }
    return m;
  }
  function ttCell(T, i, j, times, lines) {
    var k = i * T.pts.length + j, v = ABC.indexOf(T.O[times].charAt(k)); if (v < 0) return null;
    var s = T.O[lines], l = ABC.indexOf(s.charAt(2 * k)) * ABC.length + ABC.indexOf(s.charAt(2 * k + 1)), q = l >= 0 && T.O.lines[Math.floor(l / 3)];
    if (T.O.half) v = T.far[j] ? v * 2 : v > 60 ? 60 + (v - 60) * 2 : v; // scritti così da tools/build_orari.js
    return { min: v, line: q ? { n: q[0], k: q[1], h: q[2], ch: l % 3 } : null };
  }
  // Da un quartiere a un punto qualunque: media dei 3 punti calcolati più vicini, corretta per la distanza in più o in meno.
  // Restituisce { bus, mix } = { min, line } oppure null; line = linea principale { n: nome, k: 0 bus 1 tram 2 treno 4 traghetto, h: minuti tra una corsa e l'altra, ch: cambi }
  function realTimes(o, dest, P) {
    var T = timetable(P), i = T && T.row[o.id]; if (i === undefined || i === null) return null;
    var key = dest.lat + "," + dest.lon, N = T.near[key];
    if (!N) {
      N = T.pts.map(function (p, j) { return { j: j, d: haversineKm(p, dest) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
      T.near[key] = N = N[0].d < 0.05 ? N.slice(0, 1) : N;
    }
    if (N[0].d > 3) return null;
    var d = haversineKm(o, dest), perKm = P.detour / P.busKmh * 60;
    function read(times, lines, list) {
      var s = 0, w = 0, line = null;
      list.forEach(function (n) {
        var c = ttCell(T, i, n.j, times, lines); if (!c) return;
        var k = 1 / Math.max(0.05, n.d); s += k * (c.min + (n.d < 0.05 ? 0 : (d - haversineKm(o, T.pts[n.j])) * perKm)); w += k; line = line || c.line;
      });
      return w ? { min: Math.max(5, s / w), line: line } : null;
    }
    // bus e metro insieme cambia molto da un punto all'altro: vale solo il punto più vicino
    return { bus: read("b", "bl", N), mix: N[0].d < 1.2 ? read("m", "ml", N.slice(0, 1)) : null };
  }

  // Risolve una destinazione: nome di PLACES oppure {lat, lon, egressMin}
  function resolvePlace(p, places) {
    if (typeof p === "string") {
      var pl = places[p];
      if (!pl) throw new Error("Luogo sconosciuto: " + p);
      return Object.assign({ name: p }, pl);
    }
    return Object.assign({ egressMin: 5, name: p.name || "punto sulla mappa" }, p);
  }

  // Opzioni di viaggio (sola andata) da un quartiere a un punto in città.
  function legOptions(nil, dest, prof, P) {
    var d = haversineKm(nil, dest), ferry = ferryMin(nil, dest, P);
    var opts = [], toll = ferry && P.ferry.car || { min: 0, eur: 0 };
    // oltre il confine (dest.fare) c'è un secondo biglietto; quello della città resta solo se si cambia mezzo
    function fare(ln) { return dest.fare ? (ln && !ln.ch ? { eur: dest.fare, ticket: false } : { eur: dest.fare + P.ticket, ticket: true }) : { eur: P.ticket, ticket: true }; }
    if (d < 0.6) {
      opts.push({ mode: "piedi", min: Math.max(3, d * 1.25 / P.walkKmh * 60) + ferry, eur: 0, km: d });
      return opts;
    }
    var useMetro = prof.modes.metro || prof.modes.transit, useBus = prof.modes.bus || prof.modes.transit;
    var real = useMetro || useBus ? realTimes(nil, dest, P) : null, m = useMetro ? metroLeg(nil, dest, P) : null;
    if (m) opts.push({ mode: "metro (" + m.from + " → " + m.to + ")", km: d, eur: P.ticket, ticket: true, min: m.min, route: { fi: m.fi, ti: m.ti } });
    if (useBus) {
      var est = P.busAccess + P.busWait + d * P.detour / P.busKmh * 60 + (d > 4 ? P.busTransfer : 0) + Math.min(dest.egressMin || 4, 4);
      // con gli orari veri, dove i soli bus non arrivano la stima non può promettere meno di un'ora e mezza né, in proporzione alla distanza, ore assurde
      opts.push(Object.assign({ mode: "bus/tram", km: d, min: real ? (real.bus ? real.bus.min : Math.max(92, Math.min(est, dest.comune ? 190 : 125))) : est, line: real && real.bus ? real.bus.line : null }, fare(real && real.bus && real.bus.line)));
    }
    // bus e metro insieme, o un treno che la rete metro dell'app non ha: solo se fa risparmiare almeno 3 minuti
    if (real && real.mix && real.mix.line) {
      var train = real.mix.line.k === 2 || real.mix.line.k === 4;
      var alone = Math.min(m ? m.min : 1e9, !train && useBus && real.bus ? real.bus.min : 1e9); // il treno si confronta con la metro: tra treno e bus sceglie poi bestLeg
      if (useMetro && (useBus || train) && real.mix.min <= alone - 3) opts.push(Object.assign({ mode: train ? "treno" : "bus + metro", km: d, min: real.mix.min, line: real.mix.line }, fare(real.mix.line)));
    }
    if (prof.modes.walk) {
      var w = d * 1.25 / P.walkKmh * 60 + ferry;
      if (w <= (prof.maxWalkMin || 30)) opts.push({ mode: "piedi", min: w, eur: 0, km: d });
    }
    if (prof.modes.bike) {
      opts.push({ mode: "bici", min: d * 1.25 / P.bikeKmh * 60 + 3 + ferry, eur: 0, km: d });
    }
    if (prof.modes.car) {
      opts.push({ mode: "auto", km: d, min: d * P.detour / P.carKmh * 60 + P.carParkMin + toll.min,
        eur: d * P.detour * P.carPerKm + toll.eur + (prof.carParkingPerTrip || 0) / 2 });
    }
    // Se nessun mezzo scelto copre il tragitto (es. solo "a piedi" e destinazione lontana), si va a piedi comunque.
    if (!opts.length) opts.push({ mode: "piedi", min: d * 1.25 / P.walkKmh * 60 + ferry, eur: 0, km: d });
    return opts;
  }

  // Destinazione "sport": il centro della categoria più conveniente da quel quartiere.
  function bestSportLeg(nil, sport, prof, P, sports) {
    var list = (sports || []).filter(function (f) { return f.c === sport; });
    if (!list.length) return null;
    list = list.map(function (f) { return { f: f, d: haversineKm(nil, f) }; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, 6);
    var vot = prof.valueOfTimeHour / 60, best = null;
    list.forEach(function (x) {
      var dest = { lat: x.f.lat, lon: x.f.lon, egressMin: 3 };
      legOptions(nil, dest, prof, P).forEach(function (o) {
        var g = o.min * vot + o.eur;
        if (!best || g < best.g) best = Object.assign({}, o, { g: g, facility: x.f });
      });
    });
    return best;
  }

  function bestLeg(nil, destName, prof, P, places, sports) {
    if (destName && destName.sport) return bestSportLeg(nil, destName.sport, prof, P, sports);
    var dest = resolvePlace(destName, places);
    var vot = prof.valueOfTimeHour / 60;
    var cands = [];
    if (dest.hub) {
      // links: una stazione di partenza per riga, ognuna con i suoi minuti e il suo prezzo; via: più stazioni, stessi valori
      (dest.links || dest.via.map(function (v) { return { via: v, min: dest.extraMin, eur: dest.extraCost, note: dest.note }; })).forEach(function (k) {
        legOptions(nil, resolvePlace(k.via, places), prof, P).forEach(function (o) {
          cands.push(Object.assign({}, o, { min: o.min + k.min, eur: o.eur + k.eur, hub: { min: k.min, note: k.note, at: k.via.name || k.via, train: !!dest.links }, mode: o.mode + " + " + k.note, via: k.via }));
        });
      });
    } else {
      cands = legOptions(nil, dest, prof, P);
    }
    if (!cands.length) return null;
    cands.sort(function (a, b) { return (a.min * vot + a.eur) - (b.min * vot + b.eur); });
    var pick = cands[0], pt = pick.via ? resolvePlace(pick.via, places) : dest;
    pick.destPt = { lat: pt.lat, lon: pt.lon };
    return pick;
  }

  // ---------- evoluzione (P.evo): correzioni nate dallo stress test (tools/sim). Senza P.evo il modello è quello di partenza.
  // long: i tragitti lunghi pesano più che in proporzione: m minuti valgono m * (1 + long * (m / 60)^2) fino a 90 minuti, aeroporti esclusi
  // city: quota del prezzo della centralità che si considera "servizi e vita sotto casa", anche se non inseriti tra i luoghi
  // cheap: quota della differenza tra affitto atteso e affitto della zona che non è un affare (o uno spreco) ma qualità, o errore del dato
  // safe: quanto pesa un gradino di sicurezza rispetto a un punto delle altre preferenze
  var EVO = { long: 0.8, city: 0.5, cheap: 0.5, safe: 4 };
  var SAFE_U = [0, -2.6, -1.2, 0, 0.8, 1.4]; // livelli 1-5: scendere sotto la media pesa più che salire sopra
  function longMin(m, k) { var x = Math.min(m, 90) / 60; return m * k * x * x; } // minuti in più "sentiti" su un tragitto di m minuti
  // minimi quadrati: X righe, y valori -> coefficienti (null se il sistema non si risolve)
  function leastSquares(X, y) {
    var k = X[0].length, A = [], i, j, c, r;
    for (i = 0; i < k; i++) {
      A.push([]);
      for (j = 0; j <= k; j++) A[i].push(X.reduce(function (s, row, n) { return s + row[i] * (j < k ? row[j] : y[n]); }, 0));
    }
    for (c = 0; c < k; c++) {
      var p = c; for (r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-9) return null;
      var t = A[c]; A[c] = A[p]; A[p] = t;
      for (r = 0; r < k; r++) if (r !== c) { var f = A[r][c] / A[c][c]; for (j = c; j <= k; j++) A[r][j] -= f * A[c][j]; }
    }
    return A.map(function (row, n) { return row[k] / row[n]; });
  }
  // Il mercato della città: €/m² attesi = parabola sui minuti dal centro (mezzi e a piedi).
  var marketMemo = typeof WeakMap === "undefined" ? null : new WeakMap();
  function market(nils, P, places) {
    var hit = marketMemo && marketMemo.get(nils); if (hit && hit.S === net(P).S && hit.kmh === P.busKmh) return hit;
    var ref = { valueOfTimeHour: 15, modes: { metro: true, bus: true, walk: true }, trips: [] }, min = {};
    nils.forEach(function (n) { min[n.id] = bestLeg(n, P.centre, ref, P, places).min; });
    var x = function (n) { return Math.min(75, min[n.id]) / 30; }, avg = function (f) { return nils.reduce(function (s, n) { return s + f(n); }, 0) / nils.length; };
    var b = leastSquares(nils.map(function (n) { return [1, x(n), x(n) * x(n)]; }), nils.map(function (n) { return n.rentSqm; }));
    if (!b) return null;
    var near = nils.reduce(function (a, n) { return min[n.id] < min[a.id] ? n : a; });
    var rent = function (n) { return b[0] + b[1] * x(n) + b[2] * x(n) * x(n); };
    var far = function (n) { return Math.max(0, rent(near) - rent(n)); }; // €/m² che il mercato toglie per la distanza dal centro
    var m = { near: near, S: net(P).S, kmh: P.busKmh, min: min, rent: rent, far: far, farMean: avg(far), mean: avg(function (n) { return n.rentSqm; }) };
    if (marketMemo) marketMemo.set(nils, m);
    return m;
  }
  // "Posizione": differenza rispetto al quartiere medio della città (positiva = ci perdi, negativa = ci guadagni).
  function placeCost(nil, sqm, m, evo) {
    return ((m.far(nil) - m.farMean) * (evo.city || 0) + (m.rent(nil) - nil.rentSqm) * (evo.cheap || 0)) * sqm;
  }

  // ---------- zone quasi pari: affitti e minuti sono stime, quindi una differenza piccola non decide nulla.
  // Probabilità che b costi in realtà meno di a, con errori indipendenti dell'8% su affitto e tempo di ogni zona.
  var ERR = 0.08, TIE = 0.25;
  function beats(b, a) {
    if (a === b) return 1;
    var v = 0; [a, b].forEach(function (r) { v += Math.pow(r.rent * ERR, 2) + Math.pow(r.timeCost * ERR, 2); });
    var z = (a.total - b.total) / Math.sqrt(v || 1), t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    var tail = 0.5 * t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z / 2);
    return z > 0 ? 1 - tail : tail;
  }
  function tied(b, a) { return beats(b, a) >= TIE; }

  // Casa per due (prof.mate = profilo dell'altra persona): una casa sola, tempi e gusti di entrambi.
  // Chi sta peggio pesa di più: alla somma dei due tempi si aggiunge FAIR volte la loro differenza.
  var FAIR = 0.5;
  function evaluateTwo(nil, prof, P, places, sports) {
    var home = { sqm: prof.sqm, budget: prof.budget };
    var a = evaluate(nil, Object.assign({}, prof, { mate: null }), P, places, sports);
    var b = evaluate(nil, Object.assign({}, prof.mate, home, { mate: null }), P, places, sports);
    if (!a || !b) return null;
    var r = Object.assign({}, a), add = function (k) { r[k] = a[k] + b[k]; };
    ["hours", "transport", "ticketLegs", "prefBonus"].forEach(add);
    r.timeCost = a.timeCost + b.timeCost + FAIR * Math.abs(a.timeCost - b.timeCost);
    r.prefParts = {}; Object.keys(a.prefParts).forEach(function (k) { r.prefParts[k] = a.prefParts[k] + b.prefParts[k]; });
    r.place = a.place || b.place;
    r.trips = a.trips.map(function (t) { return Object.assign(t, { who: 0 }); }).concat(b.trips.map(function (t) { return Object.assign(t, { who: 1 }); }));
    r.people = [a, b].map(function (q) { return { hours: q.hours, timeCost: q.timeCost, transport: q.transport, prefBonus: q.prefBonus }; });
    r.excluded = a.excluded || b.excluded;
    r.total = r.housing + r.timeCost + r.transport - r.prefBonus + r.place;
    return r;
  }

  function evaluate(nil, prof, P, places, sports) {
    if (prof.mate) return evaluateTwo(nil, prof, P, places, sports);
    var vot = prof.valueOfTimeHour;
    var rent = nil.rentSqm * prof.sqm;
    var condo = P.condoPerSqm * prof.sqm;
    var minutes = 0, extraMin = 0, evo = P.evo || null, ticketLegs = 0, otherEur = 0, trips = [];
    for (var i = 0; i < prof.trips.length; i++) {
      var t = prof.trips[i];
      var leg = bestLeg(nil, t.place, prof, P, places, sports);
      if (!leg && t.place && t.place.sport) continue; // nessun centro di quello sport in città: il viaggio non conta
      if (!leg) return null;
      var legsPerMonth = t.perMonth * 2; // andata e ritorno
      minutes += leg.min * legsPerMonth;
      if (evo && evo.long && !(typeof t.place === "string" && places[t.place] && places[t.place].hub)) extraMin += longMin(leg.min, evo.long) * legsPerMonth;
      if (leg.ticket) ticketLegs += legsPerMonth;
      otherEur += (leg.eur - (leg.ticket ? P.ticket : 0)) * legsPerMonth;
      trips.push({ label: t.label || (typeof t.place === "string" ? (root.placeLabel ? root.placeLabel(t.place) : t.place) : t.place.sport && root.sportLabel ? root.sportLabel(t.place.sport) : (t.place.name ? (root.placeLabel ? root.placeLabel(t.place.name) : t.place.name) : "Luogo")), place: typeof t.place === "string" ? t.place : (t.place.name || "punto"),
        facility: leg.facility ? leg.facility.n + ", " + leg.facility.a : null, facilityRef: leg.facility || null,
        mode: leg.mode, oneWayMin: Math.round(leg.min), perMonth: t.perMonth,
        dest: leg.facility ? { lat: leg.facility.lat, lon: leg.facility.lon } : (leg.destPt || null), route: leg.route || null, line: leg.line || null, hub: leg.hub || null });
    }
    var transitEur = Math.min(ticketLegs * P.ticket, ticketLegs > 0 ? P.monthlyPass : 0);
    var usePass = ticketLegs * P.ticket > P.monthlyPass;
    var transport = transitEur + otherEur;
    var hours = minutes / 60;
    var timeCost = (hours + extraMin / 60) * vot;
    var w = prof.prefs || {}, m = evo && P.market || null;
    // con P.evo le preferenze seguono i prezzi della città (1 = 1.000 al mese di affitto medio per quella metratura)
    var k = m ? m.mean * prof.sqm / 1000 : 1;
    var prefParts = {
      verde: (nil.green - 3) * (w.green || 0) * k,
      movida: (nil.nightlife - 3) * (w.nightlife || 0) * k,
      quiete: (nil.quiet - 3) * (w.quiet || 0) * k,
      sicurezza: (m ? SAFE_U[nil.safety || 3] * evo.safe * k : (nil.safety || 3) - 3) * (w.safety || 0)
    };
    var prefBonus = prefParts.verde + prefParts.movida + prefParts.quiete + prefParts.sicurezza;
    // zone escluse: segnate a mano da evitare, oppure poco sicure (1-2) se si sceglie di escluderle
    var avoided = (prof.avoid || []).indexOf(nil.id) >= 0;
    var unsafe = !!prof.excludeUnsafe && (nil.safety || 3) <= 2;
    var housing = rent + condo;
    var place = m && prof.trips.length ? placeCost(nil, prof.sqm, m, evo) : 0;
    var total = housing + timeCost + transport - prefBonus + place;
    return {
      nil: nil, rent: rent, condo: condo, housing: housing, hours: hours, timeCost: timeCost,
      transport: transport, usePass: usePass, ticketLegs: ticketLegs, prefBonus: prefBonus, place: place,
      prefParts: prefParts, total: total, trips: trips,
      overBudget: prof.budget ? housing > prof.budget : false,
      excluded: avoided ? "evitata da te" : unsafe ? "poco sicura" : null
    };
  }

  function lang() { return root.DD_LANG || "it"; }
  function T(it, vars) {
    if (typeof root.L === "function") return root.L(it, undefined, vars);
    return it.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
  }
  function loc() { return (root.DD_LOCALE && root.DD_LOCALE[lang()]) || "it-IT"; }
  // importi: separatore delle migliaia sempre (anche 1.486), simbolo dopo il numero in it/fr/es, prima in inglese
  function fmtEur(x) {
    var cur = root.DD_CURRENCY || "€", l = lang(), v = Math.round(Math.abs(x)), sg = x < 0 ? "−" : "";
    var sep = l === "en" ? "," : l === "fr" ? "\u202f" : ".";
    var n = String(v).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
    if (l === "en") return sg + cur + n;
    return sg + n + "\u00a0" + cur;
  }
  function fmtH(h) { return (Math.round(h * 10) / 10).toLocaleString(loc()) + " h"; }

  // Spiega il compromesso di una zona rispetto a riferimenti utili (testi dal dizionario delle lingue).
  function explain(r, ref) {
    var lines = [];
    var b = ref.best, cheap = ref.cheapest, near = ref.nearest;
    if (!b) return lines; // nessuna zona nel budget: niente con cui confrontare
    if (r === b) {
      lines.push(T("Miglior equilibrio complessivo: {h} di casa e {t} al mese in viaggio.",
        { h: fmtEur(r.housing), t: fmtH(r.hours) }));
    } else {
      var dH = r.housing - b.housing, dT = r.hours - b.hours;
      lines.push(T("Rispetto a {z}: casa {dh}, viaggi {dt} al mese.",
        { z: zoneName(b.nil), dh: (dH >= 0 ? "+" : "") + fmtEur(dH), dt: (dT >= 0 ? "+" : "−") + fmtH(Math.abs(dT)) }));
    }
    if (cheap && r !== cheap) {
      var extra = r.housing - cheap.housing, saved = cheap.hours - r.hours;
      if (extra > 0 && saved > 0) {
        lines.push(T("Paghi {e} in più di casa rispetto a {z} (affitto più basso) ma recuperi {s} al mese.",
          { e: fmtEur(extra), z: zoneName(cheap.nil), s: fmtH(saved) }));
      }
    }
    if (near && r !== near && near.hours < r.hours && near.housing > r.housing) {
      lines.push(T("La zona con meno viaggi è {z} ({t}), ma la casa costa {e} in più.",
        { z: zoneName(near.nil), t: fmtH(near.hours), e: fmtEur(near.housing - r.housing) }));
    }
    var p = r.prefParts, pref = [];
    if (p.verde > 0) pref.push(T("verde"));
    if (p.movida > 0) pref.push(T("vita serale"));
    if (p.quiete > 0) pref.push(T("quiete"));
    if (p.sicurezza > 0) pref.push(T("sicurezza"));
    if (pref.length) lines.push(T("Punti a favore per te: {p}.", { p: pref.join(", ") }));
    else if (r.prefBonus < 0) lines.push(T("Qui trovi meno di quello che ti piace."));
    return lines;
  }


  // ---------- compromessi: cosa cambia se sposti un po' il budget o accetti più tempo sui mezzi.
  // Tutti i numeri vengono dal modello (stesse valutazioni della classifica), arrotondati; si propongono
  // solo i compromessi con un effetto reale. Il budget non entra nel costo di una zona, quindi per il budget
  // basta rifiltrare le valutazioni; per tempi e importi si confrontano zone già nel budget.
  function round10(x) { return Math.round(x / 10) * 10; }
  function legsOf(prof) { return (prof.trips || []).reduce(function (s, t) { return s + (t.perMonth > 0 ? t.perMonth * 2 : 0); }, 0); }
  function tripMin(r, legs) { return legs ? r.hours * 60 / legs : 0; } // minuti medi a tragitto (sola andata)
  var VOT_STEPS = [8, 15, 25, 40]; // le 4 risposte a "Quanto ti pesa passare tempo sui mezzi?"
  function tradeoffs(prof, res, ctx) {
    var out = [], best = res.top[0], legs = legsOf(prof);
    var unit = (prof.budget || 0) >= 3000 ? 100 : 50, steps = [1, 2, 3, 4, 6, 8, 10].map(function (k) { return k * unit; });
    var free = res.all.filter(function (r) { return !r.excluded; });
    // 1) più budget: zone che entrerebbero tra le prime mostrate (o diventerebbero la 1ª)
    if (prof.budget) {
      var last = res.top[res.top.length - 1];
      for (var i = 0; i < steps.length; i++) {
        var s = steps[i], nb = prof.budget + s;
        var gain = free.filter(function (r) { return r.overBudget && r.housing <= nb && (!last || res.top.length < (prof.topN || 5) || r.total < last.total); })
          .sort(function (a, b) { return a.total - b.total; });
        if (!gain.length) continue;
        var newBest = !best || gain[0].total < best.total;
        out.push({ kind: "budget", delta: s, budget: nb, zones: gain.slice(0, 3), more: Math.max(0, gain.length - 3),
          newBest: newBest ? gain[0] : null, saveTotal: newBest && best ? round10(best.total - gain[0].total) : 0,
          saveMin: newBest && best && legs ? Math.round(tripMin(best, legs) - tripMin(gain[0], legs)) : 0 });
        break;
      }
    }
    if (!best) return out;
    var bm = tripMin(best, legs), ok = res.eligible;
    // 2) più tempo sui mezzi: la zona più economica con al massimo +N minuti a tragitto
    if (legs) {
      var minSave = unit;
      for (var j = 0; j < 4; j++) {
        var lim = [5, 10, 15, 20][j];
        var c = ok.filter(function (r) { return r !== best && tripMin(r, legs) <= bm + lim; })
          .sort(function (a, b) { return a.housing - b.housing; })[0];
        if (c && best.housing - c.housing >= minSave) {
          var dm = Math.max(1, Math.round(tripMin(c, legs) - bm));
          out.push({ kind: "time", delta: dm, zone: c, save: round10(best.housing - c.housing), extraTotal: round10(c.total - best.total),
            extraHours: Math.round((c.hours - best.hours) * 10) / 10 });
          break;
        }
      }
      // 3) più casa per meno tempo: la zona più vicina per un affitto un po' più alto (entro il budget)
      for (var k = 0; k < 4; k++) {
        var cap = steps[k + 1];
        var d = ok.filter(function (r) { return r !== best && r.housing > best.housing && r.housing <= best.housing + cap; })
          .sort(function (a, b) { return a.hours - b.hours; })[0];
        if (d && bm - tripMin(d, legs) >= 5) {
          out.push({ kind: "closer", delta: round10(d.housing - best.housing), zone: d, saveMin: Math.round(bm - tripMin(d, legs)),
            saveHours: Math.round((best.hours - d.hours) * 10) / 10 });
          break;
        }
      }
    }
    // 4) ricalcolo con un peso del tempo diverso: se cambia la 1ª, lo si dice (ctx = {nils, P, places, sports})
    if (ctx && legs) {
      var vi = VOT_STEPS.indexOf(prof.valueOfTimeHour);
      [vi + 1, vi - 1].forEach(function (ix) {
        if (vi < 0 || ix < 0 || ix >= VOT_STEPS.length) return;
        var p2 = Object.assign({}, prof, { valueOfTimeHour: VOT_STEPS[ix], topN: 1 });
        var b2 = rank(p2, ctx.nils, ctx.P, ctx.places, ctx.sports).top[0];
        if (!b2 || b2.nil.id === best.nil.id) return;
        var mine = res.all.filter(function (r) { return r.nil.id === b2.nil.id; })[0] || b2;
        var dMin = Math.round(tripMin(mine, legs) - bm), dH = round10(mine.housing - best.housing);
        if (Math.abs(dMin) < 2 && Math.abs(dH) < 20) return;
        out.push({ kind: "vot", vot: VOT_STEPS[ix], more: ix > vi, zone: mine, dMin: dMin, dHousing: dH });
      });
    }
    return out;
  }

  function rank(prof, nils, P, places, sports) {
    P = Object.assign({}, D, P || {});
    if (P.evo && P.centre) P.market = market(nils, P, places);
    var all = nils.map(function (n) { return evaluate(n, prof, P, places, sports); }).filter(Boolean);
    var ok = all.filter(function (r) { return !r.overBudget && !r.excluded; });
    ok.sort(function (a, b) { return a.total - b.total; });
    var top = ok.slice(0, prof.topN || 5);
    var ref = {
      best: ok[0], vot: prof.valueOfTimeHour,
      cheapest: ok.slice().sort(function (a, b) { return a.housing - b.housing; })[0],
      nearest: ok.slice().sort(function (a, b) { return a.hours - b.hours; })[0]
    };
    // quasi pari alla 1ª (solo tra quelle mostrate)
    var ties = P.evo && top.length ? top.filter(function (r) { return tied(r, top[0]); }) : top.slice(0, 1);
    top.forEach(function (r) { r.why = explain(r, ref); });
    return { all: all, eligible: ok, top: top, ref: ref, tied: ties, params: P };
  }

  var api = { metroMinutes: metroMinutes, stationAccess: stationAccess, setZoneName: setZoneName, ferryMin: ferryMin, nearestMetro: nearestMetro, metroLeg: metroLeg, haversineKm: haversineKm, EVO: EVO, market: market, beats: beats, tied: tied, longMin: longMin, evaluate: evaluate, rank: rank, bestLeg: bestLeg, explain: explain, tradeoffs: tradeoffs, tripMin: tripMin, legsOf: legsOf, fmtEur: fmtEur, fmtH: fmtH };
  if (typeof module !== "undefined") module.exports = api; else root.OptimalModel = api;
})(typeof window !== "undefined" ? window : globalThis);
