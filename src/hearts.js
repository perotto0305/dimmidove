// Cartoline delle preferenze (verde, vita serale, quiete, sicurezza) e cuori da attaccare: solo disegni, la logica è in ui.js (syncHearts).
var HEART_ART = (function () {
  var R = ART.R, P = ART.P, O = ART.O, rep = ART.rep, man = ART.man;
  function tree(x, y, z) { return '<g transform="translate(' + x + " " + y + ") scale(" + z + ')">' + R(-3, -30, 6, 30) + O(-11, -37, 14) + O(11, -39, 15) + O(0, -54, 15) + P("M0-28v-22M0-34l9-8M0-40l-8-7", "ds") + "</g>"; }
  var col = { p_green: "green", p_night: "purple", p_quiet: "navy", p_safe: "brown" };
  var art = {
    // parco: due alberi, una panchina
    p_green: P("M0 100V72q40-20 80-6t80-8v42z", "m") + tree(36, 91, 1.05) + tree(124, 91, 1.2) + R(61, 72, 36, 4) + R(61, 79, 36, 4) + R(65, 83, 4, 8) + R(89, 83, 4, 8) + R(0, 90, 160, 3),
    // lucine e due calici sul tavolo
    p_night: P("M-4 24q42 18 84 2t84 0", "ms") + rep(8, function (i) { return O(12 + i * 19.5, [32, 36, 35, 31, 26, 23, 24, 27][i], 4); }) + P("M54 44h22l-9 13v9h6v3H57v-3h6v-9zM84 44h22l-9 13v9h6v3H87v-3h6v-9z") + P("M58 47h14l-7 9zM88 47h14l-7 9z", "d") + R(42, 69, 76, 5) + R(77, 74, 6, 16) + R(62, 90, 36, 3) + R(0, 90, 160, 3),
    // casa, luna e gatto
    p_quiet: P("M132 14a15 15 0 1 0 14 23 13 13 0 0 1-14-23z") + rep(7, function (i) { return O(14 + i * 37 % 100, 12 + i * 17 % 30, 1.7); }) + P("M18 56l29-23 29 23z") + R(25, 56, 44, 34) + R(40, 63, 14, 15, "b") + R(46, 63, 2, 15) + R(40, 69.500, 14, 2) + P("M92 90q1-17 20-17 19 0 21 17zM131 87q12 0 11-10", "f") + P("M130 88q13 1 12-11", "fs4") + O(95, 79, 8) + P("M88 77v-10l7 5zM95 72l7-5v10z") + R(0, 90, 160, 3),
    // lampione acceso, palazzi e due persone
    p_safe: R(0, 46, 38, 44, "m") + R(122, 36, 38, 54, "m") + rep(4, function (i) { return R(8 + i % 2 * 14, 54 + (i >> 1) * 15, 8, 9, "f") + R(130 + i % 2 * 14, 45 + (i >> 1) * 15, 8, 9, "f"); }) + P("M80 30L48 90h64z", "m") + R(78.500, 26, 3, 64) + P("M70 30h20l-4-13H74zM72 17h16l-8-6z") + man(63, 90, 0.95) + man(98, 90, 0.95) + R(0, 90, 160, 3)
  };
  var D = "M0 11C-20-3-12-16-5-14-2-13 0-10 0-8 0-10 2-13 5-14 12-16 20-3 0 11z";
  function heart(x, y, z, r, cls) { return '<g transform="translate(' + x + " " + y + ") rotate(" + r + ") scale(" + z + ')"><path' + (cls ? ' class="' + cls + '"' : "") + ' d="' + D + '" fill="#d6336c" stroke="#fff" stroke-width="2.5"/></g>'; }
  return {
    // cartolina con n cuori; pop = l'ultimo cuore è appena stato messo
    card: function (id, n, pop) {
      var h = ""; for (var i = 0; i < n; i++) h += heart(28 + i * 32, [24, 28, 22][i], 1.2, [-12, 8, -6][i], pop && i === n - 1 ? "pop" : "");
      // la scena si ritaglia in alto quando lo spazio è poco, i cuori restano interi
      return '<span class="hp ci" style="' + ART.vars(col[id]) + '"><svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + art[id] + '</svg><svg viewBox="0 0 160 100" preserveAspectRatio="xMinYMin meet" aria-hidden="true">' + h + "</svg></span>";
    },
    one: function (on) { return '<svg viewBox="0 0 36 32" aria-hidden="true"' + (on ? "" : ' class="off"') + ">" + heart(18, 17, 1, 0) + "</svg>"; }
  };
})();
