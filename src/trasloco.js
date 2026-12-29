// Cambio di indirizzo: dal vecchio sito (perotto0305.github.io/dimmidove) a dimmidove.app.
// I dati salvati nel browser non seguono l'indirizzo: il vecchio sito li passa al nuovo dopo il "#", che non arriva a nessun server.
(function () {
  var GO = false; // true = il vecchio sito rimanda al nuovo. Accenderlo solo quando dimmidove.app ha già questa versione
  var OLD = "https://perotto0305.github.io", NEW = "https://dimmidove.app/", KEY = /^(dimmidove-[\w-]+|optimal-milano-v1)$/;
  var enc = function (s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var dec = function (s) { return decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))); };
  if (location.origin === OLD) {
    if (!GO) return;
    if (navigator.onLine === false) return; // senza rete la copia installata continua a funzionare
    var d = {}, h = location.hash, n = 0;
    try { Object.keys(localStorage).forEach(function (k) { if (KEY.test(k)) { d[k] = localStorage.getItem(k); n++; } }); } catch (e) { /* storage non disponibile */ }
    location.replace(NEW + (n ? "#m=" + enc(JSON.stringify([d, h])) : h));
    return;
  }
  var m = /^#m=([\w-]+)$/.exec(location.hash);
  if (!m) return;
  var back = "";
  try {
    var got = JSON.parse(dec(m[1])), data = got[0];
    if (/^#[gd]=[\w-]+$/.test(got[1])) back = got[1]; // link condiviso aperto dal vecchio indirizzo
    // si accettano solo dati che arrivano davvero dal vecchio sito, e mai sopra a dati già presenti
    var mine = Object.keys(localStorage).some(function (k) { return KEY.test(k); });
    if (!mine && document.referrer.indexOf(OLD + "/") === 0) Object.keys(data).forEach(function (k) { if (KEY.test(k) && typeof data[k] === "string") localStorage.setItem(k, data[k]); });
  } catch (e) { /* link rovinato: si parte da zero */ }
  history.replaceState(null, "", location.pathname + location.search + back);
})();
