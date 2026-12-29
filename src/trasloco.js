// Cambio di indirizzo: dal vecchio sito (perotto0305.github.io/dimmidove) a dimmidove.app.
// I dati salvati nel browser non seguono l'indirizzo: il vecchio sito li passa al nuovo dopo il "#", che non arriva a nessun server.
(function () {
  var GO = true; // true = il vecchio sito rimanda al nuovo. Accenderlo solo quando dimmidove.app ha già questa versione
  var OLD = "https://perotto0305.github.io", NEW = "https://dimmidove.app/", KEY = /^(dimmidove-[\w-]+|optimal-milano-v1)$/;
  var enc = function (s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var dec = function (s) { return decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))); };
  if (location.origin === OLD) {
    if (!GO) return;
    if (navigator.onLine === false) return; // senza rete la copia installata continua a funzionare
    var go = function () {
      var d = {}, h = location.hash, n = 0;
      try { Object.keys(localStorage).forEach(function (k) { if (KEY.test(k)) { d[k] = localStorage.getItem(k); n++; } }); } catch (e) { /* storage non disponibile */ }
      return NEW + (n ? "#m=" + enc(JSON.stringify([d, h])) : h);
    };
    var app = navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    if (!app) { window.DD_MOVING = true; location.replace(go()); return; } // DD_MOVING: intanto resta la copertura d'avvio (ui.js)
    // app installata dal vecchio indirizzo: rimandarla la trasformerebbe in una pagina del browser. Resta un'app e un avviso spiega come spostarla
    document.addEventListener("DOMContentLoaded", function () {
      var l = document.documentElement.lang, T = {
        it: ["Dimmi Dove ha una nuova casa: apri dimmidove.app e aggiungila di nuovo alla schermata Home.", "Apri", "Chiudi"],
        en: ["Dimmi Dove has a new home: open dimmidove.app and add it to your Home Screen again.", "Open", "Close"],
        fr: ["Dimmi Dove a une nouvelle adresse : ouvrez dimmidove.app et ajoutez-la de nouveau à l'écran d'accueil.", "Ouvrir", "Fermer"],
        es: ["Dimmi Dove tiene una nueva dirección: abre dimmidove.app y añádela de nuevo a la pantalla de inicio.", "Abrir", "Cerrar"] };
      try { l = localStorage.getItem("dimmidove-lang") || l; } catch (e) { /* storage non disponibile */ }
      var t = T[l] || T.it, el = document.createElement("div"), css = "font:inherit;font-weight:700;border:0;border-radius:99px;min-height:44px;padding:0 18px;";
      el.id = "trasloco"; el.setAttribute("role", "status"); el.setAttribute("data-noi18n", "");
      el.style.cssText = "position:fixed;z-index:200;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));max-width:520px;margin:auto;padding:16px;border-radius:22px;background:#2c2218;color:#fffaf1;box-shadow:0 10px 30px rgba(0,0,0,.3);font-size:16px;line-height:1.35";
      el.innerHTML = '<div style="margin-bottom:12px">' + t[0] + '</div><button type="button" style="' + css + 'background:#f3e3c8;color:#2c2218">' + t[1] + '</button> <button type="button" style="' + css + 'background:none;color:#fffaf1">' + t[2] + "</button>";
      var b = el.querySelectorAll("button");
      b[0].onclick = function () { location.href = go(); };
      b[1].onclick = function () { el.remove(); };
      document.body.appendChild(el);
    });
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
