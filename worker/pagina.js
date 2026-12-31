// La pagina dei conteggi: riceve le righe {d: giorno, v: versione, s: provenienza, e: passo, n: quante} e disegna tutto nel browser, così i filtri non richiedono di nuovo la parola segreta.
// v = 0: numeri raccolti prima della v79 (o da un'app non aggiornata), senza il dettaglio delle schermate.

import DRAW from "./disegna.txt";

const CSS = `<style>
.f{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0}.f label{font-size:13px;color:#6e6150;font-weight:600}.f select{font:inherit;width:100%;height:46px;margin-top:4px;border:1px solid #cdb998;border-radius:14px;background:#fffaf1;color:#2c2218;padding:0 10px}
section{background:#fffaf1;border-radius:20px;padding:18px 16px;margin:0 0 14px}h2{font-size:20px;margin:0 0 4px;line-height:1.25}section>p{font-size:14.5px;margin:0 0 14px}
.big{font-size:19px;line-height:1.4;color:#2c2218!important;margin:0!important}.big+.big{margin-top:10px!important}
.r{display:grid;grid-template-columns:1fr auto;column-gap:10px;padding:11px 0;border-top:1px solid #eadfc9}.r:first-of-type{border-top:0}.r b{font-size:16px}.r .n{font-variant-numeric:tabular-nums;font-weight:700}.r .n i{font-style:normal;font-weight:400;color:#6e6150;font-size:14px;margin-left:6px}
.bar{grid-column:1/-1;height:12px;background:#efe3cd;border-radius:0 4px 4px 0;margin:6px 0 0;overflow:hidden}.bar i{display:block;height:100%;background:#7d3321;border-radius:0 4px 4px 0}
.r small{grid-column:1/-1;font-size:14px;color:#5d5142;margin-top:6px}.r small strong{color:#2c2218}.w{display:table;background:#2c2218;color:#fbf0de;border-radius:99px;font-size:12.5px;font-weight:700;padding:2px 10px;margin-top:4px;white-space:nowrap}
.t{overflow-x:auto;margin:0 -4px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:15px}th,td{text-align:right;padding:9px 6px;vertical-align:top}th:first-child,td:first-child{text-align:left;overflow-wrap:anywhere}th{font-size:13px;color:#6e6150}tbody tr{border-top:1px solid #eadfc9}td i{font-style:normal;color:#6e6150;font-size:13px;display:block}
</style>`;

export function numbers(rows, today) {
  if (!rows.length) return { body: "<h1>Conteggi</h1><p>Ancora nessun numero.</p>", code: "" };
  const data = JSON.stringify(rows).replace(/</g, "\\u003c");
  return {
    body: CSS + `<h1>Conteggi</h1><p>Contiamo le aperture dell'app, non le persone: chi la riapre conta di nuovo.</p><div class="f"><label>Provenienza<select id="fs"></select></label><label>Periodo<select id="fp"><option value="0">Sempre</option><option value="1">Oggi</option><option value="7">Ultimi 7 giorni</option><option value="30">Ultimi 30 giorni</option></select></label></div><div id="out"></div>`,
    code: `${DRAW}
draw(${data},${JSON.stringify(today)});`
  };
}
