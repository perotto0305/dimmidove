// Partenza dalla mappa: si apre sulla città con una sola domanda ("Dove lavori o studi?"). Le zone si colorano con i minuti di viaggio,
// poi il budget spegne quelle troppo care e si accendono le tre migliori. È una risposta a metà: "E per il resto della tua vita?".
// Si aggiunge una cosa alla volta (amici, sport, verde...) e a ogni aggiunta mappa e zone cambiano.
// Solo disegno e tocchi: dati e calcoli arrivano da ui.js (mapFirst) nell'oggetto A.
var PARTENZA = (function () {
  var ov, A, cv, ctx, W, H, S, OX, OY, S0, step, place, mins, sqm, budget, sel, top3, zones, paths, raf, tween, wave, pts, moved, drum, list, hand, drumT, nudge, lay, extra, ask, msg, fresh, swipe;
  var NEUTRAL = [233, 220, 194], OFF = [221, 215, 204], BANDS = [[20, [47, 125, 91]], [30, [141, 187, 122]], [45, [236, 203, 118]], [1e9, [217, 138, 90]]];
  var q = function (s) { return ov.querySelector(s); };
  var css = function (c, k) { return "rgb(" + c.map(function (v, i) { return Math.round(k === undefined ? v : v * (1 - k) + [30, 22, 34][i] * k); }).join(",") + ")"; };
  var mix = function (a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); };
  var band = function (m) { return BANDS.filter(function (b) { return m <= b[0]; })[0][1]; };
  var ease = function (t) { return 1 - Math.pow(1 - t, 3); };
  var X = function (v) { return OX + v[0] * S; }, Y = function (v) { return OY + v[1] * S; };
  var inside = function (p, g) { var r = false; for (var i = 0, j = g.length - 1; i < g.length; j = i++) { var a = g[i], b = g[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  var BACK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var LENS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';
  var PIN = '<svg viewBox="0 0 34 44" aria-hidden="true"><path d="M17 1C8 1 1.500 7.600 1.500 16 1.500 27.500 17 43 17 43s15.500-15.500 15.500-27C32.500 7.600 26 1 17 1z" fill="#2c2218" stroke="#fffaf1" stroke-width="2"/><circle cx="17" cy="16" r="5.500" fill="#fffaf1"/></svg>';

  function open(api) {
    close(true); A = api; step = 0; place = mins = sel = top3 = null; sqm = 50; budget = 0; tween = wave = null; pts = {}; hand = false; lay = ""; extra = { trips: {}, hearts: Object.assign({}, A.hearts), modes: {} }; ask = null; msg = ""; fresh = []; swipe = 0;
    ov = document.createElement("div"); ov.id = "mf"; ov.setAttribute("data-noi18n", "");
    ov.style.setProperty("--wa", A.col[0]); ov.style.setProperty("--wb", A.col[1]);
    ov.innerHTML = '<canvas aria-hidden="true"></canvas><div class="mf-pins"></div><div class="mf-top"><div class="mf-row"><button type="button" class="mf-back" data-mf="back" aria-label="' + A.esc(A.L("Indietro")) + '">' + BACK + '</button><span class="mf-brand"><b>Dimmi Dove</b> · ' + A.esc(A.city) + '</span></div><h2></h2><p></p></div><div class="mf-leg" hidden></div><div class="mf-tip" hidden></div><div class="mf-sheet"></div>';
    document.body.appendChild(ov); cv = q("canvas"); ctx = cv.getContext("2d");
    zones = A.zones.map(function (z) { return Object.assign({ polys: z.polys.map(turn), k: 0, off: 0 }, { id: z.id, name: z.name, c: z.c }); });
    zones.sort(function (a, b) { return a.c[1] - b.c[1]; });
    paths = { land: A.land.map(turn).map(function (p) { return shape([p], true); }), city: shape([].concat.apply([], zones.map(function (z) { return z.polys; })).concat(A.land), true), park: shape(A.base.p, true), water: shape(A.base.w, true), canal: shape(A.base.c), r0: shape(A.base.r[0]), r1: shape(A.base.r[1]) };
    zones.forEach(function (z) { z.path = shape(z.polys, true); z.wall = wall(z.polys); });
    ov.addEventListener("click", onClick); gestures(); addEventListener("resize", onSize);
    if (window.ResizeObserver) { ov.ro = new ResizeObserver(function () { onSize(); }); ov.ro.observe(q(".mf-sheet")); ov.ro.observe(q(".mf-top")); }
    render(); onSize();
  }
  function close(now) {
    if (!ov) return; var o = ov; ov = null; clearTimeout(drumT); cancelAnimationFrame(raf); raf = 0; cancelAnimationFrame(nudge); removeEventListener("resize", onSize); if (o.ro) o.ro.disconnect();
    o.removeAttribute("id"); o.className = "mf-out"; o.inert = true; if (now) o.remove(); else setTimeout(function () { o.remove(); }, 380);
  }
  // stesso verso per tutti i contorni, così le pareti rivolte a chi guarda si riconoscono dal segno
  function turn(p) { var a = 0; p.forEach(function (v, i) { var w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; }); return a < 0 ? p.slice().reverse() : p; }
  function shape(l, shut) { var p = new Path2D(); l.forEach(function (g) { g.forEach(function (v, i) { if (i) p.lineTo(v[0], v[1]); else p.moveTo(v[0], v[1]); }); if (shut) p.closePath(); }); return p; }
  function wall(polys) { var o = []; polys.forEach(function (g) { g.forEach(function (a, i) { var c = g[(i + 1) % g.length]; if (c[0] < a[0]) o.push([a, c]); }); }); return o; }

  // ---------- inquadratura
  function free() { var t = q(".mf-top").offsetHeight, l = step === 1 || (step === 2 && !ask && H >= 600) ? 34 : 0; return [t + 14, H - q(".mf-sheet").offsetHeight - 14 - l]; }
  function frame(ps, max) {
    var xs = ps.map(function (v) { return v[0]; }), ys = ps.map(function (v) { return v[1]; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), f = free(), m = max ? [step ? 56 : 48, step ? 44 : 20] : [8, 4];
    var s = Math.min((W - 2 * m[0]) / (x1 - x0 || 1), Math.max(40, f[1] - f[0] - 2 * m[1]) / (y1 - y0 || 1), max || 1e9);
    return [s, W / 2 - (x0 + x1) / 2 * s, (f[0] + f[1]) / 2 - (y0 + y1) / 2 * s];
  }
  function home() {
    if (step === 2 && top3 && !ask) { var ps = spotsOn().map(function (p) { return p.c; }).filter(function (c) { return zones.some(function (z) { return z.polys.some(function (g) { return inside(c, g); }); }); }); top3.forEach(function (t) { zones.forEach(function (z) { if (z.id === t.id) z.polys.forEach(function (g) { ps = ps.concat(g); }); }); }); return frame(ps, S0 * 2.2); }
    if (!step || ask) return frame(A.spots.slice(0, 8).map(function (s) { return s.c; }), S0 * 2); // si parte da vicino: i nomi noti hanno più posto e si toccano meglio
    return frame([].concat.apply([], zones.map(function (z) { return [].concat.apply([], z.polys); })));
  }
  function go(v, ms) { if (A.calm()) ms = 0; if (!ms) { S = v[0]; OX = v[1]; OY = v[2]; tween = null; draw(); return; } tween = { a: [S, OX, OY], b: v, t0: performance.now(), ms: ms }; draw(); }
  function onSize() {
    if (!ov) return; var w = ov.clientWidth, h = ov.clientHeight, f, key; if (!w || !h) return;
    var first = !W || !S || lay === "", d = Math.min(3, devicePixelRatio || 1); W = w; H = h; f = free(); key = [w, h, f[0], f[1], step, ask && ask.id, top3 && top3.map(function (t) { return t.id; }), Object.keys(extra.trips)].join();
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    q(".mf-leg").style.visibility = step === 2 && h < 600 ? "hidden" : "";
    if (key === lay) { draw(); return; } lay = key;
    var st = step, as = ask; step = 1; ask = null; S0 = home()[0]; step = st; ask = as; ov.style.setProperty("--sh", q(".mf-sheet").offsetHeight + "px"); go(home(), first ? 0 : 420);
  }

  // ---------- disegno
  function draw() { if (!raf) raf = requestAnimationFrame(paint); }
  function paint(now) {
    raf = 0; if (!ov) return; var more = false, d = cv.width / W;
    if (tween) { var t = Math.min(1, Math.max(0, now - tween.t0) / tween.ms), e = ease(t); S = tween.a[0] + (tween.b[0] - tween.a[0]) * e; OX = tween.a[1] + (tween.b[1] - tween.a[1]) * e; OY = tween.a[2] + (tween.b[2] - tween.a[2]) * e; if (t < 1) more = true; else tween = null; }
    // i minuti si allargano a onda dal luogo scelto
    var far = 0; if (wave) { far = A.calm() ? 1e9 : Math.max(0, now - wave) / 1300 * 75; if (far > 150) wave = null; else more = true; }
    zones.forEach(function (z) {
      var m = mins && mins[z.id], k = !mins || m == null ? 0 : wave ? Math.max(0, Math.min(1, (far - m) / 9)) : 1, o = step && dear(z) ? 1 : 0, end = step === 2 && top3 && !ask, dim = end && !isTop(z) ? 1 : 0;
      z.k = k; ["off", "dim"].forEach(function (n) { var to = n === "off" ? o : dim, v = z[n] || 0; if (v !== to) { z[n] = A.calm() ? to : Math.abs(to - v) < 0.04 ? to : v + (to - v) * 0.22; more = true; } });
      z.fill = mix(mix(mix(NEUTRAL, m == null ? NEUTRAL : band(m), k), OFF, z.off || 0), [233, 225, 208], (z.dim || 0) * 0.72);
      // con le tre zone il colore dice quanto una zona è adatta: a ogni cosa aggiunta scivola verso il colore nuovo
      if (end) { var f = z.id in fitNow ? A.ramp(fitNow[z.id]) : OFF, c2 = mix(f, [240, 232, 214], isTop(z) ? 0 : 0.42); z.now = !z.now || A.calm() ? (z.now ? c2 : z.fill) : mix(z.now, c2, 0.11); if (z.now.some(function (v, i) { return Math.abs(v - c2[i]) > 1.5; })) more = true; else z.now = c2; z.fill = z.now; } else if (ask) z.fill = NEUTRAL; else z.now = null;
    });
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = "#cfe6e4"; ctx.fillRect(0, 0, W, H); ctx.lineJoin = ctx.lineCap = "round";
    var at = function (dy) { ctx.setTransform(d * S, 0, 0, d * S, d * OX, d * (OY + (dy || 0))); }, u = 1 / S;
    at(13); ctx.fillStyle = "rgba(19,60,70,.16)"; ctx.fill(paths.city);
    paths.land.forEach(function (p) { at(6); ctx.fillStyle = "#a9b48a"; ctx.fill(p); at(); ctx.fillStyle = "#c3cfa4"; ctx.fill(p); });
    zones.forEach(function (z) {
      at(); ctx.fillStyle = ctx.strokeStyle = css(z.fill, 0.28); ctx.lineWidth = 0.7 * u; ctx.beginPath();
      z.wall.forEach(function (w) { ctx.moveTo(w[0][0], w[0][1]); ctx.lineTo(w[1][0], w[1][1]); ctx.lineTo(w[1][0], w[1][1] + 6 * u); ctx.lineTo(w[0][0], w[0][1] + 6 * u); ctx.closePath(); }); ctx.fill(); ctx.stroke();
      ctx.fillStyle = css(z.fill); ctx.fill(z.path); ctx.lineWidth = 1.1 * u; ctx.strokeStyle = "rgba(255,250,241,.62)"; ctx.stroke(z.path);
    });
    ctx.save(); at(); ctx.clip(paths.city); ctx.fillStyle = step ? "rgba(60,110,70,.16)" : "rgba(140,190,115,.45)"; ctx.fill(paths.park);
    ctx.fillStyle = ctx.strokeStyle = "#a9d3dc"; ctx.fill(paths.water); ctx.lineWidth = 2 * u; ctx.stroke(paths.canal); ctx.strokeStyle = "rgba(255,253,247,.75)"; ctx.lineWidth = 1.7 * u; ctx.stroke(paths.r0); if (S > S0 * 1.3) { ctx.lineWidth = 1.1 * u; ctx.stroke(paths.r1); } ctx.restore();
    at(); zones.forEach(function (z) { var t = step === 2 && !ask && isTop(z), s = z.id === sel; if (!t && !s) return; [["#fffaf1", 5], ["#13242e", 2.4]].forEach(function (l) { ctx.lineWidth = l[1] * u; ctx.strokeStyle = l[0]; ctx.stroke(z.path); }); });
    labels(); if (more) draw();
  }
  var fitNow = {}, isTop = function (z) { return !!top3 && top3.some(function (x) { return x.id === z.id; }); };
  var spotsOn = function () { return [place].concat(Object.keys(extra.trips).map(function (k) { return extra.trips[k]; }).filter(function (p) { return p.c; })); };
  var dear = function (z) { return budget && A.rent(z.id, sqm) > budget; };

  // ---------- nomi, segnaposto ed etichette: elementi veri della pagina, così si toccano bene
  function pins() {
    var h = "";
    var mine = place ? spotsOn() : [], pick = !step || ask;
    A.spots.forEach(function (s, i) { if (pick || !mine.some(function (p) { return p.name === s.name; })) h += pick ? '<button type="button" class="mf-spot" data-spot="' + i + '" data-i="' + i + '"><i></i>' + A.esc(s.name) + "</button>" : '<span class="mf-nm" data-i="' + i + '">' + A.esc(s.name) + "</span>"; });
    if (step === 2 && !ask) top3.forEach(function (t, i) { h += '<button type="button" class="mf-pill' + (fresh.indexOf(t.id) >= 0 ? " new" : "") + '" data-z="' + t.id + '"><b>' + (i + 1) + "</b>" + A.esc(short(t.name)) + "</button>"; });
    if (place && step && !ask) mine.forEach(function (p, i) { h += '<span class="mf-pin" data-pin="' + i + '">' + PIN + "<em>" + A.esc(i ? p.label : p.name) + "</em></span>"; });
    q(".mf-pins").innerHTML = h; [].forEach.call(q(".mf-pins").children, function (e) { e.w = e.offsetWidth; e.h = e.offsetHeight; });
  }
  function labels() {
    var box = [], f = free(), hit = function (b) { return box.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; }); };
    var put = function (e, x, y) { e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)"; e.style.visibility = "visible"; box.push([x - 3, y - 3, x + e.w + 3, y + e.h + 3]); };
    var P = q(".mf-pins"), mine = place ? spotsOn() : [], pick = !step || ask;
    [].forEach.call(P.querySelectorAll(".mf-pin"), function (pin) { var at = mine[+pin.dataset.pin]; if (!at) return; var px = X(at.c), py = Y(at.c); pin.style.transform = "translate(" + px + "px," + py + "px)"; pin.style.visibility = "visible"; box.push([px - 17, py - 44, px + 17, py + 2]); var em = pin.lastChild; em.w = em.w || em.offsetWidth; var right = px + em.w + 24 < W; em.style.left = right ? "19px" : -19 - em.w + "px"; box.push(right ? [px + 17, py - 40, px + 22 + em.w, py - 14] : [px - 22 - em.w, py - 40, px - 17, py - 14]); });
    if (step === 2 && !ask) top3.forEach(function (t) {
      var e = P.querySelector('[data-z="' + t.id + '"]'), z = zones.filter(function (q) { return q.id === t.id; })[0], x = X(z.c), y = Y(z.c), c = [[-e.w / 2, -e.h - 14], [-e.w / 2, 14], [14, -e.h / 2], [-e.w - 14, -e.h / 2]], a, l;
      for (l = 40; l < 150; l += 14) for (a = 0; a < 12; a++) c.push([-e.w / 2 + Math.cos(a * Math.PI / 6) * l, -e.h / 2 + Math.sin(a * Math.PI / 6) * l]); // dove c'è posto, il più vicino possibile
      c = c.map(function (o) { return [Math.max(6, Math.min(W - e.w - 6, x + o[0])), Math.max(f[0] - 8, Math.min(f[1] - e.h + 8, y + o[1]))]; });
      var k = c.filter(function (o) { return !hit([o[0], o[1], o[0] + e.w, o[1] + e.h]); })[0] || c[0]; put(e, k[0], k[1]);
    });
    [].forEach.call(P.querySelectorAll("[data-i]"), function (e) {
      var s = A.spots[+e.dataset.i], cx = X(s.c), y0 = Y(s.c) - e.h / 2, at = !pick ? [[cx - e.w / 2, 0, 0]] : [].concat.apply([], [0, 9, -9, 15].map(function (d) { return [[cx - 13, 0, d], [cx - e.w + 13, 1, d]]; })), k = at.filter(function (o) { var y = y0 + o[2]; return !(o[0] < 2 || o[0] + e.w > W - 2 || y < f[0] - 8 || y + e.h > f[1] + 12 || hit([o[0], y, o[0] + e.w, y + e.h])); })[0];
      if (!k) { e.style.visibility = "hidden"; return; }
      e.classList.toggle("fl", !!k[1]); put(e, k[0], y0 + k[2]);
    });
    var tip = q(".mf-tip"), z = sel != null && zones.filter(function (q) { return q.id === sel; })[0];
    tip.hidden = !z; if (z) { var tw = tip.offsetWidth, th = tip.offsetHeight, ty = Y(z.c) - th - 16; var tx = Math.max(8, Math.min(W - tw - 8, X(z.c) - tw / 2)), bad = place && X(place.c) + 90 > tx && X(place.c) - 20 < tx + tw && Y(place.c) > ty && Y(place.c) - 46 < ty + th; if (ty < f[0] || bad) ty = Y(z.c) + 16; tip.style.transform = "translate(" + tx + "px," + ty + "px)"; }
  }
  var short = function (n) { return n.split(" - ")[0]; };
  function tip() {
    var z = zones.filter(function (q) { return q.id === sel; })[0]; if (!z) return;
    q(".mf-tip").innerHTML = "<b>" + A.esc(z.name) + "</b><span>" + (mins[z.id] != null ? A.L("{m} min", "{m} min", { m: mins[z.id] }) + " · " : "") + A.esc(A.L(dear(z) ? "{p} al mese, fuori budget" : "{p} al mese", dear(z) ? "{p} a month, over budget" : "{p} a month", { p: A.eur(Math.round(A.rent(z.id, sqm) / 10) * 10) })) + "</span>";
  }

  // ---------- testi e pannello in basso
  function render() {
    var T = [[A.L("Dove lavori o studi?", "Where do you work or study?"), A.L("Tocca il posto sulla mappa.", "Tap the place on the map.")],
      [A.L("Ecco quanto ci metti", "Here is how long it takes"), A.L("Tocca una zona per i minuti e il prezzo.", "Tap an area for minutes and price.")],
      !place ? [] : count2() ? [A.L("Cos’altro conta per te?", "What else matters to you?"), A.L("Ora conto: {x}.", "Now counting: {x}.", { x: [A.word(place)].concat(added()).join(", ") })]
        : [A.L("E per il resto della tua vita?", "And the rest of your life?"), A.L("Queste zone vanno bene per: {x}.", "These areas work for: {x}.", { x: A.word(place) })]][step];
    if (ask) T = [ask.ask, A.L("Tocca il posto sulla mappa.", "Tap the place on the map.")];
    q("h2").textContent = T[0]; q(".mf-top p").textContent = T[1]; ov.dataset.step = step; q(".mf-tip").hidden = true;
    var leg = q(".mf-leg"); leg.hidden = !step || !!ask;
    if (step === 1) leg.innerHTML = [A.L("20 min", "20 min"), "30", "45", A.L("oltre", "more")].map(function (t, i) { return '<span><i style="background:' + css(BANDS[i][1]) + '"></i>' + t + "</span>"; }).join("") + '<span><i style="background:' + css(OFF) + '"></i>' + A.L("troppo care", "too expensive") + "</span>";
    if (step === 2) leg.innerHTML = "<span>" + A.L("più adatta", "better fit") + '</span><u></u><span>' + A.L("meno", "less") + "</span>";
    var s = q(".mf-sheet"); if (ask) { s.innerHTML = '<button type="button" class="mf-find" data-mf="find">' + LENS + "<span>" + A.L("Cerca un posto") + '</span></button><button type="button" class="mf-link" data-mf="back">' + A.L("Annulla", "Cancel") + "</button>"; pins(); return; }
    if (!step) s.innerHTML = '<button type="button" class="mf-find" data-mf="find">' + LENS + "<span>" + A.L("Cerca azienda, università o zona", "Search company, university or area") + '</span></button><button type="button" class="mf-link" data-mf="house">' + A.L("Lavoro da casa", "I work from home") + "</button>";
    else if (step === 1) {
      s.innerHTML = '<p class="mf-q">' + A.L("Quanto puoi spendere al mese?", "How much can you spend a month?") + '</p><div class="mf-drum"><div class="mf-dl" role="slider" tabindex="0" aria-label="' + A.esc(A.L("Budget al mese", "Monthly budget")) + '"></div></div><p class="mf-n" aria-live="polite"></p><div class="mf-cuts" role="radiogroup">' + A.cuts.map(function (c) { return '<button type="button" role="radio" data-m="' + c.m + '">' + A.esc(c.n) + "</button>"; }).join("") + '</div><button type="button" class="mf-go" data-mf="top">' + A.L("Mostrami le 3 zone migliori", "Show me the 3 best areas") + "</button>";
      drumInit();
    } else {
      s.innerHTML = '<div class="mf-top3">' + top3.map(function (t, i) { return '<button type="button" data-z="' + t.id + '"' + (fresh.indexOf(t.id) >= 0 ? ' class="new"' : "") + "><span><b>" + (i + 1) + "</b><em>" + A.esc(t.price) + "</em></span><strong>" + A.esc(short(t.name)) + "</strong>" + t.trips.slice(0, 1).concat(t.trips.slice(1).slice(-1)).map(function (q) { return "<small>" + q.min + " min " + A.esc(q.label) + "</small>"; }).join("") + "</button>"; }).join("") + '</div><p class="mf-n" role="status">' + (msg || A.L("Aggiungi una cosa e guarda la mappa cambiare.", "Add something and watch the map change.")) + '</p><div class="mf-cards">' + A.cards.map(function (c) { var n = on(c); return '<button type="button" data-card="' + c.id + '" aria-pressed="' + !!n + '"' + (n ? ' class="on"' : "") + "><i>" + c.art(n) + "</i><span>" + A.esc(c.tab) + "</span></button>"; }).join("") + '</div><button type="button" class="mf-go" data-mf="map">' + A.L("Vedi le mie zone", "See my areas") + "</button>";
      var cs = q(".mf-cards"); cs.scrollLeft = swipe; cs.onscroll = function () { swipe = cs.scrollLeft; };
    }
    pins();
  }

  // ---------- il resto della vita: cartoline da toccare. Un luogo si aggiunge o si toglie, una preferenza prende un cuore alla volta (fino a tre)
  var card = function (id) { return A.cards.filter(function (c) { return c.id === id; })[0]; };
  var on = function (c) { return c.t === "place" || c.t === "sport" ? (extra.trips[c.id] ? 1 : 0) : c.t === "mode" ? (extra.modes[c.id] ? 1 : 0) : extra.hearts[c.id] || 0; };
  var added = function () { return A.cards.filter(function (c) { return c.t === "heart" ? on(c) > (A.hearts[c.id] || 0) : on(c); }).map(function (c) { return c.word; }); };
  var count2 = function () { return added().length; };
  function recount(c, put) {
    var was = top3 || [], r = A.commit(place, sqm, budget, extra); if (!r.top.length) { top3 = null; return false; } top3 = r.top; fitNow = r.fit; fresh = []; msg = ""; if (!c) return true;
    var ids = was.map(function (t) { return t.id; }), nm = function (l) { return "<b>" + l.map(function (t) { return A.esc(short(t.name)); }).join(A.L(" e ", " and ")) + "</b>"; }, inn = top3.filter(function (t) { return ids.indexOf(t.id) < 0; }), out = was.filter(function (t) { return !top3.some(function (x) { return x.id === t.id; }); });
    fresh = inn.map(function (t) { return t.id; });
    if (inn.length === 3) msg = A.L("Cambia tutto: ecco tre zone nuove.", "Everything changes: three new areas."); else if (inn.length) msg = A.L(inn.length > 1 ? "Entrano {a}." : "Entra {a}, esce {b}.", inn.length > 1 ? "{a} come in." : "{a} in, {b} out.", { a: nm(inn), b: nm(out) });
    else if (top3[0].id !== ids[0]) msg = A.L("{a} passa al primo posto.", "{a} moves to first place.", { a: nm([top3[0]]) });
    else msg = put ? (c.t === "heart" && on(c) < 3 ? A.L("Le zone reggono. Prova un altro cuore.", "The areas hold. Try another heart.") : A.L("Le zone vanno bene anche per questo.", "The areas work for this too.")) : A.L("Tolto: le zone restano queste.", "Removed: the areas stay.");
    return true;
  }
  function touch(c) {
    sel = null; var put = true;
    if (c.t === "heart") { var n = on(c) + 1, used = 0; Object.keys(extra.hearts).forEach(function (k) { used += extra.hearts[k]; }); if (n < 4 && used >= 6) { msg = A.L("Hai usato tutti e sei i cuori: toccane uno fino a svuotarlo.", "All six hearts are used: tap a card until it empties."); fresh = []; render(); return; } put = n < 4; extra.hearts[c.id] = put ? n : 0; }
    else if (on(c)) { put = false; delete extra.trips[c.id]; delete extra.modes[c.id]; }
    else if (c.t === "place") { ask = c; render(); onSize(); draw(); return; }
    else if (c.t === "sport") extra.trips[c.id] = { v: c.v, label: c.tab }; else extra.modes[c.id] = true;
    recount(c, put); render(); onSize(); draw();
  }

  // ---------- budget: il rullo, coricato per lasciare spazio alla mappa
  function drumInit() {
    drum = q(".mf-dl"); var h = zones.map(function (z) { return A.rent(z.id, sqm); }), lo = Math.floor(Math.min.apply(0, h) * 0.8 / 50) * 50, hi = Math.ceil(Math.max.apply(0, h) * 1.05 / 50) * 50; list = [];
    for (var v = lo; v <= hi; v += 50) list.push(v);
    drum.innerHTML = list.map(function (v) { return "<span>" + A.eur(v) + "</span>"; }).join(""); drum.setAttribute("aria-valuemin", lo); drum.setAttribute("aria-valuemax", hi); cuts();
    var want = budget ? Math.max(lo, Math.min(hi, budget)) : A.mean(sqm), i = list.indexOf(want); if (i < 0) i = 0;
    var start = budget || A.calm() ? i : list.length - 1; set(start, true); drum.scrollLeft = start * cell();
    // la prima volta il rullo scende da solo fino alla cifra media: le zone si spengono e si capisce a cosa serve
    cancelAnimationFrame(nudge);
    if (start !== i) { var t0 = performance.now() + 1500; drum.classList.add("auto"); nudge = requestAnimationFrame(function f(now) { if (!ov || step !== 1 || hand) { if (ov) drum.classList.remove("auto"); return; } var t = Math.max(0, Math.min(1, (now - t0) / 1500)), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2, k = start + (i - start) * e; drum.scrollLeft = k * cell(); set(Math.round(k)); if (t < 1) nudge = requestAnimationFrame(f); else { drum.classList.remove("auto"); drum.scrollLeft = i * cell(); } }); }
    ["pointerdown", "touchstart", "wheel"].forEach(function (e) { drum.addEventListener(e, function () { hand = true; drum.classList.remove("auto"); }, { passive: true }); });
    drum.addEventListener("scroll", function () { if (hand) set(Math.round(drum.scrollLeft / cell())); }, { passive: true });
    drum.addEventListener("click", function (e) { var k = [].indexOf.call(drum.children, e.target); if (k >= 0) drum.scrollTo({ left: k * cell(), behavior: A.calm() ? "auto" : "smooth" }); });
    drum.addEventListener("keydown", function (e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!k) return; e.preventDefault(); hand = true; var n = Math.max(0, Math.min(list.length - 1, list.indexOf(budget) + k)); drum.scrollLeft = n * cell(); set(n); });
    hand = false;
  }
  var cell = function () { return drum.firstChild.offsetWidth || 96; };
  function set(i, force) {
    i = Math.max(0, Math.min(list.length - 1, i)); if (!force && budget === list[i]) return; budget = list[i];
    var o = drum.querySelector(".on"); if (o) o.classList.remove("on"); drum.children[i].classList.add("on"); drum.setAttribute("aria-valuenow", budget); drum.setAttribute("aria-valuetext", A.eur(budget)); count(); if (sel != null) tip(); draw();
  }
  function count() {
    var ok = zones.filter(function (z) { return !dear(z); }), n = ok.length, near = ok.filter(function (z) { return mins[z.id] != null && mins[z.id] <= 30; }).length, e = q(".mf-n");
    e.innerHTML = !n ? A.L("Con questa cifra non trovo zone. Prova a salire o scegli una casa più piccola.", "No areas at this price. Go higher or pick a smaller home.")
      : A.L(n === 1 ? "<b>1 zona</b> su {t} ci sta, " : "<b>{n} zone</b> su {t} ci stanno, ", "<b>{n} areas</b> of {t} fit, ", { n: n, t: zones.length }) + (near ? A.L("{k} entro 30 minuti.", "{k} within 30 minutes.", { k: near }) : A.L("nessuna entro 30 minuti.", "none within 30 minutes."));
    q(".mf-go").disabled = !n;
  }
  function cuts() { [].forEach.call(ov.querySelectorAll("[data-m]"), function (b) { var on = +b.dataset.m === sqm; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); }); }

  // ---------- azioni
  function choose(p) {
    if (ask) { var c = ask; ask = null; extra.trips[c.id] = Object.assign({}, p, { label: c.tab }); recount(c, true); render(); onSize(); draw(); return; }
    place = p; mins = A.minutes(p); sel = null; step = 1; budget = 0; extra = { trips: {}, hearts: Object.assign({}, A.hearts), modes: {} }; hand = false; wave = performance.now() + 250; A.step(1); render(); onSize(); draw();
  }
  function back() {
    if (q(".mf-list")) { q(".mf-list").remove(); return; }
    if (ask) { ask = null; render(); onSize(); draw(); return; }
    if (step === 2) { step = 1; top3 = null; sel = null; render(); onSize(); } else if (step === 1) { step = 0; cancelAnimationFrame(nudge); place = mins = sel = wave = null; budget = 0; render(); onSize(); } else A.back();
  }
  function onClick(e) {
    var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
    if (d.spot) choose(A.spots[+d.spot]); else if (d.p) { choose(A.find(d.p)); var l = q(".mf-list"); if (l) l.remove(); }
    else if (d.m) { sqm = +d.m; cancelAnimationFrame(nudge); budget = A.mean(sqm); drumInit(); if (sel != null) tip(); draw(); }
    else if (d.card) touch(card(d.card));
    else if (d.z) A.zone(+d.z);
    else if (d.mf === "back") back(); else if (d.mf === "find") search(); else if (d.mf === "house") choose(A.centre());
    else if (d.mf === "top") { cancelAnimationFrame(nudge); if (!recount()) return; sel = null; step = 2; A.step(2); render(); onSize(); draw(); }
    else if (d.mf === "map") A.map();
  }
  function search() {
    var box = document.createElement("div"); box.className = "mf-list tpk";
    box.innerHTML = '<div class="tpkh"><button type="button" class="tpx" data-mf="back" aria-label="' + A.esc(A.L("Indietro")) + '">' + BACK + '</button><input type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="' + A.esc(A.L("Cerca un posto")) + '" aria-label="' + A.esc(A.L("Cerca un posto")) + '"></div><div class="tpkl"></div>';
    ov.appendChild(box); var inp = box.querySelector("input"), l = box.querySelector(".tpkl");
    var fill = function () { var g = A.search(inp.value); l.innerHTML = g.length ? g.map(function (r) { return "<p>" + A.esc(r[0]) + "</p>" + r[1].map(function (o) { return '<button type="button" class="tpo" data-p="' + A.esc(o.v) + '"><span><b>' + A.esc(o.t) + "</b>" + (o.s ? "<small>" + A.esc(o.s) + "</small>" : "") + "</span></button>"; }).join(""); }).join("") : '<p class="none">' + A.L("Non lo trovo. Torna indietro e tocca il punto sulla mappa.", "Not found. Go back and tap the spot on the map.") + "</p>"; l.scrollTop = 0; };
    inp.oninput = fill; fill(); inp.focus({ preventScroll: true });
  }
  // un dito sposta, due ingrandiscono, un tocco sceglie
  function gestures() {
    var last = null, two = function () { var k = Object.keys(pts).map(function (i) { return pts[i]; }); return k.length > 1 ? [(k[0][0] + k[1][0]) / 2, (k[0][1] + k[1][1]) / 2, Math.hypot(k[0][0] - k[1][0], k[0][1] - k[1][1])] : k.length ? [k[0][0], k[0][1], 0] : null; };
    var zoom = function (x, y, f) { var s = Math.max(S0 * 0.9, Math.min(S0 * 6, S * f)); OX = x - (x - OX) * s / S; OY = y - (y - OY) * s / S; S = s; };
    cv.addEventListener("pointerdown", function (e) { if (!Object.keys(pts).length) moved = 0; pts[e.pointerId] = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* puntatore già finito */ } last = two(); tween = null; });
    cv.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY]; var n = two(); moved += Math.hypot(n[0] - last[0], n[1] - last[1]) + Math.abs(n[2] - last[2]);
      if (moved > 7) { if (n[2] && last[2]) zoom(n[0], n[1], n[2] / last[2]); OX += n[0] - last[0]; OY += n[1] - last[1]; OX = Math.max(-S * A.ext[0] + W * 0.3, Math.min(W * 0.7, OX)); OY = Math.max(-S * A.ext[1] + H * 0.3, Math.min(H * 0.6, OY)); draw(); } last = n;
    });
    var up = function (e) { if (!pts[e.pointerId]) return; delete pts[e.pointerId]; last = two(); if (e.type === "pointerup" && !last && moved <= 7) tap(e.clientX, e.clientY); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", function (e) { e.preventDefault(); tween = null; zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); draw(); }, { passive: false });
  }
  function tap(x, y) {
    var p = [(x - OX) / S, (y - OY) / S], z = zones.filter(function (q) { return q.polys.some(function (g) { return inside(p, g); }); })[0];
    if (!step || ask) { if (z || A.land.some(function (g) { return inside(p, g); })) choose(A.point(p, z ? z.name : "")); return; }
    sel = z && z.id !== sel ? z.id : null; if (sel != null) tip(); draw();
  }
  return { open: open, close: close, back: back };
})();
