// Cartoline di casa, mezzi e luoghi: solo disegni, la logica è in ui.js (syncHome, renderTrips).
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
  var modes = {
    m_metro: ["#cfe6e4", '<path d="M0 84h160v16H0z" fill="#7d3321"/><path d="M52 86V34q0-18 28-18t28 18v52z" fill="#c4572e"/><rect x="60" y="32" width="40" height="24" rx="4" fill="#2b3447"/><circle cx="64" cy="70" r="5" fill="#ffd766"/><circle cx="96" cy="70" r="5" fill="#ffd766"/><path d="M52 86h56" stroke="#2c2218" stroke-width="6"/>'],
    m_bus: ["#f3dfb0", FLOOR + '<rect x="30" y="28" width="100" height="54" rx="9" fill="#2f6f5e"/><path d="M38 38h20v18H38zM64 38h20v18H64zM90 38h32v18H90z" fill="#fffaf1"/><path d="M30 66h100" stroke="#ffd766" stroke-width="4"/>' + wheel(54, 84, 10) + wheel(108, 84, 10)],
    m_walk: ["#bfe3d9", '<path d="M0 100V78q44-22 84-6t76-8v36z" fill="#7fb069"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M80 62l-14 26M80 62l12 12 2 18" stroke="#2b3447" stroke-width="9"/><path d="M82 38l-3 24" stroke="#c4572e" stroke-width="15"/><path d="M82 38l-15 14M83 38l16 12" stroke="#c4572e" stroke-width="6"/></g><circle cx="86" cy="18" r="10" fill="#e8b48f"/>'],
    m_bike: ["#f4c9a4", FLOOR + '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="70" r="20" stroke="#2c2218" stroke-width="5"/><circle cx="112" cy="70" r="20" stroke="#2c2218" stroke-width="5"/><path d="M50 70l16-32h34l12 32M66 38l14 32h-30M80 70l20-32-4-12h12" stroke="#c4572e" stroke-width="6"/><path d="M58 32h16" stroke="#2c2218" stroke-width="7"/></g>'],
    m_car: ["#c9c2dd", FLOOR + '<path d="M22 80V60q0-7 10-9l14-3 14-18q3-4 9-4h26q7 0 11 5l13 17 12 3q9 2 9 11v18z" fill="#3f8fa8"/><path d="M58 48l10-13h13v13zM88 48V35h9l10 13z" fill="#fffaf1"/>' + wheel(50, 82, 11) + wheel(112, 82, 11)]
  };
  // fermate del tempo sui mezzi: cosa si fa durante il viaggio (chiave = valore di #vot)
  var stops = {
    40: ["#f4c9a4", '<path d="M0 74h100v26H0z" fill="#c4572e"/><g stroke="#2c2218" stroke-width="2"><rect x="24" y="30" width="22" height="50" rx="11" fill="#fffaf1"/><rect x="54" y="26" width="22" height="50" rx="11" fill="#fffaf1"/><path d="M24 56V41a11 11 0 0 1 22 0v15zM54 52V37a11 11 0 0 1 22 0v15z" fill="#2f6f5e"/></g><circle cx="35" cy="43" r="4" fill="#ffd766"/><circle cx="65" cy="39" r="4" fill="#ffd766"/>'],
    25: ["#f3dfb0", '<path d="M0 78h100v22H0z" fill="#7d3321"/><path d="M42 30q-6-7 0-13t0-9M56 30q-6-7 0-13t0-9" stroke="#a8551b" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M68 46h7a10 10 0 0 1 0 20h-9" fill="none" stroke="#fffaf1" stroke-width="6"/><path d="M27 38h43v20q0 18-18 18h-7q-18 0-18-18z" fill="#fffaf1"/><ellipse cx="48.5" cy="39" rx="21.5" ry="5" fill="#6b4226"/><ellipse cx="49" cy="79" rx="32" ry="5" fill="#e9b98c"/>'],
    15: ["#4b3b6e", '<path d="M25 60V50a25 25 0 0 1 50 0v10" fill="none" stroke="#ffd766" stroke-width="7"/><rect x="17" y="52" width="17" height="28" rx="8" fill="#f08a5d"/><rect x="66" y="52" width="17" height="28" rx="8" fill="#f08a5d"/><path d="M46 74V56l13-3v17" fill="none" stroke="#fffaf1" stroke-width="3.5"/><circle cx="42.5" cy="74" r="4.5" fill="#fffaf1"/><circle cx="55.5" cy="70" r="4.5" fill="#fffaf1"/>'],
    8: ["#cfe6e4", '<path d="M14 32q20-9 36 3 16-12 36-3v43q-20-8-36 4-16-12-36-4z" fill="#2f6f5e"/><path d="M19 29q18-7 31 5v39q-14-10-31-4zM81 29q-18-7-31 5v39q14-10 31-4z" fill="#fffaf1"/><path d="M26 40q9-2 17 2M26 49q9-2 17 2M26 58q9-2 17 2M57 42q8-4 17-2M57 51q8-4 17-2" stroke="#c9b79a" stroke-width="2.5" fill="none"/><path d="M66 26v22l5-4 5 4V26z" fill="#d6336c"/>']
  };
  // frequenza: 7 pallini, uno per giorno della settimana
  function week(d) { return '<g transform="translate(6 6)"><rect width="88" height="20" rx="10" fill="#fffaf1" opacity=".95"/>' + rep(7, function (i) { return '<circle cx="' + (11 + i * 11) + '" cy="10" r="4.2" fill="' + (i < d ? "#d6336c" : "#e3d3ba") + '"/>'; }) + "</g>"; }
  return {
    // casa: si allarga con i metri quadri e si riempie di finestre
    house: function (m) {
      var w = Math.round(34 + Math.min(1, Math.max(0, (m - 20) / 110)) * 82), x = 80 - w / 2, n = Math.max(1, Math.round((w - 14) / 22)), g = w / (n + 1);
      return svg("#bfe3d9", '<path d="M0 100V74q44-20 84-6t76-10v42z" fill="#7fb069"/><rect x="' + x + '" y="46" width="' + w + '" height="46" fill="#fffaf1"/><path d="M' + (x - 7) + " 47L80 18L" + (x + w + 7) + ' 47z" fill="#c4572e"/>' +
        rep(n, function (i) { var cx = x + g * (i + 1); return i === Math.floor(n / 2) ? '<rect x="' + (cx - 6) + '" y="66" width="12" height="26" fill="#2f6f5e"/>' : '<rect x="' + (cx - 6) + '" y="58" width="12" height="14" fill="#ffd98a" stroke="#e0a43a" stroke-width="1.5"/>'; }) + FLOOR);
    },
    // monete: la pila cresce con il budget rispetto a quello tipico della città
    coins: function (r) {
      var n = Math.max(1, Math.min(14, Math.round(r * 7)));
      return svg("#f4b98a", FLOOR + rep(n, function (i) { var c = i % 2, k = Math.floor(i / 2); return '<ellipse cx="' + (c ? 104 : 60) + '" cy="' + (86 - k * 9) + '" rx="20" ry="7" fill="#f2b134" stroke="#a8711b" stroke-width="2"/>'; }));
    },
    mode: function (id) { return svg(modes[id][0], modes[id][1], "20 0 120 100"); },
    place: function (k, days) { var p = places[k] || places.other; return svg(p[0], p[1] + (days == null ? "" : week(days))); },
    stop: function (v) { return svg(stops[v][0], stops[v][1], "0 0 100 100"); },
    train: '<svg viewBox="0 0 56 24" aria-hidden="true"><path d="M2 3h25v17H2zM29 3h15q10 2 10 13v4H29z" fill="#c4572e"/><path d="M5 7h8v6H5zM16 7h8v6h-8zM32 7h8v6h-8zM43 7q6 0 7 6h-7z" fill="#fffaf1"/><path d="M0 22h56" stroke="#2c2218" stroke-width="3"/></svg>'
  };
})();
