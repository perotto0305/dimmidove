// Contatore anonimo dei passi (worker/index.js): manda solo il nome del passo, l'annuncio di arrivo (utm_ nell'indirizzo) e la versione dell'app.
// Niente cookie, niente salvato sul telefono: ogni passo conta una volta per apertura, poi si dimentica tutto.
var CONTA = (function () {
  var done = {}, src = "diretto", V = +"__VER__" || 0;
  // le schermate del percorso, in ordine: "p-casa" = arrivata fin lì (o oltre), "t-casa" = lì ha toccato lo schermo, "s-casa" = lì ha toccato Salta
  var PATH = ["inizio", "citta", "casa", "budget", "mezzi", "luoghi", "cuori", "fine"], cur = "inizio", off = false;
  try {
    var q = new URLSearchParams(location.search), a = ["utm_source", "utm_campaign", "utm_content"].map(function (k) { return (q.get(k) || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 30); }).filter(Boolean);
    src = a.length ? a.join("/") : /^#[gd]=/.test(location.hash) ? "link-condiviso" : "diretto";
  } catch (e) { /* indirizzo illeggibile */ }
  // solo dove c'è il contatore: non dal vecchio indirizzo, non da un file aperto sul computer
  var on = /^(dimmidove\.app|localhost|.+\.workers\.dev)$/.test(location.hostname);
  function send(e) {
    if (!on || done[e]) return; done[e] = true;
    var b = JSON.stringify({ e: e, s: src, v: V });
    try { if (!(navigator.sendBeacon && navigator.sendBeacon("/conta", b))) fetch("/conta", { method: "POST", body: b, keepalive: true }).catch(function () {}); } catch (x) { /* contare non deve mai fermare l'app */ }
  }
  function count(e) { if (e === "finito") send("iniziato"); send(e); }
  // schermata raggiunta: chi salta un passo (per esempio la città, scelta dall'annuncio) risulta arrivato anche lì, così i numeri scendono sempre
  count.at = function (k) { var i = PATH.indexOf(k); if (off || i < 0) return; cur = k; for (var j = 1; j <= i; j++) send("p-" + PATH[j]); };
  count.skip = function () { if (!off) send("s-" + cur); };
  // un tocco che interessa solo dentro il percorso (per esempio l'interruttore "In due")
  count.tap = function (e) { if (!off) send(e); };
  // chi torna con risposte già salvate, o apre l'invito di un'altra persona, non fa il percorso dall'inizio: si conta a parte
  count.apart = function (e) { off = true; send(e); };
  if (on) {
    addEventListener("pointerdown", function (e) { if (!off && cur !== "fine" && !(e.target.closest && e.target.closest("#tour"))) send("t-" + cur); }, { capture: true });
    var sec = 0, tm = setInterval(function () { if (document.hidden) return; sec++; if (sec === 10 || sec === 30 || sec === 60) send("resta-" + sec); if (sec >= 60) clearInterval(tm); }, 1000);
  }
  return count;
})();
