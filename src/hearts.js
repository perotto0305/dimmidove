// Cartoline delle preferenze (verde, vita serale, quiete, sicurezza) e cuori da attaccare: solo disegni, la logica è in ui.js (syncHearts).
var HEART_ART = (function () {
  function tree(x, y, z) { return '<g transform="translate(' + x + " " + y + ") scale(" + z + ')"><rect x="-3" y="-30" width="6" height="30" fill="#6b4226"/><circle cx="-10" cy="-38" r="14" fill="#3f7a4d"/><circle cx="10" cy="-40" r="15" fill="#4b8b5a"/><circle cy="-54" r="15" fill="#5fa06c"/></g>'; }
  function man(x, y, c, h) { return '<g transform="translate(' + x + " " + y + ')"><path d="M-6 0v-13q0-7 6-7t6 7V0z" fill="' + c + '"/><circle cy="-25" r="5" fill="' + h + '"/></g>'; }
  var bulbs = [31, 36, 37, 32, 26, 23, 23, 27].map(function (y, i) { return '<circle cx="' + (14 + i * 19) + '" cy="' + y + '" r="4" fill="' + (i % 2 ? "#f08a5d" : "#ffd766") + '"/>'; }).join("");
  var stars = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<circle cx="' + (14 + i * 37 % 100) + '" cy="' + (12 + i * 17 % 34) + '" r="1.7" fill="#fff"/>'; }).join("");
  var wins = [[10, 54], [26, 54], [128, 46], [144, 46], [128, 68], [144, 68]].map(function (w) { return '<rect x="' + w[0] + '" y="' + w[1] + '" width="9" height="13" fill="#ffd98a"/>'; }).join("");
  var bg = { p_green: "#bfe3d9", p_night: "#4b3b6e", p_quiet: "#2e3a5c", p_safe: "#f4b98a" };
  var art = {
    p_green: '<path d="M0 100V70q40-22 80-6t80-8v44z" fill="#7fb069"/>' + tree(34, 88, 1) + tree(124, 92, 1.15) + '<path d="M62 84h34M66 84v9M92 84v9" stroke="#8a4210" stroke-width="4"/>',
    p_night: '<path d="M8 28q36 18 72 0t72 0" stroke="#fff3e4" fill="none"/>' + bulbs + '<rect y="86" width="160" height="14" fill="#2c2218" opacity=".25"/><path d="M52 60h56M80 60v26" stroke="#e9b98c" stroke-width="5"/><path d="M66 44h11l-2 14h-7zM84 44h11l-2 14h-7z" fill="#f2b134"/>' + man(38, 90, "#3f8fa8", "#e8b48f") + man(122, 90, "#c4572e", "#8a5a3c"),
    p_quiet: '<path d="M134 16a13 13 0 1 0 11 19 11 11 0 0 1-11-19z" fill="#fff0cf"/>' + stars + '<path d="M0 100V80h30V52l24-18 24 18v28h82v20z" fill="#1d2742"/><rect x="46" y="58" width="15" height="17" fill="#ffd98a"/><path d="M86 80q3-14 20-13 17 0 19 13z" fill="#e0a43a"/><circle cx="88" cy="74" r="7" fill="#e0a43a"/><path d="M82 70v-8l6 4zm7-4l6-4v8z" fill="#e0a43a"/>',
    p_safe: '<path d="M0 100V44h42v56zM118 100V34h42v66z" fill="#a8551b"/>' + wins + '<path d="M80 26L52 92h56z" fill="#fff0b8" opacity=".75"/><path d="M80 92V24" stroke="#2c2218" stroke-width="4"/><path d="M71 26h18l-4-12H75z" fill="#ffd766" stroke="#2c2218" stroke-width="2"/><rect y="90" width="160" height="10" fill="#2c2218" opacity=".25"/>' + man(66, 92, "#2f6f5e", "#e8b48f") + man(96, 92, "#b8322a", "#6b4226")
  };
  var D = "M0 11C-20-3-12-16-5-14-2-13 0-10 0-8 0-10 2-13 5-14 12-16 20-3 0 11z";
  function heart(x, y, z, r, cls) { return '<g transform="translate(' + x + " " + y + ") rotate(" + r + ") scale(" + z + ')"><path' + (cls ? ' class="' + cls + '"' : "") + ' d="' + D + '" fill="#d6336c" stroke="#fff" stroke-width="2.5"/></g>'; }
  return {
    // cartolina con n cuori; pop = l'ultimo cuore è appena stato messo
    card: function (id, n, pop) {
      var h = ""; for (var i = 0; i < n; i++) h += heart(28 + i * 32, [24, 28, 22][i], 1.2, [-12, 8, -6][i], pop && i === n - 1 ? "pop" : "");
// la scena si ritaglia in alto quando lo spazio è poco, i cuori restano interi
      return '<span class="hp" style="background:' + bg[id] + '"><svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="160" height="100" fill="' + bg[id] + '"/>' + art[id] + '</svg><svg viewBox="0 0 160 100" preserveAspectRatio="xMinYMin meet" aria-hidden="true">' + h + "</svg></span>";
    },
    one: function (on) { return '<svg viewBox="0 0 36 32" aria-hidden="true"' + (on ? "" : ' class="off"') + ">" + heart(18, 17, 1, 0) + "</svg>"; }
  };
})();
