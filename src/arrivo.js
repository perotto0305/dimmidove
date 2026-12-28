// Schermata di arrivo, dopo la ricerca: le tre zone consigliate. Solo disegno: i dati li prepara ui.js (arrivo).
// d = { kind, city, cityName, zones: [{ id, name, price, sub, legs, min }], at: luogo principale, map: { size(w,h) -> svg } }
var ARRIVO = (function () {
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // "Loreto - Casoretto - NoLo": il primo nome in grande, gli altri sotto
  function split(n) { var m = /^(.*) \((.*)\)$/.exec(n); if (m) return [m[1], m[2]]; var p = n.split(/ - | · /); return [p[0], p.slice(1).join(", ")]; }
  // sulla targa un nome lungo va su due righe, spezzato dove le righe vengono più simili
  function rows(n) {
    if (n.length < 15) return [n];
    var w = n.split(" "), best = [n], len = n.length;
    for (var i = 1; i < w.length; i++) { var a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), m = Math.max(a.length, b.length); if (m < len) { len = m; best = [a, b]; } }
    return best;
  }
  function head(d) { return '<div class="ar-h"><span>' + esc(d.cityName) + "</span><h2>" + esc(d.title) + "</h2></div>"; }
  function nameHTML(z) { var p = split(z.name); return "<b>" + esc(p[0]) + "</b>" + (p[1] ? "<em>" + esc(p[1]) + "</em>" : ""); }

  // 1. la città vera con le tre zone accese
  function mappa(d) {
    return '<div class="ar-map"></div><div class="ar-list">' + d.zones.map(function (z, i) {
      return '<button type="button" class="ar-z z' + i + '" data-az="' + z.id + '"><i class="ar-n">' + (i + 1) + '</i><span class="ar-t">' + nameHTML(z) + "<small>" + esc(z.sub) + '</small></span><span class="ar-p">' + esc(z.price) + "</span></button>";
    }).join("") + "</div>";
  }
  // 2. le targhe delle vie, ogni città con le sue
  function targhe(d) {
    return '<div class="ar-wall w-' + d.city + '">' + d.zones.map(function (z, i) {
      var p = split(z.name), r = rows(p[0]), k = Math.max(9, r.length > 1 ? 12 : 0, Math.max.apply(null, r.map(function (q) { return q.length; })));
      return '<button type="button" class="ar-s s' + i + '" data-az="' + z.id + '"><span class="ar-plate" style="--k:' + k + '"><b>' + r.map(esc).join("<br>") + "</b>" + (p[1] ? "<em>" + esc(p[1]) + "</em>" : "") + '</span><span class="ar-c"><strong>' + esc(z.price) + "</strong> " + esc(z.sub) + "</span></button>";
    }).join("") + "</div>";
  }
  // 3. la strada verso il luogo dove vai di più: lunghezza = minuti veri
  function strada(d) {
    var mx = Math.max.apply(null, d.zones.map(function (z) { return z.min; }));
    return '<div class="ar-road"><div class="ar-to"><span>' + esc(d.at) + "</span></div>" + d.zones.map(function (z, i) {
      return '<button type="button" class="ar-r r' + i + '" data-az="' + z.id + '"><span class="ar-t">' + nameHTML(z) + '</span><span class="ar-p">' + esc(z.price) + '</span><span class="ar-line" style="width:' + (z.min / mx * 100).toFixed(1) + '%"><i class="ar-home"><svg viewBox="0 0 24 24"><path d="M2 12 12 3l10 9h-3v9H5v-9z"/></svg></i>' + z.legs.map(function (l) {
        return '<i class="lg l-' + l.k + '" style="flex:' + l.min + (l.col ? ";--c:" + l.col + ";--i:" + l.ink : "") + '">' + (l.name ? "<u>" + esc(l.name) + "</u>" : "") + "</i>";
      }).join("") + '</span><small>' + esc(z.sub) + "</small></button>";
    }).join("") + "</div>";
  }
  function mount(ov, d) {
    ov.innerHTML = '<div class="ar k-' + d.kind + '">' + head(d) + { mappa: mappa, targhe: targhe, strada: strada }[d.kind](d) +
      '<div class="ar-f">' + (d.day ? '<button type="button" class="ar-go" data-day="' + d.zones[0].id + '">' + esc(d.day) + "</button>" : "") + '<div class="ar-l">' + d.links.map(function (l) { return "<button type=\"button\" " + l[0] + ">" + esc(l[1]) + "</button>"; }).join("") + "</div></div></div>";
    var m = ov.querySelector(".ar-map"); if (m) m.innerHTML = d.map(m.clientWidth, m.clientHeight);
  }
  return { mount: mount };
})();
