// Schermata di arrivo, dopo la ricerca: le tre zone consigliate e la strada verso i tuoi luoghi, uno alla volta.
// Solo disegno: i dati li prepara ui.js (arrivo).
// d = { kind, cityName, title, day, links, min, zones: [{ id, name, price }], places: [{ name, art, to: [{ min, legs: [{ k, min, name, col, ink }] }] }] }
// places[p].to[z] è il viaggio dalla zona z al luogo p.
var ARRIVO = (function () {
  var HOUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.500 12.500 12 3l10.500 9.500H20V21H4v-8.500z"/></svg>';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // "Loreto - Casoretto - NoLo" e "Sorbonne (5e)": il nome in grande, il resto sotto
  function split(n) { var m = /^(.*) \((.*)\)$/.exec(n); if (m) return [m[1], m[2]]; var p = n.split(/ - | · /); return [p[0], p.slice(1).join(", ")]; }
  function nameHTML(z) { var p = split(z.name); return '<span class="ar-t"><b>' + esc(p[0]) + "</b>" + (p[1] ? "<em>" + esc(p[1]) + "</em>" : "") + "</span>"; }
  function badges(legs) { return legs.filter(function (l) { return l.name; }).map(function (l) { return '<u style="--c:' + l.col + ";--i:" + l.ink + '">' + esc(l.name) + "</u>"; }).join(""); }
  function far(p) { return Math.max.apply(null, p.to.map(function (t) { return t.min; })); }

  var KINDS = {
    // 1. le cartoline dei tuoi luoghi in alto, sotto le tre strade
    linguette: {
      html: function (d) {
        return (d.places.length > 1 ? '<div class="ar-tabs">' + d.places.map(function (p, i) { return '<button type="button" data-p="' + i + '">' + p.art + "<span>" + esc(p.name) + "</span></button>"; }).join("") + "</div>" : "") +
          '<div class="ar-road"><div class="ar-to"><span></span></div>' + d.zones.map(function (z, i) {
            return '<button type="button" class="ar-r r' + i + '" data-az="' + z.id + '">' + nameHTML(z) + '<span class="ar-p">' + esc(z.price) + '</span><span class="ar-line"><i class="ar-home">' + HOUSE + '</i><span class="ar-legs"></span></span><small></small></button>';
          }).join("") + "</div>";
      },
      set: function (el, d, p) {
        var P = d.places[p], mx = far(P);
        el.querySelector(".ar-to span").textContent = d.places.length > 1 ? "" : P.name;
        el.querySelectorAll(".ar-r").forEach(function (r, i) {
          var t = P.to[i];
          r.querySelector(".ar-line").style.width = (t.min / mx * 100).toFixed(1) + "%";
          r.querySelector(".ar-legs").innerHTML = t.legs.map(function (l) { return '<i class="lg l-' + l.k + '" style="flex:' + l.min + (l.col ? ";--c:" + l.col + ";--i:" + l.ink : "") + '">' + (l.name ? "<u>" + esc(l.name) + "</u>" : "") + "</i>"; }).join("");
          r.querySelector("small").textContent = t.min + " min";
        });
      }
    },
    // 2. una strada sola: il luogo in cima, le tre case più in basso quanto più sono lontane
    corsa: {
      html: function (d) {
        var many = d.places.length > 1, arr = function (k, path) { return many ? '<button type="button" class="ar-a" data-step="' + k + '" aria-label="' + (k < 0 ? "‹" : "›") + '"><svg viewBox="0 0 24 24"><path d="' + path + '"/></svg></button>' : "<i></i>"; };
        return '<div class="ar-top">' + arr(-1, "M15 5l-7 7 7 7") + '<div class="ar-card"><i></i><b></b></div>' + arr(1, "M9 5l7 7-7 7") + '</div><div class="ar-st"><div class="ar-way"></div>' + d.zones.map(function (z, i) {
          return '<i class="ar-tie"></i><i class="ar-hs h' + i + '">' + HOUSE + '</i><button type="button" class="ar-lb h' + i + '" data-az="' + z.id + '"><span class="ar-mn"></span>' + nameHTML(z) + '<span class="ar-p">' + esc(z.price) + "</span></button>";
        }).join("") + "</div>";
      },
      set: function (el, d, p) {
        var P = d.places[p], mx = far(P); el.querySelector(".ar-card i").innerHTML = P.art; el.querySelector(".ar-card b").textContent = P.name;
        var st = el.querySelector(".ar-st"), H = st.clientHeight, lb = [].slice.call(el.querySelectorAll(".ar-lb")), hs = el.querySelectorAll(".ar-hs"), tie = el.querySelectorAll(".ar-tie");
        lb.forEach(function (b, i) { b.querySelector(".ar-mn").textContent = P.to[i].min + " min"; });
        var h = lb.map(function (b) { return b.offsetHeight; }), y = P.to.map(function (t) { return 22 + t.min / mx * (H - 60); });
        // le etichette non si coprono: si spostano, e un filo le lega alla loro casa
        var o = [0, 1, 2].filter(function (i) { return i < lb.length; }).sort(function (a, b) { return y[a] - y[b] || a - b; }), top = [], end = 0;
        o.forEach(function (i) { top[i] = Math.max(end, y[i] - h[i] / 2); end = top[i] + h[i] + 6; });
        var lim = H; o.slice().reverse().forEach(function (i) { top[i] = Math.min(top[i], lim - h[i]); lim = top[i] - 6; });
        lb.forEach(function (b, i) {
          b.style.top = top[i] + "px"; hs[i].style.top = y[i] + "px";
          var x0 = 40 + i * 13, x1 = 100, dy = top[i] + h[i] / 2 - y[i];
          tie[i].style.cssText = "left:" + x0 + "px;top:" + y[i] + "px;width:" + Math.hypot(x1 - x0, dy) + "px;transform:rotate(" + Math.atan2(dy, x1 - x0) + "rad)";
        });
      }
    },
    // 3. il tabellone della stazione: cambi destinazione e girano le palette
    tabellone: {
      html: function (d) {
        return '<div class="ar-bd"><div class="ar-dest">' + d.places.map(function (p, i) { return '<button type="button" data-p="' + i + '">' + esc(p.name) + "</button>"; }).join("") + "</div>" + d.zones.map(function (z, i) {
          var p = split(z.name);
          return '<button type="button" class="ar-tr t' + i + '" data-az="' + z.id + '"><span class="ar-fl nm" data-w="' + esc(p[0]) + '"></span>' + (p[1] ? "<em>" + esc(p[1]) + "</em>" : "") + '<span class="ar-sub"><span class="ar-fl mn"></span><s>min</s><span class="ar-bg"></span><span class="ar-p">' + esc(z.price) + "</span></span></button>";
        }).join("") + "</div>";
      },
      set: function (el, d, p, first) {
        var P = d.places[p];
        el.querySelectorAll(".ar-tr").forEach(function (r, i) {
          var t = P.to[i]; if (first) names(r.querySelector(".nm"));
          flip(r.querySelector(".mn"), ("  " + t.min).slice(t.min > 99 ? -3 : -2), first ? 0 : i * 90);
          r.querySelector(".ar-bg").innerHTML = badges(t.legs) || "<s>" + esc(d.walk) + "</s>";
        });
      }
    }
  };
  // un nome lungo va su due righe di palette
  function names(n) {
    var w = n.dataset.w.toUpperCase().split(" "), rows = [""];
    w.forEach(function (q) { var l = rows.length - 1; if (rows[l] && (rows[l] + " " + q).length > 14) rows.push(q); else rows[l] += (rows[l] ? " " : "") + q; });
    var k = Math.max.apply(null, [13].concat(rows.map(function (r) { return r.length; })));
    n.style.setProperty("--n", k); n.setAttribute("aria-label", n.dataset.w);
    n.innerHTML = rows.map(function (r) { while (r.length < k) r += " "; return "<span>" + r.split("").map(function (c) { return "<i>" + esc(c) + "</i>"; }).join("") + "</span>"; }).join("");
  }
  function flip(n, txt, wait) {
    if (n.children.length !== txt.length) n.innerHTML = txt.split("").map(function () { return "<i> </i>"; }).join("");
    [].forEach.call(n.children, function (c, k) {
      var from = +c.textContent || 0, to = txt[k], left = 5 + k * 3; clearInterval(c.tm); c.className = "";
      if (matchMedia("(prefers-reduced-motion:reduce)").matches) { c.textContent = to; return; }
      setTimeout(function () { c.tm = setInterval(function () { left--; from = (from + 1) % 10; c.textContent = left > 0 ? from : to; c.className = left > 0 ? left % 2 ? "fa" : "fb" : ""; if (left <= 0) clearInterval(c.tm); }, 55); }, wait);
    });
  }
  function mount(ov, d) {
    var K = KINDS[d.kind], p = 0;
    ov.innerHTML = '<div class="ar k-' + d.kind + '"><div class="ar-h"><span>' + esc(d.cityName) + "</span><h2>" + esc(d.title) + "</h2></div>" + K.html(d) +
      '<div class="ar-f">' + (d.day ? '<button type="button" class="ar-go" data-day="' + d.zones[0].id + '">' + esc(d.day) + "</button>" : "") + '<div class="ar-l">' + d.links.map(function (l) { return '<button type="button" ' + l[0] + ">" + esc(l[1]) + "</button>"; }).join("") + "</div></div></div>";
    var el = ov.firstChild;
    function set(k, first) {
      p = (k + d.places.length) % d.places.length;
      el.querySelectorAll("[data-p]").forEach(function (b, i) { b.classList.toggle("on", i === p); b.setAttribute("aria-pressed", i === p); if (i === p && !first) b.parentNode.scrollTo({ left: b.offsetLeft - b.parentNode.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); });
      K.set(el, d, p, first);
    }
    el.addEventListener("click", function (e) { var b = e.target.closest("[data-p],[data-step]"); if (b) set(b.dataset.p ? +b.dataset.p : p + +b.dataset.step); });
    if (d.kind === "corsa" && d.places.length > 1) { // anche strisciando sul luogo
      var x = null, c = el.querySelector(".ar-top");
      c.addEventListener("touchstart", function (e) { x = e.touches[0].clientX; }, { passive: true });
      c.addEventListener("touchend", function (e) { var dx = e.changedTouches[0].clientX - x; if (Math.abs(dx) > 40) set(p + (dx < 0 ? 1 : -1)); });
    }
    set(0, true);
  }
  return { mount: mount };
})();
