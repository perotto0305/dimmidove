// Tempo libero tipico di ogni città per "La tua giornata": monumento sullo sfondo e tavolo in primo piano.
// Disegni originali su viewBox 0 0 400 330; i soggetti stanno tra x 85 e 315 perché sui telefoni alti i lati si tagliano.
// Il video li ridisegna su canvas: usare solo path, rect, circle, ellipse, text, g, colori #hex e animazioni CSS.
var DAY_CITY = (function () {
  "use strict";
  var F = "#ecdcc0", S = "#cdb692", N = "#26304f", Y = "#ffd27a";
  function R(x, y, w, h, f, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (rx ? ' rx="' + rx + '"' : "") + "/>"; }
  function P(d, f, o) { return '<path d="' + d + '" fill="' + f + '"' + (o ? ' opacity="' + o + '"' : "") + "/>"; }
  function LN(d, c, w, o) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (o ? ' opacity="' + o + '"' : "") + "/>"; }
  function C(x, y, r, f) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"/>'; }
  function E(x, y, a, b, f, o) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + f + '"' + (o ? ' opacity="' + o + '"' : "") + "/>"; }
  function G(cls, s) { return '<g class="' + cls + '">' + s + "</g>"; }
  function each(a, fn) { return a.map(fn).join(""); }
  // finestre accese qua e là, sempre nello stesso ordine
  function lit(x, y, cols, rows, dx, dy, w, h, off) {
    var s = "";
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) s += R(x + i * dx, y + j * dy, w, h, (i * 5 + j * 3 + cols) % 4 ? Y : off);
    return s;
  }

  // ---- monumenti (base a y 240)
  var LAND = {
    milano: function () { // Duomo
      var s = P("M196 150V62l4-26 4 26v88z", F) + C(200, 33, 4, Y);
      s += each([[104, 146], [128, 132], [152, 118], [176, 104], [224, 104], [248, 118], [272, 132], [296, 146]], function (p) { return P("M" + (p[0] - 5) + " " + (p[1] + 24) + "V" + p[1] + "l5-24 5 24v24z", F); });
      s += P("M96 240V168L200 98l104 70v72z", F) + P("M200 98l104 70v8L200 108 96 176v-8z", S);
      s += each([116, 143, 257, 284], function (x) { return R(x - 1.5, 170, 3, 70, S); }) + each([166, 234], function (x) { return R(x - 2, 134, 4, 106, S); });
      s += P("M186 158a14 14 0 0 1 28 0v22h-28z", Y) + LN("M200 145v35M186 162h28", S, 2.5);
      s += each([[130, 208, 7], [155, 204, 7], [200, 198, 11], [245, 204, 7], [270, 208, 7]], function (d) { return P("M" + (d[0] - d[2]) + " 240v" + (d[1] + 10 - 240) + "l" + d[2] + "-14 " + d[2] + " 14v" + (230 - d[1]) + "z", "#7d5238"); });
      return s;
    },
    barcellona: function () { // Sagrada Família
      var T = function (x, t, w) {
        var s = P("M" + (x - w) + " 240V" + (t + 90) + "Q" + (x - w + 1) + " " + (t + 34) + " " + (x - 3) + " " + t + "h6Q" + (x + w - 1) + " " + (t + 34) + " " + (x + w) + " " + (t + 90) + "V240z", F);
        s += P("M" + (x + 3) + " " + t + "Q" + (x + w - 1) + " " + (t + 34) + " " + (x + w) + " " + (t + 90) + "V240h" + -w / 2 + "V" + (t + 90) + "q0-50-" + (w / 2) + "-90z", S, .8);
        for (var y = t + 36, k = 0; y < 196; y += 14, k++) s += R(x - w * .55, y, w * .36, 8, k % 3 ? "#7d5238" : Y, 1.5) + R(x + w * .1, y, w * .36, 8, k % 3 === 1 ? Y : "#7d5238", 1.5);
        return s + C(x, t - 3, 5, "#e0843a") + LN("M" + x + " " + (t - 17) + "v10M" + (x - 4) + " " + (t - 12) + "h8", Y, 2.5);
      };
      return T(200, 34, 21) + T(124, 98, 13) + T(154, 74, 13) + T(246, 74, 13) + T(276, 98, 13) +
        P("M104 240v-26l30-14 24 8 42-44 42 44 24-8 30 14v26z", F) + P("M200 164l42 44-10 3-32-33-32 33-10-3z", S) +
        P("M182 240v-26q0-20 18-30 18 10 18 30v26z", "#7d5238") + P("M144 240v-14q0-10 9-16 9 6 9 16v14zM238 240v-14q0-10 9-16 9 6 9 16v14z", "#7d5238") + C(200, 196, 5, Y);
    },
    newyork: function () { // skyline con Empire State e Chrysler
      var s = each([[0, 150, 40], [36, 118, 34], [66, 164, 30], [304, 156, 34], [334, 112, 34], [364, 146, 40]], function (b) { return R(b[0], b[1], b[2], 240 - b[1], "#4a5681") + lit(b[0] + 6, b[1] + 10, 3, Math.floor((226 - b[1]) / 14), 9, 14, 5, 7, "#5d6a99"); });
      s += R(94, 128, 36, 112, "#5d6a99") + R(100, 118, 24, 12, "#5d6a99") + lit(100, 138, 3, 7, 10, 14, 6, 8, N) + R(132, 176, 34, 64, "#4a5681") + lit(138, 184, 3, 4, 9, 14, 5, 7, "#5d6a99");
      // Chrysler
      s += R(250, 142, 36, 98, "#8d97bd") + P("M250 142q2-30 18-52 16 22 18 52z", F) + LN("M254 136q14-18 28 0M258 122q10-14 20 0M262 108q6-8 12 0", "#8a7350", 2.5) + LN("M268 92V62", F, 3) + lit(256, 150, 3, 6, 10, 14, 5, 8, N);
      // Empire State
      s += R(168, 140, 64, 100, F) + R(175, 96, 50, 46, F) + R(183, 76, 34, 22, F) + R(190, 62, 20, 16, Y) + P("M195 62l3-18h4l3 18z", F) + LN("M200 44V20", F, 3) + R(216, 96, 9, 46, S) + R(221, 140, 11, 100, S);
      return s + lit(176, 148, 4, 6, 13, 14, 6, 9, "#8a7350") + lit(182, 102, 3, 3, 14, 13, 6, 8, "#8a7350");
    },
    parigi: function () { // Tour Eiffel e tetti
      var s = each([[0, 176, 58], [58, 188, 50], [292, 188, 50], [342, 176, 58]], function (b, i) {
        return P("M" + b[0] + " 240V" + b[1] + "l6-18h" + (b[2] - 12) + "l6 18v" + (240 - b[1]) + "z", "#5b688f") + R(b[0], b[1], b[2], 52, "#a79a86") + lit(b[0] + 8, b[1] + 8, 3, 3, (b[2] - 10) / 3, 16, 7, 10, "#6f6656") + R(b[0] + 10, b[1] - 28, 7, 12, "#8a4f34"); });
      s += P("M118 240Q176 176 191 84h18Q224 176 282 240h-34q-14-34-48-34t-48 34z", "#d9a35c") + P("M191 84l6-38h6l6 38z", "#d9a35c") + P("M203 84h6Q224 176 282 240h-14Q212 180 203 84z", "#b07c3c");
      s += P("M182 168q12-22 18-60 6 38 18 60z", N, .75) + R(152, 192, 96, 9, "#f0c27c", 2) + R(174, 140, 52, 8, "#f0c27c", 2) + R(188, 80, 24, 7, "#f0c27c", 2) + R(195, 40, 10, 8, Y, 2) + LN("M200 40V24", "#f0c27c", 3);
      return s + LN("M160 190l22-22M182 190l-12-16M240 190l-22-22M218 190l12-16M182 138l12-20M218 138l-12-20M190 118h20M194 100h12M140 224l24-22M260 224l-24-22", "#f7dca6", 2, .8);
    },
    londra: function () { // Big Ben e Westminster
      var s = R(0, 186, 176, 54, S) + R(224, 192, 176, 48, S);
      s += each([10, 42, 74, 106, 138, 168], function (x) { return P("M" + (x - 5) + " 190v-18l5-14 5 14v18z", F); }) + each([236, 266, 296, 326, 356, 388], function (x) { return P("M" + (x - 5) + " 196v-18l5-14 5 14v18z", F); });
      s += lit(16, 196, 9, 2, 17, 20, 7, 13, "#7d5238") + lit(240, 202, 9, 2, 17, 19, 7, 12, "#7d5238");
      s += R(172, 104, 56, 136, F) + R(217, 104, 11, 136, S) + R(166, 66, 68, 50, F) + R(222, 66, 12, 50, S) + R(163, 60, 74, 8, "#d9a35c") + R(163, 114, 74, 6, "#d9a35c");
      s += P("M170 60l12-24h36l12 24z", "#5b688f") + R(184, 26, 32, 11, Y) + P("M182 27l18-24 18 24z", "#5b688f") + LN("M200 6V-4", "#d9a35c", 3);
      s += C(200, 91, 21, "#d9a35c") + C(200, 91, 18, "#fff6dc") + LN("M200 91V78M200 91l9 5", "#2c2218", 3) + each([0, 1, 2, 3], function (i) { return '<path d="M200 75v4" stroke="#2c2218" stroke-width="2.5" transform="rotate(' + i * 90 + ' 200 91)"/>'; });
      s += each([182, 194, 206], function (x) { return R(x - 2, 128, 5, 100, "#a88f69"); }) + R(172, 160, 45, 4, S) + R(172, 196, 45, 4, S);
      return '<g transform="translate(14 17) scale(.93)">' + s + "</g>";
    },
    berlino: function () { // Fernsehturm e case d'epoca
      var s = each([[0, 150, 56, "#5d4a6b"], [56, 168, 52, "#7a5a66"], [108, 140, 50, "#4d5f86"], [242, 156, 52, "#7a5a66"], [294, 132, 54, "#5d4a6b"], [348, 160, 56, "#4d5f86"]], function (b, i) {
        return R(b[0], b[1], b[2], 240 - b[1], b[3]) + R(b[0], b[1] - 7, b[2], 8, "#a79a86") + lit(b[0] + 7, b[1] + 12, 3, 5, (b[2] - 12) / 3, 17, 7, 11, Y);
      });
      s += P("M194 240l4-120h4l4 120z", "#c9c2b8") + P("M198 176l4-2z", "#c9c2b8") + C(200, 104, 18, "#e6e0d6") + R(182, 100, 36, 4, "#a79a86") + P("M198 88l2-62 2 62z", "#c9c2b8") + C(200, 104, 18, "none") + LN("M200 26V8", "#e6e0d6", 3);
      return s + C(200, 104, 5, Y) + R(158, 226, 84, 14, "#8d7a6a");
    },
    amsterdam: function () { // case sul canale
      var hs = [[-6, 116, 46, "#7d3b2a", 0], [40, 96, 44, "#3d4a63", 1], [84, 112, 46, "#a8502f", 2], [130, 84, 46, "#2f5b56", 1], [176, 104, 48, "#c98a3c", 0], [224, 80, 46, "#7d3b2a", 2], [270, 108, 46, "#4d5f86", 0], [316, 90, 44, "#a8502f", 1], [360, 112, 46, "#2f5b56", 2]];
      return each(hs, function (h, i) {
        var x = h[0], y = h[1], w = h[2], c = x + w / 2, s = R(x, y, w, 240 - y, h[3]);
        if (h[4] === 0) s += R(x + 5, y - 8, w - 10, 9, h[3]) + R(x + 11, y - 16, w - 22, 9, h[3]) + R(c - 5, y - 24, 10, 9, h[3]) + LN("M" + x + " " + y + "h5v-8h6v-8h" + (w / 2 - 16) + "v-8h10v8h" + (w / 2 - 16) + "v8h6v8h5", F, 2.5);
        else if (h[4] === 1) { var d = "M" + x + " " + y + "q9-4 10-18 " + (w / 2 - 10) + "-14 " + (w - 20) + " 0 1 14 10 18"; s += P(d + "z", h[3]) + LN(d, F, 2.5); }
        else s += P("M" + x + " " + (y + 1) + "l" + w / 2 + "-28 " + w / 2 + " 28z", h[3]) + LN("M" + x + " " + y + "l" + w / 2 + "-28 " + w / 2 + " 28", F, 2.5);
        s += C(c, y - 4, 3.5, Y);
        for (var r = 0, yy = y + 10; yy < 196; yy += 26, r++) for (var k = 0; k < 3; k++) s += R(x + 5 + k * (w - 10) / 3 + 1, yy, (w - 10) / 3 - 3, 17, F) + R(x + 5 + k * (w - 10) / 3 + 2.5, yy + 1.5, (w - 10) / 3 - 6, 14, (i + r * 2 + k) % 3 ? Y : "#33405c");
        return s + R(c - 5, 212, 11, 28, F);
      });
    }
  };

  // ---- in tavola
  function table() { return R(0, 282, 400, 48, "#6b3a2a") + R(0, 282, 400, 8, "#9a5a3e"); }
  function plate(x) { return E(x, 288, 46, 7, "#2c1a14", .35) + E(x, 283, 44, 8, "#fbf0de") + E(x, 282, 34, 5, "#e3d2b4"); }
  function toast(l, r) { return G("dta", l) + G("dtb", r); }
  function stem(x, body) { return LN("M" + x + " 246v36", "#fff", 4, .75) + E(x, 285, 17, 4, "#fff", .75) + P("M" + (x - 24) + " 178h48q4 68-24 70-28-2-24-70z", "#fff", .28) + body; }
  function spritz(x) { return LN("M" + (x + 4) + " 226l12-66", "#2f6f5e", 4) + stem(x, P("M" + (x - 25) + " 194h50q0 50-25 52-25-2-25-52z", "#ec6b25") + R(x - 15, 198, 13, 13, "#ffb27a", 3) + R(x + 1, 206, 13, 13, "#ffb27a", 3)) + C(x - 21, 182, 13, "#f59a2f") + C(x - 21, 182, 9.5, "#ffd08a") + LN("M" + (x - 30) + " 182h18M" + (x - 21) + " 173v18M" + (x - 27) + " 176l12 12M" + (x - 15) + " 176l-12 12", "#f59a2f", 1.6); }
  function wine(x, col) { return stem(x, P("M" + (x - 25) + " 208h50q-3 37-25 38-22-1-25-38z", col) + E(x, 208, 25, 4, "#fff", .25)); }
  function pint(x) { return P("M" + (x - 25) + " 176h50l-6 110h-38z", "#fff", .3) + P("M" + (x - 23) + " 194h46l-5 88h-36z", "#c9742a") + P("M" + (x + 8) + " 194h15l-5 88h-12z", "#a3551c") + E(x, 192, 25, 7, "#fff4dc") + R(x - 25, 178, 50, 15, "#fff4dc", 7) + P("M" + (x - 14) + " 204h6l3 66h-6z", "#fff", .35); }
  function lager(x) { return P("M" + (x - 18) + " 180h36l-3 106h-30z", "#fff", .3) + P("M" + (x - 16) + " 200h32l-2 82h-28z", "#f0b23c") + P("M" + (x + 5) + " 200h11l-2 82h-9z", "#d18f22") + R(x - 18, 182, 36, 19, "#fffaf0", 8) + each([[-6, 222], [2, 244], [-5, 262]], function (b) { return C(x + b[0], b[1], 2, "#fff3c9"); }); }
  function martini(x) { return LN("M" + x + " 230v52", "#fff", 4, .8) + E(x, 285, 18, 4, "#fff", .75) + P("M" + (x - 33) + " 184h66l-33 48z", "#fff", .3) + P("M" + (x - 26) + " 194h52l-26 37z", "#c4452e") + LN("M" + (x - 14) + " 210l34-40", "#fbf0de", 2.5) + C(x + 4, 189, 6, "#7d1f1f"); }
  function vermut(x) { return P("M" + (x - 25) + " 212h50l-4 74h-42z", "#fff", .3) + P("M" + (x - 23) + " 226h46l-3 56h-40z", "#8f2f1c") + R(x - 15, 230, 14, 14, "#c0644a", 3) + R(x + 2, 238, 14, 14, "#c0644a", 3) + LN("M" + (x - 16) + " 236l32-46", "#fbf0de", 2.5) + C(x + 9, 200, 7, "#7e9a3a") + C(x + 2, 211, 7, "#7e9a3a") + C(x + 10, 199, 2, "#c4452e"); }
  var FOOD = {
    milano: function () { return plate(200) + each([[176, 274], [190, 277], [183, 265]], function (o) { return C(o[0], o[1], 7, "#7e9a3a") + C(o[0] + 2, o[1] - 2, 2, "#c4452e"); }) + P("M198 280l10-24 10 6-6 18zM212 281l14-20 8 9-9 12z", "#e8c26c") + P("M206 280l4-14 12 8-4 8z", "#f3d88e"); },
    barcellona: function () { return plate(200) + each([172, 200, 228], function (x) { return R(x - 14, 268, 28, 13, "#d9a35c", 5) + R(x - 13, 264, 26, 8, "#d1432b", 4) + P("M" + (x - 9) + " 264q9-9 18 0z", "#e88a72"); }); },
    newyork: function () { return plate(200) + P("M170 256q0-24 30-24t30 24z", "#d9943f") + each([[186, 243], [198, 239], [211, 244]], function (p) { return E(p[0], p[1], 3, 1.6, "#fbe7b8"); }) + P("M166 256h68l-6 8-8-4-8 5-10-5-10 5-9-5-9 4z", "#6f9a45") + R(170, 263, 60, 9, "#5a2d1c", 4) + P("M172 263h56l-10 7-8-7z", "#f5b93c") + R(170, 271, 60, 11, "#c9812f", 5); },
    parigi: function () { return plate(200) + P("M170 280l4-20 32-8 4 28z", "#f3d27a") + P("M170 280l4-20 32 6 2 14z", "#e6b852") + C(184, 272, 3, "#c9922f") + C(196, 276, 2.5, "#c9922f") + '<g transform="rotate(-9 214 270)">' + R(196, 262, 62, 16, "#c98238", 8) + LN("M208 264l6 11M222 264l6 11M236 264l6 11", "#f0c98a", 3) + "</g>"; },
    londra: function () { return plate(200) + P("M156 279q8-26 44-24 26 2 34 14-10 12-34 13-26 1-44-3z", "#d08a35") + P("M166 268q14-10 34-8", "#e9b465") + each([[206, -24], [216, -8], [226, 12], [234, 26]], function (c) { return '<g transform="rotate(' + c[1] + " " + c[0] + ' 280)">' + R(c[0] - 4, 252, 8, 30, "#f3cd62", 2) + "</g>"; }) + E(176, 279, 12, 5, "#7ea04a"); },
    berlino: function () { return plate(200) + each([172, 192, 212, 232], function (x) { return R(x - 8, 266, 16, 15, "#c98a5a", 6) + R(x - 5, 268, 10, 4, "#e9b98a", 2); }) + P("M162 264q38-12 76 0l-6 6q-32-8-64 0z", "#b83a2a") + R(166, 281, 68, 4, "#f3cd62", 2) + C(238, 262, 3, "#d9a35c"); },
    amsterdam: function () { return plate(200) + each([[172, 273], [190, 275], [208, 273], [181, 262], [199, 262]], function (b) { return C(b[0], b[1], 10, "#a8602a") + C(b[0] - 3, b[1] - 3, 3, "#cc8747"); }) + R(220, 266, 22, 15, "#fbf0de", 4) + E(231, 267, 10, 3.5, "#e0a43a"); }
  };
  var LAMPS = '<path d="M-10 26q105 46 210 20t210-20" fill="none" stroke="#fbf0de" stroke-width="2" opacity=".6"/>' + each([[40, 43], [92, 51], [144, 52], [256, 40], [308, 34], [360, 30]], function (l) { return C(l[0], l[1] + 7, 12, "#ffd98a").replace("/>", ' opacity=".22"/>') + C(l[0], l[1] + 7, 5.5, Y); });
  function water(y) { return R(0, y, 400, 330 - y, "#24506b") + LN("M20 " + (y + 14) + "h44M96 " + (y + 26) + "h30M150 " + (y + 12) + "h52M236 " + (y + 24) + "h40M300 " + (y + 12) + "h50", Y, 3, .4); }

  var SCENE = {
    milano: function () { // Navigli: canale in prospettiva, ponte e case di ringhiera
      var s = P("M0 60l74 26 70 46v72L0 250z", "#c98a3c") + P("M74 86l70 46v72l-70 22z", "#a8502f") + P("M400 52l-70 30-74 50v72l144 46z", "#b5623a") + P("M330 82l-74 50v72l74 24z", "#d9b06a");
      s += P("M0 52l76 28 70 48v8L74 92 0 68zM400 44l-72 32-74 52v8l76-48 70-28z", "#6b3a2a");
      s += each([[88, 118, 13, 22], [112, 130, 11, 19], [130, 140, 8, 16], [90, 160, 13, 22], [113, 164, 10, 18], [130, 167, 8, 15], [300, 116, 13, 22], [278, 130, 11, 19], [262, 140, 8, 16], [299, 160, 13, 22], [278, 164, 10, 18], [262, 167, 8, 15], [30, 100, 20, 30], [30, 156, 20, 30], [352, 96, 20, 30], [352, 152, 20, 30]], function (w, i) { return R(w[0], w[1], w[2], w[3], i % 5 === 3 ? "#5b3a35" : Y, 1.5); });
      s += LN("M82 146l64 20M318 144l-64 22", "#3b2a2a", 2.5) + LN("M82 188l64 2M318 188l-64 2", "#3b2a2a", 2.5);
      s += P("M144 200h112l144 62v68H0v-68z", "#8d7a6a") + P("M168 204h64l110 126H58z", "#2a5f7c") + P("M168 204h64l6 7h-76z", "#1d4660") + LN("M174 222h20M206 232h24M160 244h30M214 256h38M142 268h40", Y, 3, .55);
      s += P("M130 200q70-52 140 0v8q-70-46-140 0z", "#3b2a2a") + LN("M130 188q70-50 140 0M146 190v-10M164 183v-12M182 178v-13M200 177v-13M218 178v-13M236 183v-12M254 190v-10", "#3b2a2a", 3);
      return s + LAMPS + table() + FOOD.milano() + toast(spritz(122), spritz(280));
    },
    barcellona: function () { return LAND.barcellona() + LN("M56 282V170M344 282V176", "#6b3a2a", 7) + each([[56, 170], [344, 176]], function (p) { return LN("M" + p[0] + " " + p[1] + "q-20-26-42-6M" + p[0] + " " + p[1] + "q-30-6-38 22M" + p[0] + " " + p[1] + "q20-26 42-6M" + p[0] + " " + p[1] + "q30-6 38 22M" + p[0] + " " + p[1] + "q-4-24-18-32M" + p[0] + " " + p[1] + "q4-24 18-32", "#4f8a5c", 8); }) + R(0, 240, 400, 44, "#8a5a3c") + LAMPS + table() + FOOD.barcellona() + toast(vermut(122), vermut(280)); },
    newyork: function () { return LAND.newyork() + G("dgo", R(196, 38, 14, 4, "#fff", 2) + C(212, 40, 2.5, "#ff6b57")) + R(0, 240, 400, 44, "#3a2a30") + LN("M0 226h400M0 242h400", "#fbf0de", 3, .7) + LN("M24 226v56M112 226v56M200 226v56M288 226v56M376 226v56", "#fbf0de", 3, .7) + LAMPS + table() + FOOD.newyork() + toast(martini(118), martini(284)); },
    parigi: function () { return G("dbeam", P("M200 44L-160 28v32z", "#fff1c4", .2) + P("M200 44L560 28v32z", "#fff1c4", .2)) + LAND.parigi() + water(240) + G("dgo", P("M146 252h112l-9 16h-94z", "#fbf0de") + R(158, 240, 86, 13, "#33507a", 3) + each([164, 180, 196, 212, 228], function (x) { return R(x, 243, 10, 7, Y, 1); })) + table() + FOOD.parigi() + toast(wine(120, "#8f1f33"), wine(282, "#8f1f33")); },
    londra: function () { return LAND.londra() + R(0, 236, 400, 48, "#5c6485") + R(0, 236, 400, 5, "#8f98ba") + G("dgo", R(142, 184, 116, 60, "#c8322b", 8) + R(142, 211, 116, 5, "#f3e3c8") + each([150, 171, 192, 213, 234], function (x) { return R(x, 191, 16, 14, "#ffe3a8", 2) + (x < 230 ? R(x, 220, 16, 13, "#ffe3a8", 2) : R(x, 220, 14, 24, "#33505a", 2)); }) + C(166, 245, 9, "#1c1a22") + C(228, 245, 9, "#1c1a22") + C(166, 245, 3.5, "#8d8078") + C(228, 245, 3.5, "#8d8078")) + table() + FOOD.londra() + toast(pint(120), pint(282)); },
    amsterdam: function () { return LAND.amsterdam() + R(0, 234, 400, 8, "#8d7a6a") + water(240) + G("dgo", P("M134 250h136l-14 20h-108z", "#2c2a3a") + R(134, 247, 138, 5, "#c4572e", 2) + each([[160, "#e0a43a", "#d9a07a"], [184, "#3f8fa8", "#8a5a3c"], [208, "#fbf0de", "#d9a07a"], [232, "#c4572e", "#b57a52"]], function (p) { return P("M" + (p[0] - 9) + " 248q0-16 9-16t9 16z", p[1]) + C(p[0], 225, 7, p[2]); })) + table() + FOOD.amsterdam() + toast(lager(124), lager(280)); },
    berlino: function () { return LAND.berlino() + R(0, 238, 400, 46, "#3a3a4a") + LN("M0 240h400", "#fbf0de", 3, .6) + LN("M30 262h60M150 262h60M270 262h60", "#fbf0de", 3, .5) + LAMPS + table() + FOOD.berlino() + toast(lager(124), lager(280)); }
  };
  function dim(c) { return "#" + [[1, 43], [3, 54], [5, 93]].map(function (k) { return Math.round((parseInt(c.substr(k[0], 2), 16) + k[1]) / 2).toString(16).padStart(2, "0"); }).join(""); }
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  return {
    scene: function (city) { return own(SCENE, city) ? SCENE[city]() : ""; },
    // dietro ai disegni dello sport all'aperto e dei luoghi generici
    // (colori mescolati al cielo, non opacità di gruppo: il video la applicherebbe a ogni forma e si vedrebbero le sovrapposizioni)
    back: function (city) { return own(LAND, city) ? LAND[city]().replace(/#[0-9a-f]{6}/g, dim) : ""; },
    IDEA: { milano: "Aperitivo sui Navigli", barcellona: "Tapas e vermut", newyork: "Un drink sul rooftop", parigi: "Un calice al bistrot", londra: "Una pinta al pub", amsterdam: "Una birra sul canale", berlino: "Una birra allo Späti" },
    // con gli amici il luogo lo ha scelto la persona: niente nomi di altri quartieri
    TOGETHER: { milano: "Aperitivo insieme", barcellona: "Tapas insieme", newyork: "Drink insieme", parigi: "Un calice insieme", londra: "Una pinta insieme", amsterdam: "Una birra insieme", berlino: "Una birra insieme" }
  };
})();
