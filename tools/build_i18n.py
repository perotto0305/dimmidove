"""Genera src/i18n.js dalla tabella tools/i18n_table.txt (IT ||| EN ||| FR ||| ES)."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
dic = {"en": {}, "fr": {}, "es": {}}
for line in (ROOT / "tools" / "i18n_table.txt").read_text(encoding="utf-8").splitlines():
    if not line.strip() or line.lstrip().startswith("#"): continue
    parts = line.split(" ||| ")
    assert len(parts) == 4, line[:80]
    it = parts[0]
    for lang, v in zip(("en", "fr", "es"), parts[1:]):
        dic[lang][it] = (" " + v if it.startswith(" ") and not v.startswith(" ") else v).rstrip("\n")
js = '''// GENERATO da tools/build_i18n.py dalla tabella tools/i18n_table.txt: non modificare a mano.
// Lingue: it (testo originale), en, fr, es. Chiave del dizionario = testo italiano.
var DD_LANGS = ["it", "en", "fr", "es"];
var DD_LANG = "it";
(function () {
  var s = null;
  try { s = localStorage.getItem("dimmidove-lang"); } catch (e) { /* storage non disponibile */ }
  if (DD_LANGS.indexOf(s) < 0) {
    var n = (typeof navigator !== "undefined" && (navigator.language || "it")) || "it";
    s = DD_LANGS.indexOf(n.slice(0, 2).toLowerCase()) >= 0 ? n.slice(0, 2).toLowerCase() : "en";
  }
  DD_LANG = s;
})();
var DD_DICT = ''' + json.dumps(dic, ensure_ascii=False, separators=(",", ":")) + ''';
var DD_LOCALE = { it: "it-IT", en: "en-US", fr: "fr-FR", es: "es-ES" };
// Testo generato dal codice: L(it, en, vars). Le variabili {x} si sostituiscono dopo la traduzione.
function L(it, en, vars) {
  var s = it;
  if (DD_LANG !== "it") { var d = DD_DICT[DD_LANG]; s = d && d[it] !== undefined ? d[it] : (en !== undefined ? en : it); }
  return vars ? s.replace(/\\{(\\w+)\\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; }) : s;
}
// voce del dizionario con prefisso (sport:, place:, mode:, short:, note:, facility:)
function DD_X(prefix, key, fallback) {
  if (DD_LANG === "it") return fallback !== undefined ? fallback : key;
  var d = DD_DICT[DD_LANG], v = d && d[prefix + ":" + key];
  return v !== undefined ? v : (fallback !== undefined ? fallback : key);
}
function sportLabel(k) { return DD_LANG === "it" ? (typeof SPORT_LABELS !== "undefined" ? SPORT_LABELS[k] : k) : DD_X("sport", k, typeof SPORT_LABELS !== "undefined" ? SPORT_LABELS[k] : k); }
function placeLabel(n) { return DD_X("place", n, n); }

// Traduce la parte statica della pagina (gli originali italiani si conservano per poter tornare indietro).
var DD_SKIP = { metroLabel: 1, trips: 1, results: 1, sheet: 1, sources: 1, best: 1, avoidInfo: 1, banner: 1, tip: 1, map: 1, timeBox: 1, adOut: 1, adRead: 1, routeInfo: 1 };
function ddTranslateDom() {
  var d = DD_LANG === "it" ? null : DD_DICT[DD_LANG];
  function inline(c) { return c.tagName === "B" || c.tagName === "I" || c.tagName === "BR" || (c.tagName === "SPAN" && c.classList.contains("cur")); }
  function tr(k) { return d && d[k] !== undefined ? d[k] : (d && DD_DICT.en[k] !== undefined ? DD_DICT.en[k] : k); }
  function put(orig, set) { var k = orig.trim(), v = tr(k); set(orig.replace(k, function () { return v; })); }
  function walk(el) {
    if ((el.id && DD_SKIP[el.id]) || el.hasAttribute("data-noi18n")) return;
    var tg = el.tagName.toUpperCase(); if (tg === "SCRIPT" || tg === "STYLE" || tg === "SVG" || tg === "CANVAS") return;
    ["aria-label", "title", "placeholder"].forEach(function (a) {
      var v = el.getAttribute(a); if (!v) return;
      el.__it = el.__it || {}; if (!(a in el.__it)) el.__it[a] = v;
      var k = "@" + a + ":" + el.__it[a], t = tr(k);
      el.setAttribute(a, t !== k ? t.slice(a.length + 2) : el.__it[a]);
    });
    var kids = Array.prototype.slice.call(el.children);
    var texty = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
    if (texty && kids.every(inline)) {
      if (el.__itHtml === undefined) el.__itHtml = el.innerHTML.replace(/(<span class="cur">)[^<]*(<\/span>)/g, "$1€$2");
      put(el.__itHtml, function (v) { if (el.innerHTML !== v) el.innerHTML = v; }); return;
    }
    Array.prototype.forEach.call(el.childNodes, function (n) {
      if (n.nodeType === 3 && n.textContent.trim()) {
        if (n.__it === undefined) n.__it = n.textContent;
        put(n.__it, function (v) { n.textContent = v; });
      }
    });
    kids.forEach(walk);
  }
  ["header", "main", "nav"].forEach(function (s) { walk(document.querySelector(s)); });
  document.querySelectorAll(".cur").forEach(function (e) { e.textContent = (typeof DD_CURRENCY !== "undefined" ? DD_CURRENCY : window.DD_CURRENCY) || "€"; });
  document.documentElement.lang = DD_LANG;
}
if (typeof module !== "undefined") module.exports = { DD_DICT: DD_DICT };
'''
(ROOT / "src" / "i18n.js").write_text(js, encoding="utf-8")
print("scritto src/i18n.js:", {k: len(v) for k, v in dic.items()})
