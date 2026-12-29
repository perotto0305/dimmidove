// Contatore anonimo di dimmidove.app: quante volte succede un passo, per giorno e per annuncio. Nessun dato sulle persone:
// non si leggono né si salvano indirizzo IP, cookie, dispositivo, luoghi o budget. C'è solo un numero che sale.
// POST /conta      l'app manda {"e": passo, "s": provenienza}
// /conteggi        la pagina con i numeri, protetta dalla parola segreta CHIAVE (pannello Cloudflare > Settings > Variables and Secrets)
import { DurableObject } from "cloudflare:workers";

const STEPS = [["visita", "Aperture"], ["tocco", "Primo tocco"], ["iniziato", "Iniziato"], ["finito", "Finito"], ["condiviso", "Condiviso"], ["due", "In due"], ["utile-si", "Utile: sì"], ["utile-no", "Utile: no"]];
const SRC = /^[a-z0-9_-]{1,30}(\/[a-z0-9_-]{1,30}){0,2}$/;
const MAX_SRC = 80; // provenienze diverse in un giorno: oltre finiscono in "altro", così nessuno può riempire il contatore di nomi inventati

export class Conti extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS c (d TEXT, s TEXT, e TEXT, n INTEGER, PRIMARY KEY (d, s, e))");
  }
  add(d, s, e) {
    const q = this.ctx.storage.sql;
    if (!q.exec("SELECT 1 FROM c WHERE d = ? AND s = ? LIMIT 1", d, s).toArray().length && q.exec("SELECT COUNT(DISTINCT s) k FROM c WHERE d = ?", d).one().k >= MAX_SRC) s = "altro";
    q.exec("INSERT INTO c VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", d, s, e);
  }
  all() { return this.ctx.storage.sql.exec("SELECT d, s, e, n FROM c ORDER BY d DESC").toArray(); }
}

const box = (env) => env.CONTI.get(env.CONTI.idFromName("conti"));
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
const same = async (a, b) => {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = [await h(a), await h(b)]; let k = 0; for (let i = 0; i < x.length; i++) k |= x[i] ^ y[i]; return k === 0;
};

function table(rows, key, head) {
  const g = new Map();
  for (const r of rows) { const k = r[key]; if (!g.has(k)) g.set(k, {}); const o = g.get(k); o[r.e] = (o[r.e] || 0) + r.n; }
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "–");
  const list = [...g]; if (key === "s") list.sort((a, b) => (b[1].visita || 0) - (a[1].visita || 0));
  return `<div class="t"><table><thead><tr><th>${head}</th>${STEPS.map((s) => `<th>${s[1]}</th>`).join("")}<th>Finito su aperture</th></tr></thead><tbody>` +
    list.map(([k, o]) => `<tr><td>${k}</td>${STEPS.map((s) => `<td>${o[s[0]] || 0}</td>`).join("")}<td><b>${pct(o.finito || 0, o.visita || 0)}</b></td></tr>`).join("") + "</tbody></table></div>";
}
function page(body, status) {
  return new Response(`<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Conteggi · Dimmi Dove</title><style>
body{margin:0;padding:24px 16px 48px;background:#f8f0e2;color:#2c2218;font:16px/1.45 system-ui,sans-serif}main{max-width:820px;margin:auto}h1{font-size:28px;margin:0 0 6px}h2{font-size:19px;margin:30px 0 10px}p{color:#5d5142;margin:0 0 14px}
.t{overflow-x:auto;background:#fffaf1;border-radius:18px;padding:6px 14px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px 8px;white-space:nowrap}th:first-child,td:first-child{text-align:left}th{font-size:13px;color:#6e6150}tbody tr{border-top:1px solid #e8d9c0}
input,button{font:inherit;height:50px;border-radius:16px;box-sizing:border-box;width:100%;max-width:340px;display:block}input{border:1px solid #cdb998;background:#fffaf1;padding:0 14px;margin:6px 0 12px}button{border:0;background:#7d3321;color:#fbf0de;font-weight:700}</style><main>${body}</main></html>`,
    { status: status || 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "same-origin", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" } });
}
const FORM = (m) => `<h1>Conteggi</h1><p>${m}</p><form method="post"><label>Parola segreta<input type="password" name="k" autocomplete="current-password" required></label><button>Vedi i numeri</button></form>`;

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/conta") {
      if (req.method !== "POST" || req.headers.get("origin") !== u.origin) return new Response(null, { status: 403 });
      const t = await req.text(); let b = null;
      try { b = t.length < 200 && JSON.parse(t); } catch (e) { /* messaggio rovinato */ }
      if (!b || !STEPS.some((s) => s[0] === b.e) || typeof b.s !== "string" || !SRC.test(b.s)) return new Response(null, { status: 400 });
      await box(env).add(today(), b.s, b.e);
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/conteggi") {
      if (!env.CHIAVE) return page("<h1>Conteggi</h1><p>Manca la parola segreta. Nel pannello Cloudflare apri il Worker dimmidove, poi Settings, Variables and Secrets, e aggiungi un Secret di nome CHIAVE.</p>", 503);
      if (req.method !== "POST") return page(FORM("Scrivi la parola segreta che hai scelto su Cloudflare."));
      const k = (await req.formData().catch(() => new FormData())).get("k");
      if (!(await same(String(k || ""), env.CHIAVE))) return page(FORM("Parola sbagliata, riprova."), 401);
      const r = await box(env).all();
      return page(`<h1>Conteggi</h1><p>Ogni riga conta aperture dell'app, non persone: chi la riapre conta di nuovo.</p>` +
        (r.length ? "<h2>Per provenienza</h2>" + table(r, "s", "Provenienza") + "<h2>Per giorno</h2>" + table(r, "d", "Giorno") : "<p>Ancora nessun numero.</p>"));
    }
    return new Response("Pagina non trovata", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
