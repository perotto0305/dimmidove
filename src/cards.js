// Disegni del caricamento (finder.js): banconota e luoghi. Le icone del resto dell'app sono in icons.js.
var CARD_ART = (function () {
  var FLOOR = '<rect y="90" width="160" height="10" fill="#7d3321"/>';
  function man(x, y, c, h, z) { return '<g transform="translate(' + x + " " + y + ") scale(" + (z || 1) + ')"><path d="M-6 0v-13q0-7 6-7t6 7V0z" fill="' + c + '"/><circle cy="-25" r="5" fill="' + h + '"/></g>'; }
  function rep(n, f) { var s = ""; for (var i = 0; i < n; i++) s += f(i); return s; }
  function svg(bg, d, box) { return '<svg viewBox="' + (box || "0 0 160 100") + '" aria-hidden="true"><rect width="160" height="100" fill="' + bg + '"/>' + d + "</svg>"; }
  function wheel(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#2c2218"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 0.4 + '" fill="#fffaf1"/>'; }
  var places = {
    work: ["#cfe6e4", '<rect x="52" y="14" width="56" height="78" fill="#4f8094"/>' + rep(12, function (i) { return '<rect x="' + (59 + i % 3 * 15) + '" y="' + (21 + Math.floor(i / 3) * 16) + '" width="10" height="10" fill="' + (i % 4 ? "#ffd98a" : "#8fb4c2") + '"/>'; }) + '<path d="M0 92V56h40v36zM120 92V44h40v48z" fill="#8fb4c2"/>' + FLOOR + man(30, 92, "#2b3447", "#e8b48f") + '<rect x="35" y="80" width="12" height="9" rx="2" fill="#a8551b"/>'],
    uni: ["#f3dfb0", '<path d="M34 42L80 16l46 26z" fill="#a8551b"/><rect x="38" y="42" width="84" height="7" fill="#fffaf1"/>' + rep(5, function (i) { return '<rect x="' + (43 + i * 17) + '" y="49" width="8" height="35" fill="#fffaf1"/>'; }) + '<rect x="32" y="84" width="96" height="8" fill="#e9b98c"/>' + FLOOR + man(18, 92, "#5b4a8a", "#8a5a3c") + man(142, 92, "#c4572e", "#e8b48f")],
    sport: ["#d98a62", '<path d="M0 100L34 46h92l34 54z" fill="#c4572e"/><path d="M12 92h136M80 46v54M42 62h76" stroke="#fff3e4" stroke-width="2.5"/><path d="M22 74h116v-14H22z" fill="#fffaf1" opacity=".55"/><g transform="rotate(-28 56 40)"><ellipse cx="56" cy="34" rx="15" ry="20" fill="#fffaf1" fill-opacity=".5" stroke="#2f6f5e" stroke-width="5"/><path d="M56 54v26" stroke="#2f6f5e" stroke-width="6" stroke-linecap="round"/></g><circle cx="112" cy="28" r="9" fill="#d9e36a"/><path d="M105 23q7 5 14 2" stroke="#fff" stroke-width="2" fill="none"/>'],
    friends: ["#4b3b6e", '<path d="M8 20q36 16 72 0t72 0" stroke="#fff3e4" fill="none"/>' + rep(8, function (i) { return '<circle cx="' + (14 + i * 19) + '" cy="' + [23, 27, 27, 23, 17, 13, 13, 17][i] + '" r="4" fill="' + (i % 2 ? "#f08a5d" : "#ffd766") + '"/>'; }) + FLOOR + man(52, 92, "#3f8fa8", "#e8b48f", 1.5) + man(82, 92, "#e0a43a", "#8a5a3c", 1.5) + man(112, 92, "#c4572e", "#c98d63", 1.5)],
    family: ["#f4c9a4", '<rect x="50" y="46" width="60" height="46" fill="#fffaf1"/><path d="M42 47l38-32 38 32z" fill="#8f3f28"/><rect x="72" y="64" width="17" height="28" fill="#2f6f5e"/><rect x="56" y="56" width="11" height="12" fill="#ffd98a"/><rect x="94" y="56" width="11" height="12" fill="#ffd98a"/>' + FLOOR + man(30, 92, "#5b4a8a", "#e8b48f") + man(133, 92, "#b8322a", "#c98d63", 0.7) + '<path d="M133 62c-9-7-6-13-3-12 2 0 3 2 3 3 0-1 1-3 3-3 3-1 6 5-3 12z" fill="#d6336c"/>'],
    other: ["#cfe6e4", '<path d="M0 60l50-14 50 18 60-20v56H0z" fill="#b5d3c0"/><path d="M0 84q40-24 70-8t90-20" fill="none" stroke="#fffaf1" stroke-width="7"/><path d="M80 78C58 52 60 20 80 20s22 32 0 58z" fill="#c4572e"/><circle cx="80" cy="40" r="8" fill="#fffaf1"/>']
  };
  // frequenza: 7 pallini, uno per giorno della settimana
  function week(d) { return '<g transform="translate(6 6)"><rect width="88" height="20" rx="10" fill="#fffaf1" opacity=".95"/>' + rep(7, function (i) { return '<circle cx="' + (11 + i * 11) + '" cy="10" r="4.2" fill="' + (i < d ? "#d6336c" : "#e3d3ba") + '"/>'; }) + "</g>"; }
  return {
    note: '<svg viewBox="0 0 154 92" aria-hidden="true"><rect x="-150" y="84" width="454" height="8" fill="#7d3321"/><g fill="#bfd8b0" stroke="#2f6f5e" stroke-width="3"><rect x="17" y="10" width="120" height="60" rx="8" transform="rotate(-5 77 40)"/><rect x="15" y="17" width="124" height="60" rx="8"/></g><circle cx="30" cy="47" r="10" fill="#2f6f5e" opacity=".25"/><circle cx="124" cy="47" r="10" fill="#2f6f5e" opacity=".25"/></svg>',
    place: function (k, days) { var p = places[k] || places.other; return svg(p[0], p[1] + (days == null ? "" : week(days))); },
  };
})();
