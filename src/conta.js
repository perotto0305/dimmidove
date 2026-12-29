// Contatore anonimo dei passi (worker/index.js): manda solo il nome del passo e l'annuncio di arrivo (utm_ nell'indirizzo).
// Niente cookie, niente salvato sul telefono: ogni passo conta una volta per apertura, poi si dimentica tutto.
var CONTA = (function () {
  var done = {}, src = "diretto";
  try {
    var q = new URLSearchParams(location.search), a = ["utm_source", "utm_campaign", "utm_content"].map(function (k) { return (q.get(k) || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 30); }).filter(Boolean);
    src = a.length ? a.join("/") : /^#[gd]=/.test(location.hash) ? "link-condiviso" : "diretto";
  } catch (e) { /* indirizzo illeggibile */ }
  // solo dove c'è il contatore: non dal vecchio indirizzo, non da un file aperto sul computer
  var on = /^(dimmidove\.app|localhost|.+\.workers\.dev)$/.test(location.hostname);
  function send(e) {
    if (!on || done[e]) return; done[e] = true;
    var b = JSON.stringify({ e: e, s: src });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon("/conta", b))) fetch("/conta", { method: "POST", body: b, keepalive: true }).catch(function () {}); } catch (x) { /* contare non deve mai fermare l'app */ }
  }
  return function (e) { if (e === "finito") send("iniziato"); send(e); };
})();
