// Video MP4 della giornata tipo, creato sul dispositivo: ogni fotogramma della storia viene ridisegnato su canvas
// (impaginazione letta dal DOM, disegni SVG con le loro animazioni) e codificato in H.264 con WebCodecs.
// Non parte nessun dato: il file resta nel browser finché la persona non lo condivide.
var DayVideo = (function () {
  "use strict";
  var W = 720, H = 1280, FPS = 25, K = W / 405; // il palco è un telefono da 405 × 720
  var CODECS = ["avc1.42001f", "avc1.4d001f", "avc1.64001f"];
  function config(codec) { return { codec: codec, width: W, height: H, framerate: FPS, bitrate: 2500000, avc: { format: "avc" } }; }
  async function supported() {
    if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
    for (var i = 0; i < CODECS.length; i++) { try { if ((await VideoEncoder.isConfigSupported(config(CODECS[i]))).supported) return config(CODECS[i]); } catch (e) { /* prova il prossimo */ } }
    return null;
  }

  // ---- disegni SVG: l'albero si legge una volta per scena, poi si aggiornano solo trasformazioni e colori
  function compile(el) {
    var tag = el.tagName.toLowerCase(), a = function (n) { return +el.getAttribute(n) || 0; }, s = getComputedStyle(el);
    if (s.display === "none") return null;
    var n = { el: el, tag: tag, op: +s.opacity, fill: s.fill, stroke: s.stroke, sw: parseFloat(s.strokeWidth) || 0, cap: s.strokeLinecap, join: s.strokeLinejoin,
      dash: s.strokeDasharray === "none" ? [] : s.strokeDasharray.split(/[ ,]+/).map(parseFloat), kids: [], path: null };
    if (tag === "path") n.path = new Path2D(el.getAttribute("d"));
    else if (tag === "text") { n.text = el.textContent; n.x = a("x"); n.y = a("y"); n.font = font(s); }
    else if (tag === "rect" || tag === "circle" || tag === "ellipse") {
      n.path = new Path2D();
      if (tag === "rect") { var w = a("width"), h = a("height"), r = Math.min(a("rx"), w / 2, h / 2); if (r) n.path.roundRect(a("x"), a("y"), w, h, r); else n.path.rect(a("x"), a("y"), w, h); }
      else n.path.ellipse(a("cx"), a("cy"), tag === "circle" ? a("r") : a("rx"), tag === "circle" ? a("r") : a("ry"), 0, 0, 7);
    } else n.kids = [].map.call(el.children, compile).filter(Boolean);
    if (tag === "svg" && el.ownerSVGElement) {
      var vb = el.viewBox.baseVal, z = Math.min(a("width") / vb.width, a("height") / vb.height);
      n.box = [a("x") + (a("width") - vb.width * z) / 2 - vb.x * z, a("y") + (a("height") - vb.height * z) / 2 - vb.y * z, z];
    }
    return n;
  }
  function animated(svg) {
    var m = new Map();
    svg.getAnimations({ subtree: true }).forEach(function (an) {
      var t = an.effect.target, s = getComputedStyle(t), o = s.transformOrigin.split(" ").map(parseFloat), b = s.transformBox === "fill-box" ? t.getBBox() : { x: 0, y: 0 };
      an.pause(); if (!m.has(t)) m.set(t, { ox: o[0] + b.x, oy: o[1] + b.y, list: [] }); m.get(t).list.push(an);
    });
    return m;
  }
  function drawSvg(g, n, anim) {
    g.save();
    if (n.op < 1) g.globalAlpha *= n.op;
    var an = anim.get(n.el);
    if (an) { var m = new DOMMatrix(getComputedStyle(n.el).transform); g.translate(an.ox, an.oy); g.transform(m.a, m.b, m.c, m.d, m.e, m.f); g.translate(-an.ox, -an.oy); }
    else if (n.el.hasAttribute("transform") && n.tag !== "svg") { var l = n.el.transform.baseVal.consolidate(), q = l && l.matrix; if (q) g.transform(q.a, q.b, q.c, q.d, q.e, q.f); }
    if (n.box) { g.translate(n.box[0], n.box[1]); g.scale(n.box[2], n.box[2]); }
    if (n.path || n.text) {
      var own = n.el.getAttribute("fill"), f = own && /^(#|rgb)/.test(own) ? own : n.fill; // il colore può cambiare durante la scena (finestre, fascia della linea)
      if (f !== "none") { g.fillStyle = f; if (n.text) { g.font = n.font; g.textAlign = "center"; g.fillText(n.text, n.x, n.y); g.textAlign = "left"; } else g.fill(n.path); }
      if (n.path && n.stroke !== "none" && n.sw) { g.strokeStyle = n.stroke; g.lineWidth = n.sw; g.lineCap = n.cap; g.lineJoin = n.join; g.setLineDash(n.dash); g.stroke(n.path); }
    }
    for (var i = 0; i < n.kids.length; i++) drawSvg(g, n.kids[i], anim);
    g.restore();
  }

  // ---- testi e riquadri HTML: posizioni e colori calcolati dal browser
  function font(s) { return s.fontStyle + " " + s.fontWeight + " " + s.fontSize + " " + s.fontFamily; }
  var clear = /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/;
  function drawHtml(g, el, o) {
    if (el.matches("svg,button,.dbars,.dbt,.dart")) return;
    var s = getComputedStyle(el), b = el.getBoundingClientRect(), r = parseFloat(s.borderTopLeftRadius) || 0;
    if (s.display === "none") return;
    g.save(); g.globalAlpha *= +s.opacity;
    var box = function () { g.beginPath(); g.roundRect(b.left - o.left, b.top - o.top, b.width, b.height, Math.min(r, b.width / 2, b.height / 2)); };
    if (!el.matches(".dbox,.dscr") && !clear.test(s.backgroundColor) && b.width) { g.fillStyle = s.backgroundColor; box(); g.fill(); }
    if (s.overflowX === "hidden") { box(); g.clip(); }
    el.childNodes.forEach(function (c) {
      if (c.nodeType === 1) { drawHtml(g, c, o); return; }
      if (c.nodeType !== 3) return;
      g.font = font(s); g.fillStyle = s.color;
      var re = /\S+/g, w, rg = document.createRange(), up = g.measureText("x").fontBoundingBoxAscent;
      while ((w = re.exec(c.data))) {
        rg.setStart(c, w.index); rg.setEnd(c, w.index + w[0].length); var rs = rg.getClientRects(), p = rs[0]; if (!p) continue;
        var fixed = /\d/.test(w[0]) && (/tnum/.test(s.fontFeatureSettings) || /tabular/.test(s.fontVariantNumeric)); // cifre a larghezza fissa: il canvas non le ha, si centrano una a una
        if (rs.length === 1 && !fixed) { g.fillText(w[0], p.left - o.left, p.top - o.top + up, p.width + 1); continue; }
        for (var i = 0; i < w[0].length; i++) { rg.setStart(c, w.index + i); rg.setEnd(c, w.index + i + 1); p = rg.getBoundingClientRect(); g.fillText(w[0][i], p.left - o.left + (/\d/.test(w[0][i]) ? (p.width - g.measureText(w[0][i]).width) / 2 : 0), p.top - o.top + up); } // anche per le parole spezzate su due righe
      }
    });
    g.restore();
  }
  function background(g, scr) {
    var s = getComputedStyle(scr), c = s.backgroundImage.match(/rgba?\([^)]*\)(?: [\d.]+%)?/g);
    if (!c) { g.fillStyle = s.backgroundColor; g.fillRect(0, 0, 405, 720); return; }
    var l = g.createLinearGradient(0, 0, 0, 720);
    c.forEach(function (x, i) { var p = /\) ([\d.]+)%$/.exec(x); l.addColorStop(p ? p[1] / 100 : i / (c.length - 1), x.replace(/\) .*$/, ")")); });
    g.fillStyle = l; g.fillRect(0, 0, 405, 720);
  }
  function paint(g, stage, sc, time, bars) {
    var o = stage.getBoundingClientRect(), scr = stage.querySelector(".dscr"), svg = stage.querySelector(".dart>svg");
    if (sc.svg !== svg) { sc.svg = svg; sc.tree = svg && compile(svg); sc.anim = svg ? animated(svg) : null; }
    g.setTransform(K, 0, 0, K, 0, 0); g.globalAlpha = 1; background(g, scr);
    if (svg) {
      sc.anim.forEach(function (a) { a.list.forEach(function (x) { x.currentTime = time * 1000; }); });
      var b = svg.getBoundingClientRect(), z = Math.max(b.width / 400, b.height / 330);
      g.save(); g.beginPath(); g.rect(b.left - o.left, b.top - o.top, b.width, b.height); g.clip();
      g.translate(b.left - o.left + (b.width - 400 * z) / 2, b.top - o.top + b.height - 330 * z); g.scale(z, z); drawSvg(g, sc.tree, sc.anim); g.restore();
    }
    drawHtml(g, stage, o);
    var dark = stage.classList.contains("dk"), n = bars.length, w = (405 - 28 - 4 * (n - 1)) / n;
    bars.forEach(function (f, i) {
      g.fillStyle = dark ? "#2c2218" : "#fff"; g.globalAlpha = 0.3; g.beginPath(); g.roundRect(14 + i * (w + 4), 12, w, 4, 2); g.fill();
      g.globalAlpha = 1; if (f > 0) { g.beginPath(); g.roundRect(14 + i * (w + 4), 12, w * f, 4, 2); g.fill(); }
    });
  }

  // frames(i, fotogramma) prepara il DOM e restituisce {time, bars, same}; null = fine
  async function make(cfg, stage, next, total, onStep, stopped) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    var cv = document.createElement("canvas"), g, sc = {}, err = null, i = 0, f, t = new Mp4Muxer.ArrayBufferTarget();
    cv.width = W; cv.height = H; g = cv.getContext("2d", { alpha: false });
    var mux = new Mp4Muxer.Muxer({ target: t, video: { codec: "avc", width: W, height: H, frameRate: FPS }, fastStart: "in-memory" });
    var enc = new VideoEncoder({ output: function (c, m) { try { mux.addVideoChunk(c, m); } catch (e) { err = err || e; } }, error: function (e) { err = err || e; } });
    try {
      enc.configure(cfg);
      while ((f = next(i))) {
        if (stopped()) return null;
        if (!f.same) paint(g, stage, sc, f.time, f.bars);
        var fr = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(fr, { keyFrame: i % 50 === 0 }); fr.close(); i++;
        if (i % 5 === 0) { onStep(i / total, cv); do { await new Promise(function (r) { setTimeout(r, 0); }); } while (!err && enc.encodeQueueSize > 8 && !stopped()); }
        if (err) throw err;
      }
      await enc.flush(); if (err) throw err;
      mux.finalize(); return stopped() ? null : new Blob([t.buffer], { type: "video/mp4" });
    } finally { if (enc.state !== "closed") enc.close(); }
  }
  return { supported: supported, make: make, FPS: FPS, _paint: paint };
})();
