var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
import { DurableObject } from "cloudflare:workers";
var STEPS = [["visita", "Aperture"], ["iniziato", "Iniziato"], ["finito", "Finito"], ["condiviso", "Condiviso"], ["due", "In due"]];
var SRC = /^[a-z0-9_-]{1,30}(\/[a-z0-9_-]{1,30}){0,2}$/;
var MAX_SRC = 80;
var Conti = class extends DurableObject {
  static {
    __name(this, "Conti");
  }
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS c (d TEXT, s TEXT, e TEXT, n INTEGER, PRIMARY KEY (d, s, e))");
  }
  add(d, s, e) {
    const q = this.ctx.storage.sql;
    if (!q.exec("SELECT 1 FROM c WHERE d = ? AND s = ? LIMIT 1", d, s).toArray().length && q.exec("SELECT COUNT(DISTINCT s) k FROM c WHERE d = ?", d).one().k >= MAX_SRC) s = "altro";
    q.exec("INSERT INTO c VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1", d, s, e);
  }
  all() {
    return this.ctx.storage.sql.exec("SELECT d, s, e, n FROM c ORDER BY d DESC").toArray();
  }
};
var box = /* @__PURE__ */ __name((env) => env.CONTI.get(env.CONTI.idFromName("conti")), "box");
var today = /* @__PURE__ */ __name(() => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(/* @__PURE__ */ new Date()), "today");
var same = /* @__PURE__ */ __name(async (a, b) => {
  const h = /* @__PURE__ */ __name(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), "h");
  const [x, y] = [await h(a), await h(b)];
  let k = 0;
  for (let i = 0; i < x.length; i++) k |= x[i] ^ y[i];
  return k === 0;
}, "same");
function table(rows, key, head) {
  const g = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const k = r[key];
    if (!g.has(k)) g.set(k, {});
    const o = g.get(k);
    o[r.e] = (o[r.e] || 0) + r.n;
  }
  const pct = /* @__PURE__ */ __name((a, b) => b ? Math.round(a / b * 100) + "%" : "\u2013", "pct");
  const list = [...g];
  if (key === "s") list.sort((a, b) => (b[1].visita || 0) - (a[1].visita || 0));
  return `<div class="t"><table><thead><tr><th>${head}</th>${STEPS.map((s) => `<th>${s[1]}</th>`).join("")}<th>Finito su aperture</th></tr></thead><tbody>` + list.map(([k, o]) => `<tr><td>${k}</td>${STEPS.map((s) => `<td>${o[s[0]] || 0}</td>`).join("")}<td><b>${pct(o.finito || 0, o.visita || 0)}</b></td></tr>`).join("") + "</tbody></table></div>";
}
__name(table, "table");
function page(body, status) {
  return new Response(
    `<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Conteggi \xB7 Dimmi Dove</title><style>
body{margin:0;padding:24px 16px 48px;background:#f8f0e2;color:#2c2218;font:16px/1.45 system-ui,sans-serif}main{max-width:820px;margin:auto}h1{font-size:28px;margin:0 0 6px}h2{font-size:19px;margin:30px 0 10px}p{color:#5d5142;margin:0 0 14px}
.t{overflow-x:auto;background:#fffaf1;border-radius:18px;padding:6px 14px}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:10px 8px;white-space:nowrap}th:first-child,td:first-child{text-align:left}th{font-size:13px;color:#6e6150}tbody tr{border-top:1px solid #e8d9c0}
input,button{font:inherit;height:50px;border-radius:16px;box-sizing:border-box;width:100%;max-width:340px;display:block}input{border:1px solid #cdb998;background:#fffaf1;padding:0 14px;margin:6px 0 12px}button{border:0;background:#7d3321;color:#fbf0de;font-weight:700}</style><main>${body}</main></html>`,
    { status: status || 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY", "referrer-policy": "same-origin", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'" } }
  );
}
__name(page, "page");
var FORM = /* @__PURE__ */ __name((m) => `<h1>Conteggi</h1><p>${m}</p><form method="post"><label>Parola segreta<input type="password" name="k" autocomplete="current-password" required></label><button>Vedi i numeri</button></form>`, "FORM");
var worker_default = {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/conta") {
      if (req.method !== "POST" || req.headers.get("origin") !== u.origin) return new Response(null, { status: 403 });
      const t = await req.text();
      let b = null;
      try {
        b = t.length < 200 && JSON.parse(t);
      } catch (e) {
      }
      if (!b || !STEPS.some((s) => s[0] === b.e) || typeof b.s !== "string" || !SRC.test(b.s)) return new Response(null, { status: 400 });
      await box(env).add(today(), b.s, b.e);
      return new Response(null, { status: 204 });
    }
    if (u.pathname === "/conteggi") {
      if (!env.CHIAVE) return page("<h1>Conteggi</h1><p>Manca la parola segreta. Nel pannello Cloudflare apri il Worker dimmidove, poi Settings, Variables and Secrets, e aggiungi un Secret di nome CHIAVE.</p>", 503);
      if (req.method !== "POST") return page(FORM("Scrivi la parola segreta che hai scelto su Cloudflare."));
      const k = (await req.formData().catch(() => new FormData())).get("k");
      if (!await same(String(k || ""), env.CHIAVE)) return page(FORM("Parola sbagliata, riprova."), 401);
      const r = await box(env).all();
      return page(`<h1>Conteggi</h1><p>Ogni riga conta aperture dell'app, non persone: chi la riapre conta di nuovo.</p>` + (r.length ? "<h2>Per provenienza</h2>" + table(r, "s", "Provenienza") + "<h2>Per giorno</h2>" + table(r, "d", "Giorno") : "<p>Ancora nessun numero.</p>"));
    }
    return new Response("Pagina non trovata", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
};

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-AC0xyr/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../tmp/wr/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-AC0xyr/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Conti,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
