// Schermata di arrivo, dopo la ricerca: le tre zone consigliate e la strada verso i tuoi luoghi, uno alla volta.
// Solo disegno: i dati li prepara ui.js (arrivo).
// d = { cityName, title, main: [attributo, testo], links, ask: domanda finale già in HTML, zones: [{ id, name, price }], places: [{ name, to: [{ min, legs: [{ k, min, name, col, ink }] }] }] }
// places[p].to[z] è il viaggio dalla zona z al luogo p.
var ARRIVO = (function () {
  var HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.500 12.500 12 3l10.500 9.500H20V21H4v-8.500z"/></svg>';
  var ICO = {
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.500 9 4l6 2.500L21 4v13.500L15 20l-6-2.500L3 20zM9 4v13.500M15 6.500V20"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.500M7.500 7.500 12 3l4.500 4.500M5 12v8h14v-8"/></svg>'
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // "Loreto - Casoretto - NoLo" e "Sorbonne (5e)": il nome in grande, il resto sotto
  function split(n) { var m = /^(.*) \((.*)\)$/.exec(n); if (m) return [m[1], m[2]]; var p = n.split(/ - | · /); return [p[0], p.slice(1).join(", ")]; }
  function nameHTML(z) { var p = split(z.name); return '<span class="ar-t"><b>' + esc(p[0]) + "</b>" + (p[1] ? "<em>" + esc(p[1]) + "</em>" : "") + "</span>"; }
  // i minuti girano come le palette di una stazione
  // n.tm: il giro in corso (attesa compresa). Se si cambia luogo prima che finisca si ferma lì, altrimenti resta acceso e riscrive i minuti vecchi
  function flip(n, txt, wait) {
    clearTimeout(n.tm); clearInterval(n.tm);
    if (n.children.length !== txt.length) n.innerHTML = txt.split("").map(function () { return "<i></i>"; }).join("");
    var cs = [].slice.call(n.children), left = 0;
    var from = cs.map(function (c) { c.className = ""; return +c.textContent || 0; });
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) { cs.forEach(function (c, k) { digit(c, txt[k]); }); return; }
    n.tm = setTimeout(function () {
      n.tm = setInterval(function () {
        left++;
        cs.forEach(function (c, k) {
          var go = 5 + k * 3 - left; if (go < 0) return;
          digit(c, go ? (from[k] + left) % 10 : txt[k]); c.className = go ? go % 2 ? "fa" : "fb" : "";
        });
        if (left >= 5 + (cs.length - 1) * 3) clearInterval(n.tm);
      }, 55);
    }, wait);
  }
  // camminate e attese di fila diventano un tratto solo, così i puntini restano regolari
  function join(legs) {
    return legs.reduce(function (o, l) { var p = o[o.length - 1]; if (p && p.k === "walk" && l.k === "walk") o[o.length - 1] = { k: "walk", min: p.min + l.min }; else if (l.min > 0) o.push(l); return o; }, []);
  }
  // l'uno ha l'asta spostata a sinistra: si ricentra nella paletta
  function digit(c, v) { c.textContent = v; c.style.textIndent = String(v) === "1" ? "1.8px" : ""; }
  function mount(ov, d) {
    ov.innerHTML = '<div class="ar"><div class="ar-h"><span>' + esc(d.cityName) + "</span><h2>" + esc(d.title) + '</h2></div><div class="ar-tabs">' +
      d.places.map(function (p, i) { return '<button type="button" data-p="' + i + '">' + esc(p.name) + "</button>"; }).join("") + '</div><div class="ar-road"><i class="ar-to"></i>' +
      d.zones.map(function (z, i) {
        return '<button type="button" class="ar-r r' + i + '" data-az="' + z.id + '">' + nameHTML(z) + '<span class="ar-p">' + esc(z.price) + '</span><span class="ar-way"><span class="ar-mn"><span class="ar-fl"></span><small>min</small></span><span class="ar-tk"><span class="ar-line"><i class="ar-home">' + HOUSE + '</i><span class="ar-legs"></span></span></span></span></button>';
      }).join("") + '</div><div class="ar-f">' + (d.main ? '<button type="button" class="ar-go" ' + d.main[0] + ">" + esc(d.main[1]) + "</button>" : "") +
      '<div class="ar-l">' + d.links.map(function (l) { return '<button type="button" ' + l[0] + ">" + ICO[l[2]] + "<span>" + esc(l[1]) + "</span></button>"; }).join("") + "</div>" + (d.ask || "") + "</div></div>";
    var el = ov.firstChild;
    function set(p, first) {
      var P = d.places[p], mx = Math.max.apply(null, P.to.map(function (t) { return t.min; }));
      el.querySelectorAll("[data-p]").forEach(function (b, i) { b.classList.toggle("on", i === p); b.setAttribute("aria-pressed", i === p); if (i === p && !first) b.parentNode.scrollTo({ left: b.offsetLeft - b.parentNode.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); });
      el.querySelectorAll(".ar-r").forEach(function (r, i) {
        var t = P.to[i];
        r.querySelector(".ar-line").style.width = (t.min / mx * 100).toFixed(1) + "%";
        r.querySelector(".ar-legs").innerHTML = join(t.legs).map(function (l) { return '<i class="lg l-' + l.k + '" style="flex:' + l.min + (l.col ? ";--c:" + l.col + ";--i:" + l.ink : "") + '">' + (l.name ? "<u>" + esc(l.name) + "</u>" : "") + "</i>"; }).join("");
        flip(r.querySelector(".ar-fl"), (t.min < 10 ? "0" : "") + t.min, first ? 0 : i * 90);
      });
    }
    el.addEventListener("click", function (e) { var b = e.target.closest("[data-p]"); if (b) set(+b.dataset.p); });
    set(0, true);
  }
  return { mount: mount, split: split, join: join };
})();
