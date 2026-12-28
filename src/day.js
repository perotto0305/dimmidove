// "La tua giornata": storia a card della giornata tipo in una zona (sveglia, tragitto, lavoro, rientro, sport…).
// Riceve da ui.js i tragitti già calcolati dal modello: qui non si inventa nessun tempo di viaggio.
// Ipotesi dichiarate e modificabili dal pulsante Orari: ora di inizio e ore di lavoro. Fisse: 45 min per prepararsi,
// 1 ora di pausa, 8 ore di sonno, durata delle altre attività (DUR).
var DayStory = (function () {
  "use strict";
  var KEY = "dimmidove-day", PREP = 45, SLEEP = 480, DUR = { sport: 60, friends: 120, study: 120, other: 60 };
  var COL = { sleep: "#34405f", prep: "#d9b779", trav: "#e0a43a", work: "#2f6f5e", act: "#3f8fa8", free: "#f0c9a8" };
  var SKY = { n: "linear-gradient(180deg,#1f2747,#4a4a78 70%,#b56a55)", d: "linear-gradient(180deg,#3d7f95,#8dbfc4)", s: "linear-gradient(180deg,#5b3558,#c2603c 75%,#e79a55)",
    e: "linear-gradient(180deg,#1a2140,#33406a)", u: "linear-gradient(180deg,var(--bar),var(--bar2))" };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var T = function (it, v) { return L(it, undefined, v); };
  var ov = null, D = null, scenes = [], cur = 0, el = 0, run = false, raf = 0, t0 = 0, lastFocus = null, mainWas = false;
  var still = function () { return matchMedia("(prefers-reduced-motion:reduce)").matches; };
  var q = function (s) { return ov.querySelector(s); };

  function prefs() {
    if (D && D.fix) return D.fix; // giornata ricevuta con un link: orari di chi l'ha inviata
    var p = { start: 540, hours: 8 };
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s) { if (s.start >= 300 && s.start <= 840) p.start = s.start; if (s.hours >= 2 && s.hours <= 12) p.hours = s.hours; } } catch (e) { /* storage non disponibile */ }
    return p;
  }
  function savePrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* storage non disponibile */ } }
  // orari: 24 ore in it/fr/es, am/pm in inglese
  function clock(m) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    return DD_LANG === "en" ? (h % 12 || 12) + ":" + mm + (h < 12 ? " am" : " pm") : h + ":" + mm;
  }
  function big(m) { var s = clock(m).split(" "); return s[0] + (s[1] ? "<small>" + s[1] + "</small>" : ""); }
  function dur(m) { m = Math.round(m); var h = Math.floor(m / 60), r = m % 60; return h ? h + " h" + (r ? " " + r + " min" : "") : r + " min"; }

  // ---- passi di un tragitto: [{k, min, ti, su, leg}]
  function steps(t, back) {
    if (!t.legs) {
      return [{ k: t.mode, min: t.min, via: back ? t.via.map(function (v) { return { n: v.n, f: 1 - v.f }; }).reverse() : t.via, ti: esc(back ? T("Verso casa") : T("Verso {p}", { p: t.at })), su: esc(t.modeText) + (t.fq ? " · " + esc(t.fq) : "") + " · " + dur(t.min) }];
    }
    var ls = t.legs.map(function (l) { return Object.assign({}, l, l.st ? { st: l.st.slice(), ids: l.ids.slice() } : {}); });
    if (back) {
      ls.reverse(); ls.forEach(function (l) { if (l.st) { l.st.reverse(); l.ids.reverse(); } });
      var w = ls.findIndex(function (l) { return l.t === "wait"; }); ls.splice(ls[0].t === "walk" ? 1 : 0, 0, ls.splice(w, 1)[0]); // l'attesa resta prima del treno
      // al ritorno si aspetta la prima linea e si cambia verso la successiva: la frequenza segue la linea
      var rs = ls.filter(function (l) { return l.t === "ride"; }), ws = ls.filter(function (l) { return l.t === "wait" || l.t === "change"; }), fs = ws.map(function (l) { return l.fq; }).slice(1).concat(ws[0] ? ws[0].fq : "");
      if (rs.length === ws.length) ws.forEach(function (l, i) { l.fq = fs[i]; });
    }
    var out = [];
    ls.forEach(function (l, i) {
      var nx = ls.slice(i + 1).find(function (r) { return r.t === "ride"; });
      if (!(l.min > 0)) return;
      if (l.t === "ride") out.push({ k: "ride", min: l.min, leg: l, ti: badge(l) + esc(l.st[0]) + " → " + esc(l.st[l.st.length - 1]),
        su: l.direct ? l.min + " min" + (l.note ? ", " + esc(l.note) : "") : (l.st.length === 2 ? T("1 fermata") : T("{n} fermate", { n: l.st.length - 1 })) + " · " + l.min + " min" });
      else if (l.t === "walk") out.push({ k: "walk", min: l.min, ti: esc(nx ? T("A piedi fino a {s}", { s: nx.st[0] }) : back ? T("A piedi fino a casa") : T("A piedi fino a {s}", { s: t.at })), su: l.min + " min" });
      else if (l.t === "change") out.push({ k: "change", min: l.min, ti: esc(T("Cambio a {s}", { s: nx.st[0] })), su: badge(nx) + l.min + " min" + (l.fq ? " · " + esc(l.fq) : "") });
      else out.push({ k: "wait", min: l.min, ti: esc(T("Aspetti alla fermata")), su: T("Circa {m} min", { m: l.min }) + (l.fq ? " · " + esc(l.fq) : "") });
    });
    return out;
  }
  function badge(l) { return '<span class="dl" style="background:' + l.col + ";color:" + l.ink + '">' + esc(l.name) + "</span>"; }

  // ---- affluenza: il dato della stazione se c'è, altrimenti la stima (detta tale) o il valore della città
  function crowdBox(v, m, line, src, est) {
    var a = []; for (var i = 0; i < 24; i++) a.push(+v.substr(i * 2, 2));
    var mx = Math.max.apply(null, a), h = Math.floor((((m % 1440) + 1440) % 1440) / 60), r = est ? 5 : 1; // le stime si arrotondano a 5
    var p = Math.round(a[h] / mx * 100 / r) * r, next = h < 23 && a[h] ? Math.round((1 - a[h + 1] / a[h]) * 100 / r) * r : 0;
    return '<div class="dcw"><div class="g">' + a.slice(5, 24).map(function (x, n) { return '<i style="height:' + Math.max(4, x / mx * 100) + '%"' + (n + 5 === h ? ' class="on"' : "") + "></i>"; }).join("") + "</div>" +
      line({ a: clock(h * 60), b: clock(h * 60 + 60), p: p }) + (next >= 10 ? " " + T("Un’ora dopo c’è il <b>{d}%</b> di gente in meno.", { d: next }) : "") + "<br><small>" + src + "</small></div>";
  }
  function crowd(id, m, name) {
    var v = D.crowd && D.crowd[id], g = D.crowdEst && D.crowdEst[id];
    if (!v && g) return crowdBox(g, m, function (o) { o.s = esc(name); return T("{s}, dalle {a} alle {b}: circa il <b>{p}%</b> dell’ora più affollata.", o); }, T("Dato stimato dalle stazioni dei treni vicine (Renfe, 2018)."), true);
    if (!v) return "";
    return crowdBox(v, m, function (o) { o.s = esc(name); return T(D.city === "londra" ? "{s}, dalle {a} alle {b}: <b>{p}%</b> dell’ora più affollata." : "{s}, dalle {a} alle {b}: ingressi al <b>{p}%</b> dell’ora più affollata.", o); },
      D.city === "barcellona" ? T("Fonte: Renfe, treni Rodalies, 2018.") : T("Fonte: {f}, giorni feriali.", { f: { londra: "TfL", parigi: "Île-de-France Mobilités", newyork: "MTA" }[D.city] }));
  }
  // dove manca il dato della stazione: valore di tutta la città (o del Paese), detto chiaramente nella card
  function crowdAll(k, m) {
    var v = D.crowdAll && D.crowdAll[k]; if (!v) return "";
    return crowdBox(v, m, function (o) {
      return D.city === "amsterdam" ? T("Mezzi pubblici in tutti i Paesi Bassi, dalle {a} alle {b}: <b>{p}%</b> dell’ora più affollata.", o) : k === "b" ? T("Bus di Milano, dalle {a} alle {b}: <b>{p}%</b> dell’ora più affollata.", o) : T("Metro e treni di Milano, dalle {a} alle {b}: <b>{p}%</b> dell’ora più affollata.", o);
    }, D.city === "amsterdam" ? T("Fonte: Translink, 2026, giorni feriali. Non è il dato della tua linea.") : T("Fonte: Regione Lombardia, stima 2020. Non è il dato della tua linea."));
  }
  function tripNote(st, start, back, t) {
    var h = "", m = start, first = null;
    st.forEach(function (s) { if (s.k === "ride") { if (!first) first = [s.leg.ids[0], m, s.leg.st[0]]; } m += s.min; });
    if (first) h = crowd(first[0], first[1], first[2]);
    if (!h && first) { // manca la stazione di partenza: si guarda quella d'arrivo
      var r = st.filter(function (s) { return s.k === "ride"; }).pop(), e = start; for (var i = 0; i <= st.indexOf(r); i++) e += st[i].min;
      if (D.city === "londra") { var z = r.leg.st.length - 1; h = crowd(r.leg.ids[z], e, r.leg.st[z]); }
    }
    if (!h) h = first ? crowdAll("r", first[1]) : t.mode === "bus" ? crowdAll("b", start) : "";
    if (h && first && D.city === "milano" && t === D.main && !back) h = h.replace("<br><small>", '<span class="dxt"> ' + T("Nell’ora di punta, nel tratto più carico della metro, è occupato il <b>38%</b> dei posti (ATM, 2025).") + "</span><br><small>");
    var via = st[0].via, line = via && via.length > 2 ? "<br><small>" + T("Tappe sulla linea diretta: la strada vera può cambiare.") + "</small>" : "";
    if (h) return h.replace(/<\/div>$/, line + "</div>");
    var x = T("Andata e ritorno: <b>{d}</b> al giorno.", { d: dur(t.min * 2) });
    if (t.mode === "walk" && t.min > 60) x += " " + T("Con i mezzi scelti qui si arriva solo a piedi: prova ad aggiungerne un altro nel profilo.");
    return '<div class="dcw">' + x + line + "</div>";
  }

  // ---- disegni
  var ART = {
    office: '<path d="M0 330V212h52v-36h46v46h30v108zM290 330V196h42v-30h44v52h24v112z" fill="#2b5963" opacity=".55"/><rect x="116" y="72" width="168" height="258" fill="#fbf0de"/><path d="M250 72h34v258h-34z" fill="#e3d2b4"/>' +
      Array.from({ length: 30 }, function (_, i) { return '<rect class="dwin" x="' + (134 + i % 5 * 28) + '" y="' + (96 + Math.floor(i / 5) * 34) + '" width="18" height="22" rx="2" fill="#8fb0b3"/>'; }).join("") + '<rect x="182" y="296" width="36" height="34" fill="#7d3321"/><rect y="322" width="400" height="8" fill="#22424a"/>',
    uni: '<path d="M0 330V230h60v-30h50v130zM290 330V210h60v26h50v94z" fill="#2b5963" opacity=".5"/><path d="M70 150L200 84l130 66z" fill="#fbf0de"/><path d="M200 84l130 66h-44L200 106z" fill="#e3d2b4"/><path d="M80 150h240v22H80z" fill="#e3d2b4"/><path d="M92 172h216v126H92z" fill="#7a9aa0"/>' +
      [100, 146, 192, 238, 284].map(function (x) { return '<path d="M' + x + ' 172h18v126h-18z" fill="#fbf0de"/><path d="M' + (x + 12) + ' 172h6v126h-6z" fill="#e3d2b4"/>'; }).join("") + '<path d="M72 298h256v12H72zM56 310h288v14H56z" fill="#fbf0de"/><rect y="322" width="400" height="8" fill="#22424a"/>',
    court: '<path d="M0 210h400v120H0z" fill="#a8472a"/><path d="M0 210h400v10H0z" fill="#7d3321"/><path d="M20 330l60-100h240l60 100M200 230v100M56 270h288" stroke="#fbf0de" stroke-width="4" fill="none"/><path d="M40 262v-66M360 262v-66" stroke="#fbf0de" stroke-width="6"/><path d="M40 202h320v56H40z" fill="#fff" opacity=".22"/><path d="M40 202h320" stroke="#fff" stroke-width="6"/><ellipse cx="246" cy="300" rx="18" ry="4" opacity=".3"/><g class="dbnc"><circle cx="246" cy="284" r="15" fill="#d8e35a"/><path d="M234 275q12 9 24 0M234 293q12-9 24 0" stroke="#fff" stroke-width="2.5" fill="none"/></g>',
    ball: '<path d="M0 230h400v100H0z" fill="#3f7d63"/><path d="M0 230h400v8H0z" fill="#2f6f5e"/><path d="M90 250V120h220v130" stroke="#fbf0de" stroke-width="8" fill="none"/><path d="M94 124h212v122H94z" fill="#fff" opacity=".12"/><path d="M0 286h400" stroke="#fbf0de" stroke-width="4" opacity=".7"/><ellipse cx="200" cy="312" rx="24" ry="5" opacity=".3"/><g class="dbnc"><circle cx="200" cy="290" r="21" fill="#fbf0de"/><path d="M200 278l11 8-4 13h-14l-4-13z" fill="#2c2218"/><path d="M200 278v-9M211 286l9-3M207 299l5 8M193 299l-5 8M189 286l-9-3" stroke="#2c2218" stroke-width="2.5"/></g>',
    hoop: '<path d="M0 262h400v68H0z" fill="#b56a35"/><path d="M0 262h400v7H0z" fill="#8a4a20"/><path d="M296 262V60" stroke="#fbf0de" stroke-width="9"/><rect x="216" y="44" width="92" height="66" rx="5" fill="#fbf0de"/><path d="M240 66h40v28h-40z" fill="none" stroke="#c4572e" stroke-width="4"/><path d="M196 112h52" stroke="#c4572e" stroke-width="7" stroke-linecap="round"/><path d="M200 114l8 40h28l8-40M212 114l12 40M232 114l-10 40" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><ellipse cx="150" cy="298" rx="24" ry="5" opacity=".3"/><g class="dbnc"><circle cx="150" cy="276" r="22" fill="#e0843a"/><path d="M128 276h44M150 254v44M135 260q13 16 0 32M165 260q-13 16 0 32" stroke="#6b3a1a" stroke-width="2.5" fill="none"/></g>',
    gym: '<path d="M0 268h400v62H0z" fill="#3a2a30"/><path d="M0 268h400v7H0z" fill="#5a434b"/><path d="M60 60h280v120H60z" fill="#fff" opacity=".08"/><g class="dlift"><path d="M70 170h260" stroke="#fbf0de" stroke-width="9" stroke-linecap="round"/><rect x="84" y="122" width="22" height="96" rx="7" fill="#c4572e"/><rect x="294" y="122" width="22" height="96" rx="7" fill="#c4572e"/><rect x="112" y="138" width="14" height="64" rx="5" fill="#e0a43a"/><rect x="274" y="138" width="14" height="64" rx="5" fill="#e0a43a"/><g transform="translate(0 0)"><circle cx="200" cy="196" r="22" fill="#d9a07a"/><path d="M166 268q0-46 34-46t34 46z" fill="#3f8fa8"/><path d="M172 244L160 174M228 244l12-70" stroke="#d9a07a" stroke-width="13" stroke-linecap="round"/></g></g>',
    pool: '<path d="M0 170h400v160H0z" fill="#2f86a6"/><path d="M0 162h400v12H0z" fill="#fbf0de"/>' + [214, 270].map(function (y) { return '<path d="M0 ' + y + 'h400" stroke="#fbf0de" stroke-width="6" stroke-dasharray="16 10"/>'; }).join("") + '<g class="dswim"><path d="M150 244h92q12 0 12 9H150z" fill="#c4572e"/><circle cx="268" cy="240" r="15" fill="#d9a07a"/><path d="M253 238a15 15 0 0 1 29-5z" fill="#fbf0de"/><path d="M232 244q18-38 44-26" stroke="#d9a07a" stroke-width="10" stroke-linecap="round" fill="none"/></g><path d="M0 302q25-10 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" stroke="#8dcbdc" stroke-width="4" fill="none"/>',
    track: '<path d="M0 220h400v110H0z" fill="#b5502f"/><path d="M0 220h400v7H0z" fill="#fbf0de"/><path d="M0 256h400M0 296h400" stroke="#fbf0de" stroke-width="4"/><g class="drun" style="color:#fbf0de">{walk}</g>',
    bag: '<path d="M0 276h400v54H0z" fill="#3a2a30"/><path d="M0 276h400v7H0z" fill="#5a434b"/><g class="dswing"><path d="M200 0v70" stroke="#fbf0de" stroke-width="5"/><path d="M200 60l-26 26h52z" fill="#8d8078"/><rect x="166" y="84" width="68" height="152" rx="24" fill="#c4572e"/><path d="M212 84q22 2 22 26v102q0 22-22 24z" fill="#9c3f1f"/><path d="M166 120h68M166 200h68" stroke="#fbf0de" stroke-width="5"/></g>',
    table: '<path d="M0 252h400v78H0z" fill="#6b3a2a"/><path d="M0 252h400v9H0z" fill="#96573c"/>' + [70, 200, 330].map(function (x) { return '<path d="M' + x + ' 0v66" stroke="#fbf0de" stroke-width="2" opacity=".6"/><path d="M' + (x - 30) + ' 92a30 30 0 0 1 60 0z" fill="#e0a43a"/><path d="M' + (x - 30) + " 92h60l46 160H" + (x - 76) + 'z" fill="#ffd98a" opacity=".12"/>'; }).join("") +
      [[128, "#e0a43a"], [196, "#c4572e"], [264, "#e0a43a"]].map(function (g) { return '<path d="M' + (g[0] - 20) + ' 176h40l-5 78h-30z" fill="#fff" opacity=".35"/><path d="M' + (g[0] - 18) + ' 196h36l-4 55h-28z" fill="' + g[1] + '"/>'; }).join(""),
    place: '<path d="M0 330V250h70v-60h60v40h50v-70h70v90h60v-50h50v40h40v90z" fill="#2b5963" opacity=".6"/><rect y="306" width="400" height="24" fill="#22424a"/><ellipse cx="200" cy="304" rx="38" ry="7" opacity=".35"/><g class="dhop"><path d="M200 300s-62-60-62-106a62 62 0 0 1 124 0c0 46-62 106-62 106z" fill="#c4572e"/><path d="M200 132a62 62 0 0 1 62 62c0 46-62 106-62 106 28-60 36-130 0-168z" fill="#9c3f1f"/><circle cx="200" cy="192" r="25" fill="#fbf0de"/></g>'
  };
  var SPORT_ART = { tennis: "court", padel: "court", palestra: "gym", nuoto: "pool", calcio: "ball", basket_volley: "hoop", atletica: "track", combattimento: "bag" };
  var OPEN = { court: 1, ball: 1, hoop: 1, track: 1, place: 1 }; // all'aperto: dietro si vede la città
  function nest(svg, x, y, w, h) { return svg.replace("<svg ", '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" overflow="visible" '); }
  function alarm(m) {
    return '<rect y="262" width="400" height="68" fill="#5d3323"/><rect y="262" width="400" height="7" fill="#8a4f34"/><ellipse cx="200" cy="264" rx="92" ry="7" opacity=".22"/><g class="dring"><path d="M140 108a34 34 0 0 1 48-34z" fill="#e0a43a"/><path d="M260 108a34 34 0 0 0-48-34z" fill="#c98a24"/><path d="M200 66v14" stroke="#fbf0de" stroke-width="8" stroke-linecap="round"/><path d="M152 236l-14 26M248 236l14 26" stroke="#fbf0de" stroke-width="11" stroke-linecap="round"/><circle cx="200" cy="168" r="84" fill="#c4572e"/><path d="M200 84a84 84 0 0 1 0 168 100 100 0 0 0 0-168z" fill="#9c3f1f"/><circle cx="200" cy="168" r="66" fill="#fffaf1"/>' +
      Array.from({ length: 12 }, function (_, i) { return '<path d="M200 110v' + (i % 3 ? 6 : 11) + '" stroke="#2c2218" stroke-width="' + (i % 3 ? 2.5 : 4) + '" transform="rotate(' + i * 30 + ' 200 168)"/>'; }).join("") +
      '<path d="M200 172v-34" stroke="#2c2218" stroke-width="7" stroke-linecap="round" transform="rotate(' + m / 2 + ' 200 168)"/><path d="M200 174v-50" stroke="#2c2218" stroke-width="4.5" stroke-linecap="round" transform="rotate(' + m % 60 * 6 + ' 200 168)"/><circle cx="200" cy="168" r="6" fill="#c4572e"/></g>';
  }
  var TRAIN = '<rect y="60" width="400" height="270" fill="#231c22" opacity=".62"/><g class="dmove">' + Array.from({ length: 8 }, function (_, i) { return '<rect x="' + (i * 100 - 100) + '" y="84" width="54" height="9" rx="4" fill="#ffe3a8" opacity=".55"/>'; }).join("") +
    '</g><rect x="-60" y="116" width="395" height="104" rx="22" fill="#fbf0de"/><path d="M335 138q0-22-22-22h-32v104h32q34 0 34-32z" fill="#eadcc3"/><rect class="dband" x="-60" y="184" width="405" height="14"/>' +
    [0, 1, 2, 3].map(function (i) { return '<rect x="' + (i * 78 - 34) + '" y="132" width="' + (i === 3 ? 44 : 54) + '" height="38" rx="8" fill="#33505a"/><circle cx="' + (i * 78 - 14) + '" cy="154" r="8" fill="#d9a07a"/><path d="M' + (i * 78 - 28) + ' 170q14-16 28 0z" fill="' + ["#c4572e", "#e0a43a", "#3f8fa8", "#2f6f5e"][i] + '"/>'; }).join("") +
    '<path d="M292 132h20q16 2 19 38h-39z" fill="#33505a"/><circle cx="338" cy="206" r="5" fill="#ffe9a8"/><rect y="222" width="400" height="6" fill="#8d8078"/><g class="dstops"></g>';
  // strada: case e alberi scorrono, il mezzo resta al centro
  function street(mode) {
    var H = "";
    for (var i = 0; i < 9; i++) { var x = i * 100 - 100, h = [96, 140, 74, 118][i % 4];
      H += '<rect x="' + x + '" y="' + (236 - h) + '" width="72" height="' + h + '" fill="' + ["#2b5963", "#345f73", "#3b4f66", "#2f6f5e"][i % 4] + '" opacity=".75"/>' + [0, 1, 2, 3].map(function (k) { return '<rect x="' + (x + 12 + k % 2 * 30) + '" y="' + (250 - h + (k >> 1) * 28) + '" width="16" height="14" rx="2" fill="#ffd98a" opacity=".7"/>'; }).join("") +
        '<path d="M' + (x + 86) + ' 236v-30" stroke="#6b3a2a" stroke-width="5"/><circle cx="' + (x + 86) + '" cy="194" r="17" fill="#5f9b6e"/>'; }
    var box = { walk: [160, 200, 84, 92], bike: [138, 204, 124, 91], car: [118, 198, 166, 114], bus: [86, 172, 232, 122] }[mode];
    return '<path d="M0 230h400v100H0z" fill="#3b3438"/><g transform="translate(0 -52)"><g class="dmove">' + H + '</g><path d="M0 236h400v94H0z" fill="#3b3438"/><path d="M0 236h400v8H0z" fill="#8d8078"/><g class="dmove">' + Array.from({ length: 9 }, function (_, i) { return '<path d="M' + (i * 100 - 100) + ' 304h54" stroke="#fbf0de" stroke-width="5" opacity=".7"/>'; }).join("") +
      '</g><g style="color:#fbf0de;--acc:#c4572e;--ink:#17120f">' + nest(D.icons[mode], box[0], box[1], box[2], box[3]) + '</g></g><g class="dstops"></g>';
  }

  // ---- scene
  function shell(sky, ti, su, art, ft) {
    return '<div class="dscr" style="background:' + SKY[sky] + '"><div class="dhd"><div class="dt"></div><h2 class="dti">' + ti + '</h2><p class="dsu">' + su + '</p></div><div class="dart"><svg viewBox="0 0 400 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + art + "</svg></div>" + (ft ? '<div class="dft">' + ft + "</div>" : "") + "</div>";
  }
  function put(title, html, dark) { q(".dbody").innerHTML = html; q(".dtl").textContent = title; ov.firstChild.classList.toggle("dk", !!dark); }
  var short = function (s) { return s.length > 16 ? s.slice(0, 15) + "…" : s; };
  function tripScene(title, sky, st, start, note) {
    var rides = st.filter(function (s) { return s.k === "ride"; }), stops = [], total = 0;
    rides.forEach(function (r, i) { r.leg.st.forEach(function (n, j) { stops.push({ n: n, col: r.leg.col, ch: i > 0 && j === 0 && n === rides[i - 1].leg.st[rides[i - 1].leg.st.length - 1] }); }); });
    var per = Math.min(0.42, 5 / Math.max(1, stops.length)), via = rides.length ? null : st[0].via, GAP = 150, w = st.map(function (s) { return s.k === "ride" ? 1.1 + s.leg.st.length * per : rides.length ? 0.8 : 3 + via.length * 0.55; }), last = null;
    w.forEach(function (x) { total += x; });
    return { sec: total, enter: function () {
      last = null; put(title, shell(sky, "", "", rides.length ? TRAIN : street(st[0].k), note));
      if (via) q(".dstops").innerHTML = '<path d="M0 276H' + (via.length - 1) * GAP + '" stroke="#fff" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round"/>' + via.map(function (v, i) {
        var end = !i || i === via.length - 1; return '<circle cx="' + i * GAP + '" cy="276" r="' + (end ? 8 : 6) + '" fill="' + (end ? "#c4572e" : "#3b3438") + '" stroke="#fff" stroke-width="' + (end ? 4 : 3) + '"/><text x="' + i * GAP + '" y="305" text-anchor="middle" fill="#fff" font-size="13" font-weight="600">' + esc(v.n.length > 20 ? v.n.slice(0, 19) + "…" : v.n) + "</text>"; }).join("");
      if (rides.length) q(".dstops").innerHTML = '<path d="M0 268H' + (stops.length - 1) * 120 + '" stroke="#fff" stroke-width="5" opacity=".9"/>' + stops.map(function (s, i) {
        return '<circle cx="' + i * 120 + '" cy="268" r="8" fill="' + s.col + '" stroke="#fff" stroke-width="4"/><text x="' + i * 120 + '" y="298" text-anchor="middle" fill="#fff" font-size="13" font-weight="600">' + (s.ch ? "" : esc(short(s.n))) + "</text>"; }).join("");
    }, draw: function (f) {
      var left = f * total, j = 0, m = start, i;
      while (j < st.length - 1 && left > w[j]) { left -= w[j]; j++; }
      for (i = 0; i < j; i++) m += st[i].min;
      var s = st[j], r = Math.min(1, left / w[j]); m += s.min * r;
      q(".dt").innerHTML = big(m);
      if (last !== s) { last = s; q(".dti").innerHTML = s.ti; q(".dsu").innerHTML = s.su; }
      if (!rides.length) { q(".dart").querySelectorAll(".dmove").forEach(function (g, n) { g.setAttribute("transform", "translate(" + -(f * total * (n ? 210 : 85) % (n ? 100 : 400)) + " 0)"); });
        var k = 0; while (k < via.length - 2 && via[k + 1].f <= f) k++; // tra due tappe: posizione secondo la distanza vera
        q(".dstops").setAttribute("transform", "translate(" + (200 - (k + Math.min(1, (f - via[k].f) / (via[k + 1].f - via[k].f || 1))) * GAP) + " 0)"); return; }
      var idx = 0, seen = 0;
      for (i = 0; i <= j; i++) if (st[i].k === "ride") { if (seen++) idx += 1; idx += (st[i].leg.st.length - 1) * (i === j ? (1 - Math.cos(Math.PI * r)) / 2 : 1); }
      if (s.k === "change") idx += r;
      // dopo il cambio il primo punto della nuova linea è già raggiunto
      var nx = st.slice(j).find(function (x) { return x.k === "ride"; }) || rides[rides.length - 1];
      q(".dband").setAttribute("fill", nx.leg.col);
      q(".dstops").setAttribute("transform", "translate(" + (200 - idx * 120) + " 0)");
      q(".dmove").setAttribute("transform", "translate(" + -(idx * 400 % 100) + " 0)");
    } };
  }
  function plan() {
    var P = prefs(), W = D.main, o = {}, pause = P.hours >= 6 ? 60 : 0;
    o.P = P; o.pause = pause; o.work = P.hours * 60 + pause;
    if (W) { o.out = P.start - W.min; o.wake = o.out - PREP; o.end = P.start + o.work; o.home = o.end + W.min; }
    // le altre attività partono dopo il rientro, oppure alle 18 se non c'è un lavoro
    o.evening = W ? Math.ceil((o.home + PREP) / 15) * 15 : 1080;
    o.days = [];
    var base = 1440 - SLEEP - PREP, mk = function (label, tr, work, act) { o.days.push({ label: label, trav: tr, work: work, act: act, free: base - tr - work - act }); };
    if (W) mk(W.label, W.min * 2, o.work, 0);
    D.others.forEach(function (t) { mk(W ? T("Con {x}", { x: t.label }) : t.label, (W ? W.min * 2 : 0) + t.min * 2, W ? o.work : 0, DUR[t.kind] || 60); });
    return o;
  }
  var times = function (t) { return t.label + " · " + (t.per === 1 ? T("1 volta al mese") : T("{n} volte al mese", { n: t.per })); };
  function build() {
    var o = plan(), S = [], W = D.main;
    if (W) {
      var go = steps(W, false), bk = steps(W, true), ti = times(W), study = W.kind === "study";
      S.push({ sec: 3, enter: function () { put(ti, shell("n", T("Suona la sveglia"), T("Per arrivare alle {a} esci alle {b}.", { a: clock(o.P.start), b: clock(o.out) }), alarm(((o.wake % 720) + 720) % 720))); }, draw: function () { q(".dt").innerHTML = big(o.wake); } });
      S.push(tripScene(ti, "u", go, o.out, tripNote(go, o.out, false, W)));
      S.push({ sec: 4, enter: function () { put(ti, shell("d", esc(W.at), T(o.pause ? "{h} ore e 1 di pausa" : "{h} ore", { h: o.P.hours }), '<circle class="dsun" r="25" fill="#ffd27a"/>' + (study ? ART.uni : ART.office))); },
        draw: function (f) { q(".dt").innerHTML = big(o.P.start + o.work * f); q(".dsun").setAttribute("transform", "translate(" + (30 + 340 * f) + " " + (150 - Math.sin(Math.PI * f) * 112) + ")"); ov.querySelectorAll(".dwin").forEach(function (x, i) { x.setAttribute("fill", (i * 7 % 30) / 30 < f * 0.95 ? "#ffc85c" : "#8fb0b3"); }); } });
      S.push(tripScene(ti, "s", bk, o.end, tripNote(bk, o.end, true, W)));
    }
    D.others.forEach(function (t) {
      var st = steps(t, false), arr = o.evening + t.min, d = DUR[t.kind] || 60, tt = times(t);
      S.push(tripScene(tt, "e", st, o.evening, tripNote(st, o.evening, false, t)));
      var typ = t.kind === "friends" ? DAY_CITY.scene(D.city) : "", k = SPORT_ART[t.sport] || "place", ft = T("Rientri a casa alle <b>{a}</b>, dopo {d} di viaggio.", { a: clock(arr + d + t.min), d: dur(t.min) });
      var art = typ || (t.kind === "sport" ? (OPEN[k] ? DAY_CITY.back(D.city) : "") + ART[k] : t.kind === "friends" ? ART.table : t.kind === "study" ? ART.uni : DAY_CITY.back(D.city) + ART.place.replace(/^<path[^>]*>/, '<rect y="240" width="400" height="90" fill="#2b5963"/>'));
      if (typ) ft = "<b>" + T(DAY_CITY.TOGETHER[D.city]) + "</b><br>" + ft;
      S.push({ sec: typ ? 5 : 4, enter: function () { put(tt, shell("e", esc(t.label), esc(t.kind === "sport" && t.fac ? t.fac : t.at), art.replace("{walk}", nest(D.icons.walk, 158, 168, 92, 101)), '<div class="dcw">' + ft + "</div>")); }, draw: function (f) { q(".dt").innerHTML = big(arr + d * f); } });
    });
    // senza una serata con gli amici: un'idea tipica della città nel tempo che resta davvero (almeno un'ora prima di dormire)
    var room = W ? o.wake + 1440 - SLEEP - o.evening : 120, idea = DAY_CITY.scene(D.city);
    if (idea && room >= 60 && !D.others.some(function (t) { return t.kind === "friends"; })) {
      S.push({ sec: 5, enter: function () { put(T("Tempo libero"), shell("e", T(DAY_CITY.IDEA[D.city]), T("Un’idea tipica della città"), idea, '<div class="dcw">' + (W ? T("Dopo il rientro ti restano <b>{t}</b> libere.", { t: dur(o.days[0].free) }) + " " : "") + T("Il viaggio per arrivarci non è contato.") + "</div>")); }, draw: function (f) { q(".dt").innerHTML = big(o.evening + Math.min(120, room) * f); } });
    }
    S.push({ sec: 0.6, last: true, enter: function () { put("", summary()); wireSummary(); }, draw: function () {} });
    return S;
  }
  // ---- riepilogo: lo scontrino di un mese (soldi e ore) per ognuna delle zone consigliate
  // D.bills = [{ zone, home, transport, hours, trips: [[nome, viaggi al mese, minuti]], left }], la prima è la zona della giornata.
  // Nella giornata ricevuta con un link mancano i soldi: chi l'ha inviata non li ha condivisi.
  var printed = {}, zone = 0;
  var ICO = {
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600L4 9M4 4v5h5"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/></svg>',
    video: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="12.500" height="12" rx="2.500"/><path d="M15.500 11 21 7.500v9L15.500 13"/></svg>'
  };
  var short0 = function (n) { return ARRIVO.split(n)[0]; };
  // righe dello scontrino: [tipo, testo, valore]; r = riga, l = linea, t = totale, b = in evidenza
  function billRows(b, share) {
    var R = [], T4 = b.trips.length > 4 ? b.trips.slice(0, 3) : b.trips, rest = b.trips.slice(T4.length), sum = function (a) { return a.reduce(function (s, t) { return s + t[1] * t[2]; }, 0); };
    if (b.home != null) R.push(["r", T("Casa e spese"), money(b.home)], ["r", T("Trasporti"), money(b.transport)], ["l"]);
    T4.forEach(function (t) { R.push(["r", T(Math.round(t[1]) === 1 ? "{x}, 1 viaggio" : "{x}, {n} viaggi", { x: t[0], n: Math.round(t[1]) }), dur(t[1] * t[2])]); });
    if (rest.length) R.push(["r", T("Altri {n} luoghi", { n: rest.length }), dur(sum(rest))]);
    R.push(["l"]);
    if (b.home != null) R.push(["t", T("Soldi"), money(b.home + b.transport)]);
    R.push(["t", T("Tempo in viaggio"), b.hours < 1 ? dur(b.hours * 60) : Math.round(b.hours) + " h"]);
    if (b.budget && !share) { var left = b.budget - b.home - b.transport; R.push(["b", T(left < 0 ? "Oltre i {b}" : "Resto su {b}", { b: money(b.budget) }), money(Math.abs(left))]); }
    return R;
  }
  function money(x) { return OptimalModel.fmtEur(x); }
  function billHTML(b) {
    var p = ARRIVO.split(b.zone);
    return '<div class="rc-p"><h3>' + esc(p[0]) + "</h3><small>" + (b.sqm ? T("{m} m², un mese", { m: b.sqm }) : T("Un mese")) + "</small>" + billRows(b).map(function (r) {
      return r[0] === "l" ? "<hr>" : '<div class="rc-' + r[0] + '"><span>' + esc(r[1]) + "</span><b>" + esc(r[2]) + "</b></div>"; }).join("") + "</div>";
  }
  function summary() {
    var B = D.bills, n = B.length; if (zone >= n) zone = 0;
    return '<div class="dscr rc"><div class="rc-h">' + (n > 1 ? '<div class="rc-tabs">' + B.map(function (b, i) { return '<button type="button" data-z="' + i + '">' + esc(short0(b.zone)) + "</button>"; }).join("") + "</div>" : '<span class="rc-k">' + (D.fix ? "Dimmi Dove" : esc(short0(B[0].zone))) + "</span>") +
      "<h2>" + T(D.fix ? "Un mese di viaggi" : D.duo ? "Un mese qui vi costa" : "Un mese qui ti costa") + '</h2></div><div class="rc-slot"></div><div class="rc-win" tabindex="-1">' + billHTML(B[zone]) + '</div><div class="rc-f"><button type="button" class="' + (D.fix ? "dcl" : "drc") + '">' + T(D.fix ? "Crea la tua" : "Condividi lo scontrino") + "</button><div>" +
      '<button type="button" class="dre">' + ICO.again + "<span>" + T("Rivedi") + "</span></button>" + (D.main && !D.fix ? '<button type="button" class="dor">' + ICO.clock + "<span>" + T("Orari") + "</span></button>" : "") +
      (D.onShare ? '<button type="button" class="dsh" aria-label="' + T("Condividi la giornata") + '">' + ICO.video + "<span>" + T("Video") + "</span></button>" : "") + "</div></div></div>";
  }
  // ogni scontrino esce dalla fessura una volta sola: poi, tornandoci, è già lì
  function showBill(i) {
    zone = i; var w = q(".rc-win"), h = billHTML(D.bills[i]); w.innerHTML = h; w.scrollTop = 0;
    ov.querySelectorAll("[data-z]").forEach(function (b, k) { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", k === i); if (k === i) { var t = b.parentNode, g = b.offsetLeft - t.offsetLeft; if (g < t.scrollLeft || g + b.offsetWidth > t.scrollLeft + t.clientWidth) t.scrollLeft = g - 20; } });
    if (!printed[h]) { printed[h] = true; w.firstChild.classList.add("pr"); }
  }
  function replay() { cur = 0; el = 0; enter(); setRun(!still()); }
  function wireSummary() {
    if (!q(".rc-f")) return;
    showBill(zone);
    ov.querySelectorAll("[data-z]").forEach(function (b, i) { b.onclick = function () { if (i !== zone) showBill(i); }; });
    q(".dre").onclick = replay;
    if (q(".dcl")) q(".dcl").onclick = close;
    if (q(".dor")) q(".dor").onclick = hoursSheet;
    if (q(".dsh")) q(".dsh").onclick = shareSheet;
    if (q(".drc")) q(".drc").onclick = function () { D.onBill(billCard(D.bills[zone], getComputedStyle(ov).getPropertyValue("--bar").trim() || "#7d3321"), D.bills[zone].zone); };
  }
  function hoursSheet() {
    var P = prefs(), box = document.createElement("div"), study = D.main.kind === "study";
    box.className = "dshr"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", T("Orari"));
    var step = function (k, t, v, a, b, n) { return "<div><span>" + t + '</span><button data-p="' + k + ":-" + n + '" aria-label="' + a + '">−</button><b>' + v + '</b><button data-p="' + k + ":" + n + '" aria-label="' + b + '">+</button></div>'; };
    var draw = function () { box.querySelector(".dset").innerHTML = step("start", T("Inizi alle"), clock(P.start), T("Prima"), T("Dopo"), 30) + step("hours", T(study ? "Ore di studio" : "Ore di lavoro"), P.hours, T("Meno"), T("Più"), 1); };
    box.innerHTML = '<div class="dshc" tabindex="-1"><h2>' + T("Orari") + '</h2><div class="dset"></div><p class="dshn">' + T("I tempi di viaggio sono la stima dell’app, senza ritardi. Contiamo 8 ore di sonno e 45 minuti per prepararsi.") + '</p><button class="pri">' + T("Rivedi con questi orari") + '</button><button class="dshx">' + T("Chiudi") + "</button></div>";
    draw(); from = ".dor"; ov.firstChild.appendChild(box); box.firstChild.focus({ preventScroll: true });
    box.onclick = function (e) {
      var b = e.target.closest("[data-p]"); if (!b) { if (e.target === box) closeSheet(); return; }
      var k = b.dataset.p.split(":"), v = P[k[0]] + +k[1], lim = k[0] === "start" ? [300, 840] : [2, 12]; if (v < lim[0] || v > lim[1]) return;
      P[k[0]] = v; savePrefs(P); draw(); box.querySelector('[data-p="' + b.dataset.p + '"]').focus();
    };
    box.querySelector(".pri").onclick = function () { closeSheet(); scenes = build(); replay(); };
    box.querySelector(".dshx").onclick = closeSheet;
  }
  // immagine dello scontrino da mandare: stesso foglio, senza il budget
  function billCard(b, bar) {
    var cv = document.createElement("canvas"), g = cv.getContext("2d"), R = billRows(b, true), F = "Overpass, sans-serif", p = ARRIVO.split(b.zone), H = { r: 68, l: 46, t: 84 };
    var tall = 190 + R.reduce(function (s, r) { return s + H[r[0]]; }, 0) + 50, top = 250, X = 130, W = 820;
    cv.width = 1080; cv.height = Math.max(1080, top + tall + 90);
    var text = function (s, x, y, font, col, al, max) { g.font = font + " " + F; g.fillStyle = col; g.textAlign = al || "left"; while (max && g.measureText(s).width > max && s.length > 4) s = s.slice(0, -2).replace(/…$/, "") + "…"; g.fillText(s, x, y); };
    g.fillStyle = bar; g.fillRect(0, 0, cv.width, cv.height);
    text("Dimmi Dove", 540, 105, "800 56px", "#fbf0de", "center"); text(T(D.duo ? "Un mese qui vi costa" : "Un mese qui ti costa"), 540, 170, "600 40px", "#fbf0de", "center", 940);
    g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.roundRect(90, top - 16, 900, 32, 16); g.fill();
    g.fillStyle = "#fffaf1"; g.beginPath(); g.moveTo(X, top); g.lineTo(X + W, top); g.lineTo(X + W, top + tall);
    for (var k = 1; k <= 20; k++) g.lineTo(X + W - k * W / 20, top + tall + (k % 2 ? 22 : 0)); g.closePath(); g.fill();
    text(p[0], 540, top + 90, "800 54px", "#2c2218", "center", W - 80); text(b.sqm ? T("{m} m², un mese", { m: b.sqm }) : T("Un mese"), 540, top + 138, "500 32px", "#6e6150", "center");
    var y = top + 190;
    R.forEach(function (r) {
      if (r[0] === "l") { g.strokeStyle = "#cdb994"; g.lineWidth = 4; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(X + 45, y + 20); g.lineTo(X + W - 45, y + 20); g.stroke(); g.setLineDash([]); }
      else { var f = r[0] === "t" ? "800 48px" : "500 38px"; text(r[2], X + W - 45, y + 45, f, "#2c2218", "right"); var w = g.measureText(r[2]).width; text(r[1], X + 45, y + 45, f, "#2c2218", "left", W - 120 - w); }
      y += H[r[0]];
    });
    return cv;
  }

  // ---- condivisione: si sceglie quali luoghi mandare, poi link (riapre l'animazione) o immagine
  function shareSheet() {
    var trips = [D.main].concat(D.others).filter(Boolean), P = prefs(), box = document.createElement("div");
    box.className = "dshr"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", T("Condividi la giornata"));
    box.innerHTML = '<div class="dshc" tabindex="-1"><h2>' + T("Condividi la giornata") + "</h2><p>" + T("Chi la riceve vede:") + '</p><div class="dshl"><div><b>' + T("Zona di casa") + "</b><span>" + esc(D.zone) + "</span></div>" +
      (D.main ? '<div class="dshh"><b>' + T("Orari") + "</b><span>" + clock(P.start) + " · " + P.hours + " h</span></div>" : "") +
      trips.map(function (t) { return '<label><input type="checkbox" checked value="' + t.i + '"><b>' + esc(t.label) + "</b><span>" + esc(t.pin ? T("Punto esatto scelto sulla mappa") : t.kind === "sport" && t.fac ? t.fac : t.at) + "</span></label>"; }).join("") +
      '</div><p class="dshn">' + T("Togli la spunta ai luoghi che non vuoi mostrare. Budget e affitto non vengono inviati. Chi ha il link può inoltrarlo.") + '</p><p class="dshm" role="status"></p><button class="dshv">' + T("Condividi il video") + '</button><button class="dshk">' + T("Condividi il link") + '</button><button class="dshi">' + T("Condividi l’immagine") + '</button><button class="dshx">' + T("Chiudi") + "</button></div>";
    from = ".dsh"; ov.firstChild.appendChild(box); box.firstChild.focus({ preventScroll: true });
    var ids = function () { return [].map.call(box.querySelectorAll("input:checked"), function (i) { return +i.value; }); };
    var msg = function (s) { box.querySelector(".dshm").textContent = s; };
    box.addEventListener("change", function () {
      var a = ids(); msg(a.length ? "" : T("Scegli almeno un luogo."));
      box.querySelectorAll(".dshv,.dshk,.dshi").forEach(function (b) { b.disabled = !a.length; });
      if (D.main) box.querySelector(".dshh").hidden = a.indexOf(D.main.i) < 0;
    });
    box.querySelector(".dshv").onclick = function () { D.onShare("video", ids(), P, msg, box); };
    box.querySelector(".dshk").onclick = function () { D.onShare("link", ids(), P, msg, box); };
    box.querySelector(".dshi").onclick = function () { D.onShare("image", ids(), P, msg, box); };
    box.querySelector(".dshx").onclick = closeSheet;
    box.onclick = function (e) { if (e.target === box) closeSheet(); };
  }
  var from = ".dsh"; // il pulsante che ha aperto il pannello riprende il fuoco
  function closeSheet() { var b = q(".dshr"); if (!b) return false; b.remove(); var s = q(from); if (s) s.focus(); return true; }

  // immagine riassuntiva 1080 × 1350 dei dati ricevuti (già ridotti ai luoghi scelti)
  function card(data, bar) {
    var keep = D; D = data;
    try {
      var o = plan(), W = D.main, cv = document.createElement("canvas"), g = cv.getContext("2d"), F = "system-ui, -apple-system, Segoe UI, Roboto, sans-serif", rows = [], y;
      cv.width = 1080; cv.height = 1350;
      var text = function (s, x, yy, font, col, max) { g.font = font + " " + F; g.fillStyle = col; var t = s; while (g.measureText(t).width > max && t.length > 4) t = t.slice(0, -2) + (t.slice(-1) === "…" ? "" : "…"); g.fillText(t, x, yy); };
      if (W) {
        rows.push([clock(o.wake), T("Suona la sveglia"), ""], [clock(o.out), T("Esci di casa"), W.modeText + " · " + dur(W.min)],
          [clock(o.P.start), W.label, W.at === W.label ? dur(o.work) : W.at + " · " + dur(o.work)], [clock(o.home), T("A casa"), W.modeText + " · " + dur(W.min)]);
      }
      D.others.forEach(function (t) { rows.push([clock(o.evening + t.min), t.label, (t.kind === "sport" && t.fac ? t.fac : t.at) + " · " + dur(t.min)]); });
      g.fillStyle = "#f8f0e2"; g.fillRect(0, 0, 1080, 1350); g.fillStyle = bar; g.fillRect(0, 0, 1080, 230);
      text("Dimmi Dove", 70, 105, "bold 64px", "#fff", 940);
      text(T("Una giornata a {z}", { z: D.zone }), 70, 180, "40px", "#f3e6d3", 940);
      g.fillStyle = "#fff"; g.beginPath(); g.roundRect(50, 270, 980, 760, 28); g.fill();
      var step = Math.min(150, 720 / rows.length); y = 290 + step / 2;
      g.strokeStyle = "#e5d5bb"; g.lineWidth = 6; g.beginPath(); g.moveTo(350, y); g.lineTo(350, y + step * (rows.length - 1)); g.stroke();
      rows.forEach(function (r) {
        g.fillStyle = bar; g.beginPath(); g.arc(350, y, 14, 0, 7); g.fill();
        text(r[0], 85, y + 15, "bold 44px", "#2c2218", 235); text(r[1], 395, y + (r[2] ? -4 : 13), "bold 38px", "#2c2218", 600);
        if (r[2]) text(r[2], 395, y + 36, "28px", "#6d6055", 600);
        y += step;
      });
      var d = o.days[0], fr = Math.max(0, d.free), tot = SLEEP + PREP + d.trav + d.work + d.act + fr, x = 70;
      text(d.label, 70, 1100, "bold 34px", "#2c2218", 940);
      [["sleep", SLEEP], ["prep", PREP], ["trav", d.trav], ["work", d.work], ["act", d.act], ["free", fr]].forEach(function (p) { var w = 940 * p[1] / tot; g.fillStyle = COL[p[0]]; g.fillRect(x, 1125, w, 60); x += w; });
      text(d.free < 0 ? T("{v} in viaggio: non ci sta in 24 ore", { v: dur(d.trav) }) : T("{t} libere, {v} in viaggio", { t: dur(fr), v: dur(d.trav) }), 70, 1240, "bold 38px", "#2c2218", 940);
      text(T("Tempi di viaggio stimati, senza ritardi"), 70, 1300, "28px", "#6d6055", 940);
      return cv;
    } finally { D = keep; }
  }

  // ---- video: la stessa storia gira su un palco nascosto grande come un telefono, un fotogramma alla volta
  function stageFor(data) {
    var w = document.createElement("div"), S = null, at = -1, HOLD = 3.5, end = [];
    w.style.cssText = "position:absolute;left:-9999px;top:0;width:405px;height:720px;--safe-t:0px;--safe-b:0px"; w.setAttribute("aria-hidden", "true");
    w.innerHTML = '<div class="dbox" style="left:0;top:0;right:auto;bottom:auto;width:405px;height:720px;transform:none;border-radius:0"><div class="dbody"></div><div class="dtop" style="right:20px;min-height:44px"><span class="dtl"></span><b>Dimmi Dove</b></div></div>';
    ov.appendChild(w);
    var inside = function (fn) { var k = [ov, D]; ov = w; D = data; try { return fn(); } finally { ov = k[0]; D = k[1]; } };
    inside(function () { S = build(); });
    S.reduce(function (a, s, i) { return (end[i] = a + (s.last ? HOLD : s.sec)); }, 0);
    return { el: w, total: Math.round(end[end.length - 1] * DayVideo.FPS), next: function (i) {
      var t = i / DayVideo.FPS, n = end.findIndex(function (e) { return t < e - 1e-6; }); if (n < 0) return null;
      var from = n ? end[n - 1] : 0, f = (t - from) / (end[n] - from), fresh = n !== at; at = n;
      inside(function () { if (fresh) S[n].enter(); S[n].draw(f); if (fresh) w.querySelector(".dtop b").hidden = !!S[n].last; });
      return { time: t - from, same: S[n].last && !fresh, bars: S.map(function (s, k) { return k < n || s.last && k === n ? 1 : k > n ? 0 : f; }) };
    } };
  }
  function video(data, box, msg) {
    DayVideo.supported().then(function (cfg) {
      if (!document.contains(box)) return;
      if (!cfg) { msg(T("Questo browser non riesce a creare il video: prova con il link.")); return; }
      var c = box.firstChild, st = stageFor(data), lock = null, url = null;
      var stopped = function () { return !document.contains(c) || !c.querySelector(".dvp"); };
      c.innerHTML = "<h2>" + T("Creo il video…") + '</h2><canvas class="dvc" width="270" height="480"></canvas><progress class="dvp" max="1" value="0" aria-label="' + T("Creo il video…") + '"></progress><p class="dshn">' + T("Tieni aperta questa pagina. Il video si crea qui, senza inviare i tuoi dati.") + '</p><button class="dshx">' + T("Annulla") + "</button>";
      c.scrollTop = 0; c.querySelector(".dshx").onclick = closeSheet; c.focus({ preventScroll: true });
      try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { lock = l; if (stopped()) l.release(); }, function () {}); } catch (e) { /* lo schermo può spegnersi */ }
      var g = c.querySelector(".dvc").getContext("2d");
      DayVideo.make(cfg, st.el.firstChild, st.next, st.total, function (f, cv) { if (stopped()) return; c.querySelector(".dvp").value = f; g.drawImage(cv, 0, 0, 270, 480); }, stopped).then(function (blob) {
        if (!blob || stopped()) return;
        var file = new File([blob], "dimmi-dove-giornata.mp4", { type: "video/mp4" }), can = !!(navigator.canShare && navigator.canShare({ files: [file] }));
        url = URL.createObjectURL(blob);
        c.innerHTML = "<h2>" + T("Il video è pronto") + '</h2><video class="dvc" src="' + url + '" controls playsinline muted autoplay loop></video><p class="dshm" role="status"></p>' + (can ? '<button class="dshk">' + T("Invia il video") + "</button>" : "") +
          '<a class="dshd' + (can ? "" : " pri") + '" href="' + url + '" download="dimmi-dove-giornata.mp4">' + T("Salva il video") + '</a><button class="dshx">' + T("Chiudi") + "</button>";
        c.querySelector(".dshx").onclick = closeSheet; c.focus({ preventScroll: true });
        if (can) c.querySelector(".dshk").onclick = function () { navigator.share({ files: [file] }).catch(function (e) { if (e.name !== "AbortError") c.querySelector(".dshm").textContent = T("Invio non riuscito: salva il video e mandalo dalla chat."); }); };
      }).catch(function () {
        if (!stopped()) { c.innerHTML = "<h2>" + T("Il video si è interrotto") + "</h2><p>" + T("Chiudi e riprova, tenendo aperta la pagina.") + '</p><button class="dshx">' + T("Chiudi") + "</button>"; c.querySelector(".dshx").onclick = closeSheet; }
      }).then(function () { st.el.remove(); if (lock) lock.release(); });
    });
  }

  // ---- motore
  function bars() { ov.querySelectorAll(".dbars i").forEach(function (b, i) { b.style.setProperty("--f", (i < cur ? 100 : i > cur ? 0 : scenes[cur].last ? 100 : Math.min(100, el / scenes[cur].sec * 100)) + "%"); }); }
  function enter() { var s = scenes[cur]; s.enter(); s.draw(run || !still() ? el / s.sec : 1); bars(); ov.firstChild.classList.toggle("end", !!s.last); if (s.last) setRun(false); }
  function setRun(on) {
    run = on; cancelAnimationFrame(raf); ov.firstChild.classList.toggle("paused", !on); t0 = performance.now();
    var b = q(".dpp"); b.setAttribute("aria-label", on ? T("Pausa") : T("Riprendi"));
    b.innerHTML = on ? '<svg width="16" height="16" fill="currentColor"><path d="M2 1h4v14H2zM10 1h4v14h-4z"/></svg>' : '<svg width="16" height="16" fill="currentColor"><path d="M3 1l11 7-11 7z"/></svg>';
    if (on) raf = requestAnimationFrame(tick);
  }
  function tick(n) {
    if (!run || !ov) return;
    el += Math.min(0.1, Math.max(0, n - t0) / 1000); t0 = n;
    if (el >= scenes[cur].sec) { cur++; el = 0; enter(); if (!run) return; } else { scenes[cur].draw(el / scenes[cur].sec); bars(); }
    raf = requestAnimationFrame(tick);
  }
  function go(i) { cur = Math.max(0, Math.min(scenes.length - 1, i)); el = 0; enter(); if (!run && !scenes[cur].last) { el = scenes[cur].sec * 0.6; scenes[cur].draw(0.6); bars(); } }
  function onKey(e) {
    if (!ov) return;
    var sh = q(".dshr");
    if (e.key === "Escape") { e.stopPropagation(); if (!closeSheet()) close(); }
    else if (sh && e.key !== "Tab") return;
    else if (e.key === "ArrowRight") go(cur + 1);
    else if (e.key === "ArrowLeft") go(cur - 1);
    else if (e.key === " " && !(e.target.closest && e.target.closest("button")) && !scenes[cur].last) { e.preventDefault(); setRun(!run); }
    else if (e.key === "Tab") { var f = [].slice.call((sh || ov).querySelectorAll(sh ? "button:not(:disabled),input,a[href]" : "button")).filter(function (b) { return b.offsetParent; }), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  }
  function open(data) {
    if (ov) close();
    D = data; lastFocus = document.activeElement;
    ov = document.createElement("div"); ov.id = "day"; ov.setAttribute("data-noi18n", ""); ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", T("La tua giornata"));
    scenes = build(); cur = 0; el = 0; zone = 0;
    ov.innerHTML = '<div class="dbox" tabindex="-1"><div class="dbody"></div><div class="dbars">' + scenes.map(function () { return "<i></i>"; }).join("") + '</div><div class="dtop"><span class="dtl"></span><button class="dpp"></button><button class="dsk">' + T("Salta") + '</button><button class="dx" aria-label="' + T("Chiudi") + '"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 3l12 12M15 3L3 15"/></svg></button></div></div>';
    document.body.appendChild(ov); mainWas = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    q(".dpp").onclick = function () { setRun(!run); };
    q(".dsk").onclick = function () { go(scenes.length - 1); };
    q(".dx").onclick = close;
    q(".dbody").onclick = function (e) { if (scenes[cur].last || e.target.closest("button")) return; var r = q(".dbody").getBoundingClientRect(); go(cur + (e.clientX - r.left < r.width * 0.3 ? -1 : 1)); };
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    document.addEventListener("keydown", onKey, true);
    enter(); setRun(!still()); ov.firstChild.focus({ preventScroll: true });
  }
  function close() {
    if (!ov) return;
    cancelAnimationFrame(raf); run = false; ov.remove(); ov = null; document.removeEventListener("keydown", onKey, true); document.documentElement.style.overflow = mainWas || "";
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    if (D.onClose) D.onClose();
  }
  return { open: open, close: close, card: card, video: video, _go: function (i, f) { setRun(false); cur = i; el = scenes[i].sec * f; enter(); scenes[i].draw(f); bars(); }, _n: function () { return scenes.length; } };
})();
