// Caricamento della ricerca: una città inventata di ciottoli, uguale per tutte le città. Affitti, strada e cuori passano sulla mappa,
// poi si accendono tre ciottoli con 1, 2 e 3. Solo racconto: non mostra zone né numeri veri. La ricerca vera la lancia ui.js (wizFind).
var FINDER = (function () {
  // ciottoli al centro: colore, forma, centro (le forme sono quelle del logo)
  var LOGO = [["#5f9b6e", "M70 150c10-50 70-70 110-50 30 15 30 60 5 85-30 30-120 35-115-35z", 125, 145], ["#b8c36a", "M200 96c40-24 100-10 120 28 14 28-6 62-40 66-44 6-90-30-80-94z", 262, 130], ["#e9b85c", "M340 120c40-20 100 10 100 60 0 40-40 60-80 50-40-10-50-90-20-110z", 392, 178],
    ["#d97b3f", "M66 250c40-30 110-30 130 10 18 36-10 86-60 90-50 4-100-60-70-100z", 130, 300], ["#b5472a", "M216 232c40-24 100-10 110 36 8 40-30 90-80 86-50-4-70-96-30-122z", 268, 292], ["#8a2f1e", "M350 270c30-20 90-10 98 40 6 40-40 90-90 80-40-8-40-100-8-120z", 400, 322]];
  // ciottoli intorno: forma, centro
  var RING = [["M641 295L634 299L628 305L621 320L620 330L622 339L628 346L705 421L719 424L733 418L750 396L763 366L769 334L770 306L765 280L759 273L752 268L743 266L735 267z",696,343],
    ["M-35 305L-43 307L-50 313L-55 320L-57 328L-61 377L-59 391L-55 396L-13 443L-7 448L1 451L68 446L77 444L84 438L89 430L108 384L107 376L104 369L99 363L71 343L57 328L42 303L35 299L27 296L20 296z",22,372],
    ["M274 482L274 491L276 499L281 506L288 511L380 557L395 559L409 552L414 546L417 531L409 432L407 424L402 417L396 412L388 409L356 408L317 401L309 401L301 403L294 408L289 414L287 422z",345,457],
    ["M-101 -73L-114 -39L-113 -30L-109 -23L-103 -16L-95 -13L-32 5L-24 3L-17 -1L28 -36L33 -42L37 -50L37 -59L35 -67L2 -140L-3 -147L-10 -152L-18 -155L-27 -155L-40 -148L-63 -128L-84 -102z",-34,-88],
    ["M235 640L237 648L241 656L248 661L256 664L267 664L299 655L332 642L382 616L388 611L392 605L395 597L394 589L392 581L387 575L380 570L278 519L264 517L257 518L241 529L235 536L231 543L231 552z",313,593],
    ["M101 461L126 503L139 510L211 526L225 525L232 521L250 508L256 501L260 492L274 421L275 413L273 405L268 398L261 393L253 390L149 372L140 372L132 375L125 380L120 388L97 446L98 454z",183,450],
    ["M267 45L269 59L279 70L375 94L383 92L389 88L395 82L423 40L427 26L421 0L412 -12L322 -49L313 -51L305 -50L286 -38L276 -27z",347,13],
    ["M464 372L454 372L445 374L429 388L423 394L420 402L419 411L431 544L433 552L437 560L444 565L452 568L460 568L468 565L540 533L552 524L557 510L527 402L523 394L517 388L509 384z",483,460],
    ["M135 54L139 62L145 68L154 72L162 73L231 67L240 65L247 60L252 53L255 44L261 -12L261 -20L258 -28L253 -34L246 -39L180 -67L171 -69L162 -68L154 -64L119 -38L116 -31L114 -23z",191,16],
    ["M60 -190L23 -179L12 -168L10 -154L50 -64L54 -57L60 -52L90 -44L105 -45L155 -81L160 -96L162 -167L162 -175L158 -183L153 -188L146 -192L138 -194L96 -194z",92,-125],
    ["M466 328L464 341L465 349L469 356L475 362L517 374L527 375L536 372L596 338L603 332L608 323L613 305L614 292L571 209L565 202L558 197L549 195L540 196L480 214L473 218L466 224L463 232L462 241z",532,266],
    ["M550 44L542 56L540 70L555 151L558 158L563 165L570 169L577 172L586 171L593 169L661 131L668 126L672 119L674 110L674 102L627 23L622 16L614 12L606 10L597 11L589 15z",604,86],
    ["M671 139L591 185L587 191L585 199L585 207L616 268L621 275L629 280L638 282L646 281L730 256L738 252L744 246L748 238L749 229L741 208L705 148L693 138L678 137z",668,219],
    ["M-186 293L-194 293L-202 295L-209 299L-214 306L-219 327L-220 362L-216 393L-205 424L-201 431L-194 436L-186 439L-178 439L-87 393L-80 388L-75 380L-73 372L-70 340L-73 325L-84 315z",-146,367],
    ["M477 -99L431 -19L432 -5L441 19L447 26L456 29L525 43L539 38L586 3L591 -3L595 -10L596 -18L595 -26L591 -33L560 -70L540 -89L515 -107L507 -111L499 -112L490 -110L483 -106z",513,-52],
    ["M318 -85L318 -76L321 -68L327 -61L334 -57L399 -32L408 -30L417 -31L425 -36L430 -43L465 -101L467 -108L466 -123L457 -135L428 -146L365 -162L348 -163L341 -161L334 -156L329 -149z",390,-93],
    ["M-9 478L-47 559L-44 574L-34 585L31 620L38 623L47 623L54 620L61 616L66 609L110 526L113 517L113 509L92 471L82 461L68 458L12 463L3 465L-4 470z",31,542],
    ["M-87 407L-166 448L-170 455L-173 462L-173 470L-171 478L-167 484L-153 499L-127 523L-90 550L-82 553L-73 554L-64 552L-57 547L-52 539L-19 468L-19 460L-25 447L-56 412L-63 407L-71 404L-79 404z",-97,481],
    ["M-196 247L-198 255L-195 269L-185 280L-177 282L-94 299L-85 300L-77 297L-70 292L-65 286L-63 277L-63 269L-80 183L-83 175L-89 168L-98 163L-130 154L-145 154L-158 162z",-128,215],
    ["M-128 20L-144 119L-142 127L-138 134L-132 139L-82 154L-69 151L-23 125L-17 120L-12 113L-10 105L-11 96L-27 33L-31 25L-37 19L-45 15L-95 0L-104 -1L-112 1L-120 5L-125 12z",-77,65],
    ["M78 611L76 619L76 628L79 636L84 643L92 647L133 661L166 667L204 669L212 665L218 659L222 651L223 643L219 560L217 551L213 544L206 539L199 535L146 524L138 523L130 526L123 530L117 537z",156,585],
    ["M-67 184L-48 277L-43 283L-37 288L-29 290L19 284L27 281L34 276L39 269L41 261L51 163L50 155L47 147L41 140L13 129L-2 128L-55 157L-61 162L-65 169L-67 176z",-7,223],
    ["M566 493L569 501L575 507L583 511L592 512L600 510L644 490L675 472L693 457L697 449L697 440L695 432L690 424L623 358L616 353L608 351L600 351L592 354L553 376L546 381L542 389L540 397L541 406z",620,428],
    ["M19 118L45 126L53 125L61 121L72 106L87 93L113 78L122 66L122 51L103 -15L99 -23L92 -30L83 -33L65 -37L49 -36L-6 6L-14 18L-15 33L3 100L6 108L12 114z",53,42],
    ["M413 76L410 84L409 92L410 99L414 106L432 121L445 137L455 157L460 184L469 195L484 200L491 199L526 188L539 180L543 173L544 158L529 73L522 60L509 53L448 41L434 47z",479,114],
    ["M172 -102L176 -87L188 -77L256 -47L265 -45L273 -46L293 -58L302 -68L315 -145L315 -153L312 -161L307 -167L301 -172L293 -174L204 -188L195 -188L187 -185L181 -179L176 -172L174 -163z",242,-123]];
  var CX = 253, CY = 238, DUR = 6400;
  var HEART = "M0 11C-20-3-12-16-5-14-2-13 0-10 0-8 0-10 2-13 5-14 12-16 20-3 0 11z";
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function seg(t, a, b) { return clamp((t - a) / (b - a)); }
  function io(x) { return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function back(x) { return x <= 0 ? 0 : 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2); }
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); }
  function mix(a, b, t) { var p = hex(a), q = hex(b); return "rgb(" + p.map(function (v, i) { return Math.round(lerp(v, q[i], t)); }).join() + ")"; }
  function mix3(a, b, c, t) { return t < .5 ? mix(a, b, t * 2) : mix(b, c, t * 2 - 1); }
  function rgbMix(a, b, t) { var p = a.match(/\d+/g), q = b.match(/\d+/g); return "rgb(" + p.map(function (v, i) { return Math.round(lerp(+v, +q[i], t)); }).join() + ")"; }
  var SAND = "rgb(247,230,203)", OFF = "rgb(70,48,42)";
  var P = RING.map(function (p) { return { d: p[0], x: p[1], y: p[2] }; }).concat(LOGO.map(function (p) { return { d: p[1], x: p[2], y: p[3], logo: p[0] }; }));
  // tre luoghi sui ciottoli più vicini a questi punti
  var PL = [["work", 470, 60], ["sport", -20, 330], ["friends", 420, 480]].map(function (q) {
    var b = P.filter(function (p) { return !p.logo; }).sort(function (a, c) { return Math.hypot(a.x - q[1], a.y - q[2]) - Math.hypot(c.x - q[1], c.y - q[2]); })[0]; b.place = 1; return { k: q[0], x: b.x, y: b.y };
  });
  P.forEach(function (p, i) { p.far = Math.hypot(p.x - CX, p.y - CY); p.off = !p.logo && !p.place && (i * 7) % 10 < 4; p.way = PL.reduce(function (s, q) { return s + Math.hypot(p.x - q.x, p.y - q.y); }, 0) / 3; });
  var w0 = Math.min.apply(0, P.map(function (p) { return p.way; })), w1 = Math.max.apply(0, P.map(function (p) { return p.way; }));
  P.forEach(function (p) { p.col = mix3("#5f9b6e", "#f0c35a", "#d9603a", clamp((p.way - w0) / (w1 - w0) * 1.15)); });
  var LIKE = P.filter(function (p) { return p.logo; }).concat(P.filter(function (p) { return !p.logo && !p.off && !p.place; }).slice(0, 4));
  // i tre del podio: vicini ai luoghi ma non attaccati tra loro
  var TOP = P.filter(function (p) { return !p.off && !p.place; }).sort(function (a, b) { return a.way - b.way; }).reduce(function (o, p) {
    if (o.length < 3 && o.every(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) > 210; })) { o.push(p); p.top = o.length; }
    return o;
  }, []);
  function art(s, x, y, w, h) { return s.replace("<svg ", '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice" ').replace(/(class="ci".*?>)/, '$1<rect width="160" height="100" class="b"/>'); }
  // inizio di ogni passaggio (frazione della durata); il primo e l'ultimo non hanno tondo
  var AT = [0, .13, .36, .6, .79];
  function html() {
    return '<h2></h2><p></p><svg class="fmap" viewBox="-250 -300 1050 1010" aria-hidden="true"><g class="fz">' +
      P.map(function (p) { return '<path class="fp" d="' + p.d + '"/>'; }).join("") +
      '<g class="fln" fill="none" stroke="#fffaf1" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 17">' + LOGO.map(function (l) { return PL.map(function (q) { return '<path d="M' + q.x + " " + q.y + "L" + l[2] + " " + l[3] + '"/>'; }).join(""); }).join("") + "</g>" +
      '<g class="fwv" fill="none" stroke="#fffaf1" stroke-width="7">' + PL.map(function (q) { return '<circle cx="' + q.x + '" cy="' + q.y + '"/><circle cx="' + q.x + '" cy="' + q.y + '"/>'; }).join("") + "</g>" +
      '<g class="fpl">' + PL.map(function (q) { return '<g><path d="M0 0C-72-78-66-160 0-160s72 82 0 160z" fill="#2c2218"/><circle cy="-98" r="52" fill="#fffaf1"/><clipPath id="fc-' + q.k + '"><circle cy="-98" r="45"/></clipPath><g clip-path="url(#fc-' + q.k + ')">' + art(CARD_ART.place(q.k), -72, -143, 144, 90) + "</g></g>"; }).join("") + "</g>" +
      '<g class="fhs">' + LIKE.map(function () { return '<path d="' + HEART + '" fill="#d6336c" stroke="#fff" stroke-width="2.4"/>'; }).join("") + "</g>" +
      '<g class="fsc"><path d="M0-170V690" stroke="#ffd766" stroke-width="11" stroke-linecap="round"/><g transform="translate(-125 -290)"><rect width="250" height="150" rx="32" fill="#fffaf1"/>' + art(CARD_ART.bill, 14, 12, 222, 126) + "</g></g>" +
      '<g class="ftp">' + TOP.map(function (p, i) { return '<g><path d="M0 0C-72-78-66-160 0-160s72 82 0 160z" fill="#d6336c" stroke="#fffaf1" stroke-width="8"/><text y="-68" text-anchor="middle" font-size="76" font-weight="800" fill="#fff">' + (i + 1) + "</text></g>"; }).join("") + "</g></g></svg>" +
      '<div class="fst" aria-hidden="true">' + [art(CARD_ART.bill, -24, -15, 48, 30), '<circle r="19" fill="#2f6f5e"/><circle r="14.5" fill="#fffaf1"/><path d="M0-9V0l6 4" stroke="#d6336c" stroke-width="3.2" fill="none" stroke-linecap="round"/>', '<path transform="scale(1.3)" d="' + HEART + '" fill="#d6336c"/>'].map(function (g) {
        return '<svg viewBox="-37 -37 74 74"><circle r="32" fill="#fffaf1"/>' + g + '<circle class="frg" r="32" fill="none" stroke="#d6336c" stroke-width="6" stroke-dasharray="202" transform="rotate(-90)"/></svg>'; }).join("") + "</div>";
  }
  function draw(el, t) {
    var q = function (s) { return el.querySelectorAll(s); }, one = function (s) { return el.querySelector(s); };
    var set = function (e, tr, o) { if (tr != null) e.setAttribute("transform", tr); if (o != null) e.setAttribute("opacity", o); };
    var dim = seg(t, .8, .86);
    q(".fp").forEach(function (e, i) {
      var p = P[i], a = seg(t, p.far / 620 * .08, p.far / 620 * .08 + .06), sx = (p.x + 230) / 1010, c = SAND;
      if (p.off) c = rgbMix(c, OFF, seg(t, .14 + sx * .19, .17 + sx * .19));
      else {
        c = rgbMix(c, p.col, seg(t, .39 + p.way / w1 * .1, .45 + p.way / w1 * .1));
      }
      e.setAttribute("fill", c);
      var s = Math.max(0, back(a)) * (p.top ? 1 + .16 * back(seg(t, .81 + (3 - p.top) * .035, .87 + (3 - p.top) * .035)) : 1), fade = p.top ? 1 : 1 - dim * .62;
      set(e, "translate(" + p.x + " " + p.y + ") scale(" + s + ") translate(" + -p.x + " " + -p.y + ")", fade * (p.off ? lerp(1, .55, seg(t, .14 + sx * .19, .17 + sx * .19)) : 1));
    });
    var sc = seg(t, .13, .345); set(one(".fsc"), "translate(" + lerp(-200, 745, sc) + " 0)", sc > 0 && sc < 1 ? 1 : 0);
    q(".fpl>g").forEach(function (g, i) { var k = seg(t, .355 + i * .02, .4 + i * .02); set(g, "translate(" + PL[i].x + " " + (PL[i].y - (1 - back(k)) * 130) + ")", k > 0 ? 1 - seg(t, .78, .82) : 0); });
    q(".fwv circle").forEach(function (c, i) { var k = seg(t, .39 + (i % 2) * .05, .55 + (i % 2) * .05); c.setAttribute("r", k * 420); set(c, null, k > 0 && k < 1 ? (1 - k) * .8 : 0); });
    set(one(".fln"), null, seg(t, .46, .5) * (1 - seg(t, .58, .62)));
    q(".fhs path").forEach(function (h, i) { var p = LIKE[i], k = seg(t, .61 + i * .009, .69 + i * .009), e = io(k); set(h, "translate(" + lerp(560, p.x, e) + " " + (lerp(720, p.y, e) - Math.sin(k * Math.PI) * 170) + ") scale(" + (2.3 + Math.sin(k * Math.PI)) + ")", k > 0 ? 1 - seg(t, .79, .83) : 0); });
    // dal terzo al primo
    q(".ftp>g").forEach(function (g, i) { var a = .82 + (2 - i) * .035, k = seg(t, a, a + .06); set(g, "translate(" + TOP[i].x + " " + (TOP[i].y + 10 - (1 - back(k)) * 200) + ") scale(" + (i ? 1 : 1.25) + ")", clamp(k * 4)); });
    q(".frg").forEach(function (g, i) { var k = seg(t, AT[i + 1], AT[i + 2] - .03); g.setAttribute("stroke-dashoffset", 202 * (1 - k)); g.parentNode.style.opacity = .4 + .6 * seg(t, AT[i + 1], AT[i + 1] + .03); });
  }
  // texts = 5 coppie [titolo, riga]; done parte una volta sola, alla fine o al primo tocco
  function run(el, texts, done) {
    var still = matchMedia("(prefers-reduced-motion: reduce)").matches, over = false, t0 = performance.now(), step = -1, h = el.querySelector("h2"), p = el.querySelector("p");
    function finish() { if (over) return; over = true; clearTimeout(guard); done(); }
    var guard = setTimeout(finish, DUR + 900); // se la scheda resta nascosta l'animazione si ferma: si va avanti lo stesso
    (function loop() {
      if (over) return;
      var t = clamp((performance.now() - t0) / DUR), s = 0; AT.forEach(function (a, i) { if (t >= a) s = i; });
      if (s !== step) { step = s; [h, p].forEach(function (e, i) { e.textContent = texts[s][i]; if (!still) { e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; } }); if (still) draw(el, [.12, .345, .56, .76, 1][s]); }
      if (!still) draw(el, t);
      if (t < 1) requestAnimationFrame(loop); else setTimeout(finish, 500);
    })();
    return finish;
  }
  return { html: html, run: run, draw: draw, DUR: DUR };
})();
