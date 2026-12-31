// Disegni del percorso guidato, nello stile dei monumenti della scelta città: sagoma crema su un colore di città.
// Solo disegni: la logica è in ui.js (syncHome, renderTrips, syncHearts). Classi (colori in index.template.html, .ci):
// f = sagoma, m = sagoma lontana, d = dettaglio in ombra, b = ritaglio del colore di fondo; fs, ds, bs = le stesse come tratto.
var ART = (function () {
  var C = { brown: ["#7d3321", "#b0562f"], blue: ["#1d4a72", "#3b7fb5"], purple: ["#43306b", "#7d58b8"], green: ["#24524a", "#4a8a7a"], navy: ["#2b3447", "#55658a"], ochre: ["#8a4210", "#c9752c"] };
  function rep(n, f) { var s = ""; for (var i = 0; i < n; i++) s += f(i); return s; }
  function R(x, y, w, h, c, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" class="' + (c || "f") + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function P(d, c) { return '<path d="' + d + '" class="' + (c || "f") + '"/>'; }
  function O(x, y, r, c) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + (c || "f") + '"/>'; }
  return {
    R: R, P: P, O: O, rep: rep,
    vars: function (k) { return "--a:" + C[k][0] + ";--b:" + C[k][1]; },
    man: function (x, y, z, c) { return '<g transform="translate(' + x + " " + y + ") scale(" + z + ')">' + P("M-7 0v-14q0-8 7-8t7 8V0z", c) + O(0, -29, 5.8, c) + "</g>"; },
    svg: function (k, d, box) { return '<svg class="ci" style="' + this.vars(k) + '" viewBox="' + (box || "0 0 160 100") + '" aria-hidden="true">' + d + "</svg>"; }
  };
})();
var CARD_ART = (function () {
  var R = ART.R, P = ART.P, O = ART.O, rep = ART.rep, man = ART.man, BASE = R(18, 90, 124, 3);
  function wheel(x, y, r) { return O(x, y, r + 3, "b") + O(x, y, r) + O(x, y, r * 0.42, "b"); }
  var places = {
    // uffici: grattacielo a gradoni e due palazzi
    work: ["navy", R(30, 52, 26, 38, "m") + R(104, 42, 27, 48, "m") + rep(3, function (i) { return R(35, 59 + i * 10, 16, 3, "d"); }) + rep(4, function (i) { return R(109, 49 + i * 10, 17, 3, "d"); }) +
      R(56, 40, 48, 50) + R(64, 28, 32, 12) + R(78.500, 17, 3, 12) + rep(9, function (i) { return R(62 + i % 3 * 13.5, 46 + Math.floor(i / 3) * 11, 9, 6, "d"); }) + R(75, 79, 10, 11, "b") + BASE],
    // tempio con le colonne
    uni: ["brown", P("M32 45L80 19l48 26z") + O(80, 36, 4.5, "d") + R(37, 47, 86, 6) + rep(6, function (i) { return R(41 + i * 14, 55, 8, 25); }) + rep(5, function (i) { return R(49 + i * 14, 55, 6, 25, "d"); }) + R(35, 81, 90, 4) + R(28, 86, 104, 4) + BASE],
    // racchetta e palla
    sport: ["green", '<g transform="rotate(32 76 56)"><ellipse cx="76" cy="40" rx="18" ry="23" class="d"/>' + P("M66 21v38M76 17v46M86 21v38M59 32h34M58 42h36M61 52h30", "ms") + '<ellipse cx="76" cy="40" rx="18" ry="23" class="fs" stroke-width="5"/>' + P("M69 62h14l-4 8v26h-6V70z") + "</g>" + O(112, 74, 11) + P("M103 68q9 7 19 3", "ds") + BASE],
    // tre amici
    friends: ["purple", man(46, 90, 1.55, "m") + man(114, 90, 1.55, "m") + man(80, 90, 1.95) + P("M73 47q7 7 14 0", "ds") + BASE],
    // casa di famiglia col cuore
    family: ["ochre", R(101, 26, 9, 20) + P("M40 54L80 21l40 33z") + R(48, 54, 64, 36) + P("M80 53c-15-10-10-20-5-19 3 0 5 3 5 5 0-2 2-5 5-5 5-1 10 9-5 19z", "b") + R(74, 66, 12, 24, "b") + R(55, 64, 12, 12, "d") + R(93, 64, 12, 12, "d") + BASE],
    // aereo che decolla sopra la pista
    air: ["ochre", R(18, 88, 124, 5, "m") + rep(5, function (i) { return R(30 + i * 22, 89.5, 10, 2, "d"); }) +
      '<g transform="rotate(-16 80 52)">' + P("M36 50q0-7 8-7h66q14 0 18 7-4 7-18 7H44q-8 0-8-7z") + P("M74 47L60 18h11l24 29zM74 53L60 82h11l24-29z") + P("M38 47l-4-15h8l10 15z") + rep(5, function (i) { return O(88 + i * 6, 49, 1.7, "d"); }) + "</g>"],
    // segnaposto sulle colline
    other: ["blue", P("M18 90V76q30-20 58-8t66-8v30z", "m") + P("M80 87C54 60 58 23 80 23s26 37 0 64z") + O(80, 45, 9.5, "b") + BASE]
  };
  var RAIL = R(28, 90, 104, 3);
  var modes = {
    m_metro: ["brown", P("M52 84V36q0-20 28-20t28 20v48z") + R(60, 32, 40, 23, "b", 4) + R(70, 22, 20, 5, "d", 2) + O(64, 70, 5, "b") + O(96, 70, 5, "b") + P("M62 84l-7 9M98 84l7 9", "fs") + RAIL],
    m_bus: ["green", R(30, 28, 100, 54, "f", 9) + R(38, 37, 21, 19, "b", 2) + R(64, 37, 21, 19, "b", 2) + R(90, 37, 32, 19, "b", 2) + R(30, 64, 100, 4, "d") + wheel(54, 81, 9) + wheel(106, 81, 9) + RAIL],
    m_walk: ["ochre", '<g stroke-linecap="round" stroke-linejoin="round">' + P("M79 60l-15 26M80 60l13 12 3 15", "fs9") + P("M82 38l-3 21", "fs15") + P("M81 38l-16 13M84 38l15 12", "fs6") + "</g>" + O(86, 19, 9.5) + RAIL],
    m_bike: ["blue", '<g stroke-linecap="round" stroke-linejoin="round">' + O(50, 69, 19, "d") + O(111, 69, 19, "d") + O(50, 69, 19, "fs5") + O(111, 69, 19, "fs5") + P("M50 69l16-32h32l13 32M66 38l14 31H50M80 69l19-32-4-12h12M57 31h17", "fs5") + "</g>" + RAIL],
    m_car: ["purple", P("M24 80V60q0-7 10-9l13-3 14-18q3-4 9-4h25q7 0 11 5l13 17 11 3q8 2 8 11v18z") + P("M58 48l10-13h12v13zM86 48V35h9l10 13z", "b") + R(24, 64, 114, 3, "d") + wheel(52, 81, 10) + wheel(110, 81, 10) + RAIL]
  };
  // quanto pesa il viaggio: libro, cuffie, orologio, clessidra (chiave = valore di #vot)
  var stops = {
    8: ["blue", P("M13 27q21-9 35 4v45q-14-12-35-4zM87 27q-21-9-35 4v45q14-12 35-4z") + P("M20 38q12-3 21 3M20 48q12-3 21 3M20 58q12-3 21 3M59 41q9-6 21-3M59 51q9-6 21-3M59 61q9-6 21-3", "ds") + P("M12 80q22-8 38 3 16-11 38-3", "fs")],
    15: ["purple", P("M24 60V50a26 26 0 0 1 52 0v10", "fs7") + R(15, 52, 18, 29, "f", 8) + R(67, 52, 18, 29, "f", 8) + P("M46 72V54l13-3v17", "ms4") + O(42.5, 72, 4.500, "m") + O(55.5, 68, 4.500, "m")],
    25: ["green", O(50, 50, 34) + O(50, 50, 27, "d") + O(50, 50, 24) + P("M50 30v5M50 65v5M30 50h5M65 50h5", "ds") + P("M50 51V37M50 51l11 7", "bs") + O(50, 51, 4, "b")],
    40: ["ochre", P("M29 20h42v7q0 14-15 23 15 9 15 23v7H29v-7q0-14 15-23-15-9-15-23z", "m") + P("M35 33h30q-3 9-15 17-12-8-15-17zM32 78q2-11 18-15 16 4 18 15z") + P("M50 48v18", "fs") + R(23, 12, 54, 8) + R(23, 80, 54, 8)]
  };
  // frequenza: 7 pallini, uno per giorno della settimana
  function week(d) { return rep(7, function (i) { return O(44 + i * 12, 9, 4, i < d ? "f" : "o"); }); }
  return {
    // i quattro tagli di casa: una stanza accesa per ogni locale, con letti e divano (y = luce)
    home: function (i) {
      var K = ["blue", "ochre", "green", "purple"][i], rooms = [["b"], ["s", "b"], ["s", "b", "b"], ["s", "b", "b", "b"]][i], g = 6, rw = 38, rh = 30, cols = i ? 2 : 1, rows = i > 1 ? 2 : 1;
      var w = cols * rw + (cols + 1) * g, h = rows * rh + (rows + 1) * g, x = 120 - w / 2, b = 136, y = b - h;
      var bed = function (X, Y) { return P("M" + X + " " + (Y - 15) + "v15M" + X + " " + (Y - 4) + "h20v4", "ys") + R(X + 3, Y - 11, 6, 5, "y", 2); };
      var sofa = function (X, Y) { return R(X + 3, Y - 15, 15, 10, "y", 3.5) + R(X - 1, Y - 9, 23, 8, "y", 3.5) + P("M" + (X + 2) + " " + (Y - 1) + "v1M" + (X + 19) + " " + (Y - 1) + "v1", "ys"); };
      return ART.svg(K, R(x - 34, b - 34, 26, 34, "m") + R(x + w + 8, b - 44, 26, 44, "m") + R(x + w - 20, y - 28, 9, 26) + P("M" + (x - 9) + " " + (y + 1) + "L120 " + (y - 34) + "L" + (x + w + 9) + " " + (y + 1) + "z") + R(x, y, w, h) +
        rooms.map(function (r, k) {
          var wide = i === 2 && k === 0, up = i === 2 ? k > 0 : k > 1, c = wide ? 0 : (i === 2 ? k - 1 : k) % 2, W = wide ? rw * 2 + g : rw, X = x + g + c * (rw + g), Y = y + g + (rows > 1 && !up ? rh + g : 0);
          return R(X, Y, W, rh, "b", 3) + (r === "b" ? bed : sofa)(X + W / 2 - 10, Y + rh - 5);
        }).join("") + R(x - 44, b, w + 88, 4), "26 4 188 144");
    },
    // la banconota a colori resta nel caricamento (finder.js)
    bill: '<svg viewBox="0 0 154 92" aria-hidden="true"><rect x="-150" y="84" width="454" height="8" fill="#2c2218" opacity=".17"/><g fill="#bfd8b0" stroke="#2f6f5e" stroke-width="3"><rect x="17" y="10" width="120" height="60" rx="8" transform="rotate(-5 77 40)"/><rect x="15" y="17" width="124" height="60" rx="8"/></g><circle cx="30" cy="47" r="10" fill="#2f6f5e" opacity=".25"/><circle cx="124" cy="47" r="10" fill="#2f6f5e" opacity=".25"/></svg>',
    // colori di un tipo di luogo, per la sua schermata
    // per chi si cerca casa: una finestra con una persona, o una più larga con due e un cuore sul tetto
    who: function (n) {
      return n === 1 ? ART.svg("blue", R(20, 62, 26, 28, "m") + R(116, 54, 24, 36, "m") + R(94, 20, 8, 18) + P("M42 46L80 14l38 32z") + R(49, 46, 62, 44) + R(62, 52, 36, 38, "b", 3) + man(80, 90, 1) + BASE)
        : ART.svg("ochre", R(12, 58, 26, 32, "m") + R(122, 64, 26, 26, "m") + R(108, 20, 8, 18) + P("M28 46L80 10l52 36z") + R(35, 46, 90, 44) + P("M80 41c-13-8-9-17-4-16 2 0 4 2 4 4 0-2 2-4 4-4 5-1 9 8-4 16z", "b") + R(47, 52, 66, 38, "b", 3) + man(66, 90, 1) + man(94, 90, 1) + BASE);
    },
    tone: function (k) { return ART.vars((places[k] || places.other)[0]); },
    mode: function (id) { return ART.svg(modes[id][0], modes[id][1], "20 0 120 100"); },
    place: function (k, days) { var p = places[k] || places.other; return ART.svg(p[0], p[1] + (days == null ? "" : week(days))); },
    stop: function (v) { return ART.svg(stops[v][0], stops[v][1], "0 0 100 100"); }
  };
})();
