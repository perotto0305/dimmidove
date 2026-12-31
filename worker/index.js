// Contatore anonimo di dimmidove.app: quante volte succede un passo, per giorno e per annuncio. Nessun dato sulle persone:
// non si leggono né si salvano indirizzo IP, cookie, dispositivo, luoghi o budget. C'è solo un numero che sale.
// POST /conta      l'app manda {"e": passo, "s": provenienza, "v": versione dell'app}
// /conteggi        la pagina con i numeri (worker/pagina.js), protetta dalla parola segreta CHIAVE (pannello Cloudflare > Settings > Variables and Secrets)
import { DurableObject } from "cloudflare:workers";
import { numbers } from "./pagina.js";

const PATH = ["citta", "casa", "budget", "mezzi", "luoghi", "cuori", "fine"]; // "chi" (fino alla v80) si accetta ancora: arriva dai telefoni non aggiornati
const CITIES = ["milano", "barcellona", "newyork", "parigi", "londra", "amsterdam", "berlino"]; // le chiavi di CITIES dell'app
const STEPS = new Set(["visita", "tocco", "iniziato", "finito", "condiviso", "due", "tocca-due", "utile-si", "utile-no", "ritorno", "invito", "guida-vista", "guida-si", "guida-no", "guida-fine", "casa-si", "casa-no", "resta-10", "resta-30", "resta-60",
  "v-map", "v-zones", "v-profile", "v-src", "v-priv", "v-ad", "v-zona", "v-giornata", "t-inizio"].concat(PATH.concat("chi").flatMap((k) => ["p-" + k, "t-" + k, "s-" + k]), CITIES.flatMap((k) => ["c-" + k, "f-" + k])));
const SRC = /^[a-z0-9_-]{1,30}(\/[a-z0-9_-]{1,30}){0,2}$/;
const MAX_SRC = 80; // provenienze (per versione) diverse in un giorno: oltre finiscono in "altro", così nessuno può riempire il contatore di nomi inventati

// c = primo contatore (fino alla v78, senza versione), c2 = contatore di oggi. I numeri vecchi restano dove sono
export class Conti extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS c (d TEXT, s TEXT, e TEXT, n INTEGER, PRIMARY KEY (d, s, e))");
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS c2 (d TEXT, v INTEGER, s TEXT, e TEXT, n INTEGER, PRIMARY KEY (d, v, s, e))");
  }
  add(d, v, s, e) {
    const q = this.ctx.storage.sql;
    if (!q.exec("SELECT 1 FROM c2 WHERE d = ? AND v = ? AND s = ? LIMIT 1", d, v, s).toArray().length && q.exec("SELECT COUNT(*) k FROM (SELECT DISTINCT v, s FROM c2 WHERE d = ?)", d).one().k >= MAX_SRC) { s = "altro"; v = 0; }
    q.exec("INSERT INTO c2 VALUES (?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", d, v, s, e);
  }
  all() { const q = this.ctx.storage.sql; return q.exec("SELECT d, 0 v, s, e, n FROM c").toArray().concat(q.exec("SELECT d, v, s, e, n FROM c2").toArray()); }
}

const box = (env) => env.CONTI.get(env.CONTI.idFromName("conti"));
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
const same = async (a, b) => {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = [await h(a), await h(b)]; let k = 0; for (let i = 0; i < x.length; i++) k |= x[i] ^ y[i]; return k === 0;
};

function page(body, status, code) {
  const nonce = crypto.randomUUID();
  return new Response(`<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Conteggi · Dimmi Dove</title><style>
body{margin:0;padding:24px 16px 48px;background:#f8f0e2;color:#2c2218;font:16px/1.45 system-ui,sans-serif}main{max-width:760px;margin:auto}h1{font-size:28px;margin:0 0 6px}h2{font-size:19px;margin:30px 0 10px}p{color:#5d5142;margin:0 0 14px}
input,button{font:inherit;height:50px;border-radius:16px;box-sizing:border-box;width:100%;max-width:340px;display:block}input{border:1px solid #cdb998;background:#fffaf1;padding:0 14px;margin:6px 0 12px}button{border:0;background:#7d3321;color:#fbf0de;font-weight:700}</style><main>${body}</main>${code ? `<script nonce="${nonce}">${code}</script>` : ""}</html>`,
    { status: status || 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "same-origin", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-" + nonce + "'; form-action 'self'" } });
}
const FORM = (m) => `<h1>Conteggi</h1><p>${m}</p><form method="post"><label>Parola segreta<input type="password" name="k" autocomplete="current-password" required></label><button>Vedi i numeri</button></form>`;

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/conta") {
      if (req.method !== "POST" || req.headers.get("origin") !== u.origin) return new Response(null, { status: 403 });
      const t = await req.text(); let b = null;
      try { b = t.length < 200 && JSON.parse(t); } catch (e) { /* messaggio rovinato */ }
      if (!b || !STEPS.has(b.e) || typeof b.s !== "string" || !SRC.test(b.s)) return new Response(null, { status: 400 });
      await box(env).add(today(), Number.isInteger(b.v) && b.v > 0 && b.v < 10000 ? b.v : 0, b.s, b.e); // senza versione = app non ancora aggiornata
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/conteggi") {
      if (!env.CHIAVE) return page("<h1>Conteggi</h1><p>Manca la parola segreta. Nel pannello Cloudflare apri il Worker dimmidove, poi Settings, Variables and Secrets, e aggiungi un Secret di nome CHIAVE.</p>", 503);
      if (req.method !== "POST") return page(FORM("Scrivi la parola segreta che hai scelto su Cloudflare."));
      const k = (await req.formData().catch(() => new FormData())).get("k");
      if (!(await same(String(k || ""), env.CHIAVE))) return page(FORM("Parola sbagliata, riprova."), 401);
      const n = numbers(await box(env).all(), today());
      return page(n.body, 200, n.code);
    }
    return new Response("Pagina non trovata", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};
