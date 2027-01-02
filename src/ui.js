{
  const M = window.OptimalModel;
  const $ = (id) => document.getElementById(id);
  // città scelta (Milano / Barcellona): ognuna ha i suoi dati e il suo salvataggio
  const CITY_KEY = "dimmidove-city";
  let cityKey = (() => { try { return localStorage.getItem(CITY_KEY); } catch (e) { return null; } })();
  if (!CITIES[cityKey]) cityKey = "milano";
  let C = CITIES[cityKey];
  const storeKey = (k = cityKey) => k === "milano" ? "optimal-milano-v1" : "dimmidove-" + k + "-v1";
  const FIELDS = ["sqm", "budget", "vot", "m_metro", "m_bus", "m_walk", "m_bike", "m_car", "p_green", "p_night", "p_quiet", "p_safe", "safe_excl",
                  "k_ticket", "k_pass", "k_tkmh", "k_condo", "k_car", "k_park", "show_metro", "show_sport"];
  const TOP = 3; // quante zone (o aree) si consigliano: mappa, elenco, compromessi
  let placeNames = [], comuneNames = [];
  const EXAMPLE_TRIPS = []; // si parte senza luoghi: li aggiunge chi usa l'app
  const state = { avoid: [], trips: JSON.parse(JSON.stringify(EXAMPLE_TRIPS)), picking: -1, result: null, view: "v-profile", selected: null, route: null };
  const defaultsHTML = {};

  // ---------- salvataggio (nel browser di chi usa l'app)
  const isCheck = (el) => el.type === "checkbox";
  function snapshot() {
    const f = {};
    FIELDS.forEach((id) => { const el = $(id); f[id] = isCheck(el) ? el.checked : el.value; });
    return { fresh: fresh, step5: wizStep, blank: Object.assign({}, blank), fields: f, trips: keptTrips(), view: state.view, city: cityKey, avoid: state.avoid, duo: state.duo || null };
  }
  function applySnapshot(s) {
    if (!s || !s.fields) return;
    FIELDS.forEach((id) => { const el = $(id); if (id in s.fields) { if (isCheck(el)) el.checked = !!s.fields[id]; else if (s.fields[id] !== "" || !["sqm", "budget"].includes(id)) el.value = s.fields[id]; } }); // spazio e budget vuoti: restano i valori di partenza
    if (Array.isArray(s.trips)) state.trips = s.trips.filter((t) => t && (typeof t.place === "string" ? C.places[t.place] : t.place && (t.place.sport ? SPORT_LABELS[t.place.sport] : isFinite(t.place.lat))));
    if (["v-profile", "v-map", "v-zones"].includes(s.view)) state.view = s.view; else if (s.view) state.view = "v-zones";
    if (Array.isArray(s.avoid)) state.avoid = s.avoid.slice();
    if (s.duo && typeof s.duo.n === "string") state.duo = s.duo;
    // vecchi salvataggi con un numero libero: scegli il livello più vicino
    const vo = [...$("vot").options].map((o) => +o.value);
    if ("vot" in s.fields && !vo.includes(+s.fields.vot)) $("vot").value = String(vo.reduce((a, b) => Math.abs(b - s.fields.vot) < Math.abs(a - s.fields.vot) ? b : a));
    if ("m_transit" in s.fields && !("m_metro" in s.fields)) { $("m_metro").checked = $("m_bus").checked = !!s.fields.m_transit; }
  }
  function save() {
    try { localStorage.setItem(storeKey(), JSON.stringify(snapshot())); } catch (e) { /* storage non disponibile */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(storeKey()) || "null"); } catch (e) { return null; }
  }

  // ---------- navigazione a schede
  const ADS = false; // "Valuta un annuncio": tolto per ora (Andrea, 29/12/2026). Con true tornano la pagina e il pulsante nella scheda Zone
  $("v-ad").hidden = !ADS;
  const SUB_VIEWS = (ADS ? ["v-ad"] : []).concat("v-src", "v-priv"); // pagine aperte dalla scheda Zone, con "Indietro"
  let counting = false; // le schede si contano solo da quando l'app è pronta, non mentre si prepara
  function show(view) {
    if (document.body.classList.contains("wiz") && view !== "v-profile") return;
    if (SUB_VIEWS.includes(view) && matchMedia("(min-width:1100px)").matches) { if (counting) CONTA("v-" + view.slice(2)); closeZone(); $(view).scrollIntoView({ behavior: "smooth", block: "center" }); return; } // sul computer sono già nella pagina
    closeZone(); closePsheet();
    state.view = view;
    document.body.dataset.view = view;
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === view));
    document.querySelectorAll("nav.tabs button").forEach((b) => b.classList.toggle("on", b.dataset.v === (SUB_VIEWS.includes(view) ? "v-zones" : view)));
    setHeader();
    if (counting && !document.body.classList.contains("wiz") && state.picking < 0) CONTA("v-" + view.slice(2)); // la mappa aperta solo per piazzare un luogo non conta
    if (view === "v-map") { setHdr(); drawMap(); mapTourSoon(); }
    save();
  }
  document.querySelectorAll("nav.tabs button").forEach((b) => b.addEventListener("click", () => { show(b.dataset.v); window.scrollTo(0, 0); }));
  $("hBack").onclick = () => { show("v-zones"); window.scrollTo(0, 0); };
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("[data-go]"); if (!t) return; show(t.dataset.go); if (SUB_VIEWS.includes(state.view)) window.scrollTo(0, 0); });

  // nome mostrato di un luogo: quello scritto, altrimenti il luogo scelto
  // testi della città nella lingua scelta (it = campi base, altrimenti C.loc[lingua])
  const cloc = () => (DD_LANG !== "it" && C.loc && (C.loc[DD_LANG] || C.loc.en)) || null;
  const cname = () => (cloc() ? cloc().name : C.name);
  const exclText = (e) => L(e);
  const NOTE_KEYS = ["Malpensa Express (~52 min, ~13 €; stima)", "bus da Centrale (~55 min, ~10 €; stima)", "AirTrain JFK (~15 min, ~$8,75; stima)", "bus Q70 LaGuardia Link (~20 min, gratis; stima)", "NJ Transit + AirTrain Newark (~35 min, ~$16; stima)", "RER B Charles de Gaulle (~35 min, ~14 €; stima)", "metro 14 Orly (~25 min, ~14 €; stima)", "treno Southern da Victoria (~33 min, ~£10,70; stima)", "treno Southern da Clapham Junction (~26 min, ~£9; stima)", "treno Thameslink da London Bridge (~30 min, ~£10,70; stima)", "treno Thameslink da Farringdon (~40 min, ~£10,70; stima)", "treno Thameslink da St Pancras (~44 min, ~£10,70; stima)", "treno e navetta DART da St Pancras (~35 min, ~£17,20; stima)", "treno e navetta DART da West Hampstead (~35 min, ~£14,80; stima)", "Stansted Express da Liverpool Street (~48 min, ~£21; stima)", "Stansted Express da Tottenham Hale (~36 min, ~£19; stima)", "treno NS per Schiphol (~11 min, ~5 €; stima)", "treno NS per Utrecht (~27 min, ~10 €; stima)", "treno NS per Haarlem (~14 min, ~6 €; stima)", "treno NS per Almere (~22 min, ~7 €; stima)"];
  const metroKey = () => (cityKey === "newyork" ? "subway" : C.tramNet ? "mtram" : "metro");
  // dove la rete a orari comprende i tram (Amsterdam) i mezzi sono "Tram e metro" e "Bus"
  const modeName = (n) => L(C.tramNet ? ({ Metro: "Tram e metro", "Bus/tram": "Bus" })[n] || n : n);
  // mezzo di trasporto: testo completo (tabella) e forma breve ("a piedi", "in metro")
  function modeText(m) {
    if (C.tramNet) m = m.replace(/^bus\/tram/, "bus");
    if (DD_LANG === "it") return C.tramNet ? m.replace(/^metro \(/, "tram/metro (") : m;
    let o = m.replace(/^(piedi|bici|auto)/, (x) => DD_X("mode", x)).replace(/^metro \(/, DD_X("mode", metroKey()) + " (");
    NOTE_KEYS.forEach((k) => { if (o.includes(k)) o = o.replace(k, DD_X("note", k, k)); });
    return o;
  }
  // nomi generati dai dati OSM (circoli senza nome)
  function facText(f) {
    f = String(f);
    if (DD_LANG === "it") return f;
    const x = (k) => DD_X("facility", k);
    return f.replace(/Piste di padel \((\d+) campi\)/, (m, n) => x("Piste di padel") + " (" + n + ")").replace(/Pista di padel/, x("Pista di padel")).replace(/Piste di padel/, x("Piste di padel"))
      .replace(/posizione da OpenStreetMap/, x("posizione da OpenStreetMap")).replace(/Impianto NYC Parks/, x("Impianto NYC Parks"));
  }
  function modeShort(m) {
    const k = m.split(" (")[0].replace(/^bus\/tram/, C.tramNet ? "bus" : "bus/tram");
    if (DD_LANG !== "it") return DD_X("short", k === "metro" ? metroKey() : k, k);
    return k.replace(/^(piedi)/, "a piedi").replace(/^metro/, C.tramNet ? "tram/metro" : "metro").replace(/^(bici|auto|metro|tram\/metro|bus\/tram|bus)/, "in $1");
  }
  // ---------- frequenza delle linee: minuti tra una corsa e l'altra nell'ora di punta -> Alta (fino a 8), Media (fino a 15), Bassa
  const lineFreq = (ln) => { const o = C.params.orari, h = o && o.t.rail[ln]; return h ? { h: Math.abs(h), est: h < 0 } : null; };
  const freqLvl = (f) => (f.h <= 8 ? 3 : f.h <= 15 ? 2 : 1);
  const freqWord = (f) => L(["", "frequenza bassa", "frequenza media", "frequenza alta"][freqLvl(f)]) + (f.est ? " (" + L("stima") + ")" : "");
  const freqHTML = (f) => (f ? `<span class="fq fq${freqLvl(f)}"><i></i><i></i><i></i></span>${esc(freqWord(f))}` : "");
  // frequenza di un tragitto: con più linee conta la più rara, che decide quanto si aspetta
  function tripFreq(t) {
    if (isHub(t)) return null;
    if (t.line) return { h: t.line.h, est: false };
    const mp = t.route && metroPath(t.route.fi, t.route.ti), fs = (mp || []).filter((s) => s.st.length > 1).map((s) => lineFreq(s.ln));
    return fs.length && fs.every(Boolean) ? fs.reduce((a, b) => (b.h > a.h ? b : a)) : null;
  }
  // "Bus 90", "Tram 3", "Treno", con la metro o con i cambi: solo dagli orari veri
  function lineText(t) {
    const l = t.line; if (!l) return "";
    return L(["Bus", "Tram", "Treno", "Metro", "Traghetto"][l.k]) + (l.n ? " " + l.n : "") + (/^bus \+ metro/.test(t.mode) ? " + " + (cityKey === "newyork" ? "subway" : L(C.tramNet ? "tram/metro" : "metro")) : l.ch ? " + " + L(l.ch > 1 ? "{n} cambi" : "1 cambio", undefined, { n: l.ch }) : "");
  }
  const isHub = (t) => !!(C.places[t.place] && C.places[t.place].hub); // aeroporti: conta il mezzo che esce dalla città
  // il collegamento verso l'aeroporto: "treno Southern da Victoria"; corto (senza stazione) dove la stazione è già scritta
  const hubText = (h, short) => { const n = DD_X("note", h.note, h.note).split(" (")[0]; return short ? n.split(/ (?:da|from|depuis|desde) /)[0] : n; };
  const tripMode = (t) => (isHub(t) || !t.line ? modeShort(t.mode) : lineText(t));
  const labelOf = (t) => t.label || (typeof t.place === "string" ? placeLabel(t.place) : t.place.sport ? sportLabel(t.place.sport) : placeLabel(t.place.name || "Luogo"));
  // ---------- luoghi
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // quante volte: giorni a settimana (1-7) o, più di rado, 1-2 volte al mese
  const freqText = (n) => n >= 30 ? L("tutti i giorni") : n === 1 ? L("1 volta al mese") : n === 4 ? L("1 volta a settimana") : n >= 8 && n % 4 === 0 ? L("{n} volte a settimana", undefined, { n: n / 4 }) : L("{n} volte al mese", undefined, { n: n });
  const daysOf = (n) => n >= 30 ? 7 : Math.min(7, Math.round(n / 4));
  const PLACE_KINDS = ["work", "uni", "sport", "friends", "air"], PER = { work: 20, uni: 12, sport: 8, friends: 4, air: 1, other: 4 };
  const isAir = (n) => typeof n === "string" && /^Aeroporto /.test(n);
  const kindName = (k) => ({ work: L("Lavoro", "Work"), uni: L("Università", "University"), sport: L("Sport", "Sport"), friends: L("Amici e famiglia", "Friends and family"), air: L("Aeroporto", "Airport"), other: L("Altro posto") })[k];
  // disegno del luogo: quello scelto toccando la cartolina, oppure (profili salvati prima) dedotto dal nome
  const kindOf = (t) => typeof t.place === "object" && t.place.sport ? "sport" : t.k === "family" ? "friends" : t.k && t.k !== "sport" ? t.k : isAir(t.place) ? "air" : DAY_WORK.test(t.label) ? "work" : DAY_STUDY.test(t.label) ? "uni" : DAY_FRIENDS.test(t.label) ? "friends" : /famigl|famil|genitor|parent|padres|nonn/i.test(t.label) ? "friends" : "other";
  const whereOf = (t) => typeof t.place === "string" ? placeLabel(t.place) : t.place.sport ? sportLabel(t.place.sport) : L("Punto sulla mappa");
  // griglia: una cartolina per tipo (il primo luogo di quel tipo la occupa), poi "Altro posto" per aggiungerne, infine gli altri luoghi
  function renderTrips() {
    if (document.body.classList.contains("wiz")) setTimeout(wizRender);
    const box = $("trips"), foc = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null;
    document.body.classList.toggle("picking", state.picking >= 0);
    $("banner").style.display = state.picking >= 0 ? "flex" : "none";
    const done = new Set(), tiles = [];
    const add = (k) => tiles.push(`<button type="button" class="pt" data-add="${k}">${CARD_ART.place(k)}<span><b>${esc(kindName(k))}</b><small>+ ${L("Aggiungi")}</small></span></button>`);
    const mine = (i) => { const t = state.trips[i]; done.add(i);
      tiles.push(`<button type="button" class="pt on" data-trip="${i}" aria-label="${esc([labelOf(t), whereOf(t), freqText(t.perMonth)].join(", "))}">${CARD_ART.place(kindOf(t), daysOf(t.perMonth))}<span><b>${esc(t.label || kindName(kindOf(t)))}</b><small>${unplaced(t) ? "+ " + L("Aggiungi") : esc(whereOf(t))}</small></span></button>`); };
    PLACE_KINDS.forEach((k) => { const i = state.trips.findIndex((t) => kindOf(t) === k); if (i >= 0) mine(i); else if (k !== "sport" || quickSport()) add(k); });
    add("other"); // sempre allo stesso posto, così si trova anche con tanti luoghi
    state.trips.forEach((t, i) => { if (!done.has(i)) mine(i); });
    box.innerHTML = `<p class="wq-t">${L("Tocca i posti dove vai spesso")}</p><div class="pgrid">${tiles.join("")}</div>`;
    if (foc) { const b = box.querySelector(foc.trip != null ? `[data-trip="${foc.trip}"]` : `[data-add="${foc.add}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  $("trips").addEventListener("click", (e) => {
    const b = e.target.closest(".pt"); if (!b) return;
    const k = b.dataset.add;
    if (!k) { openTrip(+b.dataset.trip); return; }
    state.trips.push({ k: k, label: k === "sport" || k === "other" ? "" : kindName(k), place: k === "sport" ? { sport: quickSport(), name: SPORT_LABELS[quickSport()] } : C.defaultPlace, perMonth: PER[k] });
    openTrip(state.trips.length - 1, true); renderTrips(); update();
  });
  // pannello di un luogo: nome, dove, quante volte
  let tedI = -1;
  // Finché non si tocca "Fatto" il luogo è in prova: draft = { t: luogo, was: com'era prima, null se è nuovo }.
  // Uscire in altro modo rimette tutto com'era: un luogo nuovo non si aggiunge, uno già presente non cambia.
  var draft = null;
  const unplaced = (t) => !!draft && draft.open && draft.t === t; // appena aggiunto, il posto non è ancora scelto: non conta
  function keptTrips() { return draft ? state.trips.map((t) => (t === draft.t ? draft.was : t)).filter(Boolean) : state.trips; }
  function settleDraft(keep) {
    if (!draft) return;
    if (!keep) state.trips = keptTrips();
    draft = null; renderTrips(); update();
  }
  // contorno del fuoco solo per chi naviga con la tastiera
  addEventListener("keydown", (e) => { if (e.key === "Tab") document.body.classList.add("kbd"); }, true);
  addEventListener("pointerdown", () => document.body.classList.remove("kbd"), true);
  function closeTrip(how) { // how: "ok" conferma, "pick" continua sulla mappa, altrimenti si annulla
    const ov = $("tedit"); if (!ov || !how && closePicker()) return;
    const k = draft && !draft.was && state.trips.includes(draft.t) ? draft.t.k : null; if (how !== "pick") settleDraft(how === "ok");
    ov.removeAttribute("id"); ov.classList.add("out"); ov.inert = true; setTimeout(() => ov.remove(), 230); const b = how !== "ok" && k ? $("trips").querySelector(`[data-add="${k}"]`) : $("trips").querySelector(`[data-trip="${tedI}"]`); tedI = -1;
    if (b) b.focus({ preventScroll: true });
  }
  function openTrip(i, isNew) {
    const t = state.trips[i]; closeTrip(); if (draft) { state.picking = -1; settleDraft(false); }
    i = state.trips.indexOf(t); if (i < 0) return;
    tedI = i; draft = { t: t, was: isNew ? null : JSON.parse(JSON.stringify(t)), open: !!isNew && typeof t.place === "string" }; // open: il posto è ancora da scegliere
    const ov = document.createElement("div"); ov.id = "tedit"; ov.className = "ted"; ov.setAttribute("data-noi18n", "");
    ov.innerHTML = `<div class="tp" role="dialog" aria-modal="true" tabindex="-1"></div>`;
    document.body.appendChild(ov); drawTrip(); ov.firstChild.focus({ preventScroll: true });
    ov.addEventListener("click", (e) => { if (e.target === ov) closeTrip(); });
  }
  function drawTrip() {
    const i = tedI, t = state.trips[i], ov = $("tedit"); if (!ov || !t) return;
    const pan = ov.firstChild, sport = typeof t.place === "object" && t.place.sport, custom = typeof t.place === "object" && !sport, dn = daysOf(t.perMonth), wk = t.perMonth >= 4;
    const open = draft && draft.open, pl = typeof t.place === "string" && C.places[t.place];
    pan.setAttribute("aria-label", labelOf(t));
    pan.style.cssText = CARD_ART.tone(kindOf(t));
    pan.innerHTML = `<div class="tpt ci"><div class="tpa"><button type="button" class="tpx" data-k="back" aria-label="${L("Indietro")}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>${draft && !draft.was ? "" : `<button type="button" data-k="del">${L("Rimuovi", "Remove")}</button>`}</div><div class="tpi">${CARD_ART.place(kindOf(t))}</div></div>` +
      `<div class="tpb"><label for="tpn">${L("Nome", "Name")}</label><input type="text" class="tpn" id="tpn" data-k="label" autocomplete="off" enterkeyhint="done" placeholder="${esc(sport ? sportLabel(sport) : L("Che posto è?"))}" value="${esc(t.label)}">` +
      `<label for="tpw">${L("Dove si trova?")}</label><div class="tpr"><button type="button" id="tpw" class="tpw${open ? " todo" : ""}" data-k="place" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span>${open ? esc(kindOf(t) === "work" && hasKind("job") ? L("Cerca azienda o zona") : kindOf(t) === "uni" && hasKind("uni") ? L("Cerca ateneo o zona") : kindOf(t) === "air" ? L("Scegli l'aeroporto") : L("Cerca un posto")) : esc(whereOf(t)) + (pl && pl.addr ? `<small>${esc(pl.addr)}</small>` : "")}</span></button>${custom ? `<button type="button" data-k="move">${L("Sposta", "Move")}</button>` : ""}</div>` +
      `<p class="tpq">${L("Quante volte a settimana?")}</p><div class="tpd" role="group">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" data-per="${n === 7 ? 30 : n * 4}" aria-pressed="${wk && n === dn}"${wk && n <= dn ? ' class="on"' : ""}>${n}</button>`).join("")}</div>` +
      `<div class="tpm">${[1, 2].map((n) => `<button type="button" data-per="${n}" aria-pressed="${t.perMonth === n}"${t.perMonth === n ? ' class="on"' : ""}>${freqText(n)}</button>`).join("")}</div>` +
      `</div><div class="tpf"><button type="button" class="ok" data-k="ok"${open ? " disabled" : ""}>${L("Fatto")}</button></div>`;
    pan.querySelector(".tpn").oninput = (e) => { t.label = e.target.value; renderTrips(); update(); };
    pan.querySelector(".tpn").onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
    pan.querySelector("#tpw").onclick = () => openPicker(pan, i);
    pan.querySelectorAll("[data-per]").forEach((b) => { b.onclick = () => {
      const y = pan.querySelector(".tpb").scrollTop; t.perMonth = +b.dataset.per; renderTrips(); update(); drawTrip(); pan.querySelector(".tpb").scrollTop = y; pan.querySelector(`[data-per="${b.dataset.per}"]`).focus({ preventScroll: true });
    }; });
    pan.querySelector('[data-k="ok"]').onclick = () => closeTrip("ok"); pan.querySelector('[data-k="back"]').onclick = () => closeTrip();
    const del = pan.querySelector('[data-k="del"]'); if (del) del.onclick = () => { closeTrip("ok"); state.trips.splice(i, 1); renderTrips(); update(); };
    const mv = pan.querySelector('[data-k="move"]'); if (mv) mv.onclick = () => { closeTrip("pick"); startPick(i); };
  }
  // scelta del posto: elenco con ricerca, in cima quello che serve a quel tipo di luogo (atenei, aziende, sport)
  const hasKind = (k) => placeNames.some((n) => C.places[n].kind === k);
  function closePicker() {
    const k = document.querySelector("#tedit .tpk"); if (!k) return false;
    k.remove(); const b = $("tpw"); if (b) b.focus({ preventScroll: true }); return true;
  }
  function openPicker(pan, i) {
    const t = state.trips[i], kind = kindOf(t), cur = typeof t.place === "string" ? t.place : t.place.sport ? "sport:" + t.place.sport : "";
    const of = (k) => placeNames.filter((n) => (C.places[n].kind || (isAir(n) ? "air" : "zone")) === k && !C.places[n].old).map((n) => ({ v: n, t: placeLabel(n), s: C.places[n].addr || "", m: !!C.places[n].more }));
    const byName = (a) => a.sort((x, y) => x.t.localeCompare(y.t, DD_LANG));
    const G = {
      uni: [L("Atenei"), byName(of("uni"))], air: [L("Aeroporti", "Airports"), byName(of("air"))], job: [L("Aziende"), byName(of("job"))], hosp: [L("Ospedali"), byName(of("hosp"))],
      zone: [hasKind("uni") ? L("Zone e stazioni") : L("Luoghi", "Places"), of("zone")],
      out: [L("Comuni fuori {c}", "Towns outside {c}", { c: cname() }), comuneNames.map((n) => ({ v: n, t: n, s: "" }))],
      sport: [L("Sport: il centro più comodo per ogni zona", "Sport: the most convenient centre for each zone"), Object.keys(SPORT_LABELS).filter((k) => C.sports.some((f) => f.c === k)).map((k) => ({ v: "sport:" + k, t: sportLabel(k), s: C.sports.filter((f) => f.c === k).length + " " + L("centri", "centres") }))]
    };
    // lavoro e università senza centri sportivi; aeroporto solo aeroporti
    const order = { work: ["job", "hosp", "zone", "uni", "out", "air"], uni: ["uni", "zone", "hosp", "out", "job"], sport: ["sport", "zone", "out", "uni", "job", "hosp"], air: ["air"] }[kind] || ["zone", "out", "uni", "job", "hosp", "air", "sport"];
    const box = document.createElement("div"); box.className = "tpk"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", L("Dove si trova?"));
    box.innerHTML = `<div class="tpkh"><button type="button" class="tpx" aria-label="${L("Indietro")}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><input type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="${L("Cerca un posto")}" placeholder="${esc(L("Cerca un posto"))}"></div><div class="tpkl"></div>`;
    const list = box.querySelector(".tpkl"), inp = box.querySelector("input"), norm = (v) => noAcc(v).replace(/['’.]/g, "");
    const map = `<button type="button" class="tpo tpo-m" data-v="__map"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span><b>${L("Punto sulla mappa", "Point on the map")}</b><small>${L("Se il posto non è in elenco")}</small></span></button>`;
    const draw = () => {
      const q = norm(inp.value.trim()), rows = order.map((k) => [G[k][0], G[k][1].filter((o) => q ? norm(o.t + " " + o.v + " " + o.s).includes(q) : !o.m)]).filter((g) => g[1].length);
      list.innerHTML = (kind === "air" || (q && rows.length) ? "" : map) + (rows.length ? rows.map((g) => `<p>${esc(g[0])}</p>` + g[1].map((o) => `<button type="button" class="tpo" data-v="${esc(o.v)}"${o.v === cur && !(draft && draft.open) ? ' aria-current="true"' : ""}><span><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ""}</span></button>`).join("")).join("") : `<p class="none">${L("Nessun posto trovato")}</p>`) + (q && rows.length ? map : "");
      list.scrollTop = 0;
    };
    inp.oninput = draw; inp.onkeydown = (e) => { if (e.key === "Enter") e.target.blur(); };
    box.querySelector(".tpx").onclick = closePicker;
    list.onclick = (e) => {
      const b = e.target.closest(".tpo"); if (!b) return;
      const v = b.dataset.v;
      if (v === "__map") { closePicker(); closeTrip("pick"); startPick(i); return; }
      t.place = v.startsWith("sport:") ? { sport: v.slice(6), name: SPORT_LABELS[v.slice(6)] } : v;
      if (draft) draft.open = false;
      renderTrips(); update(); drawTrip(); $("tpw").focus({ preventScroll: true });
    };
    pan.appendChild(box); draw();
    if (matchMedia("(hover:hover)").matches) inp.focus({ preventScroll: true });
  }
  function startPick(i) {
    // dal percorso guidato si passa alla mappa e poi si torna allo stesso passo
    if (document.body.classList.contains("wiz")) { wizPick = true; document.body.classList.remove("wiz"); }
    state.picking = i; state.route = null; state.selected = null; renderRouteInfo(); renderSheet();
    renderTrips();
    $("pickX").setAttribute("aria-label", L("Chiudi"));
    $("banner").firstElementChild.textContent = L("Tocca la mappa per posizionare {p}", "Tap the map to place {p}", { p: "“" + labelOf(state.trips[i]) + "”" });
    if (!matchMedia("(min-width:1100px)").matches) show("v-map");
    window.scrollTo(0, 0);
  }
  let wizPick = false;
  function endPick(done) { // done: il punto è stato toccato; con la X si torna a com'era
    const i = state.picking; state.picking = -1; settleDraft(done === true);
    if (wizPick) { wizPick = false; document.body.classList.add("wiz"); show("v-profile"); wizRender(); }
    renderTrips(); update();
    const el = document.body.classList.contains("wiz") && $("trips").querySelector(`[data-trip="${i}"]`); if (el) el.scrollIntoView({ block: "center" });
  }
  $("pickX").onclick = endPick;
  // tutto da capo nella città scelta: via risposte, luoghi, zone evitate e casa in due
  function wipe() {
    FIELDS.forEach((id) => { const el = $(id); if (isCheck(el)) el.checked = defaultsHTML[id]; else el.value = defaultsHTML[id]; });
    if (C.bikeDefault) $("m_bike").checked = true;
    cityDefaults();
    state.trips = JSON.parse(JSON.stringify(EXAMPLE_TRIPS)); state.avoid = []; state.duo = null; state.picking = -1; state.route = null; state.selected = null;
    renderTrips();
    startWizard(true);
  }
  $("reset").onclick = () => { wipe(); startTour(true); };
  // Privacy: cancella tutto quello che l'app ha salvato in questo browser (due tocchi, senza finestre di conferma)
  $("privWipe").onclick = (e) => {
    const b = e.currentTarget;
    if (!b.classList.contains("sure")) { b.classList.add("sure"); b.textContent = L("Tocca di nuovo per cancellare"); setTimeout(() => { b.classList.remove("sure"); b.textContent = L("Cancella i miei dati"); }, 5000); return; }
    try { Object.keys(localStorage).filter((k) => /^(dimmidove|optimal-)/.test(k)).forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); } catch (err) { /* niente storage */ }
    location.replace(location.pathname);
  };

  function readProfile() {
    return {
      sqm: +$("sqm").value || 50, budget: +$("budget").value || 0, valueOfTimeHour: +$("vot").value || 0, topN: TOP,
      modes: { metro: $("m_metro").checked, bus: $("m_bus").checked, walk: $("m_walk").checked, bike: $("m_bike").checked, car: $("m_car").checked },
      carParkingPerTrip: +$("k_park").value || 0,
      trips: state.trips.filter((t) => t.perMonth > 0 && !unplaced(t)),
      prefs: { green: +$("p_green").value || 0, nightlife: +$("p_night").value || 0, quiet: +$("p_quiet").value || 0,
               safety: +$("p_safe").value || 0 },
      excludeUnsafe: $("safe_excl").checked, avoid: state.avoid, mate: duo() ? mateProfile() : null
    };
  }
  function readParams() {
    return Object.assign({}, C.params, { ticket: +$("k_ticket").value, monthlyPass: +$("k_pass").value, busKmh: +$("k_tkmh").value || 13,
             condoPerSqm: +$("k_condo").value, carPerKm: +$("k_car").value, metroStations: C.metro.stations, metroMin: C.metro.min, evo: M.EVO, centre: C.defaultPlace });
  }

  // ---------- mappa (vettoriale: celle di Voronoi attorno ai centroidi, smussate)
  const cv = $("map"), ctx = cv.getContext("2d");
  let LAT0 = 0, LON0 = 0, KX = 1, EXT = { w: 1, h: 1 }, MID = { lat: 0, lon: 0 };
  const KY = 110.57;
  const toKm = (lat, lon) => [(lon - LON0) * KX, (LAT0 - lat) * KY];
  const fromKm = (x, y) => ({ lat: LAT0 - y / KY, lon: LON0 + x / KX });
  const R_CELL = 1.45; // km: raggio massimo di una cella dal suo centro (quartieri senza confini)

  function clipHalf(poly, a, b, c) { // tiene i punti con a*x + b*y <= c
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const fp = a * p[0] + b * p[1] - c, fq = a * q[0] + b * q[1] - c;
      if (fp <= 0) out.push(p);
      if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    return out;
  }
  function chaikin(poly, it) {
    for (let k = 0; k < it; k++) {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length];
        out.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]);
      }
      poly = out;
    }
    return poly;
  }
  let SITES = [], CELLS = [], RAD = [];
  // geometria della città: confini ufficiali se ci sono (Barcellona), altrimenti celle attorno ai centroidi (Milano)
  // ---------- aree: nelle città con centinaia di zone (Londra) si ragiona prima per aree riconoscibili, poi per zone
  const PART_NAME = { centro: "Centro", ovest: "Ovest", "nord-ovest": "Nord-ovest", nord: "Nord", "nord-est": "Nord-est", est: "Est", "sud-est": "Sud-est", sud: "Sud", "sud-ovest": "Sud-ovest" };
  let AREA_OF = {}, AREAS = null, centreMin = null, miniBase = null;
  const partLabel = (p) => (PART_NAME[p] ? L(PART_NAME[p]) : p); // parte di città, oppure un nome proprio (i borough di New York)
  const partName = (a) => partLabel(a.part);
  const areaRef = (a) => a.ref[DD_LANG] || a.ref.en;
  const joinNames = (n) => n.length < 2 ? n[0] : n.slice(0, -1).join(", ") + " " + (DD_LANG === "it" && /^Ea/.test(n[n.length - 1]) ? "ed" : L("e")) + " " + n[n.length - 1];
  const areaName = (a) => joinNames(a.names);
  // nome da mostrare per una zona: "Colindale East (Hendon e Colindale)" dove ci sono le aree
  const zoneLabel = (n) => (C.areas ? `${n.name} (${areaName(AREA_OF[n.id])})` : n.name);
  // classifica per aree: ogni area vale quanto la sua zona migliore nel budget
  function groupAreas() {
    AREAS = null; if (!C.areas) return;
    if (!centreMin) {
      const prof = Object.assign(readProfile(), { mate: null, budget: 0, excludeUnsafe: false, avoid: [], modes: { metro: true, bus: true, walk: true }, trips: [{ label: "", place: C.defaultPlace, perMonth: 1 }] });
      centreMin = {}; M.rank(prof, C.nils, Object.assign({}, DEFAULTS, C.params, { metroStations: C.metro.stations, metroMin: C.metro.min }), C.places, C.sports).all.forEach((x) => { centreMin[x.nil.id] = x.trips[0].oneWayMin; });
    }
    const by = new Map(C.areas.list.map((a) => [a, { a: a, zones: [] }]));
    state.result.eligible.forEach((x) => by.get(AREA_OF[x.nil.id]).zones.push(x));
    const all = [...by.values()]; all.forEach((g) => { g.best = g.zones[0]; });
    AREAS = { all: all, ok: all.filter((g) => g.best).sort((p, q) => p.best.total - q.best.total) };
  }
  const groupOf = (id) => AREAS && AREAS.all.find((g) => g.a.id === id);
  const areaPath = (polys) => polys.map((p) => "M" + p.map((q) => { const k = toKm(q[0], q[1]); return k[0].toFixed(1) + " " + k[1].toFixed(1); }).join("L") + "Z").join("");
  // la città in piccolo: fiume, centro e area evidenziata
  function miniMap(a) {
    if (!miniBase) miniBase = `<path d="${areaPath(C.areas.outline)}" fill="#e4d8c1"/><path d="${areaPath(C.areas.river)}" fill="#8fc3d6" stroke="#8fc3d6" stroke-width=".25" fill-rule="evenodd"/>`;
    const pl = C.places[C.defaultPlace], c = toKm(pl.lat, pl.lon), k = toKm(a.lat, a.lon);
    return `<svg viewBox="0 0 ${EXT.w.toFixed(1)} ${EXT.h.toFixed(1)}" aria-hidden="true">${miniBase}<path d="${areaPath(a.polys)}" fill="var(--acc)"/><circle cx="${k[0].toFixed(1)}" cy="${k[1].toFixed(1)}" r="${(EXT.w / 11).toFixed(1)}" fill="none" stroke="var(--acc)" stroke-width="${(EXT.w / 41).toFixed(1)}"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${(EXT.w / 32).toFixed(1)}" fill="#13242e"/></svg>`;
  }
  const locHTML = (a, id) => { const r = areaRef(a); return `<div class="loc">${miniMap(a)}<div><b>${partName(a)} · ${C.areas.centreName ? L("{m} min da {p}", undefined, { m: centreMin[id], p: C.areas.centreName }) : L("{m} min dal centro", undefined, { m: centreMin[id] })}</b><span>${esc(r[0].toUpperCase() + r.slice(1))}</span></div></div>`; };
  function setupCity() {
    AREA_OF = {}; AREAS = null; centreMin = null; miniBase = null; state.area = null;
    if (C.areas) C.areas.list.forEach((a) => a.ids.forEach((id) => { AREA_OF[id] = a; }));
    M.setZoneName(zoneLabel);
    const B = C.bounds;
    LAT0 = B.latMax; LON0 = B.lonMin; MID = { lat: (B.latMin + B.latMax) / 2, lon: (B.lonMin + B.lonMax) / 2 };
    KX = Math.cos(MID.lat * Math.PI / 180) * 111.32;
    EXT = { w: (B.lonMax - LON0) * KX, h: (LAT0 - B.latMin) * KY };
    SITES = C.nils.map((n) => toKm(n.lat, n.lon));
    CELLS = SITES.map((s, i) => {
      const n = C.nils[i];
      if (n.poly && n.poly.length > 2) return n.poly.map((q) => toKm(q[0], q[1])); // confini ufficiali: niente smussatura, così combaciano
      let poly = [];
      for (let k = 0; k < 64; k++) { const a = k / 64 * Math.PI * 2; poly.push([s[0] + Math.cos(a) * R_CELL, s[1] + Math.sin(a) * R_CELL]); }
      SITES.forEach((o, j) => {
        if (j === i || poly.length < 3) return;
        const a = o[0] - s[0], b = o[1] - s[1];
        poly = clipHalf(poly, a, b, (o[0] * o[0] + o[1] * o[1] - s[0] * s[0] - s[1] * s[1]) / 2);
      });
      return chaikin(poly, 3);
    });
    shapeCache = {}; BLOCKS = []; whole = false; fitKey = null; HULL = hullOf(CELLS.flat()); bestTurn(); stopCam();
    RAD = CELLS.map((c, i) => Math.max(R_CELL, ...c.map((q) => Math.hypot(q[0] - SITES[i][0], q[1] - SITES[i][1]))));
    placeNames = Object.keys(C.places).filter((k) => !C.places[k].comune);
    comuneNames = Object.keys(C.comuni).sort((x, y) => x.localeCompare(y, "it"));
    W = 0; // forza il ricalcolo della scala
  }

  let W = 0, H = 0, S = 1, OX = 0, OY = 0, hover = null;
  const proj = (lat, lon) => { const k = iso(toKm(lat, lon)); return [OX + k[0] * S, OY + k[1] * S]; };
  const unproj = (x, y) => { const p = [(x - OX) / S, (y - OY) / S], k = unIso(p); return fromKm(k[0], k[1]); };
  function mapFull() { return !matchMedia("(min-width:1100px)").matches && state.view === "v-map"; }
  let moving = false, stillT = 0;
  const inMotion = () => { moving = true; clearTimeout(stillT); stillT = setTimeout(() => { moving = false; drawMap(); }, 160); };
  function resize() {
    const w = Math.round(cv.clientWidth || cv.parentNode.clientWidth || 600);
    if (!w) return false;
    const full = mapFull() && cv.parentNode.clientHeight > 100;
    const h = full ? Math.round(cv.parentNode.clientHeight) : Math.round(w * 0.82), sharp = window.devicePixelRatio || 1, dpr = moving ? Math.min(2, sharp) : sharp; // in movimento bastano 2 pixel per punto: più fluida sui telefoni lenti
    const sized = w !== W || h !== H;
    if (sized || cv.width !== Math.round(w * dpr)) { W = w; H = h; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.height = h + "px"; }
    if (sized) fitView();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  // ---------- zoom e spostamento (rotella, pizzico con due dita, trascinamento, pulsanti)
  let S0 = 1, home = true; // home: inquadratura di partenza, non ancora toccata da chi guarda
  let fitAvail = 0;
  // sul telefono la città sta nello spazio libero tra la ricerca e il pannello in basso
  const freeBox = () => { const f = mapFull(), sh = $("msheet"); return f && H < 300 ? [10, H * 0.62] : f ? [H < 430 ? (W > H * 1.6 ? 66 : 102) : 130, Math.max(H * 0.42, H - (sh ? sh.offsetHeight : 0) - 6)] : [Math.min(62, H * 0.12), H - 12]; };
  // si apre da vicino sulle prime tre zone (o aree) e sui luoghi di chi cerca; "whole" = chi guarda ha chiesto la città intera
  let whole = false, fitKey = null;
  const myTop = () => (!state.result ? [] : AREAS ? AREAS.ok.slice(0, TOP).map((g) => g.a) : state.result.top.map((x) => x.nil));
  const inCity = (pl) => { const k = toKm(pl.lat, pl.lon); return CELLS.some((c) => c.length > 2 && inPoly(k, c)); };
  const myPlaces = () => allTrips().map((t) => (typeof t.place === "string" ? C.places[t.place] : t.place)).filter((pl) => pl && !pl.hub && pl.lat != null);
  const frameKey = () => (state.picking >= 0 || routeData() ? "" : myTop().map((a) => a.id).join() + "|" + myPlaces().map((pl) => pl.lat + "," + pl.lon).join());
  function fitView() {
    fitCity(); fitKey = frameKey();
    if (whole || !fitKey || !myTop().length) return;
    const [t, b] = freeBox(), f = mapFull(), low = b - t < 230, pts = myTop().flatMap((a) => (a.polys || [a.poly]).flat().map((v) => iso(toKm(v[0], v[1]))));
    myPlaces().filter(inCity).forEach((pl) => pts.push(iso(toKm(pl.lat, pl.lon))));
    const xs = pts.map((v) => v[0]), ys = pts.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // margini: nome del luogo in alto, pulsanti a destra, riquadro della città in basso
    const l = 24, rt = f ? 62 : 56, up = f && H < 300 ? 60 : low ? 26 : 48, dn = low ? 12 : 84;
    const z = Math.min(S0 * 4, (W - l - rt) / Math.max(0.1, x1 - x0), Math.max(40, b - t - up - dn) / Math.max(0.1, y1 - y0));
    if (z < S0 * 1.1) return; // zone sparse: la città intera va già bene
    S = z; OX = (l + W - rt) / 2 - (x0 + x1) / 2 * S; OY = (t + up + b - dn) / 2 - (y0 + y1) / 2 * S;
  }
  function fitCity() {
    const pad = Math.max(10, W * 0.02);
    home = true;
    const [x0, x1, y0, y1] = cityBox();
    const [t, b] = freeBox(), up = Math.min(30, (b - t) * 0.1); fitAvail = b; // in alto resta posto per i nomi
    document.querySelector(".mapwrap .legend").style.display = mapFull() && H < 430 ? "none" : ""; // su schermi bassi lo spazio va alla città
    S0 = S = Math.min((W - 2 * pad) / (x1 - x0), Math.max(60, b - t - up - SLAB) / (y1 - y0));
    OX = W / 2 - (x0 + x1) / 2 * S; OY = (t + up + b) / 2 - (y0 + y1) / 2 * S;
  }
  let drawRaf = 0;
  const drawSoon = () => { if (!drawRaf) drawRaf = requestAnimationFrame(() => { drawRaf = 0; drawMap(); }); }; // un solo disegno per fotogramma mentre si trascina
  const calmMotion = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  // contorno della città (chilometri): basta per sapere quanto è larga da qualunque verso
  let HULL = [];
  function hullOf(pts) {
    const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), side = (l) => { const h = []; l.forEach((p) => { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) <= (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0])) h.pop(); h.push(p); }); return h.slice(0, -1); };
    return side(s).concat(side(s.reverse()));
  }
    function cityBox() { const v = HULL.map(iso), xs = v.map((p) => p[0]), ys = v.map((p) => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; }
  // muove la mappa: il punto sotto (mx, my) finisce sotto (nx, ny), ingrandito di f e girato di da
  function moveView(mx, my, nx, ny, f, da) {
    const k = unIso([(mx - OX) / S, (my - OY) / S]), old = [OX, OY];
    S = Math.max(S0 * 0.7, Math.min(S0 * 12, S * f)); if (da) setTurn(TURN + da);
    const v = iso(k); OX = nx - v[0] * S; OY = ny - v[1] * S;
    // la città non esce mai dallo schermo: il centro libero resta sopra di lei
    const [x0, x1, y0, y1] = cityBox(), cx = W / 2, cy = midY(), hold = (o, prev, a, b) => Math.max(Math.min(a, prev), Math.min(Math.max(b, prev), o));
    const free = f !== 1 || da; // zoom e giro non portano fuori da soli: si corregge subito
    OX = free ? hold(OX, cx - x0 * S, cx - x1 * S, cx - x0 * S) : hold(OX, old[0], cx - x1 * S, cx - x0 * S);
    OY = free ? hold(OY, cy - y0 * S, cy - y1 * S, cy - y0 * S) : hold(OY, old[1], cy - y1 * S, cy - y0 * S);
    home = false; inMotion(); drawSoon();
  }
  const zoomAt = (mx, my, f) => moveView(mx, my, mx, my, f, 0);
  const turnBy = (da) => moveView(W / 2, midY(), W / 2, midY(), 1, da);
  // spostamenti morbidi: fn imposta l'inquadratura finale, la mappa ci arriva dolcemente
  let camRaf = 0, camEnd = null;
  const wrapA = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
  function stopCam(jump) { const on = !!camRaf; cancelAnimationFrame(camRaf); camRaf = 0; if (jump && camEnd) camEnd(); camEnd = null; return on; }
  function glide(fn, ms) {
    const a = { S: S, S0: S0, T: TURN, W: W, H: H, c: cityKey }, c = [W / 2, midY()], at = () => unIso([(c[0] - OX) / S, (c[1] - OY) / S]);
    if (!W || calmMotion()) { stopCam(true); fn(); drawMap(); return; }
    const ka = at(); stopCam(true); fn(); const z = { S: S, S0: S0, T: TURN, OX: OX, OY: OY }, kz = at(), dT = wrapA(z.T - a.T), t0 = performance.now();
    if (a.W !== W || a.H !== H || a.c !== cityKey) { drawMap(); return; }
    camEnd = () => { S = z.S; S0 = z.S0; setTurn(z.T); OX = z.OX; OY = z.OY; };
    const step = (now) => {
      const p = Math.max(0, Math.min(1, (now - t0) / (ms || 380))), e = 1 - Math.pow(1 - p, 3);
      if (p >= 1) { camRaf = 0; camEnd(); camEnd = null; drawMap(); return; }
      S = a.S * Math.pow(z.S / a.S, e); S0 = a.S0 + (z.S0 - a.S0) * e; setTurn(a.T + dT * e);
      const v = iso([ka[0] + (kz[0] - ka[0]) * e, ka[1] + (kz[1] - ka[1]) * e]); OX = c[0] - v[0] * S; OY = c[1] - v[1] * S;
      camRaf = requestAnimationFrame(step); inMotion(); drawMap();
    };
    step(t0);
  }
  const midY = () => (freeBox()[0] + freeBox()[1]) / 2;
  $("zin").onclick = () => glide(() => zoomAt(W / 2, midY(), 1.6), 260);
  $("zout").onclick = () => glide(() => zoomAt(W / 2, midY(), 1 / 1.6), 260);
  // il pulsante alterna le due inquadrature: i quartieri di chi cerca e la città intera
  const isClose = () => home && !whole && S > S0 * 1.05 && state.area == null;
  const seeCity = (all) => { whole = all; if (C.areas && !routeData()) { state.area = null; state.selected = null; renderSheet(); } glide(() => { setTurn(homeTurn); fitView(); }); };
  $("zreset").onclick = () => seeCity(isClose());
  // inquadra un'area nella parte di mappa non coperta dai pannelli
  function fitArea(a) {
    if (!W) return;
    const ks = a.polys.flat().map((q) => iso(toKm(q[0], q[1]))), xs = ks.map((k) => k[0]), ys = ks.map((k) => k[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), full = mapFull(), top = (full ? 126 : 86), h = (full ? H * 0.47 : H) - top - 10;
    S = Math.max(S0, Math.min(S0 * 8, (W - (full ? 110 : 70)) / (x1 - x0), h / (y1 - y0)));
    OX = W / 2 - (full ? 20 : 0) - (x0 + x1) / 2 * S; OY = top + h / 2 - (y0 + y1) / 2 * S;
  }
  function openArea(id) {
    const g = groupOf(id); state.area = g ? g.a.id : null; state.selected = null; state.sight = null; state.route = null;
    renderRouteInfo(); renderSheet();
    glide(() => { if (W) { if (g) fitArea(g.a); else fitView(); } });
  }
  cv.addEventListener("wheel", (e) => {
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    stopCam(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0015))); // ctrlKey: pizzico sul trackpad
  }, { passive: false });
  // un dito (o il mouse) sposta; due dita spostano, ingrandiscono e girano insieme; tasto destro o Maiusc + trascinamento gira
  const ptrs = new Map(); let dragged = false, two = null, from = null, trail = [], spin = false;
  // il piano è inclinato: l'angolo tra le dita si misura "raddrizzandolo", così la mappa segue le dita
  function fingers() {
    const [a, b] = [...ptrs.values()], r = cv.getBoundingClientRect(), dx = b[0] - a[0], dy = b[1] - a[1];
    return { x: (a[0] + b[0]) / 2 - r.left, y: (a[1] + b[1]) / 2 - r.top, d: Math.max(20, Math.hypot(dx, dy)), a: Math.atan2(dy / TILT, dx) };
  }
  cv.addEventListener("pointerdown", (e) => {
    dragged = stopCam(); // toccare la mappa mentre scorre la ferma soltanto
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); from = [e.clientX, e.clientY]; trail = [];
    spin = e.pointerType === "mouse" && (e.button === 2 || e.shiftKey); two = ptrs.size === 2 ? Object.assign(fingers(), { turned: 0, on: false }) : null;
    if (two) dragged = true;
  });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId), cur = [e.clientX, e.clientY];
    ptrs.set(e.pointerId, cur);
    if (ptrs.size === 2 && two) {
      const n = fingers(); let da = wrapA(n.a - two.a); two.turned += da;
      if (!two.on) { if (Math.abs(two.turned) > 0.12) two.on = true; da = 0; } // chi vuole solo ingrandire non fa girare la mappa per sbaglio
      moveView(two.x, two.y, n.x, n.y, n.d / two.d, da);
      two = Object.assign(n, { turned: two.turned, on: two.on }); return;
    }
    if (ptrs.size > 1) return;
    if (!dragged) { if (Math.hypot(cur[0] - from[0], cur[1] - from[1]) < (e.pointerType === "mouse" ? 3 : 7)) { ptrs.set(e.pointerId, prev); return; } dragged = true; }
    cv.classList.add("drag");
    if (spin) { turnBy((cur[0] - prev[0]) * -0.008); return; }
    const r = cv.getBoundingClientRect(); trail.push([e.timeStamp, cur[0], cur[1]]); if (trail.length > 6) trail.shift();
    moveView(prev[0] - r.left, prev[1] - r.top, cur[0] - r.left, cur[1] - r.top, 1, 0);
  });
  const endPtr = (e) => {
    const was = ptrs.size; ptrs.delete(e.pointerId); two = null; if (ptrs.size) { trail = []; return; }
    cv.classList.remove("drag");
    // lasciata in corsa, la mappa scivola ancora un poco
    const a = trail[0], z = trail[trail.length - 1]; if (was !== 1 || !a || spin || e.type !== "pointerup" || e.timeStamp - z[0] > 60 || z[0] - a[0] < 8 || calmMotion()) return;
    let vx = (z[1] - a[1]) / (z[0] - a[0]), vy = (z[2] - a[2]) / (z[0] - a[0]), t = performance.now(); const v = Math.hypot(vx, vy); if (v < 0.15) return;
    if (v > 2.5) { vx *= 2.5 / v; vy *= 2.5 / v; }
    const step = (now) => {
      const dt = Math.max(0, Math.min(40, now - t)), k = Math.exp(-dt / 260); t = now; moveView(0, 0, vx * dt, vy * dt, 1, 0); vx *= k; vy *= k;
      camRaf = Math.hypot(vx, vy) > 0.03 ? requestAnimationFrame(step) : 0;
    };
    camRaf = requestAnimationFrame(step);
  };
  cv.addEventListener("pointerup", endPtr); cv.addEventListener("pointercancel", endPtr);
  // bussola: si trascina per girare con un dito solo, si tocca per rimettere il nord in alto (di nuovo: il verso di partenza)
  const north = $("north"); let nGrab = null, nMoved = false;
  const nAngle = (e) => { const r = north.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  north.addEventListener("pointerdown", (e) => { stopCam(true); north.setPointerCapture(e.pointerId); nGrab = { a: nAngle(e), x: e.clientX, y: e.clientY }; nMoved = false; });
  north.addEventListener("pointermove", (e) => {
    if (!nGrab) return; if (!nMoved && Math.hypot(e.clientX - nGrab.x, e.clientY - nGrab.y) < 6) return;
    const a = nAngle(e); if (nMoved) turnBy(wrapA(a - nGrab.a)); nMoved = true; nGrab.a = a;
  });
  ["pointerup", "pointercancel"].forEach((ev) => north.addEventListener(ev, () => { nGrab = null; }));
  north.addEventListener("click", () => { if (nMoved) { nMoved = false; return; } const to = Math.abs(wrapA(TURN)) < 0.02 ? homeTurn : 0; glide(() => turnBy(wrapA(to - TURN))); });
  north.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); glide(() => turnBy(d * Math.PI / 12), 200); } });

  new ResizeObserver(() => { if (state.view === "v-map" || matchMedia("(min-width:1100px)").matches) drawMap(); }).observe(cv);

  const ACC = () => { const p = document.createElement("i"); p.style.color = "var(--acc)"; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c || "#c4572e"; };
  function ramp(t) {
    const stops = [[63, 125, 99], [160, 185, 110], [236, 200, 110], [222, 134, 74], [176, 52, 48]];
    t = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t)), f = t - i, a = stops[i], b = stops[i + 1];
    return "rgb(" + [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f)).join(",") + ")";
  }
  const byNil = (id) => state.result && state.result.all.find((q) => q.nil.id === id);
  const isDark = () => document.documentElement.dataset.theme === "dark"; // tema chiaro fisso (come le schermate), scuro solo se richiesto

  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // un luogo fuori dalla mappa viene disegnato sul bordo, nella sua direzione
  function edgeClamp(p) {
    const m = 26;
    return [Math.min(W - m, Math.max(m, p[0])), Math.min(H - 6, Math.max(m + 24, p[1]))];
  }
  function arrow(raw) {
    const a = Math.atan2(raw[1] - H / 2, raw[0] - W / 2), i = Math.round(a / (Math.PI / 4)) & 7;
    return ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][i];
  }
  function pin(x, y, color) {
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 4, y - 8, x - 10, y - 12, x - 10, y - 19); ctx.arc(x, y - 19, 10, Math.PI, 0); ctx.bezierCurveTo(x + 10, y - 12, x + 4, y - 8, x, y);
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(x, y - 19, 4, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  }

  // ---------- la città è una lastra piatta, ruotata e inclinata (iso); le prime tre zone hanno un bordo scuro
  const TILT = 0.68, SLAB = 6;
  let homeTurn = -0.3, TURN = -0.3, TC = Math.cos(TURN), TS = Math.sin(TURN);
  const setTurn = (a) => { TURN = a; TC = Math.cos(a); TS = Math.sin(a); };
  // ogni città è girata nel verso in cui riempie meglio lo schermo del telefono (New York e Barcellona sono lunghe in diagonale)
  function bestTurn() {
    let best = -0.3, bv = 0;
    [-0.3, 0.3, 0.6].forEach((a) => {
      setTurn(a); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      CELLS.forEach((c) => c.forEach((q) => { const v = iso(q); x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }));
      const v = Math.min(370 / (x1 - x0), 200 / (y1 - y0)); if (v > bv * 1.06) { bv = v; best = a; }
    });
    homeTurn = best; setTurn(best);
  }
  function drawNorth() {
    const f = mapFull();
    north.style.left = (f ? 34 : W - 30) + "px"; north.style.top = (f ? Math.min(freeBox()[1], H - $("msheet").offsetHeight - 6) - 26 : H - 34) + "px";
    north.firstElementChild.style.transform = `rotate(${Math.atan2(TS, TC * TILT)}rad)`;
  }
  const iso = (k) => { const x = k[0] - EXT.w / 2, y = k[1] - EXT.h / 2; return [x * TC - y * TS + EXT.w / 2, (x * TS + y * TC) * TILT + EXT.h / 2]; };
  const unIso = (p) => { const x = p[0] - EXT.w / 2, y = (p[1] - EXT.h / 2) / TILT; return [x * TC + y * TS + EXT.w / 2, -x * TS + y * TC + EXT.h / 2]; };
  const hasSport = () => allTrips().some((t) => t.place && t.place.sport && t.perMonth > 0 && (C.sports || []).some((f) => f.c === t.place.sport));
  let BLOCKS = [], shapeCache = {};
  const isoPolys = (key, polys) => { // punti nel piano inclinato, in senso orario: in memoria i chilometri, rigirati quando cambia il verso
    const c = shapeCache[key] || (shapeCache[key] = { km: polys.map((p) => { const q = p.map((v) => toKm(v[0], v[1])); let a = 0; q.forEach((v, i) => { const w = q[(i + 1) % q.length]; a += v[0] * w[1] - w[0] * v[1]; }); return a < 0 ? q.reverse() : q; }) });
    if (c.turn !== TURN) { c.turn = TURN; c.at = c.km.map((p) => { const q = p.map(iso); return { q: q, y: q.reduce((s, v) => s + v[1], 0) / q.length }; }); }
    return c.at;
  };
  function drawRelief(list, dark) {
    const X = (v) => OX + v[0] * S, Y = (v) => OY + v[1] * S;
    BLOCKS = [];
    list.forEach((b) => isoPolys(b.shape, b.polys).forEach((g) => BLOCKS.push({ b: b, g: g })));
    BLOCKS.sort((p, q) => p.g.y - q.g.y);
    const trace = (q, dy) => { q.forEach((v, i) => (i ? ctx.lineTo(X(v), Y(v) + dy) : ctx.moveTo(X(v), Y(v) + dy))); ctx.closePath(); };
    ctx.lineJoin = "round";
    // ombra a terra
    ctx.beginPath(); BLOCKS.forEach((k) => trace(k.g.q, SLAB + 7)); ctx.fillStyle = dark ? "rgba(0,0,0,.3)" : "rgba(19,60,70,.16)"; ctx.fill();
    const thin = Math.max(0.8, Math.min(1.6, W / 420 * Math.sqrt(S / S0)));
    BLOCKS.forEach(({ b, g }) => {
      const q = g.q, n = q.length;
      // solo le pareti rivolte verso chi guarda, con due toni di luce
      [[1, 0.2], [-1, 0.36]].forEach(([side, sh]) => {
        ctx.beginPath(); let any = false;
        for (let i = 0; i < n; i++) {
          const a = q[i], c = q[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1];
          if (dx >= 0 || (dy < 0 ? -1 : 1) !== -side) continue;
          any = true; ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(c), Y(c)); ctx.lineTo(X(c), Y(c) + SLAB); ctx.lineTo(X(a), Y(a) + SLAB); ctx.closePath();
        }
        if (!any) return;
        ctx.fillStyle = ctx.strokeStyle = shade(b.fill, sh); ctx.lineWidth = 0.7; ctx.fill(); ctx.stroke();
      });
      ctx.beginPath(); trace(q, 0); ctx.fillStyle = b.fill; ctx.fill();
      if (b.hatch) {
        ctx.save(); ctx.clip(); ctx.strokeStyle = dark ? "rgba(255,255,255,.08)" : "rgba(19,36,46,.09)"; ctx.lineWidth = 1; ctx.beginPath();
        const xs = q.map(X), ys = q.map(Y), x0 = Math.max(-H, Math.min(...xs)), x1 = Math.min(W + H, Math.max(...xs)), y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (let x = x0 - (y1 - y0); x < x1; x += 6) { ctx.moveTo(x, y0); ctx.lineTo(x + y1 - y0, y1); }
        ctx.stroke(); ctx.restore(); ctx.beginPath(); trace(q, 0);
      }
      ctx.lineWidth = b.line ? b.lw : thin; ctx.strokeStyle = b.line || (dark ? "rgba(27,22,18,.8)" : "rgba(255,250,241,.5)"); ctx.stroke();
    });
  }
  const outline = (g) => { ctx.beginPath(); g.q.forEach((v, i) => { const x = OX + v[0] * S, y = OY + v[1] * S; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.lineJoin = "round"; };
  // le zone da riconoscere a colpo d'occhio: le prime tre, oppure le prime tre dell'area aperta
  const topKeys = (act) => (routeData() ? [] : act ? act.zones.slice(0, 3).map((x) => "z" + x.nil.id) : myTop().map((a) => (AREAS ? "a" : "z") + a.id));
  function outlineTop(act) {
    const keys = topKeys(act), ks = BLOCKS.filter(({ b }) => keys.includes(b.key)), w = Math.max(1.8, Math.min(3, 1.8 * Math.sqrt(S / S0)));
    [["#fffaf1", w * 2.1], ["#13242e", w]].forEach(([c, lw]) => ks.forEach((k) => { outline(k.g); ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.stroke(); }));
  }
  function outlineSelected() {
    const k = BLOCKS.find(({ b }) => b.line && b.id === state.selected && b.key[0] === "z"); if (!k) return;
    outline(k.g); ctx.lineWidth = k.b.lw + 1.6; ctx.strokeStyle = k.b.line; ctx.stroke();
  }
  // riquadro con la città intera in piccolo: dice quale parte si sta guardando; toccandolo si torna a vederla tutta
  let mini = null;
  function miniBox() {
    const [t, b] = freeBox(); if (S < S0 * 1.25 || routeData() || state.picking >= 0 || b - t < 230) return null;
    const [x0, x1, y0, y1] = cityBox(), k = Math.min(96 / (x1 - x0), 60 / (y1 - y0)), w = (x1 - x0) * k + 16, h = (y1 - y0) * k + 16;
    return { x: mapFull() ? W - w - 12 : 12, y: b - h - (mapFull() ? 10 : 0), w: w, h: h, k: k, x0: x0, y0: y0 };
  }
  function drawMini(act) {
    if (!mini) return; const m = mini, X = (v) => m.x + 8 + (v - m.x0) * m.k, Y = (v) => m.y + 8 + (v - m.y0) * m.k, keys = act ? act.a.ids.map((id) => "z" + id) : topKeys(null), [t, b] = freeBox();
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; roundRect(m.x, m.y, m.w, m.h, 12); ctx.fillStyle = "#fffaf1"; ctx.fill(); ctx.restore();
    ctx.save(); roundRect(m.x, m.y, m.w, m.h, 12); ctx.clip();
    BLOCKS.forEach((q) => { ctx.beginPath(); q.g.q.forEach((v, i) => (i ? ctx.lineTo(X(v[0]), Y(v[1])) : ctx.moveTo(X(v[0]), Y(v[1])))); ctx.closePath(); ctx.fillStyle = ctx.strokeStyle = keys.includes(q.b.key) ? "#1f6b52" : "#d9cfb8"; ctx.lineWidth = 0.5; ctx.fill(); ctx.stroke(); });
    const a = [-OX / S, (W - OX) / S, ((mapFull() ? t : 0) - OY) / S, (b - OY) / S], x = Math.max(m.x + 3, X(a[0])), y = Math.max(m.y + 3, Y(a[2]));
    ctx.lineWidth = 2; ctx.strokeStyle = "#b3412e"; ctx.strokeRect(x, y, Math.min(m.x + m.w - 3, X(a[1])) - x, Math.min(m.y + m.h - 3, Y(a[3])) - y); ctx.restore();
  }
  // ---------- riferimenti per orientarsi (src/base.js, da OpenStreetMap): acqua, parchi, strade e qualche nome
  let base = null;
  function baseOf() {
    if (!base || base.city !== cityKey) {
      const B = BASE[cityKey], un = (l) => { const out = []; let y = 0, x = 0; for (let i = 0; i < l.length; i += 2) { y += l[i]; x += l[i + 1]; out.push(toKm(B.o[0] + y / 1e5, B.o[1] + x / 1e5)); } return out; };
      base = { city: cityKey, km: { r: B.r.map((t) => t.map(un)), w: B.w.map(un), c: B.c.map(un), p: B.p.map((q) => un(q[1])), n: B.n.map((q) => un(q.slice(2))) }, parks: B.p.map((q) => q[0]), roads: B.n.map((q) => [q[0], q[1]]), turn: null };
    }
    if (base.turn !== TURN) { const k = base.km, t = (l) => l.map((p) => p.map(iso)); base.turn = TURN; base.at = { r: k.r.map(t), w: t(k.w), c: t(k.c), p: t(k.p), n: t(k.n) }; }
    return base;
  }
  function drawBase(dark) {
    const A = baseOf().at, z = S / S0, k = Math.min(2.2, Math.sqrt(z)) * (W < 500 ? 0.9 : 1), faint = $("show_metro").checked || routeData();
    const add = (q) => q.forEach((v, i) => { const x = OX + v[0] * S, y = OY + v[1] * S; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    // si disegna solo ciò che cade nello schermo: spostare la mappa resta fluido
    const x0 = (-20 - OX) / S, x1 = (W + 20 - OX) / S, y0 = (-20 - OY) / S, y1 = (H + 20 - OY) / S;
    const seen = (q) => { const b = q.box || (q.box = q.reduce((o, v) => [Math.min(o[0], v[0]), Math.max(o[1], v[0]), Math.min(o[2], v[1]), Math.max(o[3], v[1])], [1e9, -1e9, 1e9, -1e9])); return b[1] > x0 && b[0] < x1 && b[3] > y0 && b[2] < y1; };
    const path = (l, shut) => { ctx.beginPath(); l.forEach((q) => { if (!seen(q)) return; add(q); if (shut) ctx.closePath(); }); };
    const line = (l, w, c) => { path(l); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
    ctx.save(); path(BLOCKS.map((b) => b.g.q), true); ctx.clip(); // tutto resta dentro la città
    ctx.lineJoin = ctx.lineCap = "round";
    path(A.p, true); ctx.fillStyle = dark ? "rgba(120,190,130,.16)" : mview ? "rgba(38,92,58,.2)" : "rgba(140,190,115,.42)"; ctx.fill();
    const sea = dark ? "#2a5560" : "#a9d3dc"; path(A.w, true); ctx.fillStyle = sea; ctx.fill(); line(A.c, 1.8 * k, sea);
    ctx.globalAlpha = faint ? 0.4 : 0.85;
    const show = z > 1.9 && !moving ? [2, 1, 0] : z > 1.3 || A.r[0].length < 40 ? [1, 0] : [0]; // da lontano (e mentre la mappa si muove) solo le strade principali
    if (!moving) show.forEach((t) => line(A.r[t], [3.4, 2.7, 1.9][t] * k, dark ? "rgba(0,0,0,.35)" : "rgba(88,66,44,.32)"));
    show.forEach((t) => line(A.r[t], [2.3, 1.7, 1.1][t] * k, dark ? "#8d8171" : "#fffdf7"));
    ctx.restore();
  }
  // nomi: luoghi conosciuti, vie lungo il loro tratto e parchi, solo dove c'è posto
  function drawBaseNames(fs, dark) {
    if (routeData() || $("show_metro").checked) return;
    const b = baseOf(), z = S / S0, boxes = taken.slice(), halo = dark ? "#1b1612" : "rgba(255,250,241,.92)", [top, bot] = mapFull() ? freeBox() : [44, H];
    placeTags().forEach((g) => boxes.push([g.p[0] - 11, g.p[1] - 30, 22, 32], g.box));
    const free = (q) => q[0] > 3 && q[0] + q[2] < W - 3 && q[1] > top && q[1] + q[3] < bot && !boxes.some((o) => hits(o, q));
    const put = (s, x, y, a, col, font) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = halo; ctx.strokeText(s, 0, 0); ctx.fillStyle = col; ctx.fillText(s, 0, 0); ctx.restore(); };
    // stazioni e piazze note: puntino e nome (nelle città con le aree ci sono già i nomi delle aree)
    if (!sightsOn() && !AREAS) {
      const F = `700 ${fs - 1}px Overpass, system-ui`, ink = dark ? "#e6dccb" : "#3c342a", h = fs * 1.2; let n = 0; ctx.font = F;
      placeNames.filter((k) => { const q = C.places[k]; return !q.kind && !q.site && !q.old && !q.hub && !isAir(k); }).forEach((k) => {
        if (n >= (z > 1.9 ? 9 : 5)) return;
        const p = proj(C.places[k].lat, C.places[k].lon), s = placeLabel(k).split(/ [(/]/)[0], w = ctx.measureText(s).width; if (!free([p[0] - 4, p[1] - 4, 8, 8])) return;
        const c = [[p[0] + 8 + w / 2, p[1]], [p[0] - 8 - w / 2, p[1]], [p[0], p[1] - 13], [p[0], p[1] + 13]].find((q) => free([q[0] - w / 2 - 2, q[1] - h / 2, w + 4, h])); if (!c) return;
        n++; boxes.push([c[0] - w / 2 - 6, c[1] - h / 2 - 3, w + 12, h + 6], [p[0] - 5, p[1] - 5, 10, 10]);
        ctx.beginPath(); ctx.arc(p[0], p[1], 3.2, 0, 7); ctx.fillStyle = ink; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = "#fffaf1"; ctx.stroke();
        put(s, c[0], c[1], 0, ink, F); ctx.font = F;
      });
    }
    if (z < 1.3) return; // da lontano bastano le linee
    let n = 0; const F = `600 ${fs - 1.5}px Overpass, system-ui`; ctx.font = F;
    b.roads.forEach(([s, t], i) => {
      if (n >= 8 || (t === 2 && z < 1.9)) return;
      const q = b.at.n[i], w = ctx.measureText(s).width;
      for (let j = 0; j + 1 < q.length; j += 2) {
        const [a0, a1] = [q[j], q[j + 1]], x = OX + (a0[0] + a1[0]) / 2 * S, y = OY + (a0[1] + a1[1]) / 2 * S; let a = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]);
        if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
        const bw = Math.abs(w * Math.cos(a)) + 14, bh = Math.abs(w * Math.sin(a)) + 16, bx = [x - bw / 2, y - bh / 2, bw, bh]; if (!free(bx)) continue;
        boxes.push(bx); n++; put(s, x, y, a, dark ? "#cfc3b0" : "#5a4c3c", F); ctx.font = F; break;
      }
    });
    const G = `italic 600 ${fs - 1.5}px Overpass, system-ui`; n = 0; ctx.font = G;
    b.parks.forEach((s, i) => {
      if (n >= 4) return; const q = b.at.p[i], xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), w = ctx.measureText(s).width; if ((x1 - x0) * S < w * 0.6) return;
      const x = OX + (x0 + x1) / 2 * S, y = OY + (Math.min(...ys) + Math.max(...ys)) / 2 * S, bx = [x - w / 2 - 3, y - 8, w + 6, 16]; if (!free(bx)) return;
      boxes.push(bx); n++; put(s, x, y, 0, dark ? "#a9d3ae" : "#1f5a37", G); ctx.font = G;
    });
  }
  const rgbOf = (c) => (c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.length === 4 ? c[(i + 1) / 2] + c[(i + 1) / 2] : c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3).map(Number));
  const shade = (c, t) => "rgb(" + rgbOf(c).map((v, i) => Math.round(v * (1 - t) + [30, 22, 34][i] * t)).join(",") + ")";
  const zonePt = (n) => proj(n.lat, n.lon), areaPt = zonePt, placePt = zonePt;
  // la zona toccata
  function blockAt(x, y) {
    const px = (x - OX) / S;
    for (let i = BLOCKS.length - 1; i >= 0; i--) {
      const { b, g } = BLOCKS[i];
      if (b.id != null && inPoly([px, (y - OY) / S], g.q)) return C.nils.find((n) => n.id === b.id);
    }
    return null;
  }

  // i blocchi da disegnare: terreno, aree intere oppure zone
  // le visuali: "per te" (solo le zone consigliate, il resto neutro), "tutte le zone" (ALL, dalla più alla meno adatta) oppure un solo aspetto, da 1 a 5, con un colore suo dal chiaro (poco) allo scuro (tanto).
  // real = città dove il voto viene da dati misurati; altrove è una stima e la legenda lo dice
  const VIEWS = {
    safety: { n: "Sicurezza", c: [[236, 226, 205], [15, 96, 104]], real: ["newyork", "londra", "amsterdam", "berlino"] },
    nightlife: { n: "Vita serale", c: [[238, 226, 222], [104, 42, 128]], real: ["londra", "amsterdam", "berlino"] },
    green: { n: "Verde", c: [[238, 230, 200], [44, 112, 52]], real: ["amsterdam", "berlino"] },
    quiet: { n: "Quiete", c: [[234, 230, 220], [38, 76, 142]], real: ["amsterdam", "berlino"] },
    sights: { n: "Da vedere", plain: true } // non è un voto: mappa chiara con i luoghi da vedere e le prime tre zone in verde
  };
  const ALL = "all"; let mview = null;
  const viewNow = () => (routeData() || state.picking >= 0 ? null : VIEWS[mview]);
  const scored = () => !!VIEWS[mview] && !VIEWS[mview].plain; // la visuale accesa dà un voto da 1 a 5
  const viewCol = (v, s) => { const f = Math.max(0, Math.min(1, (s - 1) / 4)); return "rgb(" + v.c[0].map((a, i) => Math.round(a + (v.c[1][i] - a) * f)).join(",") + ")"; };
  const areaScore = (a) => a.ids.reduce((s, id) => s + C.nils.find((n) => n.id === id)[mview], 0) / a.ids.length;
  const viewBar = (s) => { const k = Math.round(s); return `<span class="sbar" role="img" aria-label="${k}/5">${[1, 2, 3, 4, 5].map((i) => `<i${i <= k ? ` style="background:${viewCol(VIEWS[mview], 5)}"` : ""}></i>`).join("")}</span>`; };
  function renderViews() {
    const v = VIEWS[mview], box = $("mviews");
    box.setAttribute("aria-label", L("Colora la mappa per"));
    box.innerHTML = [["", L("Per te")], [ALL, L("Tutte le zone")], ...Object.keys(VIEWS).map((k) => [k, L(VIEWS[k].n)])].map(([k, n]) => `<button type="button" role="radio" data-mv="${k}" aria-checked="${k === (mview || "")}">${n}</button>`).join("");
    const plain = !!v && !!v.plain; $("lgR").classList.toggle("dot", plain);
    if (!mview) { $("lgR").classList.add("dot"); $("lgA").textContent = ""; $("lgB").textContent = L("Le tue zone", "Your areas"); $("lgR").style.background = MY_ZONE; return; }
    if (plain) { $("lgA").textContent = ""; $("lgB").textContent = L("zone adatte a te"); $("lgR").style.background = SIGHT_ZONE; return; }
    $("lgA").textContent = v ? L(mview === "safety" ? "meno sicura" : "poco") : L("più adatta"); $("lgB").textContent = v ? L(mview === "safety" ? "più sicura" : "tanto") + (v.real.includes(cityKey) ? "" : " (" + L("stima") + ")") : L("meno adatta");
    $("lgR").style.background = v ? `linear-gradient(90deg,${viewCol(v, 1)},${viewCol(v, 5)})` : "";
  }
  $("mviews").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mv]"); if (!b) return;
    const box = $("mviews"), at = box.scrollLeft; mview = b.dataset.mv || null; state.sight = null; renderViews(); box.scrollLeft = at;
    const on = box.querySelector("[aria-checked=true]"); on.focus({ preventScroll: true });
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: calmMotion() ? "auto" : "smooth" });
    renderSheet(); drawMap();
  });
  // ---------- da vedere: i luoghi più noti della città (src/sights.js), solo per orientarsi
  const MY_ZONE = "#3f7d63", SIGHT_ZONE = "#9cc3a4", SIGHT_INK = "#7a3b78", SIGHT_KIND = { m: "Monumento", a: "Museo o arte", p: "Parco o spiaggia", q: "Piazza o quartiere", s: "Stadio" };
  // simboli disegnati in un quadrato 24 x 24
  const SIGHT_D = {
    m: "M4 20h16M6 20v-9M10 20v-9M14 20v-9M18 20v-9M4 11h16L12 4z",
    a: "M5 5h14v14H5zM8 16l3-4 2 2 2-3 2 5",
    p: "M12 21v-6M12 15c-4 0-6-2-6-5 0-4 3-7 6-7s6 3 6 7c0 3-2 5-6 5z",
    q: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3",
    s: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8l4 3-1.500 4.500h-5L8 11zM12 8V3.500M16 11l4.500-1.500M8 11L3.500 9.500M14.500 15.500l2.500 4M9.500 15.500L7 19.500"
  };
  const sightsOn = () => mview === "sights" && !!viewNow();
  let sightHits = [], taken = []; // taken: riquadri già occupati da numeri e nomi delle zone
  function drawSights(fs, dark) {
    sightHits = []; if (!sightsOn()) return;
    const R = W < 500 ? 11 : 13, boxes = taken.slice();
    // numeri e nomi delle zone, luoghi di chi usa l'app e i loro nomi restano liberi
    placeTags().forEach((g) => boxes.push([g.p[0] - 11, g.p[1] - 30, 22, 32], g.box));
    const list = SIGHTS[cityKey].map((q, i) => ({ i: i, q: q, p: placePt({ lat: q[1], lon: q[2] }), on: i === state.sight })).filter((o) => o.p[0] > -R && o.p[0] < W + R && o.p[1] > -R && o.p[1] < H + R)
      .sort((a, b) => b.on - a.on);
    // un simbolo che ne coprirebbe un altro diventa un puntino: ingrandendo la mappa ricompare
    list.forEach((o) => { const b = [o.p[0] - R, o.p[1] - R, R * 2, R * 2]; o.big = o.on || !boxes.some((x) => hits(x, b)); if (o.big) boxes.push(b); });
    list.slice().reverse().forEach((o) => {
      if (!o.big && taken.some((x) => hits(x, [o.p[0] - 5, o.p[1] - 5, 10, 10]))) return; // un puntino non copre numeri e nomi delle zone
      const [x, y] = o.p, r = o.big ? R : 4.5; sightHits.push(o);
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = o.on || !o.big ? SIGHT_INK : "#fffaf1"; ctx.fill(); ctx.restore();
      ctx.lineWidth = o.big ? 1.6 : 1.5; ctx.strokeStyle = o.on || !o.big ? "#fffaf1" : SIGHT_INK; ctx.stroke();
      if (!o.big) return;
      const k = R * 1.25 / 24; ctx.save(); ctx.translate(x - 12 * k, y - 12 * k); ctx.scale(k, k); ctx.lineWidth = 2.1; ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = o.on ? "#fffaf1" : SIGHT_INK; ctx.stroke(new Path2D(SIGHT_D[o.q[3]])); ctx.restore();
    });
    ctx.font = `700 ${fs}px Overpass, system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    list.forEach((o) => {
      if (!o.big) return;
      const w = ctx.measureText(o.q[0]).width, h = fs + 3, [x, y] = o.p;
      const c = [[x, y + R + h / 2 + 2], [x, y - R - h / 2 - 1], [x + R + 4 + w / 2, y], [x - R - 4 - w / 2, y]].find(([a, b]) => a - w / 2 > 3 && a + w / 2 < W - 3 && b > 8 && b < H - 8 && !boxes.some((q) => hits(q, [a - w / 2, b - h / 2, w, h])));
      if (!c) return;
      boxes.push([c[0] - w / 2, c[1] - h / 2, w, h]);
      ctx.lineWidth = 4; ctx.strokeStyle = dark ? "#1b1612" : "#fffaf1"; ctx.strokeText(o.q[0], c[0], c[1]); ctx.fillStyle = dark ? "#e3b7e0" : "#5c2a5b"; ctx.fillText(o.q[0], c[0], c[1]);
    });
  }
  // il simbolo toccato: il più vicino al dito
  function sightAt(x, y, reach) {
    let best = null, d = reach; if (!sightsOn()) return null;
    sightHits.forEach((o) => { const q = Math.hypot(o.p[0] - x, o.p[1] - y); if (q < d) { d = q; best = o; } });
    return best;
  }
  // riquadro del luogo toccato: i minuti dalle prime tre zone, con i mezzi scelti nel profilo
  function sightSheet() {
    const q = SIGHTS[cityKey][state.sight], prof = readProfile(), P = Object.assign({}, DEFAULTS, readParams()), to = { name: q[0], lat: q[1], lon: q[2], egressMin: 3 };
    const rows = (AREAS ? AREAS.ok.slice(0, TOP).map((g) => ({ n: g.best.nil, name: areaName(g.a), at: `data-area="${g.a.id}"` })) : state.result.top.map((x) => ({ n: x.nil, name: x.nil.name, at: `data-zsel="${x.nil.id}"` })));
    return `<div class="peek"><span class="rk sg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGHT_D[q[3]]}"/></svg></span><span class="nm">${esc(q[0])}<small>${rows.length ? L("Quanto dista dalle tue zone") : L(SIGHT_KIND[q[3]])}</small></span></div>` +
      (rows.length ? `<div class="pchips">${rows.map((z, i) => { const l = M.bestLeg(z.n, to, prof, P, C.places, C.sports); return `<button class="pchip" ${z.at}>${i + 1} · ${esc(z.name)}<b>${l ? Math.round(l.min) + " min" : "–"}</b></button>`; }).join("")}</div>` : "");
  }
  // senza visuale (v nullo): zone consigliate in verde, tutto il resto neutro. Con una visuale accesa: tutte le zone in piano, colorate anche se fuori budget; un'area vale la media delle sue zone
  function viewList(v, act, byArea, dark) {
    const out = [], cut = (typeof MAP3D !== "undefined" && MAP3D[cityKey]) || {}, ink = dark ? "rgba(255,255,255,.8)" : "#13242e", over = "rgba(19,36,46,.6)";
    (cut.land || []).forEach((p, i) => out.push({ shape: "l" + i, polys: [p], fill: dark ? "#33402f" : "#dcdccb" }));
    const plain = !v || v.plain, base = v ? (dark ? "#4a4234" : "#efe4cc") : dark ? "#45423d" : "#dfdcd5", mine = v ? SIGHT_ZONE : MY_ZONE;
    const topZ = plain ? (act ? act.zones.slice(0, 3) : state.result.top).map((x) => x.nil.id) : [], topA = plain && byArea ? AREAS.ok.slice(0, TOP) : [];
    const zcol = (n) => (plain ? (topZ.includes(n.id) ? mine : !v && n.id === state.selected ? SIGHT_ZONE : base) : viewCol(v, n[mview])), acol = (g) => (plain ? (topA.includes(g) ? mine : base) : viewCol(v, areaScore(g.a)));
    const zone = (n) => { const s = n.id === state.selected; out.push({ key: "z" + n.id, id: n.id, shape: "z" + n.id, polys: (cut.zones && cut.zones[n.id]) || [n.poly], fill: zcol(n), line: s ? ink : n.id === hover ? over : null, lw: s ? 2.6 : 2 }); };
    if (!byArea) { C.nils.forEach(zone); return out; }
    AREAS.all.forEach((g) => { if (g !== act) out.push({ key: "a" + g.a.id, id: g.a.ids[0], shape: "a" + g.a.id, polys: (cut.areas && cut.areas[g.a.id]) || g.a.polys, fill: act ? (dark ? "#2e2820" : v ? "#eadfc8" : "#eeebe4") : acol(g), line: !act && hover != null && AREA_OF[hover] === g.a ? over : null, lw: 2 }); });
    if (act) act.a.ids.forEach((id) => zone(C.nils.find((q) => q.id === id)));
    return out;
  }
  function reliefList(r, act, byArea, pct, dark) {
    if (viewNow()) return viewList(viewNow(), act, byArea, dark);
    if (mview !== ALL) return viewList(null, act, byArea, dark);
    const out = [], cut = (typeof MAP3D !== "undefined" && MAP3D[cityKey]) || {}, idle = dark ? "#2e2820" : "#eadfc8", grey = dark ? "#3b4c55" : "#d3d6d4";
    const soft = (c) => (dark ? shade(c, 0.6) : "rgb(" + rgbOf(c).map((v, i) => Math.round(v * 0.32 + [240, 230, 211][i] * 0.68)).join(",") + ")"), ink = dark ? "rgba(255,255,255,.8)" : "#13242e";
    (cut.land || []).forEach((p, i) => out.push({ shape: "l" + i, polys: [p], fill: dark ? "#33402f" : "#c3cfa4" }));
    const zone = (n, x, fill) => { const s = n.id === state.selected; out.push({ key: "z" + n.id, id: n.id, shape: "z" + n.id, polys: (cut.zones && cut.zones[n.id]) || [n.poly], fill: fill,
      hatch: x && (x.overBudget || x.excluded) && (state.selected == null || s), line: s ? ink : n.id === hover ? "rgba(19,36,46,.6)" : null, lw: s ? 2.6 : 2 }); };
    const off = (x) => !x || x.overBudget || x.excluded;
    if (!byArea) { C.nils.forEach((n) => {
      const x = byNil(n.id), s = n.id === state.selected, dim = state.selected != null && !s;
      zone(n, x, off(x) ? grey : dim ? soft(ramp(pct(x.total))) : ramp(pct(x.total)));
    }); return out; }
    const at = AREAS.ok.map((g) => g.best.total), apct = (v) => (at.length > 1 ? at.findIndex((q) => q >= v) / (at.length - 1) : 0);
    AREAS.all.forEach((g) => { if (g !== act) out.push({ key: "a" + g.a.id, id: g.a.ids[0], shape: "a" + g.a.id, polys: (cut.areas && cut.areas[g.a.id]) || g.a.polys,
      fill: act ? idle : g.best ? ramp(apct(g.best.total)) : grey, line: !act && hover != null && AREA_OF[hover] === g.a ? "rgba(19,36,46,.6)" : null, lw: 2 }); });
    if (act) { const zt = act.zones.map((x) => x.total); act.a.ids.forEach((id) => {
      const n = C.nils.find((q) => q.id === id), x = byNil(id), s = id === state.selected, dim = state.selected != null && !s, p = zt.length > 1 ? zt.indexOf(x ? x.total : 0) / (zt.length - 1) : 0;
      zone(n, x, off(x) ? grey : dim ? soft(ramp(p)) : ramp(p));
    }); }
    return out;
  }

  function drawMap() {
    const r = state.result;
    if (!r || !resize()) return;
    const dark = isDark(), bg = dark ? "#1f3a3d" : "#cfe6e4";
    const sorted = r.eligible.map((x) => x.total).sort((a, b) => a - b);
    const pct = (v) => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; } return sorted.length > 1 ? lo / (sorted.length - 1) : 0; };
    ctx.clearRect(0, 0, W, H);
    if (home && !camRaf && !demo && state.selected == null && state.area == null && !routeData()) {
      if (fitKey !== null && fitKey !== frameKey()) { glide(fitView); return; } // profilo cambiato: ci si sposta sulle nuove zone
      if (fitKey === null || (mapFull() && Math.abs(freeBox()[1] - fitAvail) > 10)) fitView();
    }
    const zl = isClose() ? L("Vista intera") : L("Le tue zone", "Your areas"); if ($("zreset").title !== zl) { $("zreset").title = zl; $("zreset").setAttribute("aria-label", zl); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // aree (se la città le ha): prima le aree intere, poi le zone della sola area aperta
    const byArea = !!AREAS && !routeData(), act = byArea && state.area != null ? groupOf(state.area) : null;
    drawRelief(reliefList(r, act, byArea, pct, dark), dark);
    drawBase(dark); outlineTop(act); outlineSelected(); mini = miniBox();
    const fs = W < 500 ? 12 : 13;
    // linee metro (reali, ATM) con i colori ufficiali
    const LC = C.metro.colors || { "1": "#e2231a", "2": "#00a650", "3": "#fcbe00", "4": "#0072bc", "5": "#9b8ac4" };
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const MSt = C.metro.stations, MP = C.metro.paths;
    if ($("show_metro").checked && MP) [["casing"], ["color"]].forEach(([pass]) => Object.keys(MP).forEach((ln) => MP[ln].forEach((path) => {
      ctx.beginPath();
      path.forEach((i, k) => { const p = proj(MSt[i].lat, MSt[i].lon); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.lineWidth = pass === "casing" ? (W < 500 ? 4.5 : 6) : (W < 500 ? 2.5 : 3.5);
      ctx.strokeStyle = pass === "casing" ? "rgba(255,255,255,.9)" : LC[ln] || "#13242e"; ctx.stroke();
    })));
    if ($("show_metro").checked) MSt.forEach((m) => {
      const p = proj(m.lat, m.lon), z = (W < 500 ? 2 : 2.6) * (MP ? 1 : 1.3);
      ctx.beginPath(); ctx.arc(p[0], p[1], z, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = MP ? 1.2 : 2;
      ctx.strokeStyle = m.l ? (m.l.length > 1 && cityKey !== "newyork" ? "#13242e" : LC[m.l[0]] || "#13242e") : m.k === "treno" ? "#6b4fa0" : "#e2231a"; ctx.stroke();
    });
    // centri sportivi degli sport scelti
    const chosen = [...new Set(allTrips().filter((t) => t.place && t.place.sport && t.perMonth > 0).map((t) => t.place.sport))];
    const sel = state.selected != null && byNil(state.selected);
    const used = new Set(sel ? sel.trips.filter((t) => t.facilityRef).map((t) => t.facilityRef) : []);
    if (!routeData() && ($("show_sport").checked || used.size)) chosen.forEach((k) => C.sports.forEach((f) => {
      if (!$("show_sport").checked && !used.has(f)) return;
      if (f.c !== k) return;
      const p = proj(f.lat, f.lon), big = used.has(f), rr = big ? 6 : (W < 500 ? 2.6 : 3.2);
      ctx.beginPath(); ctx.arc(p[0], p[1], rr, 0, 7); ctx.fillStyle = SPORT_COLORS[k]; ctx.fill();
      ctx.lineWidth = big ? 2.5 : 1; ctx.strokeStyle = "#fff"; ctx.stroke();
    }));
    // luoghi (nascosti quando si mostra un tragitto)
    if (!routeData()) allTrips().forEach((t) => {
      const pl = typeof t.place === "string" ? C.places[t.place] : t.place;
      if (!pl || pl.hub) return;
      const raw = placePt(pl), p = edgeClamp(raw);
      if (act && (raw[0] !== p[0] || raw[1] !== p[1])) return; // dentro un'area i luoghi lontani non servono
      pin(p[0], p[1], duo() ? DUO_COL[t.who || 0] : ACC());
    });
    drawRoute();
    // classifica: numero + nome
    ctx.textBaseline = "middle";
    if (byArea) drawAreaLabels(act, fs);
    if (!byArea) {
      taken = controls(); if (!routeData()) placeTags().forEach((g) => taken.push([g.p[0] - 11, g.p[1] - 30, 22, 32], g.box));
      const first = (x) => x.nil.name.split(" - ")[0], twin = (x) => r.top.some((y) => y !== x && first(y) === first(x)); // "Sants" e "Sants - Badal": nome intero
      drawPills(routeData() ? [] : r.top.map((x) => ({ key: "z" + x.nil.id, id: x.nil.id, at: zonePt(x.nil), name: twin(x) ? x.nil.name.replace(/ - /g, "-") : first(x), x: x })), taken);
    }
    drawSights(fs, dark);
    drawBaseNames(fs, dark);
    // nomi dei luoghi (sopra a tutto)
    placeTags().forEach((g) => {
      ctx.font = `800 ${fs}px Overpass, system-ui`; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = dark ? "#1b1612" : "#fffaf1"; ctx.lineJoin = "round";
      ctx.strokeText(g.lab, g.x, g.y); ctx.fillStyle = duo() ? DUO_COL[g.who] : ACC(); ctx.fillText(g.lab, g.x, g.y);
    });
    drawMini(act); drawNorth();
  }
  // riquadri occupati da pulsanti, bussola e città in piccolo: i nomi non ci finiscono sotto
  function controls() {
    const r = cv.getBoundingClientRect(), box = [...document.querySelectorAll(".mapwrap .zoom")].concat(north).map((e) => { const q = e.getBoundingClientRect(); return [q.left - r.left - 4, q.top - r.top - 4, q.width + 8, q.height + 8]; });
    return mini ? box.concat([[mini.x - 4, mini.y - 4, mini.w + 8, mini.h + 8]]) : box;
  }

  // nomi dei luoghi: uno solo per punto, accorciati se lunghi, senza coprirsi né uscire dalla mappa
  const cutText = (s, w) => { if (ctx.measureText(s).width <= w) return s; while (s.length > 3 && ctx.measureText(s + "…").width > w) s = s.slice(0, -1); return s.trimEnd() + "…"; };
  const hits = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
  function placeTags() {
    if (routeData()) return [];
    const act = AREAS && state.area != null, fs = W < 500 ? 12 : 13, by = new Map();
    allTrips().forEach((t) => {
      const pl = typeof t.place === "string" ? C.places[t.place] : t.place; if (!pl || pl.hub) return;
      const raw = placePt(pl), p = edgeClamp(raw), out = p[0] !== raw[0] || p[1] !== raw[1]; if (out && act) return;
      const k = Math.round(p[0] / 6) + ":" + Math.round(p[1] / 6), g = by.get(k) || { who: t.who || 0, p: p, names: [], arr: out ? " " + arrow(raw) : "" };
      const nm = tripName(t); if (!g.names.includes(nm)) g.names.push(nm); by.set(k, g);
    });
    const list = [...by.values()], boxes = list.map((g) => [g.p[0] - 11, g.p[1] - 30, 22, 32]), right = W - (mapFull() ? 62 : 6);
    // i nomi non coprono i numeri della classifica
    (AREAS ? (act ? [] : AREAS.ok.slice(0, TOP).map((g) => g.a)) : state.result.top.map((x) => x.nil)).forEach((n) => { const p = n.polys ? areaPt(n) : zonePt(n); boxes.push([p[0] - 12, p[1] - 12, 24, 24]); });
    ctx.save(); ctx.font = `800 ${fs}px Overpass, system-ui`;
    list.forEach((g) => {
      g.lab = cutText(g.names.join(" · "), Math.min(170, W * 0.42)) + g.arr;
      const w = ctx.measureText(g.lab).width, h = fs * 1.4;
      const at = [[0, -38], [0, 13], [w / 2 + 15, -16], [-w / 2 - 15, -16], [0, -54], [0, 29]].map((d) => {
        const x = Math.max(w / 2 + 6, Math.min(Math.max(right - w / 2, w / 2 + 6), g.p[0] + d[0])), y = Math.max(h, Math.min(H - h, g.p[1] + d[1]));
        return { x: x, y: y, box: [x - w / 2 - 2, y - h / 2, w + 4, h] };
      });
      const c = at.find((q) => !boxes.some((b) => hits(q.box, b))) || at[0];
      g.x = c.x; g.y = c.y; g.box = c.box; boxes.push(c.box);
    });
    ctx.restore();
    return list;
  }

  // le zone consigliate: un'etichetta sola con numero, nome e minuti verso il luogo più frequentato, accanto alla zona. Il numero sta solo lì, non anche sulla zona.
  // da lontano, tra i luoghi da vedere o dove non c'è posto resta il solo numero. boxes = riquadri occupati, che si allunga
  let pillHits = [], pillLast = {};
  function drawPills(list, boxes) {
    pillHits = [];
    const small = W < 500, h = small ? 28 : 30, rad = small ? 10 : 11, fs = small ? 13 : 14, near = (isClose() || S > S0 * 1.35) && !sightsOn(), [t, b] = mapFull() ? [Math.max(H < 300 ? 60 : 0, freeBox()[0]), H - $("msheet").offsetHeight - 6] : [50, H - 4];
    const F = (w, k) => `${w} ${k}px Overpass, system-ui`;
    const disc = (p, n) => {
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.3)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7); ctx.fillStyle = "#13242e"; ctx.fill(); ctx.restore();
      ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = F(800, fs - 1); ctx.textAlign = "center"; ctx.fillText(String(n), p[0], p[1] + 1);
    };
    const it = list.map((o, i) => {
      const at = BLOCKS.filter((k) => k.b.key === o.key).map((k) => k.g.q.map((v) => [OX + v[0] * S, OY + v[1] * S])), all = at.flat(), xs = all.map((v) => v[0]), ys = all.map((v) => v[1]);
      const big = at.slice().sort((p, q) => q.length - p.length)[0] || [], mid = big.length ? [big.reduce((a, v) => a + v[0], 0) / big.length, big.reduce((a, v) => a + v[1], 0) / big.length] : o.at;
      const step = Math.max(1, Math.ceil(all.length / 60)), pts = []; at.forEach((q) => q.forEach((v, k) => { if (k % step) return; const z = q[(k + step) % q.length] || q[0]; pts.push(v, [(v[0] + z[0]) / 2, (v[1] + z[1]) / 2]); })); // bordo semplificato, per misurare le distanze
      return Object.assign({ at0: at, pts: pts.length ? pts : [o.at], n: i + 1, bb: all.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [o.at[0], o.at[1], o.at[0], o.at[1]], c: big.length && inPoly(mid, big) ? mid : o.at }, o);
    });
    // distanza minima: 12 px tra due etichette, 8 da segnaposti, nomi e pulsanti
    const grow = (q, g) => [q[0] - g, q[1] - g, q[2] + g * 2, q[3] + g * 2];
    const alone = [], tags = [];
    it.forEach((o) => {
      const [x0, y0, x1, y1] = o.bb; o.on = x1 > 0 && x0 < W && y1 > t - 30 && y0 < b; // almeno in parte sullo schermo
      if (!near) alone.push(o); else if (o.on) tags.push(o);
    });
    // tutti i posti possibili per un'etichetta, con un costo: vicino alla sua zona è meglio, sopra una zona è peggio
    const spotsOf = (o, m) => {
      const [x0, y0, x1, y1] = o.bb, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = o.w[m ? 1 : 0], out = [];
      const add = (x, y, cost) => {
        const q = [Math.max(8, Math.min(W - w - 8, x)), y, w, h]; if (q[1] < t || q[1] + h > b || boxes.some((z) => hits(z, grow(q, 8)))) return;
        let k = cost * 0.3, own = 0, other = 1e9;
        tags.forEach((z) => {
          let d = 1e9; z.pts.forEach((v) => { d = Math.min(d, Math.hypot(Math.max(q[0] - v[0], v[0] - q[0] - w, 0), Math.max(q[1] - v[1], v[1] - q[1] - h, 0))); });
          if (!d || z.at0.some((g) => inPoly([q[0] + w / 2, q[1] + h / 2], g))) k += z === o ? 45 : 90;
          if (z === o) own = d; else other = Math.min(other, d);
        });
        k += own + (own > other - 6 ? 70 : 0); // dev'essere chiaro a quale zona appartiene
        if (o.last && Math.hypot(q[0] - o.c[0] - o.last[0], q[1] - o.c[1] - o.last[1]) > 12) k += 14; // spostando la mappa le etichette non saltano di qua e di là
        q.far = own > 14 || own > other - 6; out.push({ q: q, k: k });
      };
      [7, 18, 32, 48].forEach((g) => { [0.5, 0.3, 0.7, 0.12, 0.88].forEach((f) => { const c = g + Math.abs(f - 0.5) * 20; add(cx - w * f, y0 - h - g, c); add(cx - w * f, y1 + g, c + 2); }); add(x1 + g, cy - h / 2, g + 4); add(x0 - w - g, cy - h / 2, g + 4); });
      [0.5, 0.8, 0.2].forEach((f) => add(cx - w * f, cy - h / 2, 40));
      o.pts.filter((v, i) => i % Math.ceil(o.pts.length / 14) === 0).forEach((v) => [8, 20].forEach((g) => { add(v[0] - w / 2, v[1] - h - g, g); add(v[0] - w / 2, v[1] + g, g); add(v[0] + g, v[1] - h / 2, g); add(v[0] - w - g, v[1] - h / 2, g); })); // e tutto attorno al bordo
      return out.sort((p, q) => p.k - q.k).slice(0, 24);
    };
    tags.forEach((o) => {
      const trip = o.x.people ? null : o.x.trips.filter((q) => q.perMonth > 0).sort((p, q) => q.perMonth - p.perMonth)[0];
      o.mn = trip ? trip.oneWayMin + " min" : ""; ctx.font = F(800, fs); o.nm = cutText(o.name.replace(/ \(.*\)$/, ""), W < 360 ? 100 : small ? 124 : 180); o.w1 = ctx.measureText(o.nm).width; ctx.font = F(600, fs - 1);
      const w = rad * 2 + 13 + o.w1 + 12; o.w = [w, w + (o.mn ? 7 + ctx.measureText(o.mn).width : 0)]; o.last = pillLast[o.key];
    });
    // si scelgono insieme, così la prima non toglie il posto alle altre; se non ci stanno si rinuncia ai minuti, poi all'ultima etichetta
    let best = null, use = tags.slice(), mins = true;
    while (use.length && !best) {
      const all = use.map((o) => spotsOf(o, mins));
      const go = (n, got, k) => {
        if (best && k >= best.k) return; if (n === use.length) { best = { k: k, at: got.slice() }; return; }
        for (const c of all[n]) if (!got.some((g) => hits(g, grow(c.q, 12)))) { got.push(c.q); go(n + 1, got, k + c.k); got.pop(); }
      };
      go(0, [], 0); if (best) break;
      if (mins) mins = false; else { mins = true; alone.push(use.pop()); }
    }
    const put = best ? use.map((o, i) => ({ o: o, q: best.at[i] })) : [];
    pillLast = {}; put.forEach(({ o, q }) => { pillLast[o.key] = [q[0] - o.c[0], q[1] - o.c[1]]; });
    put.forEach(({ o, q }) => { // un filo sottile solo quando non sarebbe chiaro a quale zona appartiene
      if (!q.far) return; const x = Math.max(q[0] + h / 2, Math.min(q[0] + q[2] - h / 2, o.c[0])), y = q[1] + h / 2;
      [["#fffaf1", 4], ["#13242e", 1.8]].forEach(([c, lw]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(o.c[0], o.c[1]); ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.lineCap = "round"; ctx.stroke(); });
      ctx.beginPath(); ctx.arc(o.c[0], o.c[1], 3.2, 0, 7); ctx.fillStyle = "#13242e"; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = "#fffaf1"; ctx.stroke();
    });
    put.forEach(({ o, q }) => {
      const y = q[1] + h / 2; boxes.push(grow(q, 5)); pillHits.push({ box: q, id: o.id });
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,.24)"; ctx.shadowBlur = 9; ctx.shadowOffsetY = 2; roundRect(q[0], q[1], q[2], h, h / 2); ctx.fillStyle = "#fffaf1"; ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(q[0] + rad + 4, y, rad, 0, 7); ctx.fillStyle = "#13242e"; ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = F(800, fs - 1); ctx.textAlign = "center"; ctx.fillText(String(o.n), q[0] + rad + 4, y + 1);
      ctx.textAlign = "left"; ctx.fillStyle = "#13242e"; ctx.font = F(800, fs); ctx.fillText(o.nm, q[0] + rad * 2 + 11, y + 1);
      if (mins && o.mn) { ctx.fillStyle = "#6b6257"; ctx.font = F(600, fs - 1); ctx.fillText(o.mn, q[0] + rad * 2 + 18 + o.w1, y + 1); }
    });
    // numeri da soli: nel posto libero più vicino alla loro zona
    alone.sort((p, q) => p.n - q.n).forEach((o) => {
      let p = null; for (let r = 0; r <= 60 && !p; r += 6) for (let a = 0; a < 12 && !p; a++) { const c = [o.at[0] + Math.cos(a * Math.PI / 6) * r, o.at[1] + Math.sin(a * Math.PI / 6) * r]; if (!boxes.some((z) => hits(z, [c[0] - rad - 3, c[1] - rad - 3, rad * 2 + 6, rad * 2 + 6]))) p = c; }
      p = p || o.at; disc(p, o.n); boxes.push([p[0] - rad, p[1] - rad, rad * 2, rad * 2]);
    });
    put.forEach(({ o }) => { const [x0, y0, x1, y1] = o.bb, m = (x1 - x0) * 0.15, k = (y1 - y0) * 0.15; boxes.push([x0 + m, y0 + k, x1 - x0 - 2 * m, y1 - y0 - 2 * k]); }); // niente nomi di vie sopra le zone consigliate
  }
  // numeri e nomi delle aree; dentro un'area aperta, quelli delle sue zone
  function drawAreaLabels(act, fs) {
    const boxes = taken = controls(), R = `600 ${fs - 1}px Overpass, system-ui`;
    placeTags().forEach((g) => boxes.push([g.p[0] - 11, g.p[1] - 30, 22, 32], g.box));
    // scrive il nome nel primo posto libero; se non ce n'è, lo salta (si legge ingrandendo)
    const text = (s, p, offs, font, col) => {
      ctx.font = font; const w = ctx.measureText(s).width, box = (q) => [q[0] - w / 2 - 3, q[1] - fs * 0.7, w + 6, fs * 1.4];
      const c = offs.map((d) => [p[0], p[1] + d]).find((q) => { const b = box(q); return b[0] > 2 && b[0] + b[2] < W - 2 && b[1] > 0 && b[1] + b[3] < H && !boxes.some((o) => hits(b, o)); });
      if (!c) return;
      boxes.push(box(c));
      ctx.textAlign = "center"; ctx.lineJoin = "round"; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(255,250,241,.92)"; ctx.strokeText(s, c[0], c[1]); ctx.fillStyle = col; ctx.fillText(s, c[0], c[1]);
    };
    const mapName = (n) => { const s = n.split(" · ")[0]; return s.length > 26 ? s.split("-")[0] : s; }; // sulla mappa basta il primo nome di "A-B-C"
    if (act) {
      const pos = (id) => { const n = C.nils.find((q) => q.id === id); return zonePt(n); };
      drawPills(act.zones.slice(0, 3).map((x) => ({ key: "z" + x.nil.id, id: x.nil.id, at: pos(x.nil.id), name: mapName(x.nil.name), x: x })), boxes);
      [...act.zones.map((x) => x.nil.id), ...act.a.ids].filter((id, i, l) => l.indexOf(id) === i && !act.zones.slice(0, 3).some((x) => x.nil.id === id)).forEach((id) => text(mapName(C.nils.find((q) => q.id === id).name), pos(id), [0, 14, -14], R, "#13242e"));
      C.areas.list.forEach((a) => { if (a.id !== act.a.id) text(a.names[0], areaPt(a), [0], R, "#7d705e"); });
      return;
    }
    const top = AREAS.ok.slice(0, TOP);
    drawPills(top.map((g) => ({ key: "a" + g.a.id, id: g.a.ids[0], at: areaPt(g.a), name: g.a.names[0], x: g.best })), boxes);
    const known = sightsOn() ? [] : C.areas.landmarks.map((n) => C.areas.list.find((a) => a.names[0] === n)), rest = S > S0 * 1.4 ? C.areas.list : [];
    [...known, ...rest].forEach((a, i, l) => { if (l.indexOf(a) === i && !top.some((g) => g.a === a)) text(a.names[0], areaPt(a), [0], R, "#3c342a"); });
  }

  function canvasXY(e) {
    const rect = cv.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top, rect];
  }
  function inPoly(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
  function nilAt(x, y) { // un'etichetta vale la sua zona, anche se ne copre un'altra
    const p = routeData() ? null : pillHits.find((q) => hits([x, y, 0, 0], q.box));
    return p ? C.nils.find((n) => n.id === p.id) : blockAt(x, y);
  }
  cv.addEventListener("click", (e) => {
    if (dragged) { dragged = false; return; } // era uno spostamento, non un tocco
    const xy = canvasXY(e);
    if (state.picking >= 0) {
      const p = unproj(xy[0], xy[1]), t = state.trips[state.picking];
      t.place = { name: t.label || "Punto sulla mappa", lat: p.lat, lon: p.lon, egressMin: 5 };
      endPick(true);
      return;
    }
    if (mini && hits([xy[0], xy[1], 0, 0], [mini.x, mini.y, mini.w, mini.h])) { seeCity(true); return; }
    const sg = sightAt(xy[0], xy[1], 22);
    if (sg) { state.sight = sg.i; state.selected = null; renderSheet(); drawMap(); return; }
    state.sight = null;
    const n = nilAt(xy[0], xy[1]);
    if (AREAS && !routeData()) { // primo tocco: apre l'area; dentro l'area: sceglie la zona
      const a = n && AREA_OF[n.id];
      if (!a || a.id !== state.area) { openArea(a ? a.id : null); return; }
      state.selected = n.id; renderSheet(); drawMap(); return;
    }
    state.selected = n ? n.id : null;
    renderSheet();
    // sul telefono il pannello copre la metà bassa: la zona scelta si sposta in alto
    glide(() => { if (n && mapFull()) { const p = proj(n.lat, n.lon); if (p[1] > H * 0.3) OY -= p[1] - H * 0.27; } });
  });
  cv.addEventListener("mousemove", (e) => {
    if (matchMedia("(hover:none)").matches) return; // sul telefono il nome è già nel pannello: il riquadro coprirebbe la zona toccata
    const xy = canvasXY(e), tip = $("tip"), n = nilAt(xy[0], xy[1]), x = n && byNil(n.id);
    const h = n ? n.id : null;
    if (h !== hover) { hover = h; drawMap(); }
    if (!x) { tip.style.display = "none"; return; }
    const ag = AREAS && !routeData() && AREA_OF[n.id].id !== state.area && groupOf(AREA_OF[n.id].id);
    tip.innerHTML = ag ? `<b>${esc(areaName(ag.a))}</b><br>${partName(ag.a)}, ${esc(areaRef(ag.a))}<br>${ag.best ? M.fmtEur(spend(ag.best)) + L("/mese", "/month") : `<span class='est'>${L("fuori budget", "over budget")}</span>`}` : `<b>${esc(x.nil.name)}</b><br>${M.fmtEur(spend(x))}${L("/mese", "/month")}${x.excluded ? ` · <span class='est'>${L("esclusa", "excluded")} (${exclText(x.excluded)})</span>` : x.overBudget ? ` · <span class='est'>${L("fuori budget", "over budget")}</span>` : ""}`;
    const sg = sightAt(xy[0], xy[1], 14); if (sg) tip.innerHTML = `<b>${esc(sg.q[0])}</b><br>${L(SIGHT_KIND[sg.q[3]])}`;
    else if (viewNow() && scored()) tip.innerHTML += `<br>${L(VIEWS[mview].n)} ${viewBar(ag ? areaScore(ag.a) : n[mview])}`;
    tip.style.display = "block";
    tip.style.left = Math.min(xy[0] + 14, xy[2].width - 210) + "px";
    tip.style.top = (xy[1] + 14) + "px";
  });
  cv.addEventListener("mouseleave", () => { $("tip").style.display = "none"; if (hover != null) { hover = null; drawMap(); } });

  // ---------- schede zona
  // indicatore sicurezza: 5 tacche colorate (rosso basso, ocra medio, verde alto)
  function safetyHTML(n) {
    const s = n.safety || 3, col = s <= 2 ? "#b03430" : s === 3 ? "#d99a2b" : "#2f6f5e";
    return `<span class="sbar" role="img" aria-label="${s}/5">${[1, 2, 3, 4, 5].map((k) => `<i${k <= s ? ` style="background:${col}"` : ""}></i>`).join("")}</span>`;
  }

  // ---------- tragitto sulla mappa
  const routeCache = {};
  // testo scuro sulle linee chiare (Circle gialla, H&C rosa…), bianco sulle altre
  function inkFor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return "#fff";
    const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? "#1d1a16" : "#fff";
  }
  function lineName(ln) { return cityKey === "milano" ? "M" + ln : ln; }
  // percorso in metro tra due stazioni: Dijkstra su (stazione, linea) con cambi
  function metroPath(fi, ti) {
    const key = cityKey + fi + ">" + ti; if (routeCache[key] !== undefined) return routeCache[key];
    const MSt = C.metro.stations, MP = C.metro.paths, MM = C.metro.min; if (!MP) return (routeCache[key] = null);
    const HP = C.params.orari && C.params.orari.t.hop, half = (ln) => { const f = lineFreq(ln); return f ? f.h / 2 : 3; };
    const adj = {}, add = (a, b, w) => { (adj[a] = adj[a] || []).push([b, w]); };
    const byStation = {};
    Object.keys(MP).forEach((ln) => MP[ln].forEach((path, pi) => path.forEach((s, k) => {
      (byStation[s] = byStation[s] || new Set()).add(ln);
      if (k) { const a = path[k - 1], b = s, d = M.haversineKm(MSt[a], MSt[b]), w = HP && HP[ln] ? HP[ln][pi][k - 1] : Math.max(1, (MM && MM[a][b] < 99 ? MM[a][b] : d / 0.5 * 60 / 60 * 2)); add(a + "|" + ln, b + "|" + ln, w); add(b + "|" + ln, a + "|" + ln, w); }
    })));
    const ids = Object.keys(byStation).map(Number);
    ids.forEach((s) => { const ls = [...byStation[s]]; ls.forEach((l1) => ls.forEach((l2) => { if (l1 !== l2) add(s + "|" + l1, s + "|" + l2, 2 + half(l2)); })); });
    // stazioni vicine con nomi/indici diversi (complessi): cambio a piedi
    ids.forEach((s) => ids.forEach((t) => { if (s < t && M.haversineKm(MSt[s], MSt[t]) < 0.3) { byStation[s].forEach((l1) => byStation[t].forEach((l2) => { add(s + "|" + l1, t + "|" + l2, 3 + half(l2)); add(t + "|" + l2, s + "|" + l1, 3 + half(l1)); })); } }));
    const dist = {}, prev = {}, todo = new Set();
    (byStation[fi] || []).forEach((l) => { dist[fi + "|" + l] = half(l); todo.add(fi + "|" + l); });
    let endNode = null;
    while (todo.size) {
      let u0 = null; todo.forEach((n) => { if (u0 === null || dist[n] < dist[u0]) u0 = n; }); todo.delete(u0);
      if (+u0.split("|")[0] === ti) { endNode = u0; break; }
      (adj[u0] || []).forEach(([v, w]) => { if (dist[v] === undefined || dist[u0] + w < dist[v]) { dist[v] = dist[u0] + w; prev[v] = u0; todo.add(v); } });
    }
    if (!endNode) return (routeCache[key] = null);
    const nodes = []; for (let n = endNode; n; n = prev[n]) nodes.unshift(n);
    const segs = [];
    nodes.forEach((n) => {
      const [s, l] = n.split("|"), last = segs[segs.length - 1];
      if (last && last.ln === l) last.st.push(+s); else segs.push({ ln: l, st: [+s] });
    });
    // segmenti senza fermate (solo un cambio, o un corridoio fino alla stazione accanto): non sono corse
    const rides = segs.filter((sg) => sg.st.length > 1), out = rides.length ? rides : segs.slice(0, 1);
    return (routeCache[key] = out);
  }
  function routeData() {
    const rt = state.route; if (!rt || !state.result || rt.city !== cityKey) return null;
    const x = byNil(rt.z), t = x && x.trips[rt.t]; if (!t || !t.dest) return null;
    return { x, t };
  }
  function drawRoute() {
    const d = routeData(); if (!d) return;
    const { x, t } = d, MSt = C.metro.stations, LC = C.metro.colors || { "1": "#e2231a", "2": "#00a650", "3": "#fcbe00", "4": "#0072bc", "5": "#9b8ac4" };
    const o = proj(x.nil.lat, x.nil.lon), de = proj(t.dest.lat, t.dest.lon);
    const dash = (a, b, col, w, pat) => { ctx.save(); ctx.setLineDash(pat); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.restore(); };
    const tags = [], tag = (p, text, col, must) => tags.push({ p: p, text: text, col: col || "#2c2218", must: must });
    const drawTags = () => {
      const right = W - (mapFull() ? 62 : 4), boxes = [];
      ctx.save(); ctx.font = "700 12px Overpass, system-ui"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      tags.sort((a, b) => (b.must ? 1 : 0) - (a.must ? 1 : 0)).forEach((g) => {
        const s = cutText(g.text, Math.min(180, W * 0.5)), w = ctx.measureText(s).width + 12;
        const at = [[10, -10], [-w - 10, -10], [-w / 2, -32], [-w / 2, 12], [10, 12], [10, -32]].map((d) => [Math.max(4, Math.min(right - w, g.p[0] + d[0])), Math.max(4, Math.min(H - 24, g.p[1] + d[1])), w, 20]);
        const own = (q) => g.p[0] > q[0] - 5 && g.p[0] < q[0] + w + 5 && g.p[1] > q[1] - 5 && g.p[1] < q[1] + 25; // non coprire il proprio punto
        const q = at.find((c) => !own(c) && !boxes.some((b) => hits(c, b))) || (g.must && at[0]); if (!q) return;
        boxes.push(q); roundRect(q[0], q[1], w, 20, 10); ctx.fillStyle = g.col; ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillText(s, q[0] + 6, q[1] + 10.5);
      });
      ctx.restore();
    };
    const dot = (p, col) => { ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke(); };
    const metro = t.route && metroPath(t.route.fi, t.route.ti);
    if (metro && /^metro/.test(t.mode)) {
      const s0 = proj(MSt[t.route.fi].lat, MSt[t.route.fi].lon), s1 = proj(MSt[t.route.ti].lat, MSt[t.route.ti].lon);
      dash(o, s0, "#2c2218", 3, [2, 6]); dash(s1, de, "#2c2218", 3, [2, 6]);
      metro.forEach((sg) => {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        [["rgba(255,255,255,.95)", 9], [LC[sg.ln] || "#2c2218", 5.5]].forEach(([c, w]) => {
          ctx.beginPath(); sg.st.forEach((s, k) => { const p = proj(MSt[s].lat, MSt[s].lon); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
          ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
        });
      });
      metro.forEach((sg, i) => {
        const a = proj(MSt[sg.st[0]].lat, MSt[sg.st[0]].lon);
        dot(a, LC[sg.ln] || "#2c2218");
        if (i > 0) tag(a, "↔ " + MSt[sg.st[0]].n);
      });
      dot(s1, "#2c2218");
    } else {
      const col = /^bus/.test(t.mode) ? "#e0a43a" : /^bici/.test(t.mode) ? "#2f6f5e" : /^auto/.test(t.mode) ? "#6e6150" : "#2c2218";
      dash(o, de, col, 5, /^piedi/.test(t.mode) ? [2, 7] : /^bus/.test(t.mode) ? [14, 8] : [1, 0]);
      const mid = [(o[0] + de[0]) / 2, (o[1] + de[1]) / 2];
      tag(mid, tripMode(t) + " · " + (t.oneWayMin - (t.hub ? t.hub.min : 0)) + " min", col);
    }
    dot(o, ACC());
    ctx.beginPath(); ctx.arc(de[0], de[1], 8, 0, 7); ctx.fillStyle = "#2c2218"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.beginPath(); ctx.arc(de[0], de[1], 3, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
    tag(o, x.nil.name.split(" - ")[0], ACC(), true); tag(de, t.hub ? placeLabel(t.hub.at).split(" (")[0] : tripName(t), "#2c2218", true);
    drawTags();
  }
  function routeText() {
    const d = routeData(); if (!d) return "";
    const { x, t } = d, MSt = C.metro.stations;
    const head = `${esc(x.nil.name)} → <b>${esc(tripName(t))}</b> · ${t.oneWayMin} min`;
    const metro = t.route && /^metro/.test(t.mode) && metroPath(t.route.fi, t.route.ti);
    const fq = tripFreq(t), freq = fq ? " · " + freqHTML(fq) : "";
    const link = t.hub ? esc(DD_X("note", t.hub.note, t.hub.note)) : "";
    if (!metro) return head + ` · ${esc(tripMode(t))}${link && " + " + link}${freq}`;
    const steps = metro.map((sg, i) => `<span class="rl" style="background:${lineCol(sg.ln)};color:${inkFor(lineCol(sg.ln))}">${esc(lineName(sg.ln))}</span> ${esc(MSt[sg.st[0]].n)} → ${esc(MSt[sg.st[sg.st.length - 1]].n)} <span class="small">(${sg.st.length === 2 ? L("1 fermata") : L("{n} fermate", undefined, { n: sg.st.length - 1 })})</span>`);
    return head + freq + `<br>${L("A piedi fino a {s}", undefined, { s: esc(MSt[t.route.fi].n) })} → ` + steps.join(` → ${L("cambio")} → `) + ` → ${link || L("a piedi fino a destinazione")}`;
  }
  function renderRouteInfo() {
    const box = $("routeInfo"); if (!box) return;
    const html = routeText();
    box.style.display = html ? "block" : "none";
    document.body.classList.toggle("routeon", !!html);
    box.innerHTML = html ? `<div>${html}</div><button id="routeOff">${L("Nascondi tragitto")}</button>` : "";
    const b = $("routeOff"); if (b) b.onclick = () => { state.route = null; renderRouteInfo(); drawMap(); renderResults(); renderSheet(); };
    syncSheet();
  }
  function fitRoute() {
    const d = routeData(); if (!d) return;
    const MSt = C.metro.stations, pts = [[d.x.nil.lat, d.x.nil.lon], [d.t.dest.lat, d.t.dest.lon]];
    if (d.t.route) { pts.push([MSt[d.t.route.fi].lat, MSt[d.t.route.fi].lon], [MSt[d.t.route.ti].lat, MSt[d.t.route.ti].lon]); }
    fitCity();
    const ps = pts.map((p) => proj(p[0], p[1])), xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
    const bw = Math.max(16, Math.max(...xs) - Math.min(...xs)), bh = Math.max(16, Math.max(...ys) - Math.min(...ys)), pad = 70;
    const Hv = mapFull() ? H * 0.42 : H, Cy = mapFull() ? H * 0.24 : H / 2; // sul telefono resta sopra il pannello
    const f = Math.max(1, Math.min(8, Math.min((W - 2 * pad) / bw, (Hv - pad) / bh)));
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const k0 = (cx - OX) / S, k1 = (cy - OY) / S; S *= f; OX = W / 2 - k0 * S; OY = Cy - k1 * S;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-route]"); if (!b) return;
    const [z, ti] = b.dataset.route.split(":").map(Number);
    state.route = { z: z, t: ti, city: cityKey }; state.selected = z;
    show("v-map"); renderRouteInfo(); renderSheet(); renderResults();
    resize(); fitRoute(); drawMap(); window.scrollTo(0, 0);
  });
  // ---------- il mese in viaggio (pagina zona): ore per mezzo, con corsie animate
  const ACT_SVG = {
    walk: '<svg viewBox="0 0 40 44"><g stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"><circle cx="20" cy="7" r="5" fill="currentColor" stroke="none"/><path d="M20 13v14"/><path class="armA" d="M20 15v11"/><path class="armB" d="M20 15v11"/><path class="legA" d="M20 26v15"/><path class="legB" d="M20 26v15"/></g></svg>',
    bike: '<svg viewBox="0 0 60 44"><g stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"><g class="wh" style="transform-origin:12px 33px"><circle cx="12" cy="33" r="9"/><path d="M12 24v18M3 33h18" stroke-width="1.2"/></g><g class="wh" style="transform-origin:48px 33px"><circle cx="48" cy="33" r="9"/><path d="M48 24v18M39 33h18" stroke-width="1.2"/></g><path d="M12 33l14-12h14l8 12M26 21l6 12h-6M38 21l-2-7"/><circle cx="31" cy="6" r="4.5" fill="currentColor" stroke="none"/><path d="M31 11l-6 11M30 14l10 2"/><path class="ped" d="M26 22l4 11"/></g></svg>',
    metro: '<svg viewBox="0 0 170 44"><g><rect x="2" y="8" width="52" height="28" rx="7" fill="var(--acc)"/><rect x="58" y="8" width="52" height="28" rx="3" fill="var(--acc)"/><rect x="114" y="8" width="54" height="28" rx="7" fill="var(--acc)"/><g fill="#fbf0de"><rect x="9" y="14" width="10" height="9" rx="2"/><rect x="23" y="14" width="10" height="9" rx="2"/><rect x="37" y="14" width="10" height="9" rx="2"/><rect x="64" y="14" width="10" height="9" rx="2"/><rect x="78" y="14" width="10" height="9" rx="2"/><rect x="92" y="14" width="10" height="9" rx="2"/><rect x="120" y="14" width="10" height="9" rx="2"/><rect x="134" y="14" width="10" height="9" rx="2"/><rect x="150" y="14" width="12" height="9" rx="2"/></g><rect x="2" y="29" width="166" height="3" fill="rgba(0,0,0,.18)"/><g fill="var(--ink)"><circle cx="16" cy="38" r="3.5"/><circle cx="42" cy="38" r="3.5"/><circle cx="72" cy="38" r="3.5"/><circle cx="98" cy="38" r="3.5"/><circle cx="128" cy="38" r="3.5"/><circle cx="154" cy="38" r="3.5"/></g></g></svg>',
    bus: '<svg viewBox="0 0 84 44"><rect x="2" y="6" width="80" height="30" rx="7" fill="#e0a43a"/><g fill="#fbf0de"><rect x="8" y="12" width="12" height="10" rx="2"/><rect x="24" y="12" width="12" height="10" rx="2"/><rect x="40" y="12" width="12" height="10" rx="2"/><rect x="56" y="12" width="12" height="10" rx="2"/><rect x="71" y="12" width="9" height="16" rx="2"/></g><g fill="var(--ink)"><circle cx="20" cy="37" r="4.5"/><circle cx="64" cy="37" r="4.5"/></g></svg>',
    car: '<svg viewBox="0 0 64 44"><path d="M3 32v-8l8-2 8-9h22l9 9 8 2v8z" fill="#6e6150"/><path d="M21 15h9v8H15zM33 15h8l6 8H33z" fill="#fbf0de"/><g fill="var(--ink)"><circle cx="17" cy="33" r="5"/><circle cx="48" cy="33" r="5"/></g></svg>'
  };
  const MODE_META = { metro: ["Metro", "var(--acc)"], bus: ["Bus/tram", "#e0a43a"], walk: ["A piedi", "#2f6f5e"], bike: ["Bici", "#3f8fa8"], car: ["Auto", "#6e6150"] };
  const modeCat = (m) => (/^piedi/.test(m) ? "walk" : /^bici/.test(m) ? "bike" : /^auto/.test(m) ? "car" : /^(metro|treno)/.test(m) ? "metro" : "bus");
  function fmtDur(min) {
    min = Math.round(min); const h = Math.floor(min / 60), m = min % 60;
    return h ? h + " h" + (m ? " " + m + " min" : "") : m + " min";
  }
  function timeHTML(x) {
    const agg = {}; let total = 0;
    x.trips.forEach((t) => { if (!(t.perMonth > 0)) return; const c = modeCat(t.mode), min = t.oneWayMin * t.perMonth * 2; const a = (agg[c] = agg[c] || { min: 0, n: 0 }); a.min += min; a.n += t.perMonth * 2; total += min; });
    if (!total) return "";
    const cats = Object.keys(agg).sort((a, b) => agg[b].min - agg[a].min);
    const dtxt = (total / 60 / 8).toLocaleString(DD_LOCALE[DD_LANG], { maximumFractionDigits: 1 });
    return `<p class="small">${L("≈ {d} giornate di lavoro", undefined, { d: dtxt })}. ${L("Conta andata e ritorno, per tutte le volte al mese che hai indicato.")}</p>` +
      `<div class="tseg">${cats.map((c) => `<span style="width:${(agg[c].min / total * 100).toFixed(1)}%;background:${MODE_META[c][1]}"></span>`).join("")}</div>` +
      cats.map((c) => { const a = agg[c], per = Math.round(a.min / a.n);
        return `<div class="lane"><div><div class="scene"><div class="act a-${c}">${ACT_SVG[c]}</div></div><div class="lbar" style="width:${Math.max(4, a.min / total * 100).toFixed(0)}%;background:${MODE_META[c][1]}"></div></div>` +
          `<div class="linfo"><b>${esc(fmtDur(a.min))}</b><span>${esc(modeName(MODE_META[c][0]))}</span><small>${L("{n} viaggi · {m} min ciascuno", undefined, { n: a.n, m: per })}</small></div></div>`; }).join("");
  }
  // ---------- pagina "Annuncio": quanto un annuncio si adatta al tuo profilo
  const noAcc = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const nilCore = (n) => noAcc(n.name.split(" - ")[0].replace(/\s*\(.*\)\s*$/, "").trim());
  function fillAdZones() {
    const sel = $("ad_zone"), cur = sel.value, ar = $("ad_area");
    $("adAreaBox").hidden = !C.areas;
    $("adZoneLab").textContent = C.areas ? L("Zona precisa (facoltativa)") : L("Quartiere");
    if (C.areas) { // prima l'area, poi (se si sa) la zona
      const old = cur && C.nils.some((n) => String(n.id) === cur) ? String(AREA_OF[cur].id) : ar.value;
      ar.innerHTML = '<option value="">—</option>' + (C.areas.parts || Object.keys(PART_NAME)).map((k) => `<optgroup label="${partLabel(k)}">` + C.areas.list.filter((a) => a.part === k).sort((a, b) => a.names[0].localeCompare(b.names[0])).map((a) => `<option value="${a.id}">${esc(areaName(a))}</option>`).join("") + "</optgroup>").join("");
      ar.value = old; fillAreaZones(cur); return;
    }
    sel.innerHTML = '<option value="">—</option>' + C.nils.slice().sort((a, b) => a.name.localeCompare(b.name)).map((n) => `<option value="${n.id}">${esc(n.name)}</option>`).join("");
    if (cur && C.nils.some((n) => String(n.id) === cur)) sel.value = cur;
  }
  // zona tipica di un'area: quella con l'affitto al m² mediano
  const typicalZone = (a) => { const z = C.nils.filter((n) => AREA_OF[n.id] === a).sort((p, q) => p.rentSqm - q.rentSqm); return z[Math.floor((z.length - 1) / 2)]; };
  function fillAreaZones(keep) {
    const sel = $("ad_zone"), a = C.areas && $("ad_area").value !== "" && C.areas.list.find((q) => q.id === +$("ad_area").value);
    sel.disabled = !a;
    if (!a) { sel.innerHTML = '<option value="">—</option>'; return; }
    sel.innerHTML = `<option value="${typicalZone(a).id}">${L("Non la so: usa una zona tipica")}</option>` + C.nils.filter((n) => AREA_OF[n.id] === a).sort((p, q) => p.name.localeCompare(q.name)).map((n) => `<option value="${n.id}">${esc(n.name)}</option>`).join("");
    if (keep && a.ids.includes(+keep)) sel.value = String(keep);
  }
  $("ad_area").addEventListener("change", () => { fillAreaZones(); evalAd(); });
  // nome di un'area scritto per intero nell'annuncio (vince il più lungo: "West Hampstead" prima di "Hampstead")
  function findArea(text) {
    const flat = (v) => " " + noAcc(v).replace(/['’]/g, "").replace(/[^a-z0-9&]+/g, " ").trim() + " ", t = flat(text); let best = null;
    C.areas.list.forEach((a) => a.names.forEach((n) => { const f = flat(n); if (t.includes(f) && (!best || f.length > best.len)) best = { a: a, len: f.length }; }));
    C.nils.forEach((n) => { const full = n.name.split(" · ")[0].replace(/\s*\(.*?\)/g, ""); [full, ...full.split("-").filter((q) => q.length > 5)].forEach((v) => { const f = flat(v); if (t.includes(f) && (!best || f.length > best.len)) best = { a: AREA_OF[n.id], zone: n.id, len: f.length }; }); });
    return best;
  }
  function parseAd(text) {
    const out = {}, s = String(text);
    const pm = s.match(/(?:€|eur(?:o)?\.?)\s*(\d{1,3}(?:[.\s]\d{3})+|\d{3,5})(?:,\d{1,2})?/i) || s.match(/[$£]\s*(\d{1,3}(?:,\d{3})+|\d{3,5})/) || s.match(/(\d{1,3}(?:[.\s]\d{3})+|\d{3,5})(?:,\d{1,2})?\s*(?:€|eur(?:o)?\b|\$|usd)/i) || s.match(/(\d{1,3}(?:[.,\s]\d{3})+|\d{3,5})\s*(?:£|gbp|pounds|pcm)/i);
    if (pm) out.rent = +pm[1].replace(/[.,\s]/g, "");
    const sm = s.match(/(\d{2,3})(?:[.,]\d+)?\s*(?:m²|m2|mq|sqm|sq\.?\s?m|metri)/i);
    if (sm) out.sqm = +sm[1];
    const ft = s.match(/(\d{3,4})(?:[.,]\d+)?\s*(?:sq\.?\s?ft|sqft|ft²|square feet)/i);
    if (!out.sqm && ft) out.sqm = Math.round(+ft[1] * 0.0929);
    // zona: confronto per parole significative del nome (senza accenti, articoli e parole generiche)
    const words = new Set(noAcc(s).split(/[^a-z0-9]+/).filter(Boolean)), STOP = new Set(["de", "del", "della", "dei", "di", "la", "el", "les", "los", "las", "i", "il", "lo", "en", "d", "l", "the", "and", "park", "north", "south", "east", "west", "nord", "sud", "est", "ovest", "ciutat", "vila", "sant", "san", "santa", "porta", "nuova", "nova", "new", "heights"]);
    let best = null;
    C.nils.forEach((n) => {
      const toks = nilCore(n).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)); if (!toks.length) return;
      const hit = toks.filter((w) => words.has(w)); if (!hit.length) return;
      const sc = hit.join("").length / toks.join("").length + hit.join("").length / 100;
      if (!best || sc > best.sc) best = { sc: sc, id: n.id };
    });
    if (best && best.sc >= 0.4) out.zone = best.id;
    const fa = C.areas && findArea(s); if (fa) { out.zone = fa.zone; out.area = fa.a.id; } else if (C.areas && out.zone != null) out.area = AREA_OF[out.zone].id;
    return out;
  }
  function evalAd() {
    const out = $("adOut"); if (!state.result) return;
    const rent = +$("ad_rent").value, zid = $("ad_zone").value === "" ? NaN : +$("ad_zone").value, nil = C.nils.find((n) => n.id === zid);
    if (!rent || !nil) {
      const miss = [!nil ? L("il quartiere") : null, !rent ? L("l'affitto") : null].filter(Boolean).join(" " + L("e") + " ");
      if (!rent && !nil && !$("ad_text").value) { out.style.display = "none"; return; }
      out.style.display = "block";
      out.innerHTML = `<div class="adnote">${L("Per valutare l'annuncio manca")}: <b>${esc(miss)}</b>. ${L("Compilalo qui sopra.")}</div>`;
      return;
    }
    const prof = readProfile(), sqm = +$("ad_sqm").value || prof.sqm, P = state.result.params;
    prof.sqm = sqm; prof.budget = 0;
    const ranked = M.rank(prof, C.nils, readParams(), C.places, C.sports);
    const nil2 = Object.assign({}, nil, { rentSqm: rent / sqm - 0 });
    const me = M.evaluate(nil2, prof, P, C.places, C.sports);
    const base = ranked.all.find((q) => q.nil.id === nil.id);
    if (!me || !base) { out.style.display = "none"; return; }
    // l'affitto indicato include già le spese? si assume di sì: si toglie la quota condominiale stimata dal confronto
    me.housing = rent; me.place = base.place; me.total = rent + me.timeCost + me.transport - me.prefBonus + me.place; // la posizione è quella della zona, non dell'annuncio
    const pool = ranked.all.filter((q) => !q.excluded), tot = pool.map((q) => q.total);
    const better = tot.filter((v) => v > me.total).length, pct = Math.round(better / Math.max(1, tot.length) * 100);
    const best = ranked.eligible[0] || pool.slice().sort((a, b) => a.total - b.total)[0];
    const typical = base.housing, dRent = Math.round((rent - typical) / typical * 100);
    const flags = [];
    if (me.excluded || base.excluded) flags.push(L(base.excluded === "poco sicura" ? "Zona poco sicura: l'hai esclusa dal profilo." : "Zona che hai chiesto di evitare."));
    if (prof.budgetOrig && rent > prof.budgetOrig) flags.push(L("Sopra il tuo budget casa."));
    const bud = +$("budget").value; if (bud && rent > bud) flags.push(L("Sopra il tuo budget casa."));
    let verdict = pct >= 85 ? "Ottimo fit" : pct >= 65 ? "Buon fit" : pct >= 40 ? "Nella media" : "Poco adatto";
    if (base.excluded) verdict = "Poco adatto";
    const col = pct >= 65 ? "#2f6f5e" : pct >= 40 ? "#e0a43a" : "#b03430";
    const dBest = best ? Math.round(spend(me) - spend(best)) : 0;
    const rentTxt = dRent === 0 ? L("in linea con il prezzo tipico della zona") : (dRent > 0 ? L("{p}% sopra il prezzo tipico della zona", undefined, { p: dRent }) : L("{p}% sotto il prezzo tipico della zona", undefined, { p: -dRent }));
    out.style.display = "block";
    const html = `<div class="fit"><div class="ring" style="--p:${Math.max(4, pct)};--c:${col}"><b>${pct}</b></div><div><h3>${esc(L(verdict))}</h3><p>${L("Meglio del {p}% delle zone per il tuo profilo", undefined, { p: pct })}</p></div></div>` +
      (prof.trips.length ? "" : `<div class="adnote">${L("Non hai ancora aggiunto luoghi: il fit guarda solo affitto e preferenze.")}</div>`) +
      flags.map((f) => `<div class="adnote warn">${esc(f)}</div>`).join("") +
      `<div class="adkv"><span>${L("Spesa al mese")}</span><span>${M.fmtEur(spend(me))}</span>` +
      `<span>${L("Casa")}</span><span>${M.fmtEur(me.housing)}</span>` +
      `<span>${L("Trasporti")}</span><span>${M.fmtEur(me.transport)}</span>` +
      (me.hours > 0 ? `<span>${L("In viaggio")}</span><span>${M.fmtH(me.hours)}</span>` : "") + `</div>` +
      `<p style="margin:6px 0">${L("L'affitto è")} <b>${esc(rentTxt)}</b> (${L("tipico")} ${M.fmtEur(typical)}).</p>` +
      (best ? `<p style="margin:6px 0">${dBest > 0 ? L("Spendi {d} al mese in più che nella zona migliore per te ({z}).", undefined, { d: M.fmtEur(dBest), z: esc(C.areas ? areaName(AREA_OF[best.nil.id]) : best.nil.name) }) : L("Non spendi più che nella zona migliore per te ({z}).", undefined, { z: esc(C.areas ? areaName(AREA_OF[best.nil.id]) : best.nil.name) })}</p>` : "") +
      `<p style="margin:6px 0" class="small">${L("Sicurezza")} ${safetyHTML(nil)} · ${cityKey === "newyork" ? L("dati NYPD") : cityKey === "londra" ? L("dati Met Police") : cityKey === "amsterdam" ? L("dati del Comune") : cityKey === "berlino" ? L("dati della Polizia") : L("stima")}</p>` +
      `<p style="margin:10px 0 0"><button class="pri" id="adMap">${L("Vedi la zona sulla mappa")}</button></p>`;
    if (evalAd.html !== html || !$("adMap")) { out.innerHTML = html; evalAd.html = html; }
  }
  // il riquadro si ridisegna solo se cambia: altrimenti, uscendo da un campo, il clic sul pulsante andrebbe perso
  $("adOut").addEventListener("click", (e) => {
    if (!e.target.closest("#adMap")) return;
    const nil = C.nils.find((n) => n.id === +$("ad_zone").value); if (!nil) return;
    if (C.areas) { state.route = null; renderRouteInfo(); show("v-map"); resize(); focusZone(nil.id); window.scrollTo(0, 0); return; } state.selected = nil.id; show("v-map"); renderSheet(); drawMap(); window.scrollTo(0, 0);
  });
  ["ad_zone", "ad_rent", "ad_sqm"].forEach((id) => ["input", "change"].forEach((ev) => $(id).addEventListener(ev, evalAd)));
  $("ad_read").onclick = () => {
    const r = parseAd($("ad_text").value), got = [];
    if (r.area != null) { $("ad_area").value = r.area; fillAreaZones(r.zone); got.push(areaName(groupOf(r.area).a)); }
    else if (r.zone != null) { $("ad_zone").value = r.zone; got.push(C.nils.find((n) => n.id === r.zone).name); }
    if (r.rent) { $("ad_rent").value = r.rent; got.push(M.fmtEur(r.rent)); }
    if (r.sqm) { $("ad_sqm").value = r.sqm; got.push(r.sqm + " m²"); }
    $("adRead").textContent = got.length ? L("Letto") + ": " + got.join(" · ") + (r.zone == null && r.area == null ? " — " + L("zona non riconosciuta: scegli il quartiere.") : "") : L("Non ho trovato né prezzo né zona: compila i campi a mano.");
    evalAd();
    const o = $("adOut"); if (o.style.display !== "none") o.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // ---------- mappa a tutto schermo sul telefono: pannello dal basso e livelli
  function syncSheet() {
    const ms = $("msheet"); if (!ms) return;
    const on = !!$("sheet").innerHTML.trim() || $("routeInfo").style.display === "block";
    ms.classList.toggle("on", on); if (on) ms.scrollTop = 0;
  }
  $("sheetX").onclick = () => { if (state.sight != null) { state.sight = null; renderSheet(); drawMap(); return; } if (AREAS && !routeData()) { if (state.selected != null) { state.selected = null; renderSheet(); drawMap(); } else openArea(null); return; } state.selected = null; state.route = null; renderSheet(); renderRouteInfo(); renderResults(); drawMap(); };
  // linee dei mezzi e centri sportivi: due pulsanti sotto lo zoom (lo stato resta nei campi nascosti show_*)
  function syncLayers() {
    document.querySelectorAll(".zoom .lay").forEach((b) => b.setAttribute("aria-pressed", $(b.dataset.lay).checked));
    const m = document.querySelector("[data-lay=show_metro]"), s = document.querySelector("[data-lay=show_sport]");
    m.title = cloc() ? cloc().toggle : C.metroToggle; m.setAttribute("aria-label", m.title);
    s.title = L("Mostra i centri sportivi"); s.setAttribute("aria-label", s.title); s.hidden = !hasSport(); // senza uno sport tra i luoghi non c'è nulla da mostrare
  }
  document.querySelector(".zoom").addEventListener("click", (e) => {
    const b = e.target.closest(".lay"); if (!b) return;
    const c = $(b.dataset.lay); c.checked = !c.checked; c.dispatchEvent(new Event("change", { bubbles: true })); syncLayers();
  });
  function setHdr() { document.documentElement.style.setProperty("--hdr", document.querySelector("header").offsetHeight + "px"); }
  window.addEventListener("resize", () => { setHeader(); setHdr(); if (state.view === "v-map") drawMap(); });
  // ---------- menu a scelta come pulsanti (i <select> restano nascosti e tengono il valore)
  function syncSegs() {
    syncHearts(); syncHome();
    document.querySelectorAll("select.seg").forEach((s) => {
      let box = s.nextElementSibling;
      if (!box || !box.classList.contains("segctl")) {
        box = document.createElement("div"); box.className = "segctl" + (s.classList.contains("seg-list") ? " list" : "");
        box.setAttribute("data-noi18n", ""); box.setAttribute("role", "radiogroup"); s.after(box);
        box.addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b || s.value === b.dataset.v) return;
          s.value = b.dataset.v; s.dispatchEvent(new Event("change", { bubbles: true })); syncSegs();
        });
      }
      box.innerHTML = [...s.options].map((o) => `<button type="button" role="radio" aria-checked="${o.value === s.value}"${o.value === s.value ? ' class="on"' : ""} data-v="${o.value}">${esc(o.text)}</button>`).join("");
    });
  }
  // ---------- casa: casa e banconota con spazio e budget, quanto pesa il viaggio, disegni dei mezzi (i campi veri restano #sqm, #budget, #vot, m_*)
  const MODES = ["m_metro", "m_bus", "m_walk", "m_bike", "m_car"];
  // chi inizia non trova nulla di già scelto (mezzi, peso del viaggio, cuori): sceglie lui. Chi salta riceve i valori di partenza della città
  const NONE = { sqm: false, budget: false, vot: false };
  let fresh = false, blank = Object.assign({}, NONE); // blank: cosa manca ancora da scegliere
  // step: 0 = casa, 1 = budget, 2 = mezzi e peso del viaggio; senza step guarda tutto
  const homeTodo = (step) => (step === 2 || (duo() && duo().reply) ? null : blank.sqm && step !== 1 ? "sqm" : blank.budget && step !== 0 ? "budget" : null) || (step === 0 || step === 1 ? null : !MODES.some((id) => $(id).checked) ? "modes" : blank.vot ? "vot" : null);
  function homeBlank() { fresh = true; blank = { sqm: true, budget: true, vot: true }; MODES.forEach((id) => { $(id).checked = false; }); H_IDS.forEach((id) => { $(id).value = "0"; }); }
  function homeFill() {
    if (!MODES.some((id) => $(id).checked)) MODES.forEach((id) => { $(id).checked = defaultsHTML[id] || (id === "m_bike" && !!C.bikeDefault); });
    if (fresh && !heartsUsed()) $("p_safe").value = defaultsHTML.p_safe;
    fresh = false; blank = Object.assign({}, NONE);
  }
  // tagli di casa: ognuno vale una metratura tipica; una metratura diversa (vecchi profili, link in due) accende il taglio più vicino e resta com'è
  const CUTS = [{ m: 30, n: "Monolocale", d: "Una stanza sola", to: 40 }, { m: 50, n: "Bilocale", d: "Camera e soggiorno", to: 63 }, { m: 75, n: "Trilocale", d: "Due camere e soggiorno", to: 88 }, { m: 100, n: "4 locali o più", d: "Tre camere e soggiorno", to: 1e9 }];
  const cutOf = (m) => CUTS.find((c) => m < c.to);
  // una frase sotto il rullo dice cosa aspettarsi dal budget scelto, secondo l'affitto di tutte le zone della città per la casa scelta
  let bnCache = null;
  // affitti più spese di tutte le zone per una casa di m metri quadri, dal più basso
  function rents(m) {
    const P = Object.assign({}, DEFAULTS, readParams());
    if (!bnCache || bnCache.k !== cityKey + m) bnCache = { k: cityKey + m, h: C.nils.map((n) => (n.rentSqm + (P.condoPerSqm || 0)) * m).sort((a, b) => a - b) };
    return bnCache.h;
  }
  function budNote() {
    const el = $("budNote"); if (!el) return;
    if (!(drumV > 0) || !C.nils.length) { el.hidden = true; return; }
    const m = +$("sqm").value || 50, h = rents(m), b = drumV, n = h.length; let lo = 0, hi = n; while (lo < hi) { const mid = (lo + hi) >> 1; if (h[mid] <= b) lo = mid + 1; else hi = mid; }
    const k = lo, v = { c: cname(), k: k, n: n, m: m, p: M.fmtEur(Math.ceil(h[0] / 10) * 10) };
    const [cls, t] = k === 0 ? ["none", L("Ops, con questo budget in città non trovi niente: una casa di {m} m² parte da circa {p} al mese.", undefined, v)]
      : k <= Math.max(1, Math.round(n * 0.04)) ? ["tight", k === 1 ? L("Budget da equilibristi: in città ci sta una sola zona su {n}.", undefined, v) : L("Budget da equilibristi: in città ci stanno solo {k} zone su {n}.", undefined, v)]
      : k >= n * 0.8 ? ["free", L("Che budget! Puoi scegliere quasi ovunque.", undefined, v)]
      : ["ok", L("{k} zone su {n} rientrano nel budget.", undefined, v)];
    el.className = "bnote " + cls; if (el.textContent !== t) el.textContent = t; el.hidden = false;
  }
  // rullo del budget: una riga ogni 50, come quello della sveglia. Parte dalla cifra media per la casa scelta; diventa una risposta quando si ferma o si tocca "Avanti"
  const DRUM = { step: 50, lo: 200, hi: 12000 };
  let drumV = 0, drumList = [], drumKey = "", drumHand = false, drumEnd = 0; // drumHand: lo sta muovendo una persona, non il codice
  const drumRow = () => { const b = $("drum").firstElementChild; return b ? b.offsetHeight : 0; };
  function budMean() { const h = C.nils.length ? rents(+$("sqm").value || 50) : [C.defaultBudget || 1500]; return Math.max(DRUM.lo, Math.min(DRUM.hi, Math.round(h.reduce((a, b) => a + b, 0) / h.length / DRUM.step) * DRUM.step)); }
  function drumShow(i) {
    const d = $("drum"), b = d.children[i]; if (!b) return;
    const o = d.querySelector(".on"); if (o && o !== b) o.classList.remove("on"); b.classList.add("on"); drumV = drumList[i];
    d.setAttribute("aria-valuemin", drumList[0]); d.setAttribute("aria-valuemax", drumList[drumList.length - 1]); d.setAttribute("aria-valuenow", drumV); d.setAttribute("aria-valuetext", M.fmtEur(drumV));
    budNote(); wizGo();
  }
  function drumPlace() { const h = drumRow(); if (h) $("drum").scrollTop = drumList.indexOf(drumV) * h; }
  function syncBud() {
    const d = $("drum"); if (drumHand || !C.nils.length) return;
    const h = rents(+$("sqm").value || 50), st = DRUM.step, v = blank.budget ? budMean() : +$("budget").value || budMean(), lo = Math.max(DRUM.lo, Math.floor(h[0] * 0.6 / st) * st), hi = Math.min(DRUM.hi, Math.ceil(h[h.length - 1] * 1.15 / st) * st);
    const key = [cityKey, DD_LANG, lo, hi, v % st || v < lo || v > hi ? v : ""].join();
    if (key !== drumKey) {
      drumKey = key; drumList = []; for (let e = lo; e <= hi; e += st) drumList.push(e);
      if (!drumList.includes(v)) { drumList.push(v); drumList.sort((a, b) => a - b); } // un budget scritto prima, fuori dalle righe, resta com'è
      d.innerHTML = drumList.map((e) => `<span>${M.fmtEur(e)}</span>`).join("");
    }
    drumShow(drumList.indexOf(v)); drumPlace();
  }
  function budKeep() {
    clearTimeout(drumEnd); drumHand = false; const el = $("budget");
    if (!blank.budget && +el.value === drumV) return;
    blank.budget = false; el.value = drumV; el.dispatchEvent(new Event("change", { bubbles: true })); syncHome();
  }
  function syncHome() {
    const m = +$("sqm").value || 50, cut = cutOf(m), hb = $("homes");
    if (!hb.firstChild) hb.innerHTML = CUTS.map((c, i) => `<button type="button" role="radio" data-m="${c.m}"><i>${CARD_ART.home(i)}</i><span></span></button>`).join("");
    CUTS.forEach((c, i) => { const b = hb.children[i], on = c === cut && !blank.sqm; b.lastElementChild.innerHTML = `<b>${esc(L(c.n))}</b><small class="cm">${on ? m : c.m} m²</small><small class="cd">${esc(L(c.d))}</small>`; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    $("lbCut").textContent = pair() ? L("Che casa cercate?") : L("Che casa cerchi?"); $("lbBudget").textContent = pair() ? L("Quanto potete spendere in due, al mese?") : L("Quanto puoi spendere al mese?"); $("lbDrag").textContent = L("Affitto massimo, spese comprese.");
    syncBud();
    MODES.forEach((id) => { const i = $(id).nextElementSibling; if (!i.firstChild) i.innerHTML = CARD_ART.mode(id); });
    const box = $("tline"), v = $("vot"), DO = { 8: L("leggo un libro"), 15: L("ascolto musica"), 25: L("guardo l'ora"), 40: L("è tempo perso") };
    if (!box.firstChild) box.innerHTML = [...v.options].map((o) => `<button type="button" role="radio" data-v="${o.value}"><i>${CARD_ART.stop(o.value)}</i><span></span></button>`).join("");
    [...v.options].forEach((o, i) => { const b = box.children[i], on = i === v.selectedIndex && !blank.vot; b.lastElementChild.innerHTML = `${esc(o.text)}<small>${esc(DO[o.value])}</small>`; b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    if (wizStep < 3) wizRender();
  }
  $("tline").addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]"); if (!b || ($("vot").value === b.dataset.v && !blank.vot)) return;
    blank.vot = false;
    $("vot").value = b.dataset.v; $("vot").dispatchEvent(new Event("change", { bubbles: true })); syncHome();
  });
  let homeGo = 0;
  $("homes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-m]"), wiz = document.body.classList.contains("wiz"); if (!b || homeGo) return;
    if (!b.classList.contains("on")) { blank.sqm = false; if (wiz) blank.budget = true; /* casa diversa: il rullo riparte dalla media di quella tipologia */ $("sqm").value = b.dataset.m; $("sqm").dispatchEvent(new Event("change", { bubbles: true })); syncHome(); }
    // nel percorso guidato la cartolina porta avanti da sola, dopo un attimo per vedere la scelta
    if (wiz) homeGo = setTimeout(() => { homeGo = 0; if (wizStep === 0 && document.body.classList.contains("wiz")) wizAct("next"); }, calmMotion() ? 0 : 230);
  });
  // il rullo: mentre gira cambiano cifra e frase, la classifica si ricalcola solo quando si ferma
  (() => {
    const d = $("drum"), hand = () => { drumHand = true; clearTimeout(drumEnd); }, rest = () => { clearTimeout(drumEnd); drumEnd = setTimeout(() => { if (drumHand && !down) budKeep(); }, 200); };
    let down = false;
    const to = (i) => { hand(); d.scrollTo({ top: Math.max(0, Math.min(drumList.length - 1, i)) * drumRow(), behavior: calmMotion() ? "auto" : "smooth" }); rest(); };
    d.addEventListener("pointerdown", () => { down = true; hand(); });
    // col dito il browser manda "pointercancel" appena inizia a scorrere: il dito è ancora giù fino a touchend
    const up = () => { if (down) { down = false; rest(); } };
    addEventListener("pointerup", up); addEventListener("pointercancel", (e) => { if (e.pointerType !== "touch") up(); });
    ["touchend", "touchcancel"].forEach((ev) => addEventListener(ev, up, { passive: true }));
    d.addEventListener("wheel", () => { hand(); rest(); }, { passive: true });
    d.addEventListener("scroll", () => { const h = drumRow(); if (!drumHand || !h) return; drumShow(Math.max(0, Math.min(drumList.length - 1, Math.round(d.scrollTop / h)))); rest(); }, { passive: true });
    d.addEventListener("click", (e) => { const i = [...d.children].indexOf(e.target); if (i >= 0) to(i); });
    d.addEventListener("keydown", (e) => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: 5, PageUp: -5 }[e.key]; if (!k) return; e.preventDefault(); drumShow(Math.max(0, Math.min(drumList.length - 1, drumList.indexOf(drumV) + k))); drumPlace(); budKeep(); });
    new ResizeObserver(() => { if (!drumHand) drumPlace(); }).observe(d); // nascosto non ha misure: si mette a posto quando compare
  })();
  // ---------- preferenze: sei cuori da attaccare a quattro cartoline (i <select> nascosti tengono il valore: 0, 1, 2, 3 cuori = 0, 10, 20, 40)
  const HEARTS = 6, H_IDS = ["p_green", "p_night", "p_quiet", "p_safe"];
  const heartsUsed = () => H_IDS.reduce((n, id) => n + $(id).selectedIndex, 0);
  function syncHearts(pop) {
    const box = $("hearts"), left = Math.max(0, HEARTS - heartsUsed()), foc = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null;
    const NM = { p_green: L("Verde e parchi"), p_night: L("Vita serale"), p_quiet: L("Quiete"), p_safe: L("Sicurezza") };
    box.innerHTML = `<p class="hi">${L("Hai sei cuori: mettili su quello che conta di più.")}</p><div class="hgrid">` + H_IDS.map((id) => {
      const n = $(id).selectedIndex, lv = L(["Non conta", "Un po'", "Abbastanza", "Molto"][n]);
      return `<div class="hc${n ? " on" : ""}"><button type="button" class="ha" data-h="${id}" data-d="1" aria-label="${esc(NM[id])}: ${esc(lv)}. ${esc(L("Aggiungi un cuore"))}">${HEART_ART.card(id, n, pop === id)}<span>${esc(NM[id])}<small>${esc(lv)}<i class="h3">${[0, 1, 2].map((i) => HEART_ART.one(i < n)).join("")}</i></small></span></button>` +
        (n ? `<button type="button" class="hm" data-h="${id}" data-d="-1" aria-label="${esc(NM[id])}: ${esc(L("Togli un cuore"))}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 12h12"/></svg></button>` : "") + `</div>`;
    }).join("") + `</div><div class="hl${left ? "" : " end"}" role="status">${left ? Array.from({ length: HEARTS }, (_, i) => HEART_ART.one(i < left)).join("") : ""}<span>${left ? L("Cuori rimasti: {n}", undefined, { n: left }) : L("Li hai usati tutti: togline uno per spostarlo.")}</span></div>`;
    if (foc && foc.h) { const b = box.querySelector(`[data-h="${foc.h}"][data-d="${foc.d}"]`) || box.querySelector(`[data-h="${foc.h}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  $("hearts").addEventListener("click", (e) => {
    const b = e.target.closest("[data-h]"); if (!b) return;
    const s = $(b.dataset.h), d = +b.dataset.d, n = s.selectedIndex + d;
    if (n < 0) return;
    if (n > 3) { const l = $("hearts").querySelector(".hl"); l.querySelector("span").textContent = L("Tre cuori sono il massimo per una cartolina."); l.classList.remove("no"); void l.offsetWidth; l.classList.add("no"); return; }
    if (d > 0 && heartsUsed() >= HEARTS) { const l = $("hearts").querySelector(".hl"); l.classList.remove("no"); void l.offsetWidth; l.classList.add("no"); return; }
    s.selectedIndex = n; s.dispatchEvent(new Event("change", { bubbles: true })); syncHearts(d > 0 ? s.id : null);
  });
  // se un campo perde il focus la lista si ridisegna tra pressione e rilascio: il click andrebbe perso, quindi si gestisce anche pointerup
  let pendBtn = null;
  const runBtn = (id) => { if (id === "shareBtn") shareResult(); else startWizard(); };
  const btnOf = (e) => e.target.closest && e.target.closest("#shareBtn,#wizAgain");
  document.addEventListener("pointerdown", (e) => { const t = btnOf(e); pendBtn = t ? t.id : null; });
  document.addEventListener("pointerup", () => { if (pendBtn) setTimeout(() => { if (pendBtn) { const id = pendBtn; pendBtn = null; runBtn(id); } }, 80); });
  document.addEventListener("click", (e) => { const t = btnOf(e); if (!t) return; pendBtn = null; runBtn(t.id); });
  // immagine (PNG) con le 3 zone migliori, condivisa dal telefono o scaricata
  function buildShare() {
    const top = best3(); if (!top.length) return null;
    const d = arrivoData(top), P = d.places[0], mx = P ? Math.max(...P.to.map((t) => t.min)) : 0, bar = ({ milano: "#7d3321", barcellona: "#1d4a72", newyork: "#43306b", parigi: "#24524a", londra: "#2b3447", amsterdam: "#8a4210", berlino: "#5b2f4a" })[cityKey] || "#7d3321";
    const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), F = "Overpass, system-ui, -apple-system, Segoe UI, Roboto, sans-serif", R = W - 64, LX = 300;
    const box = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const put = (s, x, y, font, c, al) => { g.font = font + " " + F; g.fillStyle = c; g.textAlign = al || "left"; g.fillText(s, x, y); };
    const fit = (s, w, size, min) => { while (size > min) { g.font = "800 " + size + "px " + F; if (g.measureText(s).width <= w) break; size -= 2; } let t = s; while (g.measureText(t === s ? t : t + "…").width > w && t.length > 4) t = t.slice(0, -1); return [t === s ? t : t.trim() + "…", size]; };
    const title = duo() ? L("Le nostre zone migliori a {c}", undefined, { c: cname() }) : L("Le mie zone migliori a {c}", "My best zones in {c}", { c: cname() });
    g.fillStyle = bar; g.fillRect(0, 0, W, H); box(0, 250, W, H, [80, 80, 0, 0], "#fffaf1");
    put("Dimmi Dove", 64, 92, "600 38px", "rgba(251,240,222,.85)");
    const h = fit(title, W - 128, 66, 40); put(h[0], 64, 172, "800 " + h[1] + "px", "#fbf0de");
    if (P) { // la linea d'arrivo con il luogo dove vai di più
      put(P.name, R - 48, 328, "700 34px", "#6e6150", "right");
      box(R - 13, 316, 13, 924, 6, "#2c2218"); g.beginPath(); g.arc(R - 6.5, 316, 18, 0, 7); g.fillStyle = "#fffaf1"; g.fill(); g.lineWidth = 13; g.strokeStyle = "#2c2218"; g.stroke();
    }
    const house = (x, y, k, c) => { g.save(); g.translate(x, y - 12 * k); g.scale(k, k); g.fillStyle = c; g.fill(new Path2D("M1.500 12.500 12 3l10.500 9.500H20V21H4v-8.500z")); g.restore(); };
    d.zones.forEach((z, i) => {
      const y = 452 + i * 282, big = i ? 48 : 64, pr = P ? R - 40 : R, nm = ARRIVO.split(z.name);
      put(z.price, pr, y, "800 " + big + "px", "#2c2218", "right"); const pw = g.measureText(z.price).width;
      const n = fit(nm[0], pr - pw - 64 - 30, big, 34); put(n[0], 64, y, "800 " + n[1] + "px", "#2c2218");
      if (nm[1]) { g.font = "400 32px " + F; put(fitLine(g, nm[1], pr - 64), 64, y + 44, "400 32px", "#2c2218"); }
      if (!P) return;
      const t = P.to[i], cy = y + (nm[1] ? 112 : 84), ds = String(t.min).padStart(2, "0");
      [...ds].forEach((c, k) => { box(64 + k * 58, cy - 38, 53, 76, 12, "#f3e6cd"); put(c, 64 + k * 58 + 26.5, cy + 18, "800 50px", "#2c2218", "center"); });
      put("min", 64 + ds.length * 58 + 8, cy + 18, "400 34px", "#6e6150");
      const hs = i ? 2.6 : 3.4, x1 = R - 16, x0 = Math.min(x1 - 130, x1 - (x1 - LX) * t.min / mx); house(x0, cy, hs, i ? "#bfa98a" : ACC());
      const legs = ARRIVO.join(t.legs), a = x0 + 24 * hs + 10, tot = legs.reduce((q, l) => q + l.min, 0); let x = a; const tags = [];
      legs.forEach((l, k) => {
        const w = (x1 - a) * l.min / tot;
        if (l.k === "ride") { g.fillStyle = l.col; g.fillRect(x, cy - 10, w, 20); if (l.name) tags.push([l, x + w / 2, k === legs.length - 1]); }
        else { const m = Math.max(1, Math.round(w / 20)); g.fillStyle = "#a3977f"; for (let q = 0; q < m; q++) { g.beginPath(); g.arc(x + w * (q + 0.5) / m, cy, 5, 0, 7); g.fill(); } }
        x += w;
      });
      tags.forEach(([l, c, last]) => { g.font = "800 32px " + F; const w = g.measureText(l.name).width + 34, m = last ? Math.min(c, x1 - w / 2 - 10) : c; box(m - w / 2, cy - 30, w, 60, 12, l.col); put(l.name, m, cy + 12, "800 32px", l.ink, "center"); });
    });
    put(L("Stime: casa e trasporti, al mese"), 64, H - 48, "400 30px", "#6e6150");
    const text = title + ": " + d.zones.map((z, i) => (i + 1) + ". " + z.name + " (" + z.price + ")").join(" · ");
    return { cv: cv, text: text };
  }
  function fitLine(g, s, w) { let t = s; while (g.measureText(t === s ? t : t + "…").width > w && t.length > 4) t = t.slice(0, -1); return t === s ? t : t.trim() + "…"; }
  function shareResult() {
    const sh = buildShare(); if (!sh) return;
    const cv = sh.cv, text = sh.text;
    cv.toBlob((blob) => {
      shareImage(blob, "dimmi-dove.png", text);
    }, "image/png");
  }
  function shareImage(blob, name, text) {
    const file = new File([blob], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], text: text }).then(() => CONTA("condiviso")).catch((e) => { if (e.name !== "AbortError") preview(); }); return; }
    preview();
    function preview() {
      CONTA("condiviso");
      // dove non si può condividere/scaricare (pagina incorporata): anteprima da salvare con tasto destro o pressione lunga + testo da copiare
      const url = URL.createObjectURL(blob), ov = document.createElement("div");
      ov.style.cssText = "position:fixed;inset:0;background:rgba(15,42,46,.88);z-index:99;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px";
      ov.innerHTML = `<img src="${url}" alt="" style="max-width:100%;max-height:68vh;border-radius:12px"><p style="color:#fff;margin:0;text-align:center;font-size:14px">${L("Tieni premuta l'immagine (o clic destro) per salvarla.")}</p><div><button class="pri" id="shCopy">${L("Copia il testo")}</button> <button id="shClose">${L("Chiudi")}</button></div>`;
      document.body.appendChild(ov);
      ov.querySelector("#shClose").onclick = () => ov.remove();
      ov.querySelector("#shCopy").onclick = (e) => { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => { e.target.textContent = "✓"; }).catch(() => { e.target.textContent = text; }); };
    }
  }
  // ---------- testata a fascia: titolo per scheda
  const nPlaces = () => state.trips.filter((t) => t.perMonth > 0).length;
  function setHeader() {
    const v = state.view || "v-zones", n = nPlaces(), desk = matchMedia("(min-width:1100px)").matches;
    const kick = cname() + (duo() ? " · " + duoNames() : n ? " · " + (n === 1 ? L("1 luogo") : L("{n} luoghi", undefined, { n: n })) : "");
    let t = "", s = "";
    if (desk) { t = L("Dove vivere a") + " " + cname(); $("hK").textContent = "Dimmi Dove · " + kick; }
    else {
      $("hK").textContent = kick;
      if (v === "v-zones") { t = duo() ? (C.areas ? L("La vostra area migliore") : L("La vostra zona migliore")) : C.areas ? L("La tua area migliore") : L("La tua zona migliore"); s = (+$("sqm").value || 50) + " m² · " + L("budget") + " " + M.fmtEur(+$("budget").value || 0); }
      else if (v === "v-profile") { t = L("Il tuo profilo"); s = L("Tocca una voce per cambiarla: la classifica si aggiorna subito."); }
      else if (v === "v-map") t = L("Mappa");
      else if (v === "v-ad") { t = L("Valuta un annuncio"); s = L("Scopri se fa per te e quanto costa davvero"); }
      else if (v === "v-src") { t = L("Da dove vengono i numeri"); s = L("Fonti e stime usate per questa città"); }
      else if (v === "v-priv") { t = "Privacy"; s = L("Che fine fanno i tuoi dati"); }
    }
    $("hT").textContent = t; $("hS").textContent = s; $("hBackT").textContent = L("Zone");
    $("msq").placeholder = L("Cerca un quartiere");
    if (v === "v-map") setHdr();
  }
  // ---------- pezzi comuni: costo spiegato, numeri chiave, icone dei mezzi
  const COLS = { casa: "#2f6f5e", tempo: "#e0a43a", trasp: "#3f8fa8", pref: "#c9b89c", posto: "#9c5a7c" };
  // la spesa vera (casa + trasporti): è il prezzo mostrato ovunque. x.total aggiunge il valore di tempo, preferenze e posizione e serve solo a ordinare
  const spend = (x) => x.housing + x.transport;
  const priceHTML = (x) => `<div class="price">${M.fmtEur(spend(x))}<small>${L("al mese")}</small></div>` + (nPlaces() ? `<div class="split"><span><i style="background:${COLS.casa}"></i>${L("Casa")} <b>${M.fmtEur(x.housing)}</b></span><span><i style="background:${COLS.trasp}"></i>${L("Trasporti")} <b>${M.fmtEur(x.transport)}</b></span></div>` : "") + (x.people ? `<p class="each">${L("Casa a testa")}: <b>${M.fmtEur(x.housing / 2)}</b></p>` : "");
  // come nasce l'ordine della classifica: valori, non spese
  function scoreHTML(x) {
    const row = (c, n, v) => `<div><i style="background:${c}"></i>${n}<b>${M.fmtEur(v)}</b></div>`;
    return `<p class="small">${L("Per mettere in ordine le zone diamo un valore in {c} anche al tempo e a quello che ti piace. Solo casa e trasporti sono soldi che spendi.", undefined, { c: C.currency || "€" })}</p>` +
      `<div class="cleg">${row(COLS.casa, L("Casa"), x.housing)}${row(COLS.trasp, L("Trasporti"), x.transport)}${row(COLS.tempo, L("Tempo"), x.timeCost)}${row(COLS.pref, L("Preferenze"), -x.prefBonus)}` +
      (Math.abs(x.place || 0) >= 1 ? row(COLS.posto, L("Posizione"), x.place) : "") + `</div>` +
      (Math.abs(x.place || 0) >= 1 ? `<p class="small">${L("Posizione confronta la zona con un quartiere medio della città: distanza dal centro e affitto insolito per quella zona.")}</p>` : "");
  }
  const andList = (n) => (n.length > 1 ? L("{a} e {b}", undefined, { a: n.slice(0, -1).join(", "), b: n[n.length - 1] }) : n[0]);
  // zone quasi pari alla prima: la differenza è più piccola dell'errore delle stime. Una riga sola, sopra l'elenco
  const tieNote = (names, all) => (names.length && names.length === all && all > 1 && nPlaces() ? `<p class="tieline">${L("Le prime {n} sono quasi pari: scegli quella che ti piace di più.", undefined, { n: all + 1 })}</p>` : names.length && nPlaces() ? `<p class="tieline"><b>${L("Quasi pari alla prima")}:</b> ${esc(andList(names))}.</p>` : "");
  // una frase sul perché la prima è prima, con i numeri veri delle rivali
  function whyShort(b) {
    if (b.people) return duoWhy(b, true).join(" ");
    if (!nPlaces()) return L("Per ora conta solo l'affitto: aggiungi nel Profilo i luoghi dove vai di solito.");
    const c = state.result.ref.cheapest, n = state.result.ref.nearest;
    if (c && c !== b && c.hours - b.hours >= 1 && b.housing - c.housing >= 1) return L("La casa costa {e} in più che a {z}, ma passi {h} al mese in meno in viaggio.", undefined, { e: M.fmtEur(b.housing - c.housing), z: tradeName(c.nil), h: hoursTxt(c.hours - b.hours) });
    if (n && n !== b && b.hours - n.hours >= 1 && n.housing - b.housing >= 1) return L("A {z} viaggeresti {h} in meno al mese, ma la casa costa {e} in più.", undefined, { z: tradeName(n.nil), h: hoursTxt(b.hours - n.hours), e: M.fmtEur(n.housing - b.housing) });
    return L("È il miglior equilibrio tra casa, viaggi e quello che ti piace.");
  }
  const hoursTxt = (h) => (h >= 10 ? Math.round(h) + " h" : M.fmtH(h));
  function factsHTML(x) {
    const tr = x.trips.filter((t) => t.perMonth > 0); if (!tr.length) return "";
    if (x.people) return `<div class="facts two">${x.people.map((q, w) => { const t = mainOf(x, w); return `<div class="fact"><span class="fw">${avatar(w)}${esc(whoName(w))}</span><b>${t ? t.oneWayMin + " min" : "–"}</b><span>${t ? esc(labelOf(t)) + "<br>" : ""}${hoursTxt(q.hours)} ${L("al mese")}</span></div>`; }).join("")}</div>`;
    const f = [[hoursTxt(x.hours), L("al mese in viaggio")]];
    const byF = tr.slice().sort((a, b) => b.perMonth - a.perMonth), pick = [byF[0]];
    const two = tr.find((t) => t.facility && t !== byF[0]) || byF[1]; if (two) pick.push(two);
    pick.forEach((t) => f.push([t.oneWayMin + " min", esc(modeShort(t.mode)) + "<br>" + esc(t.label)]));
    return `<div class="facts">${f.map((q) => `<div class="fact"><b>${q[0]}</b><span>${q[1]}</span></div>`).join("")}</div>`;
  }
  const TRIP_ICO = {
    metro: '<rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 11h14M8.5 21l1.5-4M15.5 21 14 17"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 10h16M7.5 21v-3M16.5 21v-3"/>',
    walk: '<circle cx="13" cy="4.5" r="2"/><path d="m9 21 3-7 3 3v4M7 12l3-4h4l2 4"/>',
    bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="m6 16 4-7h5l3 7M10 9 9 6h3"/>',
    car: '<path d="M4 16v-4l2-5h12l2 5v4z"/><circle cx="8" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/>',
    sport: '<circle cx="12" cy="12" r="8.5"/><path d="M5 7c4 2 4 8 0 10M19 7c-4 2-4 8 0 10"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'
  };
  const icoHTML = (k, col) => `<span class="tic" style="background:color-mix(in srgb,${col} 16%,var(--card));color:${col}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TRIP_ICO[k]}</svg></span>`;
  const LINE_FALLBACK = { "1": "#e2231a", "2": "#00a650", "3": "#fcbe00", "4": "#0072bc", "5": "#9b8ac4" };
  const lineCol = (ln) => (C.metro.colors || LINE_FALLBACK)[ln] || "#2c2218";
  // ---------- scheda Zone: la migliore in evidenza, le altre in elenco
  function renderResults() {
    const r = state.result, box = $("results");
    if (!r.top.length) { box.innerHTML = duoStrip() + `<div class="hero"><span class="badge off">${L("Nessuna zona nel budget")}</span><p style="margin:12px 0 0">${L("Nessuna zona rientra nel budget. Prova ad alzarlo o a ridurre i metri quadri.")}</p></div>`; const tr = duo() ? "" : tradeHTML(); if (tr) box.innerHTML += `<div class="sh">${L("Compromessi possibili")}</div>${tr}`; return; }
    if (AREAS) { renderAreaResults(); return; }
    const b = r.top[0], rest = r.top.slice(1);
    box.innerHTML = duoStrip() + `<div class="hero"><span class="badge">★ ${L("1ª di {n} zone nel budget", undefined, { n: r.eligible.length })}</span>` +
      `<div class="zn">${esc(b.nil.name)}</div>${priceHTML(b)}${factsHTML(b)}<p class="why1">${esc(whyShort(b))}</p>` +
      `<div class="btns"><button class="btn1" data-zdet="${b.nil.id}">${L("Dettagli")}</button><button class="btn2" data-zmap="${b.nil.id}">${L("Sulla mappa")}</button></div></div>` +
      (rest.length ? altHead(L("Le alternative")) + tieNote(rest.filter((x) => M.tied(x, b)).map((x) => x.nil.name), rest.length) + `<div class="list">` + withMore(rest, r.eligible).map((x, i) =>
        `<button class="li" data-zdet="${x.nil.id}"><span class="rk">${i + 2}</span><span class="nm">${esc(x.nil.name)}${altSub(x)}</span><span class="pr">${M.fmtEur(spend(x))}</span><i class="chev"></i></button>`).join("") + `</div>` + moreBtn(r.eligible) : "") + ZFOOT();
  }
  // la quarta e la quinta sono spesso quasi pari alle prime: si aprono solo a richiesta, e solo in questo elenco
  let moreOn = false;
  const withMore = (rest, all) => (moreOn ? rest.concat(all.slice(TOP, TOP + 2)) : rest);
  const moreBtn = (all) => (moreOn || all.length <= TOP ? "" : `<button type="button" class="zmore" id="zmore">${all.length > TOP + 1 ? L("Mostra altre due") : L("Mostra un'altra")}</button>`);
  $("results").addEventListener("click", (e) => { if (!e.target.closest("#zmore")) return; moreOn = true; renderResults(); const b = $("results").querySelectorAll(".list .li")[TOP - 1]; if (b) b.focus({ preventScroll: true }); });
  const altHead = (h) => `<div class="sh tsh">${h}<small>${duo() ? L("dalla più adatta a voi") : L("dalla più adatta a te")}</small></div>`;
  const altSub = (x) => (x.people ? `<small>${duoMins(x)}</small>` : x.hours > 0 ? `<small>${hoursTxt(x.hours)} ${L("al mese in viaggio")}</small>` : "");
  // "Ti è stato utile?": si chiede una volta sola per telefono, la risposta è solo un numero nel contatore (src/conta.js)
  const USE_KEY = "dimmidove-utile";
  const askUse = () => { try { if (localStorage.getItem(USE_KEY)) return ""; } catch (e) { return ""; } return `<div class="ask" role="group" aria-label="${L("Ti è stato utile?")}"><span>${L("Ti è stato utile?")}</span><button type="button" data-use="si">${L("Sì")}</button><button type="button" data-use="no">${L("No")}</button></div>`; };
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-use]"); if (!b) return;
    CONTA("utile-" + b.dataset.use); try { localStorage.setItem(USE_KEY, b.dataset.use); } catch (e2) { /* storage non disponibile */ }
    document.querySelectorAll(".ask").forEach((a) => { a.innerHTML = `<span role="status">${L("Grazie, ci aiuta a migliorare.")}</span>`; });
  });
  const ZFOOT = () => duoInvite() + `<div class="zactions">${ADS ? `<button class="pri" data-go="v-ad">${L("Valuta un annuncio")}</button>` : ""}<button id="shareBtn">${L("Condividi")}</button></div>` +
    askUse() + `<div class="zlinks"><button id="wizAgain">${L("Rifai il percorso guidato")}</button><button data-go="v-src">${L("Da dove vengono i numeri")}</button><button data-go="v-priv">Privacy</button></div>`;

  const mainTrip = (x) => { if (x.people) return duoMins(x) + " · "; const t = x.trips.filter((q) => q.perMonth > 0).sort((p, q) => q.perMonth - p.perMonth)[0]; return t ? `${esc(t.label)} ${t.oneWayMin} min · ` : ""; };
  const zoneRow = (x) => `<button class="li" data-zdet="${x.nil.id}"><span class="nm">${esc(x.nil.name)}<small>${mainTrip(x)}${L("Casa")} ${M.fmtEur(x.housing)}</small></span><span class="pr">${M.fmtEur(spend(x))}</span><i class="chev"></i></button>`;
  // scheda Zone nelle città con le aree: l'area migliore con le sue zone, poi le altre aree
  function renderAreaResults() {
    const g = AREAS.ok[0], b = g.best, rest = AREAS.ok.slice(1, TOP);
    $("results").innerHTML = duoStrip() + `<div class="hero"><span class="badge">★ ${L("1ª di {n} aree nel budget", undefined, { n: AREAS.ok.length })}</span>` +
      `<div class="zn">${esc(areaName(g.a))}</div>${priceHTML(b)}${locHTML(g.a, b.nil.id)}${factsHTML(b)}<p class="why1">${esc(whyShort(b))}</p>` +
      `<div class="btns"><button class="btn1" data-zdet="${b.nil.id}">${L("Dettagli")}</button><button class="btn2" data-area="${g.a.id}">${L("Sulla mappa")}</button></div></div>` +
      (rest.length ? altHead(L("Le altre aree")) + tieNote(rest.filter((q) => M.tied(q.best, b)).map((q) => areaName(q.a)), rest.length) + `<div class="list">` + withMore(rest, AREAS.ok).map((q, i) =>
        `<button class="li" data-area="${q.a.id}"><span class="rk">${i + 2}</span><span class="nm">${esc(areaName(q.a))}<small>${partName(q.a)}, ${esc(areaRef(q.a))}</small>${altSub(q.best)}</span>` +
        `<span class="pr">${M.fmtEur(spend(q.best))}</span><i class="chev"></i></button>`).join("") + `</div>` + moreBtn(AREAS.ok) : "") + ZFOOT();
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-area]"); if (!t) return;
    if (state.view !== "v-map") { show("v-map"); resize(); }
    openArea(+t.dataset.area); window.scrollTo(0, 0);
  });

  // ---------- casa in due: si invita con un link, l'altra persona fa il suo percorso e rimanda il link con i due profili.
  // state.duo = { n: il mio nome, wait: invito mandato, mate: profilo dell'altra persona, reply: devo ancora rimandare il link, solo: casa di prima,
  //   plan: "In due" scelto all'inizio, sent: cosa c'era nell'ultimo link, here: sta rispondendo l'altra persona su questo telefono (back = le mie risposte), local: hanno risposto dallo stesso telefono }
  const DUO_COL = ["#1f7a8c", "#c2557a"], DUO_MODES = ["metro", "bus", "walk", "bike", "car"], DUO_PREFS = ["p_green", "p_night", "p_quiet", "p_safe"];
  const duo = () => (state.duo && state.duo.mate ? state.duo : null);
  // si cerca per due, anche se l'altra persona non ha ancora risposto
  function pair() { const d = state.duo; return !!d && !!(d.mate || d.plan || d.wait); }
  const whoName = (w) => (w ? duo().mate.n : L("Tu"));
  const duoNames = () => L("{a} e {b}", undefined, { a: L("Tu"), b: duo().mate.n });
  const avatarOf = (n, w) => `<i class="av" style="background:${DUO_COL[w]}" aria-hidden="true">${esc([...String(n || "?")][0])}</i>`;
  const avatar = (w) => avatarOf(w ? duo().mate.n : duo().n, w);
  const allTrips = () => (duo() ? state.trips.concat(duo().mate.trips.map((t) => Object.assign({ who: 1 }, t))) : state.trips);
  const tripName = (t) => (t.who ? whoName(1) + ": " : "") + labelOf(t);
  const mainOf = (x, w) => x.trips.filter((t) => t.who === w && t.perMonth > 0).sort((a, b) => b.perMonth - a.perMonth)[0];
  const duoMins = (x) => x.people.map((q, w) => { const t = mainOf(x, w); return t ? `<span class="dm"><i style="background:${DUO_COL[w]}"></i>${esc(whoName(w))} ${t.oneWayMin} min</span>` : ""; }).join("");
  function mateProfile() {
    const m = duo().mate, on = {}; DUO_MODES.forEach((k, i) => { on[k] = !!(m.modes >> i & 1); });
    return { valueOfTimeHour: m.vot, modes: on, carParkingPerTrip: 0, trips: m.trips, prefs: { green: m.prefs[0], nightlife: m.prefs[1], quiet: m.prefs[2], safety: m.prefs[3] }, excludeUnsafe: !!m.unsafe, avoid: [] };
  }
  // a chi conviene la zona: equilibrata se la differenza al mese è piccola (meno di 4 ore, o di un terzo di chi viaggia di più)
  function duoBalance(x) {
    const [a, b] = x.people.map((q) => q.hours), d = Math.abs(a - b), n = whoName(1);
    if (d < Math.max(4, Math.max(a, b) / 3)) return L("Equilibrata: passate in viaggio quasi le stesse ore al mese.");
    return a < b ? L("Più comoda per te: {n} viaggia {h} in più al mese.", undefined, { n: n, h: hoursTxt(d) }) : L("Più comoda per {n}: tu viaggi {h} in più al mese.", undefined, { n: n, h: hoursTxt(d) });
  }
  // la zona che ognuno sceglierebbe da solo, con la stessa casa
  function duoAlone() {
    const p = readProfile(), P = readParams(), run = (q) => M.rank(q, C.nils, P, C.places, C.sports).top[0];
    return [run(Object.assign({}, p, { mate: null })), run(Object.assign({}, p.mate, { sqm: p.sqm, budget: p.budget, topN: 1 }))].map((x) => x && x.nil);
  }
  function duoWhy(x, short) {
    const out = [duoBalance(x)], best = AREAS ? AREAS.ok[0] && AREAS.ok[0].best : state.result.top[0];
    if (x !== best) return out;
    const [a, b] = duoAlone(), nm = (n) => (AREAS ? areaName(AREA_OF[n.id]) : n.name); if (!a || !b) return out;
    const A = nm(a), B = nm(b), X = nm(x.nil), n = whoName(1);
    if (A === X && B === X) out.push(L("È la prima scelta di tutti e due."));
    else if (A === X) out.push(L("È la tua prima scelta; {n} preferirebbe {b}.", undefined, { n: n, b: B }));
    else if (B === X) out.push(L("È la prima scelta di {n}; tu preferiresti {a}.", undefined, { n: n, a: A }));
    else if (A === B) out.push(L("Per ognuno di voi vincerebbe {a}, ma in due conviene di più questa.", undefined, { a: A }));
    else out.push(L("Per te vincerebbe {a}, mentre {n} sceglierebbe {b}. Questa è il punto d’incontro.", undefined, { a: A, n: n, b: B }));
    return out;
  }
  const DUO_ICO = '<span class="avs" aria-hidden="true"><i class="av" style="background:#1f7a8c"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.5-7.500 8-7.500s8 2.500 8 7.500z"/></svg></i><i class="av" style="background:#c2557a"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-7.500 8-7.500s8 2.500 8 7.500z"/></svg></i></span>';
  const duoBtn = (cls) => {
    const d = state.duo, on = duo(), n = on && esc(whoName(1));
    const [t, sub] = on ? [esc(duoNames()), d.reply ? L("Manda il risultato a {n}", undefined, { n: n }) : duoStale() ? L("Hai cambiato qualcosa: rimanda il link a {n}", undefined, { n: n }) : L("La classifica conta i luoghi di entrambi")]
      : d && d.wait ? [L("Invito mandato"), L("Quando ti risponde, apri il link che ti manda")]
      : d && d.plan ? [L("Manca l’altra persona"), L("Per ora la classifica conta solo i tuoi luoghi")] : [L("Cercate casa in due?"), L("Trovate la zona giusta per entrambi")];
    return `<button type="button" class="duorow ${cls}" data-duo>${on ? `<span class="avs">${avatar(0)}${avatar(1)}</span>` : DUO_ICO}<span>${t}<small>${sub}</small></span><i class="chev"></i></button>`;
  };
  const duoStrip = () => (pair() ? duoBtn("top") : "");
  const duoInvite = () => (!pair() && nPlaces() ? duoBtn("") : "");
  const duoRow = () => (pair() || nPlaces() ? duoBtn("") : "");
  // ---- link: solo dopo il #, quindi non arriva a nessun server
  const MODE_BITS = () => DUO_MODES.reduce((b, k, i) => b | ($("m_" + k).checked ? 1 << i : 0), 0);
  function packMe(n) {
    const r4 = (v) => Math.round(v * 1e4) / 1e4;
    return [n, MODE_BITS(), +$("vot").value || 0, DUO_PREFS.map((id) => +$(id).value || 0), $("safe_excl").checked ? 1 : 0,
      state.trips.filter((t) => t.perMonth > 0).slice(0, 12).map((t) => [t.label || "", typeof t.place === "string" ? t.place : t.place.sport ? [t.place.sport] : [r4(t.place.lat), r4(t.place.lon)], t.perMonth, t.k || ""])];
  }
  const packMate = (m) => [m.n, m.modes, m.vot, m.prefs, m.unsafe ? 1 : 0, m.trips.map((t) => [t.label, typeof t.place === "string" ? t.place : t.place.sport ? [t.place.sport] : [t.place.lat, t.place.lon], t.perMonth, t.k || ""])];
  const duoURL = (home) => (/^localhost$|\.workers\.dev$/.test(location.hostname) ? location.href.split("#")[0] : APP_URL) + "#d=" + b64(JSON.stringify([1, cityKey, home.sqm, home.budget, packMe(state.duo.n), duo() ? packMate(duo().mate) : 0]));
  // le mie risposte sono cambiate dopo l'ultimo link mandato o ricevuto: l'altra persona vede ancora quelle vecchie
  const duoKey = () => JSON.stringify([+$("sqm").value, +$("budget").value, packMe(state.duo.n)]);
  const duoStale = () => { const d = duo(); return !!d && !d.reply && !d.local && !!d.sent && nPlaces() > 0 && d.sent !== duoKey(); };
  const asPerson = (pack) => duoUnpack(b64(JSON.stringify([1, cityKey, 50, 1000, pack, 0]))).from;
  function duoUnpack(code) {
    try {
      const a = JSON.parse(unb64(code)), num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
      if (a[0] !== 1 || typeof a[1] !== "string" || !own(CITIES, a[1]) || !num(a[2], 10, 1000) || !num(a[3], 0, 1e6)) return null;
      const c = CITIES[a[1]], person = (q) => {
        if (typeof q[0] !== "string" || !q[0].trim() || !num(q[1], 1, 31) || !num(q[2], 0, 500) || q[3].length !== 4 || !q[3].every((v) => num(v, 0, 500)) || !q[5].length || q[5].length > 12) throw 0;
        return { n: q[0].trim().slice(0, 14), modes: q[1], vot: q[2], prefs: q[3].slice(), unsafe: !!q[4], trips: q[5].map((t) => {
          const p = t[1], place = typeof p === "string" ? own(c.places, p) && p : p.length === 1 ? own(SPORT_LABELS, p[0]) && { sport: p[0], name: SPORT_LABELS[p[0]] }
            : num(p[0], c.bounds.latMin - 1, c.bounds.latMax + 1) && num(p[1], c.bounds.lonMin - 1, c.bounds.lonMax + 1) && { lat: p[0], lon: p[1] };
          if (!place || typeof t[0] !== "string" || !num(t[2], 0.1, 200)) throw 0;
          return { label: t[0].slice(0, 60), place: place, perMonth: t[2], k: /^\w{1,10}$/.test(t[3]) ? t[3] : undefined };
        }) };
      };
      return { city: a[1], sqm: a[2], budget: a[3], from: person(a[4]), to: a[5] ? person(a[5]) : null };
    } catch (e) { return null; }
  }
  // ---- pannelli
  function closeDuo() { const ov = $("duo"); if (!ov) return; const f = ov.onLeave; ov.remove(); if (f) f(); }
  function duoPanel(html) {
    const old = $("duo"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "duo"; ov.setAttribute("data-noi18n", "");
    ov.innerHTML = `<div class="pin" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    document.body.appendChild(ov); ov.firstChild.focus({ preventScroll: true });
    ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".dx")) closeDuo(); });
    return ov;
  }
  const DX = () => `<button type="button" class="dx" aria-label="${L("Chiudi")}">×</button>`;
  const setHome = (sqm, budget) => { $("sqm").value = sqm; $("budget").value = budget; };
  const curHome = () => ({ sqm: +$("sqm").value || 50, budget: +$("budget").value || 0 });
  // mette nel profilo le risposte di una persona arrivate da un link
  function loadPerson(m) {
    DUO_MODES.forEach((k, i) => { $("m_" + k).checked = !!(m.modes >> i & 1); });
    const near = (id, v) => { const o = [...$(id).options].map((q) => +q.value); $(id).value = String(o.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))); };
    near("vot", m.vot); DUO_PREFS.forEach((id, i) => near(id, m.prefs[i])); $("safe_excl").checked = m.unsafe; state.trips = JSON.parse(JSON.stringify(m.trips));
  }
  function duoSend(home, box) {
    const url = duoURL(home), first = !duo(), text = !first ? L("Ho aggiunto i miei luoghi: ecco le zone giuste per noi due") : L("Cerchiamo casa insieme? Aggiungi i tuoi luoghi e vediamo la zona giusta per entrambi");
    // mandato l'invito, il pannello passa all'attesa della risposta
    const done = (s) => { CONTA("condiviso"); if (first) state.duo.wait = true; else { state.duo.reply = false; state.duo.sent = duoKey(); } update(); if (first && s) { openDuo(); box = $("duo"); } if (s) msg(s); };
    const msg = (s) => { const m = box && box.querySelector(".dmsg"); if (m) m.textContent = s; };
    const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => done(L("Link copiato: incollalo nella chat."))).catch(() => {
      msg(L("Copia questo link:")); done(); if (!box) return;
      let i = box.querySelector(".durl"); if (!i) { i = document.createElement("input"); i.className = "durl"; i.readOnly = true; i.setAttribute("aria-label", "Link"); box.querySelector(".dmsg").after(i); }
      i.value = url; i.focus(); i.select();
    });
    if (navigator.share) navigator.share({ title: "Dimmi Dove", text: text, url: url }).then(() => done(L("Link mandato."))).catch((e) => { if (e.name !== "AbortError") copy(); }); else copy();
  }
  // si torna a cercare per una persona sola, con la casa di prima
  function duoDrop() {
    const old = state.duo, h = curHome(); state.duo = null; if (old.solo) setHome(old.solo.sqm, old.solo.budget);
    closeDuo(); state.route = null; update(); tToast(L("Ora la classifica è solo tua"), () => { state.duo = old; setHome(h.sqm, h.budget); update(); });
  }
  const openPasted = (ov, v) => { const m = /#d=([\w-]+)/.exec(v), u = m && duoUnpack(m[1]); if (u) openDuoLink(u); else ov.querySelector(".dmsg").textContent = L("Questo link non è completo: chiedi di inviarlo di nuovo."); };
  const LK = (k, t) => `<button type="button" class="lk" data-k="${k}">${t}</button>`;
  function openDuo(paste) {
    const d = state.duo || {}, on = (ov, k, f) => { const b = ov.querySelector(`[data-k="${k}"]`); if (b) b.onclick = f; };
    if (paste) {
      const ov = duoPanel(`<div class="dhd"><h2>${L("Incolla il link ricevuto")}</h2>${DX()}</div><label for="duoL">Link</label><input id="duoL" type="text" autocomplete="off" placeholder="${L("Incolla qui")}"><p class="dmsg" role="status"></p><button type="button" class="go">${L("Apri")}</button>`);
      ov.querySelector(".go").onclick = () => openPasted(ov, $("duoL").value);
      return;
    }
    if (!nPlaces()) { // senza i miei luoghi il link non direbbe nulla
      const ov = duoPanel(`<div class="dhd"><h2>${L("Prima aggiungi i tuoi luoghi")}</h2>${DX()}</div><p>${L("Ne basta uno, come il lavoro: serve per trovare la zona giusta per entrambi.")}</p><button type="button" class="go">${L("Aggiungi un luogo")}</button>` + LK("drop", L("Cerca solo per te")));
      ov.querySelector(".go").onclick = () => { closeDuo(); show("v-profile"); openPsheet(1); };
      on(ov, "drop", duoDrop); return;
    }
    if (duo()) {
      const n = esc(whoName(1)), h = curHome();
      const ov = duoPanel(`<div class="avs">${avatar(0)}${avatar(1)}</div><div class="dhd"><h2>${esc(duoNames())}</h2>${DX()}</div><p>${L("Casa da {m} m², fino a {b} al mese in due.", undefined, { m: h.sqm, b: M.fmtEur(h.budget) })} ${L("Per cambiarla vai nel Profilo.")}</p>` +
        `<button type="button" class="go">${L("Manda il risultato a {n}", undefined, { n: n })}</button><p class="dmsg" role="status"></p>` +
        (d.local ? LK("edit", L("Cambia le risposte di {n}", undefined, { n: n })) : `<small class="nt">${duoStale() ? L("Hai cambiato qualcosa: finché non rimandi il link, {n} vede le risposte di prima.", undefined, { n: n }) : L("Se cambi i tuoi luoghi, rimanda il link: l’altra persona non li vede da sola.")}</small>`) + LK("drop", L("Togli {n} e cerca per te", undefined, { n: n })));
      ov.querySelector(".go").onclick = () => duoSend(curHome(), ov);
      on(ov, "edit", () => duoHere(d.mate.n, d.n, d.mate)); on(ov, "drop", duoDrop); return;
    }
    if (d.wait) { // nell'app installata il link di risposta può aprirsi nel browser: qui si incolla
      const ov = duoPanel(`<div class="dhd"><h2>${L("Invito mandato")}</h2>${DX()}</div><p class="dmsg" role="status"></p><p>${L("Quando ti risponde, tocca il suo link. Se si apre fuori dall’app, copia il messaggio e incollalo qui.")}</p><label for="duoL">${L("La sua risposta")}</label><input id="duoL" type="text" autocomplete="off" placeholder="${L("Incolla qui")}"><button type="button" class="go" disabled>${L("Apri")}</button>` +
        LK("again", L("Manda di nuovo l’invito")) + LK("here", L("Siete insieme? Rispondete da questo telefono")) + LK("drop", L("Cerca solo per te")));
      const i = ov.querySelector("#duoL"), go = ov.querySelector(".go"); i.oninput = () => { go.disabled = !i.value.trim(); }; go.onclick = () => openPasted(ov, i.value);
      on(ov, "again", () => duoSend(d.home || curHome(), ov)); on(ov, "here", () => herePanel()); on(ov, "drop", duoDrop); return;
    }
    const h = d.home || curHome();
    const ov = duoPanel(`<div class="dhd"><h2>${d.plan ? L("Ora tocca all’altra persona") : L("Cercate casa in due?")}</h2>${DX()}</div><p>${L("Mandi un link, l’altra persona aggiunge i suoi luoghi e vedete le zone giuste per entrambi.")}${d.plan ? " " + L("Casa da {m} m², fino a {b} al mese in due.", undefined, { m: h.sqm, b: M.fmtEur(h.budget) }) : ""}</p>` +
      `<label for="duoN">${L("Il tuo nome")}</label><input id="duoN" maxlength="14" autocomplete="given-name" value="${esc(d.n || "")}">` + (d.plan ? "" : `<div class="d2"><div><label for="duoM">${L("Metri quadri")}</label><input id="duoM" type="number" inputmode="numeric" value="${h.sqm}"></div><div><label for="duoB">${L("Budget in due, al mese")}</label><input id="duoB" type="number" inputmode="numeric" value="${h.budget}"></div></div>`) +
      `<button type="button" class="go">${L("Manda l’invito")}</button><button type="button" class="go two" data-k="here">${L("Rispondiamo da questo telefono")}</button><p class="dmsg" role="status"></p><small class="nt">${L("Nel link ci sono i tuoi luoghi e quello che ti piace: li vede solo chi lo riceve, noi non li salviamo.")}</small>` + (d.plan ? LK("drop", L("Cerca solo per te")) : LK("paste", L("Hai ricevuto un link? Incollalo qui"))));
    const n = ov.querySelector("#duoN"), gos = ov.querySelectorAll(".go"), chk = () => gos.forEach((b) => { b.disabled = !n.value.trim(); }); n.oninput = chk; chk();
    const keep = () => { CONTA("due"); state.duo = { n: n.value.trim(), wait: false, plan: !!d.plan }; if (!d.plan) state.duo.home = { sqm: Math.max(10, Math.min(1000, +ov.querySelector("#duoM").value || h.sqm)), budget: Math.max(0, +ov.querySelector("#duoB").value || h.budget) }; };
    gos[0].onclick = () => { keep(); duoSend(state.duo.home || curHome(), ov); };
    on(ov, "here", () => { keep(); herePanel(); }); on(ov, "paste", () => openDuo(true)); on(ov, "drop", duoDrop);
  }
  // ---- stesso telefono: l'altra persona risponde qui, poi tornano le mie risposte con le sue accanto. Nessun link
  function herePanel() {
    const ov = duoPanel(`<div class="dhd"><h2>${L("Passa il telefono")}</h2>${DX()}</div><p>${L("L’altra persona dice come si sposta, dove va e cosa conta. Poi vedete le zone per entrambi.")}</p><label for="duoN">${L("Il nome dell’altra persona")}</label><input id="duoN" maxlength="14" autocomplete="off"><button type="button" class="go" disabled>${L("Inizia")}</button>`);
    const i = ov.querySelector("#duoN"), go = ov.querySelector(".go"); i.oninput = () => { go.disabled = !i.value.trim(); };
    go.onclick = () => duoHere(i.value.trim(), state.duo.n);
  }
  function duoHere(n, mine, was) {
    const d = state.duo, back = snapshot(), h = d.home || curHome(), f = $("finder"); back.duo = null; back.fresh = false;
    closeDuo(); closeZone(); if (f) f.remove();
    state.duo = { n: n, mate: asPerson(packMe(mine)), reply: true, here: true, back: back, prev: d, solo: d.solo || (d.plan ? undefined : curHome()) };
    setHome(h.sqm, h.budget); state.trips = []; state.route = null; state.selected = null; if (was) loadPerson(was); // da correggere: si parte da quello che aveva detto
    renderTrips(); tourStage(5); startWizard(!was); update(); syncHearts();
  }
  // l'altra persona ha finito (o ha saltato senza luoghi: resta tutto come prima)
  function hereEnd() {
    const d = duo(); if (!d || !d.here) return;
    const p = nPlaces() ? asPerson(packMe(d.n)) : null, h = curHome(), v = state.view;
    applySnapshot(d.back); state.view = v;
    if (p) { setHome(h.sqm, h.budget); state.duo = { n: d.mate.n, mate: p, local: true, plan: !!d.prev.plan, solo: d.solo }; } else state.duo = d.prev;
    renderTrips(); syncHearts(); syncHome();
  }
  // link ricevuto: un invito (faccio il mio percorso) oppure la risposta (vedo le zone per due). later = cosa fare se si chiude senza accettare
  function openDuoLink(u, later) {
    const city = L(CITIES[u.city].name), n = esc(u.from.n), eur = (v) => { const k = window.DD_CURRENCY; window.DD_CURRENCY = CITIES[u.city].currency || "€"; const s = M.fmtEur(v); window.DD_CURRENCY = k; return s; };
    const home = L("Casa da {m} m², fino a {b} al mese in due.", undefined, { m: u.sqm, b: eur(u.budget) });
    const was = (() => { try { return JSON.parse(localStorage.getItem(storeKey(u.city))).duo; } catch (e) { return null; } })();
    const enter = (mine) => {
      const ov = $("duo"); if (ov) ov.onLeave = null; closeDuo(); closeZone(); closePsheet();
      save(); cityKey = u.city; C = CITIES[cityKey]; try { localStorage.setItem(CITY_KEY, cityKey); } catch (e) { /* storage non disponibile */ }
      enterCity(load());
      const old = state.duo || {}, solo = old.solo || { sqm: $("sqm").value, budget: $("budget").value };
      if (mine) { fresh = false; blank = Object.assign({}, NONE); }
      if (mine && (!nPlaces() || (old.n && old.n !== mine.n))) loadPerson(mine); // altro telefono, altro browser, o qui aveva risposto l'altra persona: il mio profilo torna dal link
      setHome(u.sqm, u.budget);
      state.duo = { n: mine ? mine.n : "", mate: u.from, reply: !mine, solo: solo, sent: mine ? JSON.stringify([u.sqm, u.budget, packMate(mine)]) : null }; state.route = null; state.selected = null;
    };
    if (u.to) {
      const ov = duoPanel(`<div class="avs">${avatarOf(u.to.n, 0)}${avatarOf(u.from.n, 1)}</div><div class="dhd"><h2>${was && was.mate && was.mate.n === u.from.n ? L("{n} ha aggiornato le sue risposte", undefined, { n: n }) : L("{n} ha aggiunto i suoi luoghi", undefined, { n: n })}</h2></div><p>${L("Ora la classifica di {c} conta tutti e due.", undefined, { c: esc(city) })} ${esc(home)}</p><button type="button" class="go">${L("Vedi le vostre zone")}</button>`);
      ov.onLeave = later || null;
      ov.querySelector(".go").onclick = () => { enter(u.to); if (document.body.classList.contains("wiz")) wizEnd(); try { localStorage.setItem(WIZ_KEY, "1"); } catch (e) { /* storage non disponibile */ } renderTrips(); update(); show("v-zones"); window.scrollTo(0, 0); };
      return;
    }
    if (was && was.wait && !was.mate && was.n === u.from.n) { // chi ha mandato l'invito lo riapre: non deve rispondere a sé stesso
      const ov = duoPanel(`<div class="dhd"><h2>${L("Questo è il tuo invito")}</h2>${DX()}</div><p>${L("Mandalo a chi cerca casa con te: lo apre dal suo telefono e aggiunge i suoi luoghi.")}</p><button type="button" class="go">${L("Ho capito")}</button>`);
      ov.onLeave = later || null; ov.querySelector(".go").onclick = closeDuo; return;
    }
    const ov = duoPanel(`<div class="avs">${avatarOf(u.from.n, 1)}</div><div class="dhd"><h2>${L("{n} cerca casa con te a {c}", undefined, { n: n, c: esc(city) })}</h2></div><p>${esc(home)}</p><p>${L("Aggiungi i tuoi luoghi e quello che ti piace: alla fine vedete le zone giuste per entrambi.")}</p>` +
      `<label for="duoN">${L("Il tuo nome")}</label><input id="duoN" maxlength="14" autocomplete="given-name"><button type="button" class="go" disabled>${L("Inizia")}</button>`);
    ov.onLeave = later || null;
    const i = ov.querySelector("#duoN"), go = ov.querySelector(".go"); i.oninput = () => { go.disabled = !i.value.trim(); };
    go.onclick = () => { CONTA("iniziato"); const me = i.value.trim(); enter(null); state.duo.n = me; renderTrips(); update(); tourStage(5); startWizard(!nPlaces()); window.scrollTo(0, 0); };
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-duo],[data-dsend]"); if (!t) return;
    openDuo();
  });

  // ---------- compromessi (pagina della prima zona): calcolati da M.tradeoffs con il modello vero
  const T_ICO = {
    budget: '<path d="M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-4 1 4"/><circle cx="16.5" cy="14" r="1.4"/>',
    time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    closer: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
    vot: '<path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
    lower: '<path d="M12 4v14M6 12l6 6 6-6"/>'
  };
  const tIco = (k) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${T_ICO[k]}</svg>`;
  const VOT_NAME = { 8: "Per niente", 15: "Un po'", 25: "Abbastanza", 40: "Molto" };
  const zlist = (zs, more) => { const n = zs.map((z) => z.nil.name); return more ? L("{z} e altre {n}", undefined, { z: n.join(", "), n: more }) : n.length > 1 ? L("{a} e {b}", undefined, { a: n.slice(0, -1).join(", "), b: n[n.length - 1] }) : n[0]; };
  const sgn = (x, f) => (x > 0 ? "+" : x < 0 ? "−" : "") + f(Math.abs(x));
  // testo di un compromesso: se (condizione), ottieni (effetto), dettaglio, cifra chiave, azione
  // con le aree si nomina l'area, oppure la zona se è nella stessa area della prima
  const tradeName = (n) => (AREAS && !(AREAS.ok.length && AREA_OF[n.id] === AREAS.ok[0].a) ? areaName(AREA_OF[n.id]) : n.name);
  function tradeText(t) {
    const mm = (m) => L("{m} min", undefined, { m: m });
    if (t.kind === "budget") return { k: "budget", ifs: L("+{d} di budget", undefined, { d: M.fmtEur(t.delta) }), get: AREAS ? L("Sblocchi zone a {z}", undefined, { z: [...new Set(t.zones.map((z) => areaName(AREA_OF[z.nil.id])))].join(", ") }) : L("Sblocchi {z}", undefined, { z: zlist(t.zones, t.more) }),
      sub: t.newBest ? L("{z} diventa la 1ª", undefined, { z: tradeName(t.newBest.nil) }) : L("Entrano tra le prime 3"),
      big: "+" + (t.zones.length + t.more), bigS: (t.zones.length + t.more) === 1 ? L("zona") : L("zone"), good: true, data: `data-tbud="${t.budget}"` };
    if (t.kind === "time") return { k: "time", ifs: L("+{m} min a tragitto", undefined, { m: t.delta }), get: L("Risparmi {s} al mese di casa", undefined, { s: M.fmtEur(t.save) }),
      sub: L("con {z}", undefined, { z: tradeName(t.zone.nil) }) + " · " + L("{h} al mese sui mezzi", undefined, { h: sgn(t.extraHours, M.fmtH) }),
      big: "−" + M.fmtEur(t.save), bigS: L("/mese"), good: true, data: `data-zdet="${t.zone.nil.id}"` };
    if (t.kind === "closer") return { k: "closer", ifs: L("+{d} di casa", undefined, { d: M.fmtEur(t.delta) }), get: L("{m} min in meno a tragitto", undefined, { m: t.saveMin }),
      sub: L("con {z}", undefined, { z: tradeName(t.zone.nil) }) + " · " + L("{h} in meno al mese sui mezzi", undefined, { h: M.fmtH(t.saveHours) }),
      big: "−" + mm(t.saveMin), bigS: L("a tragitto"), good: true, data: `data-zdet="${t.zone.nil.id}"` };
    if (t.kind === "vot") return { k: "vot", ifs: t.more ? L("Se il tempo ti pesa di più") : L("Se il tempo ti pesa di meno"),
      get: L("La 1ª diventa {z}", undefined, { z: tradeName(t.zone.nil) }), sub: L("Casa {h}, {m} a tragitto", undefined, { h: sgn(t.dHousing, M.fmtEur), m: sgn(t.dMin, mm) }),
      big: sgn(t.dHousing, M.fmtEur), bigS: L("di casa"), good: t.dHousing < 0, data: `data-tvot="${t.vot}"` };
    return { k: "lower", ifs: L("Budget a {b}", undefined, { b: M.fmtEur(t.budget) }), get: L("La 1ª resta {z}", undefined, { z: tradeName(t.zone.nil) }),
      sub: L("Il budget non ti limita: hai {d} di margine", undefined, { d: M.fmtEur(t.delta) }), big: "−" + M.fmtEur(t.delta), bigS: L("di budget"), good: true, data: `data-tbud="${t.budget}"` };
  }
  function tradeCtx() { return { nils: C.nils, P: readParams(), places: C.places, sports: C.sports }; }
  function tradeHTML() {
    const r = state.result, prof = readProfile();
    // con le aree, "cambia la 1ª" vale solo se cambia l'area
    const sameArea = (z) => AREAS && AREAS.ok.length && z && AREA_OF[z.nil.id] === AREAS.ok[0].a;
    const list = M.tradeoffs(prof, r, tradeCtx()).filter((t) => !(t.kind === "vot" && sameArea(t.zone))).slice(0, 4);
    list.forEach((t) => { if (t.kind === "budget" && sameArea(t.newBest)) t.newBest = null; });
    state.trade = list;
    if (!list.length) return "";
    const tx = list.map(tradeText);
    return `<div class="list ttab"><div class="tthd"><span>${L("Se…")}</span><span>${L("Ottieni")}</span></div>` + tx.map((t) =>
      `<button class="trw" ${t.data}><span class="tif t-${t.k}">${tIco(t.k)}<b>${esc(t.ifs)}</b></span><span class="tget"><b>${esc(t.get)}</b><small>${esc(t.sub)}</small></span><span class="tbig${t.good ? " ok" : ""}">${esc(t.big)}<small>${esc(t.bigS)}</small></span><i class="chev"></i></button>`).join("") + `</div>`;
  }
  // azioni: "Prova" cambia budget o peso del tempo nel profilo, con Annulla
  function tToast(msg, undo) {
    let el = $("ttoast"); if (el) el.remove();
    el = document.createElement("div"); el.id = "ttoast"; el.setAttribute("data-noi18n", "");
    el.innerHTML = `<span>${esc(msg)}</span><button type="button">${L("Annulla")}</button>`;
    el.querySelector("button").onclick = () => { undo(); el.remove(); };
    document.body.appendChild(el); clearTimeout(tToast.t); tToast.t = setTimeout(() => el.remove(), 6000);
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-tbud],[data-tvot]"); if (!t) return;
    if (state.zdet != null) { show("v-zones"); window.scrollTo(0, 0); } // cambia la classifica: si torna a vederla
    if (t.dataset.tbud) { const old = $("budget").value; $("budget").value = t.dataset.tbud; update(); tToast(L("Budget portato a {b}", undefined, { b: M.fmtEur(+t.dataset.tbud) }), () => { $("budget").value = old; update(); }); }
    else if (t.dataset.tvot) { const old = $("vot").value; $("vot").value = t.dataset.tvot; update(); tToast(L("Peso del viaggio: {v}", undefined, { v: L(VOT_NAME[t.dataset.tvot]) }), () => { $("vot").value = old; update(); }); }
  });
  // ---------- pagina di una zona
  const more = (on, title, val, body) => (on && body ? `<details><summary><span>${title}</span>${val ? `<b>${val}</b>` : ""}<i class="chev"></i></summary><div class="mbody">${body}</div></details>` : "");
  function zoneDetailHTML(x) {
    const r = state.result, pos = r.eligible.indexOf(x) + 1, why = x.people ? duoWhy(x) : nPlaces() ? x.why || M.explain(x, r.ref) : [], less = L("Qui trovi meno di quello che ti piace.");
    const kick = x.excluded ? L("Esclusa dalla classifica") : x.overBudget ? L("fuori budget") : L("{pos}ª di {n} zone nel budget", undefined, { pos: pos, n: r.eligible.length });
    const src = cityKey === "newyork" ? L("dati NYPD") : cityKey === "londra" ? L("dati Met Police") : cityKey === "amsterdam" ? L("dati del Comune") : cityKey === "berlino" ? L("dati della Polizia") : L("stima");
    const MSt = C.metro.stations;
    const trips = x.trips.map((t, ti) => {
      if (!(t.perMonth > 0)) return "";
      const c = modeCat(t.mode), mp = t.route && c === "metro" && metroPath(t.route.fi, t.route.ti);
      let sub = mp ? mp.map((sg) => `<span class="lnc" style="background:${lineCol(sg.ln)};color:${inkFor(lineCol(sg.ln))}">${esc(lineName(sg.ln))}</span>`).join("") + "→ " + esc(MSt[t.route.ti].n) : esc(tripMode(t));
      if (t.hub) sub += " + " + esc(hubText(t.hub, !!mp));
      if (t.facility) sub = esc(facText(t.facility)) + " · " + sub;
      const fq = tripFreq(t); if (fq) sub += `<span class="fql">${freqHTML(fq)}</span>`;
      const tag = t.dest ? `button class="trow" data-route="${x.nil.id}:${ti}"` : `div class="trow"`;
      return `<${tag}>${icoHTML(t.facility ? "sport" : c, MODE_META[c][1])}<span class="nm">${esc(t.label)}<small>${sub}</small></span><span class="t">${t.oneWayMin} min<small>${L("andata")}</small></span>${t.dest ? '<i class="chev"></i>' : ""}</${t.dest ? "button" : "div"}>`;
    }), tripList = (w) => trips.filter((h, i) => (x.trips[i].who || 0) === w).join("");
    const st = M.nearestMetro(x.nil, r.params);
    return `<div class="zwrap"><div class="zband"><button class="zback"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m15 5-7 7 7 7"/></svg>${L("Indietro")}</button>` +
      `<span class="hk">${esc(kick)}</span><h1>${esc(x.nil.name)}</h1><p class="zsub">${L("Sicurezza")} ${safetyHTML(x.nil)} <span style="opacity:.75">(${src})</span></p></div><div class="zin">` +
      `<div class="hero">${C.areas ? `<p class="inarea">${L("In {a}", undefined, { a: esc(areaName(AREA_OF[x.nil.id])) })}</p>${locHTML(AREA_OF[x.nil.id], x.nil.id)}` : ""}${priceHTML(x)}` +
      (x.overBudget ? `<p class="hint">${L("Fuori budget: la casa costa")} ${M.fmtEur(x.housing)}.</p>` : "") +
      (x.excluded ? `<p class="hint">${L("Esclusa dalla classifica")}: ${esc(exclText(x.excluded))}.</p>` : "") + `</div>` +
      dayRow(x) +
      (tripList(0) ? `<div class="sh">${x.people ? avatar(0) : ""}${L("I tuoi tragitti")}</div><div class="list">${tripList(0)}</div>` : "") +
      (x.people && tripList(1) ? `<div class="sh">${avatar(1)}${L("I tragitti di {n}", undefined, { n: esc(whoName(1)) })}</div><div class="list">${tripList(1)}</div>${dayRow(x, false, 1)}` : "") +
      (why.length ? `<div class="sh">${pos === 1 ? L("Perché è prima") : L("Perché questa zona")}</div><div class="list whyl">${why.map((l) => `<div><i>${l === less ? "–" : "✓"}</i><span>${esc(l)}</span></div>`).join("")}</div>` : "") +
      `<div class="more">${more(x.hours > 0, x.people ? L("Il vostro mese in viaggio") : L("Il tuo mese in viaggio"), M.fmtH(x.hours), timeHTML(x))}${pos === 1 && !x.people ? more(true, L("Compromessi possibili"), "", tradeHTML()) : ""}${more(true, L("Come nasce la classifica"), "", scoreHTML(x))}</div>` +
      `<p class="znote">${L("Affitto stimato")} ${(+x.nil.rentSqm).toLocaleString(DD_LOCALE[DD_LANG], { maximumFractionDigits: 1 })} ${C.currency}/m²${st ? " · " + L("{w} {name} a ~{min} min a piedi", undefined, { w: cloc() ? cloc().station : C.stationWord, name: esc(st.name), min: st.min }) : ""}</p>` +
      `<div class="btns"><button class="btn1" data-zmap="${x.nil.id}">${L("Mostra sulla mappa")}</button></div>` +
      `<button class="zavoid" data-avoid="${x.nil.id}">${state.avoid.includes(x.nil.id) ? L("Non evitare più questa zona") : L("Evita questa zona")}</button></div></div>`;
  }
  function openZone(id) {
    const x = byNil(id); if (!x) return;
    let ov = $("zdet"); const same = state.zdet === id, open = same && ov ? [...ov.querySelectorAll(".more details")].map((d) => d.open) : [];
    state.zdet = id; CONTA("v-zona");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "zdet"; ov.setAttribute("data-noi18n", ""); document.body.appendChild(ov);
      ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".zback")) closeZone(); });
      ov.scrollTop = 0;
    }
    ov.innerHTML = zoneDetailHTML(x);
    if (!same) ov.scrollTop = 0; else ov.querySelectorAll(".more details").forEach((d, i) => { d.open = !!open[i]; });
  }
  function closeZone() { state.zdet = null; const ov = $("zdet"); if (ov) ov.remove(); }
  // tasto (o gesto) Indietro del telefono: chiude il pannello aperto o torna al passo prima, invece di uscire dall'app
  const topLayer = () => $("mf") && !$("cpick") && !$("splash") ? PARTENZA.back : $("tour") ? endTour : $("duo") ? closeDuo : $("tedit") ? closeTrip : $("day") ? DayStory.close : $("psheet") ? closePsheet : state.zdet != null ? closeZone : state.picking >= 0 ? endPick : SUB_VIEWS.includes(state.view) ? () => { show("v-zones"); window.scrollTo(0, 0); }
    : document.body.classList.contains("wiz") && (wizStep > wizFirst() || !wizStep) && !$("splash") && !$("cpick") ? () => wizAct("back") : null;
  const backGuard = () => { try { if (topLayer() && !(history.state && history.state.dd)) history.pushState({ dd: 1 }, ""); } catch (e) { /* pagina incorporata */ } };
  document.addEventListener("click", () => setTimeout(backGuard), true);
  addEventListener("popstate", () => { const close = topLayer(); if (close) { close(); backGuard(); } });
  // tastiera aperta: i pannelli dal basso le stanno sopra
  if (window.visualViewport) visualViewport.addEventListener("resize", () => {
    const v = visualViewport, kb = v.scale > 1.05 ? 0 : Math.max(0, innerHeight - v.height);
    const open = kb > 90, st = document.documentElement.style, a = document.activeElement;
    st.setProperty("--kb", (open ? kb : 0) + "px");
    // i pannelli dal basso salgono solo se la tastiera coprirebbe il campo in cui si scrive
    if (!open) st.setProperty("--kbs", "0px"); else if (parseFloat(st.getPropertyValue("--kbs")) > 0 || (a && a.getBoundingClientRect().bottom + 12 > v.height)) st.setProperty("--kbs", kb + "px");
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if ($("tour")) { endTour(); return; } if ($("duo")) { closeDuo(); return; } if ($("tedit")) { closeTrip(); return; } closeZone(); closePsheet(); } });
  // ---------- "La tua giornata": prepara i tragitti veri della zona per le card di src/day.js
  const cleanSt = (n) => (cityKey === "milano" ? n.replace(/ Fieramilanocity$| M[1-5]$/, "").replace(/\bF([sn])$/, (m, c) => "F" + c.toUpperCase()).replace(/^Qt8$/, "QT8") : cityKey === "newyork" ? n.replace(/ \([^)]*\)$/, "") : n.replace(/ \((Rail|DLR|Rodalies)\)$/, ""));
  const DAY_WORK = /lavor|uffici|work|office|job|travail|bureau|trabaj|oficina/i, DAY_STUDY = /univers|scuol|studi|school|study|campus|écol|étud|escuela|politecnic|bocconi/i, DAY_FRIENDS = /amic|friend|\bamis?\b|amig|famigl|family|famill|genitor|parent|padres|fidanzat|ragazz[ao]/i;
  // Zone e luoghi noti sulla linea retta casa-meta (bici, piedi, bus, auto: l'app non conosce le strade vere).
  // Restituisce [{ n: nome, f: frazione del tragitto }], partenza e arrivo compresi, al massimo 6 tappe in mezzo.
  function dayVia(x, t) {
    const a = toKm(x.nil.lat, x.nil.lon), b = toKm(t.dest.lat, t.dest.lon), len = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(2, Math.min(300, Math.ceil(len / 0.08)));
    const name = (n) => {
      if (AREAS) { const q = AREA_OF[n.id].names, s = q.join(" / "); return s.length <= 20 ? s : q[0]; }
      return n.name.split(" - ")[0].replace(cityKey === "amsterdam" ? / \([^)]*\)$/ : /$^/, "").replace(/ e\.o\.$/, "");
    };
    const at = (k) => { let h = -1, bd = 1e9; for (let i = 0; i < C.nils.length; i++) { const d = Math.hypot(SITES[i][0] - k[0], SITES[i][1] - k[1]); if (d < RAD[i] && d < bd && CELLS[i].length > 2 && inPoly(k, CELLS[i])) { bd = d; h = i; } } return h < 0 ? null : name(C.nils[h]); };
    const home = name(x.nil), end = at(b), runs = []; let last = null;
    for (let i = 0; i <= N; i++) {
      const f = i / N, n = at([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      if (n && last && last.n === n) last.e = f; else { last = n ? { n: n, s: f, e: f } : null; if (last) runs.push(last); }
    }
    const c = runs.filter((r) => r.n !== home && r.n !== end).map((r) => ({ n: r.n, f: (r.s + r.e) / 2, w: (r.e - r.s) * len })).filter((r) => r.w >= 0.25);
    placeNames.filter((k) => !C.places[k].site && !C.places[k].old).forEach((k) => { // luoghi noti a meno di 300 m dalla linea
      const p = C.places[k]; if (p.hub || !len || p.comune) return;
      const q = toKm(p.lat, p.lon), f = ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (len * len);
      if (f > 0.05 && f < 0.95 && Math.hypot(a[0] + (b[0] - a[0]) * f - q[0], a[1] + (b[1] - a[1]) * f - q[1]) < 0.3 && Math.hypot(q[0] - b[0], q[1] - b[1]) > 0.4) c.push({ n: placeLabel(k).split(" (")[0].split(" / ")[0], f: f, w: 9 });
    });
    const pick = [], seen = new Set([noAcc(home), noAcc(t.label)]);
    c.sort((p, q) => q.w - p.w).forEach((r) => { const k = noAcc(r.n); if (pick.length < 6 && !seen.has(k) && r.f > 0.04 && r.f < 0.96 && pick.every((q) => Math.abs(q.f - r.f) > 0.05)) { seen.add(k); pick.push(r); } });
    return [{ n: home, f: 0 }].concat(pick.sort((p, q) => p.f - q.f).map((r) => ({ n: r.n, f: r.f })), [{ n: "", f: 1 }]);
  }
  function dayTrip(x, t) {
    const P = state.result.params, m = modeCat(t.mode), S = C.metro.stations, MM = C.metro.min;
    const kind = t.facilityRef ? "sport" : DAY_WORK.test(t.label) ? "work" : DAY_STUDY.test(t.label) ? "study" : DAY_FRIENDS.test(t.label) ? "friends" : "other";
    const fac = t.facility ? facText(t.facility).replace(/,\s*$/, "") : "", pl = t.place && t.place !== "punto" ? placeLabel(t.place) : t.label;
    const o = { label: t.label, kind: kind, sport: t.facilityRef ? t.facilityRef.c : null, per: t.perMonth, min: t.oneWayMin, mode: m, modeText: tripMode(t), at: t.facilityRef ? facText(t.facilityRef.n) : pl.split(" (")[0], fac: fac, pin: !t.facilityRef && !C.places[t.place] };
    const fq = tripFreq(t); if (fq) o.fq = freqWord(fq);
    // i tratti con una sola stazione sono cambi a piedi tra stazioni vicine, non corse
    const path = m === "metro" && t.route && (metroPath(t.route.fi, t.route.ti) || []).filter((s) => s.st.length > 1);
    if (m === "metro" && t.route && !(path && path.length)) {
      // la rete disegnata non collega le due stazioni (es. tram 29 ad Amsterdam): si mostrano partenza e arrivo, senza fermate
      const a = S[t.route.fi], b = S[t.route.ti], wait = Math.round(P.metroWait), wk = 1.25 / P.walkKmh * 60;
      const down = Math.round(M.haversineKm(t.dest, b) * wk + M.stationAccess(t.route.ti, P)), up = Math.round(M.haversineKm(x.nil, a) * wk + M.stationAccess(t.route.fi, P)), ride = t.oneWayMin - wait - down - up;
      if (ride > 0) o.legs = [{ t: "walk", min: up }, { t: "wait", min: wait }, { t: "ride", min: ride, direct: true, name: modeShort(t.mode), col: "#c4572e", ink: "#fff", st: [cleanSt(a.n), cleanSt(b.n)], ids: [a.n, b.n] }, { t: "walk", min: down }];
    }
    if (/^treno/.test(t.mode) && t.line) { // treno fuori dalla rete disegnata: attesa e un solo tratto, camminate comprese
      const wait = Math.max(1, Math.min(10, Math.round(t.line.h / 2))), nm = (AREAS ? areaName(AREA_OF[x.nil.id]) : x.nil.name).split(" - ")[0];
      o.legs = [{ t: "wait", min: wait, fq: o.fq }, { t: "ride", min: Math.max(1, t.oneWayMin - wait), direct: true, note: L("a piedi compreso"), name: L(t.line.k === 4 ? "Traghetto" : "Treno"), col: "#c4572e", ink: "#fff", st: [nm, o.at], ids: [nm, o.at] }];
    }
    if (m !== "metro" || !o.legs && !(path && path.length)) {
      if (m === "metro") o.mode = "bus"; // solo il disegno: il testo resta quello del mezzo vero
      o.via = dayVia(x, t);
      if ((m === "walk" || m === "bike") && M.ferryMin(x.nil, t.dest, P)) o.modeText += ", " + L("traghetto compreso");
    }
    if (path && path.length) {
      // minuti: quelli del modello; il tratto in treno è diviso tra le linee in proporzione alla distanza
      const f0 = lineFreq(path[0].ln), wk = 1.25 / P.walkKmh * 60, wait = f0 ? Math.max(1, Math.min(10, Math.round(f0.h / 2))) : Math.round(P.metroWait), CH = 4, nCh = path.length - 1;
      const net = MM && MM[t.route.fi][t.route.ti] < 999 ? MM[t.route.fi][t.route.ti] : 0;
      const down = Math.min(Math.round(M.haversineKm(t.dest, S[t.route.ti]) * wk + M.stationAccess(t.route.ti, P)), Math.max(0, t.oneWayMin - wait - 1));
      let ride = net ? Math.round(net + P.metroWait - wait) : t.oneWayMin - wait - down - Math.round(M.haversineKm(x.nil, S[t.route.fi]) * wk + M.stationAccess(t.route.fi, P));
      ride = Math.max(path.length, Math.min(ride, t.oneWayMin - wait - down));
      const up = Math.max(0, t.oneWayMin - wait - down - ride), change = nCh && ride - nCh * CH >= path.length ? CH : 0, run = ride - nCh * change;
      const km = path.map((s) => s.st.slice(1).reduce((q, v, i) => q + M.haversineKm(S[s.st[i]], S[v]) + 0.4, 0.1)), tot = km.reduce((a, b) => a + b, 0);
      let left = run; const fw = (ln) => { const f = lineFreq(ln); return f ? freqWord(f) : ""; };
      o.legs = [{ t: "walk", min: up }, { t: "wait", min: wait, fq: fw(path[0].ln) }];
      path.forEach((s, i) => {
        if (i) o.legs.push({ t: "change", min: change, fq: fw(s.ln) });
        const mn = i === path.length - 1 ? left : Math.max(1, Math.min(left - (path.length - 1 - i), Math.round(run * km[i] / tot))); left -= mn;
        o.legs.push({ t: "ride", min: mn, name: lineName(s.ln), col: lineCol(s.ln), ink: inkFor(lineCol(s.ln)), st: s.st.map((v) => cleanSt(S[v].n)), ids: s.st.map((v) => S[v].n) });
      });
      o.legs.push({ t: "walk", min: down });
    }
    if (o.via) o.via[o.via.length - 1].n = o.at;
    return o;
  }
  // il luogo "di giorno": lavoro o studio; senza etichetta, quello dove si va almeno 12 volte al mese
  function dayData(x, w) {
    const ts = x.trips.map((t, i) => ({ t, i })).filter((q) => (q.t.who || 0) === (w || 0) && q.t.perMonth > 0 && !(C.places[q.t.place] && C.places[q.t.place].hub)).sort((a, b) => b.t.perMonth - a.t.perMonth);
    const all = ts.map((q) => Object.assign(dayTrip(x, q.t), { i: q.i })); if (!all.length) return null;
    const main = all.find((o) => o.kind === "work") || all.find((o) => o.kind === "study") || all.find((o) => o.kind === "other" && o.per >= 12) || null;
    if (main && main.kind === "other") main.kind = "work";
    const nm = (z) => (AREAS ? areaName(AREA_OF[z.nil.id]) : z.nil.name), top = AREAS ? AREAS.ok.slice(0, 3).map((g) => g.best) : state.result.top.slice(0, 3);
    const cmp = main ? [x].concat(top.filter((z) => z !== x)).slice(0, 3).map((z) => ({ name: nm(z), min: z.trips[main.i].oneWayMin })) : [];
    return { city: cityKey, zone: x.nil.name, main: main, others: all.filter((o) => o !== main).slice(0, 3), compare: cmp, crowd: CROWD[cityKey] || null, crowdAll: CROWD_ALL[cityKey] || null, crowdEst: CROWD_EST[cityKey] || null, icons: ACT_SVG };
  }
  // pulsante in ogni zona: senza luoghi utili (nessuno, o solo aeroporti) invita ad aggiungerne uno
  function dayRow(x, inZone, w) {
    if (w) return dayData(x, w) ? `<button class="dayrow" data-day="${x.nil.id}" data-who="${w}">${DAY_ICO}<span>${L("La giornata di {n}", undefined, { n: esc(whoName(w)) })}</span></button>` : "";
    const ok = !!dayData(x), sub = !ok ? L("Aggiungi un luogo, come il lavoro, per vederla") : inZone ? L("Vivendo a {z}", undefined, { z: x.nil.name }) : L("Dalla sveglia al rientro, con i tuoi tragitti");
    return `<button class="dayrow" ${ok ? `data-day="${x.nil.id}"` : "data-dayadd"}>${DAY_ICO}<span>${L("Guarda la tua giornata")}<small>${esc(sub)}</small></span></button>`;
  }
  function openDay(id, w) { const x = byNil(id), d = x && dayData(x, w); if (d) { d.onShare = (what, ids, P, msg, box) => shareDay(x, what, ids, P, msg, box); CONTA("v-giornata"); DayStory.open(d); } }
  // ---- giornata condivisa: il link contiene solo zona, orari e luoghi scelti (dopo il #, quindi non arriva al server)
  const APP_URL = "https://dimmidove.app/";
  const DAY_MODES = ["metro", "bus", "walk", "bike", "car", "mix"]; // mix = bus e metro insieme, o treno
  function dayPack(x, ids, P) {
    const r4 = (v) => Math.round(v * 1e4) / 1e4;
    const ts = ids.map((i) => x.trips[i]).map((t) => [Math.max(0, DAY_MODES.indexOf(/^(treno|bus \+)/.test(t.mode) ? "mix" : modeCat(t.mode))), t.perMonth, t.label,
      t.facilityRef ? [t.facilityRef.c] : C.places[t.place] ? t.place : [r4(t.dest.lat), r4(t.dest.lon)]]);
    const s = JSON.stringify([1, cityKey, x.nil.id, P.start, P.hours, state.result.params.busKmh, ts]);
    return b64(s);
  }
  const b64 = (s) => btoa(Array.from(new TextEncoder().encode(s), (c) => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64 = (code) => new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
  // legge e controlla un link: null se è rovinato o cita zone e luoghi che non esistono
  function dayUnpack(code) {
    try {
      const a = JSON.parse(unb64(code));
      const num = (v, lo, hi) => typeof v === "number" && v >= lo && v <= hi, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
      if (a[0] !== 1 || typeof a[1] !== "string" || !own(CITIES, a[1]) || !num(a[3], 300, 840) || !num(a[4], 2, 12) || !num(a[5], 1, 100)) return null;
      const c = CITIES[a[1]], nil = c.nils.find((n) => n.id === a[2]);
      if (!nil || !Array.isArray(a[6]) || !a[6].length || a[6].length > 4) return null;
      const trips = a[6].map((t) => {
        const p = t[3], place = typeof p === "string" ? own(c.places, p) && !c.places[p].hub && p : p.length === 1 ? own(SPORT_LABELS, p[0]) && { sport: p[0] }
          : num(p[0], c.bounds.latMin - 1, c.bounds.latMax + 1) && num(p[1], c.bounds.lonMin - 1, c.bounds.lonMax + 1) && { lat: p[0], lon: p[1] };
        if (!place || !DAY_MODES[t[0]] || !num(t[1], 0.1, 200) || typeof t[2] !== "string") throw 0;
        return { mode: DAY_MODES[t[0]], trip: { label: t[2].slice(0, 60), place: place, perMonth: t[1] } };
      });
      return { city: a[1], nil: nil, fix: { start: a[3], hours: a[4] }, busKmh: a[5], trips: trips };
    } catch (e) { return null; }
  }
  // ricalcola la giornata con il modello, un tragitto alla volta e con il mezzo già scelto; C deve essere la città del link
  function dayShared(u) {
    const keep = state.result, P = Object.assign({}, C.params, { busKmh: u.busKmh, metroStations: C.metro.stations, metroMin: C.metro.min });
    try {
      let x = null;
      u.trips.forEach((q) => {
        const r = M.rank({ sqm: 50, budget: 0, valueOfTimeHour: 15, modes: q.mode === "mix" ? { metro: true, bus: true } : { [q.mode]: true }, trips: [q.trip], prefs: {}, avoid: [] }, [u.nil], P, C.places, C.sports), y = r.all[0];
        if (!x) { x = y; state.result = r; } else x.trips = x.trips.concat(y.trips);
      });
      const d = x && dayData(x); if (d) { d.fix = u.fix; d.compare = []; }
      return d;
    } catch (e) { return null; } finally { state.result = keep; }
  }
  function shareDay(x, what, ids, P, msg, box) {
    const code = dayPack(x, ids, P), text = L("Come sarebbe una mia giornata a {z}", undefined, { z: x.nil.name });
    if (what === "link") {
      const url = (location.hostname === "localhost" ? location.href.split("#")[0] : APP_URL) + "#g=" + code;
      const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { CONTA("condiviso"); msg(L("Link copiato.")); }).catch(() => {
        msg(L("Copia questo link:")); let i = box.querySelector(".dshu");
        if (!i) { i = document.createElement("input"); i.className = "dshu"; i.readOnly = true; i.setAttribute("aria-label", "Link"); box.querySelector(".dshm").after(i); }
        i.value = url; i.focus(); i.select();
      });
      if (navigator.share) navigator.share({ title: "Dimmi Dove", text: text, url: url }).then(() => CONTA("condiviso")).catch((e) => { if (e.name !== "AbortError") copy(); }); else copy();
      return;
    }
    const u = dayUnpack(code), d = u && dayShared(u); if (!d) { msg(what === "video" ? L("Non riesco a creare il video.") : L("Non riesco a creare l’immagine.")); return; }
    if (what === "video") { DayStory.video(d, box, msg); return; }
    DayStory.card(d, getComputedStyle(document.documentElement).getPropertyValue("--bar").trim() || "#7d3321").toBlob((b) => shareImage(b, "dimmi-dove-giornata.png", text), "image/png");
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-day]"); if (b) openDay(+b.dataset.day, +b.dataset.who || 0);
    if (e.target.closest && e.target.closest("[data-dayadd]")) { closeZone(); show("v-profile"); window.scrollTo(0, 0); } });
  const DAY_ICO = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5l2.5-2M20 5l-2.5-2"/></svg>';
  // ---------- mappa: centra una zona e la apre nel pannello
  function focusZone(id) {
    if (AREAS) { const a = AREA_OF[id]; state.area = a.id; state.selected = id; renderSheet(); glide(() => { if (!routeData()) fitArea(a); }); return; }
    state.selected = id; renderSheet();
    const n = C.nils.find((q) => q.id === id);
    glide(() => { if (n && W) { const p = proj(n.lat, n.lon); OX += W / 2 - p[0]; OY += (mapFull() ? H * 0.3 : H / 2) - p[1]; } });
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-zdet],[data-zmap],[data-zsel]"); if (!t) return;
    if (t.dataset.zdet) { openZone(+t.dataset.zdet); return; }
    if (t.dataset.zmap) { const id = +t.dataset.zmap; state.route = null; renderRouteInfo(); show("v-map"); resize(); fitView(); focusZone(id); window.scrollTo(0, 0); return; }
    if (t.dataset.zsel) focusZone(+t.dataset.zsel);
  });
  function renderSheet() {
    const box = $("sheet"), r = state.result; if (!r) return;
    const x = state.selected != null && byNil(state.selected);
    if (x || routeData()) state.sight = null;
    if (state.sight != null && sightsOn()) { $("msheet").classList.add("sel"); box.innerHTML = sightSheet(); syncSheet(); return; }
    $("msheet").classList.toggle("sel", !!x || !!routeData() || (!!AREAS && state.area != null));
    if (!x && AREAS && AREAS.ok.length) {
      const ok = AREAS.ok, g = state.area != null ? groupOf(state.area) : ok[0], num = ok.indexOf(g) + 1, open = state.area != null;
      const near = open && !g.best && r.all.filter((q) => AREA_OF[q.nil.id] === g.a).sort((p, q) => p.total - q.total)[0]; // area tutta fuori budget: la sua zona meno cara
      const head = `<span class="rk${num === 1 ? " one" : ""}">${num || "·"}</span><span class="nm">${esc(areaName(g.a))}<small>${partName(g.a)}, ${esc(areaRef(g.a))}</small></span><span class="pr">${g.best ? M.fmtEur(spend(g.best)) : L("fuori budget")}${g.best ? `<small>${L("al mese")}</small>` : ""}</span>`;
      box.innerHTML = open ? `<div class="peek">${head}</div>${scored() ? `<div class="smeta"><span>${L(VIEWS[mview].n)} ${viewBar(areaScore(g.a))}</span></div>` : ""}` + (g.best ? `<div class="inl">${g.zones.slice(0, 3).map(zoneRow).join("")}</div>${dayRow(g.best, true)}` : `<p class="small" style="margin:10px 0 0">${L("Qui nessuna zona rientra nel tuo budget.")}</p>${near ? dayRow(near, true) : ""}`)
        : `<button class="peek" data-area="${g.a.id}">${head}</button><div class="pchips">${ok.slice(1, TOP).map((q, i) => `<button class="pchip" data-area="${q.a.id}">${i + 2} · ${esc(areaName(q.a))}<b>${M.fmtEur(spend(q.best))}</b></button>`).join("")}</div>`;
      syncSheet(); return;
    }
    if (!x) {
      const b = r.top[0];
      if (!b) { box.innerHTML = `<p class="small" style="margin:6px 0">${L("Nessuna zona nel budget")}</p>`; syncSheet(); return; }
      box.innerHTML = `<button class="peek" data-zdet="${b.nil.id}"><span class="rk one">1</span><span class="nm">${esc(b.nil.name)}<small>${b.people ? duoMins(b) : b.hours > 0 ? hoursTxt(b.hours) + " " + L("al mese in viaggio") : ""}</small></span><span class="pr">${M.fmtEur(spend(b))}<small>${L("al mese")}</small></span></button>` +
        (r.top.length > 1 ? `<div class="pchips">${r.top.slice(1).map((q, i) => `<button class="pchip" data-zsel="${q.nil.id}">${i + 2} · ${esc(q.nil.name)}<b>${M.fmtEur(spend(q))}</b></button>`).join("")}</div>` : "");
      syncSheet(); return;
    }
    const rank = r.top.indexOf(x) + 1, pos = r.eligible.indexOf(x) + 1;
    const status = x.excluded ? L("Esclusa dalla classifica") : x.overBudget ? L("fuori budget") : L("{pos}ª su {n} zone nel budget.", undefined, { pos: pos, n: r.eligible.length }).replace(/\.$/, "");
    box.innerHTML = `<div class="peek"><span class="rk${rank === 1 ? " one" : ""}">${pos || "·"}</span><span class="nm">${esc(x.nil.name)}<small>${C.areas ? esc(areaName(AREA_OF[x.nil.id])) + " · " : ""}${esc(status)}</small></span><span class="pr">${M.fmtEur(spend(x))}<small>${L("al mese")}</small></span></div>` +
      `<div class="smeta"><span>${L("Casa")} <b>${M.fmtEur(x.housing)}</b></span>${x.people ? `<span>${duoMins(x)}</span>` : x.hours > 0 ? `<span>${L("Tempo")} <b>${M.fmtH(x.hours)}</b></span>` : ""}<span>${scored() ? L(VIEWS[mview].n) + " " + viewBar(x.nil[mview]) : L("Sicurezza") + " " + safetyHTML(x.nil)}</span></div>` +
      `<div class="btns"><button class="btn1" data-zdet="${x.nil.id}">${L("Dettagli")}</button><button class="btn2" data-avoid="${x.nil.id}">${state.avoid.includes(x.nil.id) ? L("Non evitare più") : L("Evita")}</button></div>` + dayRow(x);
    syncSheet();
  }
  // ricerca di un quartiere sulla mappa
  $("msq").addEventListener("input", () => {
    const norm = (v) => noAcc(v).replace(/['’.]/g, ""), q = norm($("msq").value.trim()), out = $("msres");
    if (q.length < 2) { out.innerHTML = ""; return; }
    const as = C.areas ? C.areas.list.filter((a) => a.names.some((n) => norm(n).includes(q))).slice(0, 4) : [];
    out.innerHTML = as.map((a) => `<button type="button" data-area="${a.id}">${esc(areaName(a))}<small>${partName(a)}, ${esc(areaRef(a))}</small></button>`).join("") +
      C.nils.filter((n) => norm(n.name).includes(q)).slice(0, 6 - as.length).map((n) => `<button type="button" data-zsel="${n.id}">${esc(n.name)}${C.areas ? `<small>${esc(areaName(AREA_OF[n.id]))}</small>` : ""}</button>`).join("") || `<p>${L("Nessun quartiere trovato")}</p>`;
  });
  $("msres").addEventListener("click", () => { $("msq").value = ""; $("msres").innerHTML = ""; $("msq").blur(); });
  // ---------- profilo in stile Impostazioni: riepilogo e pannelli dal basso
  function renderPsum() {
    const box = $("psum"); if (!box) return;
    const ot = (id) => { const s = $(id), o = s.options[s.selectedIndex]; return o ? o.text : ""; };
    const row = (k, label, val) => `<button class="prow" data-psheet="${k}"><span class="k">${label}</span><b>${val}</b><i class="chev"></i></button>`;
    const modes = [["m_metro", "Metro"], ["m_bus", "Bus/tram"], ["m_walk", "A piedi"], ["m_bike", "Bici"], ["m_car", "Auto"]].filter((m) => $(m[0]).checked).map((m) => modeName(m[1])).join(", ");
    const placeOf = (t) => (typeof t.place === "string" ? placeLabel(t.place) : t.place.sport ? sportLabel(t.place.sport) + " · " + L("il centro più vicino") : L("Punto sulla mappa"));
    const safe = ot("p_safe") + ($("safe_excl").checked ? " · " + L("escluse le meno sicure") : "");
    box.innerHTML =
      duoRow() + `<div class="list"><div class="lh">${pair() ? L("La vostra casa") : L("Casa")}</div>` +
      row(0, L("Metri quadri"), (+$("sqm").value || 50) + " m²") + row(0, L("Budget"), M.fmtEur(+$("budget").value || 0) + L("/mese")) +
      row(0, L("Peso del viaggio"), esc(ot("vot"))) + row(0, L("Come ti sposti"), esc(modes)) + `</div>` +
      `<div class="list"><div class="lh">${L("I tuoi luoghi")}</div>` +
      state.trips.map((t, i) => `<button class="prow" data-ptrip="${i}"><span class="pth">${CARD_ART.place(kindOf(t))}</span><span class="nm">${esc(t.label || kindName(kindOf(t)))}<small>${esc([placeOf(t), freqText(t.perMonth)].join(" · "))}</small></span><i class="chev"></i></button>`).join("") +
      `<button class="prow add" data-psheet="1">+ ${L("Aggiungi un luogo")}</button></div>` +
      `<div class="list"><div class="lh">${L("Cosa conta")}</div>` +
      row(2, L("Verde e parchi"), esc(ot("p_green"))) + row(2, L("Vita serale"), esc(ot("p_night"))) + row(2, L("Quiete"), esc(ot("p_quiet"))) + row(2, L("Sicurezza"), esc(safe)) +
      (state.avoid.length ? row(2, L("Zone che hai escluso"), state.avoid.length) : "") + row(2, L("Parametri avanzati"), "") + `</div>` +
      `<p class="pnote">${L("Le modifiche si salvano su questo dispositivo.")}</p>`;
  }
  let psh = null;
  function openPsheet(k) {
    closePsheet();
    const card = wizCards()[k]; if (!card) return;
    const ph = document.createComment("psheet"); card.before(ph);
    const ov = document.createElement("div"); ov.id = "psheet";
    ov.innerHTML = `<div class="pin"><span class="grab"></span><div class="phd" data-noi18n><b>${esc(card.querySelector("h2").textContent)}</b><button type="button" class="pi" aria-label="Info">i</button><button type="button" id="psDone">${L("Fatto")}</button></div></div>`;
    ov.querySelector(".pin").appendChild(card);
    document.body.appendChild(ov);
    psh = { card: card, ph: ph, ov: ov };
    const help = card.querySelector("details.help"), pi = ov.querySelector(".pi");
    help.open = false; pi.innerHTML = help.querySelector("summary").innerHTML;
    pi.onclick = () => { help.open = !help.open; pi.classList.toggle("on", help.open); if (help.open) ov.querySelector(".pin").scrollTop = 0; };
    ov.addEventListener("click", (e) => { if (e.target === ov || e.target.id === "psDone") closePsheet(); });
  }
  function closePsheet() { if (!psh) return; psh.ph.replaceWith(psh.card); psh.ov.remove(); psh = null; renderPsum(); }
  document.addEventListener("click", (e) => {
    const pt = e.target.closest && e.target.closest("[data-ptrip]"); if (pt) { openTrip(+pt.dataset.ptrip); return; }
    const t = e.target.closest && e.target.closest("[data-psheet]"); if (!t) return;
    openPsheet(+t.dataset.psheet);
  });
  function renderBest() {
    const b = state.result.top[0];
    $("best").innerHTML = b ? `${duo() ? L("Migliore per voi") : L("Migliore per te", "Best for you")}<b>${esc(AREAS ? areaName(AREAS.ok[0].a) : b.nil.name)}</b>${M.fmtEur(spend(b))}${L("/mese", "/month")}` : L("Nessuna zona nel budget", "No zone within budget");
  }

  function renderAvoid() {
    const names = state.avoid.map((id) => (C.nils.find((n) => n.id === id) || {}).name).filter(Boolean);
    $("avoidInfo").innerHTML = names.length ? `${L("Zone che hai escluso", "Zones you excluded")}: ${names.map(esc).join(", ")}. <button id="avoidClear">${L("Rimetti tutte", "Put all back")}</button>` : "";
    const b = $("avoidClear"); if (b) b.onclick = () => { state.avoid = []; update(); };
  }
  // pulsante "Evita questa zona" nelle schede (classifica e mappa)
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-avoid]"); if (!b) return;
    const id = +b.dataset.avoid, k = state.avoid.indexOf(id);
    if (k >= 0) state.avoid.splice(k, 1); else state.avoid.push(id);
    update();
  });
  function update() {
    const prof = readProfile();
    if (!Object.values(prof.modes).some(Boolean)) { if (!fresh && !document.body.classList.contains("wiz")) $("m_metro").checked = $("m_bus").checked = true; prof.modes.metro = prof.modes.bus = true; }
    state.result = M.rank(prof, C.nils, readParams(), C.places, C.sports);
    groupAreas();
    renderBest(); renderResults(); renderSheet(); renderAvoid(); renderRouteInfo(); if (ADS) evalAd(); syncSegs(); syncLayers(); setHeader(); renderPsum();
    if (state.zdet != null) { if (byNil(state.zdet)) openZone(state.zdet); else closeZone(); }
    drawMap(); save();
    window.claude?.hot?.snapshot?.(snapshot);
  }
  // se il campo perde il focus perché si sta premendo un pulsante, il ridisegno aspetta il rilascio (altrimenti il click si perde)
  let ptrDown = false, updLater = false;
  document.addEventListener("pointerdown", () => { ptrDown = true; }, true);
  document.addEventListener("pointerup", () => { ptrDown = false; if (updLater) setTimeout(() => { if (updLater) { updLater = false; update(); } }, 150); }, true);
  document.addEventListener("pointercancel", () => { ptrDown = false; }, true);
  ["input", "change"].forEach((ev) => document.addEventListener(ev, (e) => {
    if (!FIELDS.includes(e.target.id)) return;
    if (ev === "change" && e.isTrusted && isCheck(e.target)) return; // un clic su una casella manda input e change: si calcola una volta sola
    if (ptrDown && ev === "change") { updLater = true; return; }
    update();
  }));

  // ---------- avvio e cambio città
  function cityDefaults() {
    const P = Object.assign({}, DEFAULTS, C.params);
    $("k_ticket").value = P.ticket; $("k_pass").value = P.monthlyPass;
    $("k_tkmh").value = P.busKmh; $("k_condo").value = P.condoPerSqm; $("k_car").value = P.carPerKm;
    $("budget").value = C.defaultBudget || 1500;
  }
  function renderCity() {
    $("city").value = cityKey;
    fillAdZones();
    document.documentElement.dataset.city = cityKey;
    const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = { milano: "#7d3321", barcellona: "#1d4a72", newyork: "#43306b", parigi: "#24524a", londra: "#2b3447", amsterdam: "#8a4210", berlino: "#5b2f4a" }[cityKey] || "#7d3321";
    window.DD_CURRENCY = C.currency || "€";
    document.querySelectorAll(".cur").forEach((e) => { e.textContent = C.currency || "€"; });
    document.title = "Dimmi Dove · " + L("Dove vivere a", "Where to live in") + " " + cname();
    syncLayers();
    renderViews();
    const N = cloc() ? cloc().notes : C.notes;
    $("lab_metro").textContent = modeName("Metro"); $("lab_bus").textContent = modeName("Bus/tram").replace("/", "/\u200b");
    $("sources").innerHTML = [[L("Affitti", "Rents"), N.rent], [L("Quartieri", "Neighbourhoods"), N.areas], [L("Metro e treni", "Metro and trains"), N.metro], ["Bus", N.bus], [L("Tariffe", "Fares"), N.fares],
      [L("Sicurezza", "Safety"), N.safety], [L("Centri sportivi", "Sports centres"), N.sports], [L("Preferenze", "Preferences"), N.prefs || L("punteggi 1-5 soggettivi per verde, vita serale e quiete.", "subjective 1-5 scores for green space, nightlife and quiet.")]]
      .filter((r) => r[1]).map((r) => `<li><b>${r[0]}</b>${esc(r[1][0].toUpperCase() + r[1].slice(1))}</li>`).join("");
    $("credits").innerHTML = CREDITS[cityKey].concat(CREDITS_APP).map(([n, lic, url]) => `<li>${url ? `<a href="${url}" target="_blank" rel="noopener">${esc(n)}</a>` : `<b>${esc(n)}</b>`}${esc(lic)}</li>`).join("");
  }
  function enterCity(saved) {
    setupCity(); renderCity();
    FIELDS.forEach((id) => { const el = $(id); if (isCheck(el)) el.checked = defaultsHTML[id]; else el.value = defaultsHTML[id]; });
    if (C.bikeDefault) $("m_bike").checked = true;
    cityDefaults();
    state.trips = JSON.parse(JSON.stringify(EXAMPLE_TRIPS)); state.avoid = []; state.duo = null; state.picking = -1; state.selected = null; state.sight = null; state.area = null; hover = null;
    applySnapshot(saved);
    wizStep = saved && saved.fresh ? Math.max(0, Math.min(4, saved.step5 !== undefined ? +saved.step5 || 0 : saved.step ? +saved.step + 1 : 0)) : 0;
    if (saved && saved.fresh) { fresh = true; blank = Object.assign({}, NONE, saved.blank); } else if (saved) { fresh = false; blank = Object.assign({}, NONE); } else if (fresh) homeBlank(); // chi ricarica a metà ritrova quello che ha già scelto
    renderTrips(); update();
  }
  $("city").addEventListener("change", () => {
    save();
    cityKey = $("city").value; C = CITIES[cityKey];
    try { localStorage.setItem(CITY_KEY, cityKey); } catch (e) { /* storage non disponibile */ }
    const keepView = state.view;
    enterCity(load());
    show(keepView);
  });
  // cambio lingua (IT / EN): ritraduce la pagina e ridisegna le parti generate
  function applyLang() {
    ddTranslateDom(); renderCity(); renderTrips(); update();
    if (document.body.classList.contains("wiz")) wizRender();
    $("lang").value = DD_LANG;
  }
  $("lang").addEventListener("change", () => {
    DD_LANG = $("lang").value;
    try { localStorage.setItem("dimmidove-lang", DD_LANG); } catch (e) { /* storage non disponibile */ }
    applyLang();
  });
  cityDefaults();
  FIELDS.forEach((id) => { const el = $(id); defaultsHTML[id] = isCheck(el) ? el.checked : el.value; });

  // ---------- percorso guidato (prima visita): una card alla volta, poi "ricerca" e mappa
  const WIZ_KEY = "dimmidove-wiz";
  // passi: 0 casa, 1 budget, 2 mezzi e peso del viaggio (stessa scheda del Profilo, divisa in tre), 3 luoghi, 4 cuori. Chi è invitato in due parte dai mezzi
  let wizStep = 0;
  const wizFirst = () => (duo() && duo().reply ? 2 : 0), wizCard = () => wizCards()[Math.max(0, wizStep - 2)];
  const wizCards = () => Array.prototype.slice.call(document.querySelectorAll("#v-profile > .card"), 0, 3);
  // cosa c'è già in questa città: "done" = percorso finito, "mid" = lasciato a metà, null = niente da riprendere
  const wizSeen = () => { try { return !!localStorage.getItem(WIZ_KEY); } catch (e) { return true; } };
  const saved = () => (!fresh ? (wizSeen() ? "done" : null) : !blank.sqm || !blank.budget || !blank.vot || MODES.some((id) => $(id).checked) || nPlaces() || heartsUsed() ? "mid" : null);
  // il passo da cui riprendere: quello lasciato, mai oltre una risposta che manca
  const wizResume = () => { const f = wizFirst(); for (let k = f; k < wizStep; k++) if (k < 3 ? homeTodo(k) : !wizHasPlace()) return k; return Math.max(f, wizStep); };
  function wizEnd() {
    tourStage(5); fresh = false; if (homeTodo()) homeFill();
    blank = Object.assign({}, NONE); // chi è invitato non vede il passo della casa: spazio e budget arrivano dal link e risultano scelti
    hereEnd();
    document.body.classList.remove("wiz");
    try { localStorage.setItem(WIZ_KEY, "1"); } catch (e) { /* storage non disponibile */ }
    wizCards().forEach((c) => c.classList.remove("wizcur"));
  }
  function wizFind() {
    const ov = document.createElement("div"); ov.id = "finder";
    const T = [["Ecco la città", "La guardo zona per zona"], ["Controllo gli affitti", "Tolgo quelli fuori budget"], ["Provo la strada", "Da ogni zona ai tuoi luoghi"], ["Aggiungo i tuoi cuori", "Conta quello che hai scelto tu"], ["Metto tutto insieme", "La tua classifica è pronta"]].map((r) => r.map((x) => L(x)));
    ov.innerHTML = `<div class="fload">${FINDER.html()}<button class="fskip">${L("Salta")}</button></div>`;
    document.body.appendChild(ov);
    const go = FINDER.run(ov, T, () => {
      wizEnd(); update(); CONTA("finito"); CONTA("c-" + cityKey); CONTA("f-" + cityKey); CONTA.at("fine");
      const sh = buildShare();
      const toMap = () => { ov.classList.add("out"); show("v-map"); window.scrollTo(0, 0); setTimeout(() => { ov.remove(); mapTourSoon(); }, 450); };
      if (!sh) { toMap(); return; }
      ov.classList.add("res");
      if ((AREAS ? AREAS.ok[0].best : state.result.top[0]).trips.some((t) => t.perMonth > 0)) { arrivo(ov, toMap); return; }
      const bestZ = AREAS ? AREAS.ok[0] && AREAS.ok[0].best : state.result.top[0];
      ov.innerHTML = `<div class="fbox"><img src="${sh.cv.toDataURL("image/png")}" alt="" class="fimg"><div class="fbtns">${bestZ && dayData(bestZ) ? `<button class="fday" data-day="${bestZ.nil.id}">${L("Guarda la tua giornata")}</button>` : ""}${duo() && state.duo.reply ? `<button class="pri" data-dsend>${L("Manda il risultato a {n}", undefined, { n: esc(whoName(1)) })}</button>` : `<button class="pri" id="finShare">${L("Condividi il risultato")}</button>`}<button id="finMap">${L("Vai alla mappa")}</button></div></div>`;
      if ($("finShare")) $("finShare").onclick = shareResult; $("finMap").onclick = toMap;
    });
    ov.onclick = () => { ov.onclick = null; go(); };
  }
  // dati per la schermata di arrivo (src/arrivo.js): le tre zone e la strada da ognuna a tutti i luoghi, dal più frequente
  function arrivoData(top) {
    const b = top[0];
    // aeroporti e simili: prima la strada fino alla stazione, poi il collegamento, che nel modello è un tempo fisso
    const legs = (x, t) => {
      const hub = t.hub, q = hub ? Object.assign({}, t, { mode: t.mode.replace(" + " + hub.note, ""), oneWayMin: Math.max(1, t.oneWayMin - hub.min) }) : t;
      const l = (dayTrip(x, q).legs || (modeCat(q.mode) === "walk" ? [{ t: "walk", min: q.oneWayMin }] : [{ t: "ride", min: q.oneWayMin, name: modeShort(q.mode), col: "#8d8171", ink: "#fff" }])).slice();
      if (hub) l.push({ t: "ride", min: hub.min, name: hub.train ? L("Treno") : hubText(hub), col: "#2c2218", ink: "#fff" });
      return l.map((s) => ({ k: s.t === "ride" ? "ride" : "walk", min: s.min, name: s.t === "ride" ? s.name : "", col: s.col, ink: s.ink }));
    };
    const order = b.trips.map((t, i) => i).filter((i) => b.trips[i].perMonth > 0).sort((p, q) => b.trips[q].perMonth - b.trips[p].perMonth);
    const places = order.map((i) => { const t = b.trips[i]; return { name: (t.who ? whoName(1) + ": " : "") + t.label, to: top.map((x) => ({ min: x.trips[i].oneWayMin, legs: legs(x, x.trips[i]) })) }; });
    return { places: places, zones: top.map((x) => ({ id: x.nil.id, name: AREAS ? areaName(AREA_OF[x.nil.id]) : x.nil.name, price: M.fmtEur(spend(x)) })) };
  }
  const best3 = () => (AREAS ? AREAS.ok.slice(0, 3).map((g) => g.best) : state.result.top.slice(0, 3));
  function arrivo(ov, toMap) {
    const top = best3(), b = top[0];
    ov.classList.add("arr");
    const d = Object.assign(arrivoData(top), {
      cityName: cname() + (duo() ? " · " + duoNames() : ""), title: L("Io cercherei casa qui"), ask: pair() && !duo() ? "" : askUse(), // in due si chiede quando ci sono tutte e due le persone
      // chi è stato invitato deve rimandare il link: in quel caso è il pulsante principale
      main: pair() && !duo() && !state.duo.wait ? ["data-duo", L("Ora tocca all’altra persona")] : duo() && state.duo.reply ? ["data-dsend", L("Manda il risultato a {n}", undefined, { n: whoName(1) })] : dayData(b) ? [`data-day="${b.nil.id}"`, L("Guarda la tua giornata")] : null, links: [["data-amap", L("Vai alla mappa"), "map"], ["data-ashare", L("Condividi"), "share"]]
    });
    ARRIVO.mount(ov, d);
    ov.addEventListener("click", (e) => {
      if (e.target.closest("[data-amap]")) toMap(); else if (e.target.closest("[data-ashare]")) shareResult();
      else { const z = e.target.closest("[data-az]"); if (z) { ov.remove(); show("v-zones"); openZone(+z.dataset.az); } }
    });
  }
  const wizHasPlace = () => state.trips.some((t) => t.perMonth > 0);
  const WIZ_TXT = () => [
    [pair() ? L("Che casa cercate?") : L("Che casa cerchi?"), pair() ? L("Toccate la vostra") : L("Tocca la tua")],
    [pair() ? L("Quanto potete spendere in due, al mese?") : L("Quanto puoi spendere al mese?"), L("Affitto massimo, spese comprese.")],
    [duo() && duo().here ? L("Tocca a {n}", undefined, { n: duo().n }) : duo() && duo().reply ? L("I tuoi spostamenti") : L("Come ti sposti"), pair() && !duo() ? L("Prima le tue risposte, poi tocca all’altra persona.") : L("I mezzi che usi e quanto ti pesa il viaggio.")],
    [L("I tuoi luoghi", "Your places"), L("Dove vai durante il mese: lavoro, studio, sport, amici.", "Where you go each month: work, study, sport, friends.")],
    [L("Cosa conta per te", "What matters to you"), L("Quartiere, sicurezza e stile di vita.", "Neighbourhood, safety and lifestyle.")]];
  function wizTop() {
    let t = $("wizTop");
    if (t) return t;
    t = document.createElement("div"); t.id = "wizTop"; t.setAttribute("data-noi18n", "");
    t.innerHTML = `<div class="wt-row"><button type="button" class="wt-back" data-w="back" aria-label="‹"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><div class="wt-bar"><i></i><i></i><i></i><i></i><i></i></div><button type="button" class="wt-skip" data-w="skip"></button></div>` +
      `<div class="wt-head"><div class="wt-k"></div><div class="wt-a"></div><h2></h2><p></p><div class="wt-who" role="radiogroup"><button type="button" role="radio" data-who="1"></button><button type="button" role="radio" data-who="2"></button></div></div>`;
    document.body.appendChild(t);
    t.addEventListener("click", (e) => { const b = e.target.closest("[data-w],[data-who]"); if (!b) return; if (b.dataset.who) whoSet(b.dataset.who === "2"); else wizAct(b.dataset.w); });
    return t;
  }
  // per una persona o per due: un interruttore sulla prima domanda, non una schermata in più. Parte su "Solo per me"
  function whoSet(two) { if (two === pair()) return; if (two) CONTA.tap("tocca-due"); state.duo = two ? { n: "", plan: true } : null; syncHome(); wizRender(); save(); }
  // prima risposta data (o Salta): da qui il percorso è iniziato davvero e la schermata iniziale non torna
  function begun() {
    try { sessionStorage.setItem("dimmidove-splash", "1"); } catch (e) { /* niente storage */ }
    CONTA("iniziato"); CONTA("c-" + cityKey); if (pair() && !duo()) CONTA("due");
    if (guide) CONTA.tap("casa-" + guide); // dopo il tutorial è andato avanti dalla casa
  }
  function wizAct(k) {
    if (k === "back") { if (wizStep > wizFirst()) { wizStep--; wizRender(); save(); } else if (wizStep === 0) showCityPicker(startTour, true); }
    else if (k === "next") { if (wizStep === 0 && !homeTodo(0)) begun(); if (wizStep === 1) budKeep(); if (wizStep < 3 && homeTodo(wizStep)) { showTodo(); return; } if (wizStep === 3 && !wizHasPlace()) return; if (wizStep < 4) { wizStep++; wizRender(); save(); setTimeout(startTour, 150); } else { wizFind(); } }
    else if (k === "skip") { CONTA.skip(); if (!wizStep) begun(); homeFill(); syncHearts(); wizEnd(); show("v-profile"); update(); }
    window.scrollTo(0, 0);
  }
  // "Avanti" toccato troppo presto: porta a quello che manca e lo scuote, se no sembra un pulsante rotto
  function showTodo() {
    const k = homeTodo(wizStep), c = wizCard(), [y, box] = k === "modes" ? [$("mvQ"), c.querySelector(".mvs")] : [$("tlQ"), $("tline")]; if (wizStep < 2) return;
    c.scrollTo({ top: y.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 16, behavior: calmMotion() ? "auto" : "smooth" });
    [y, box, document.querySelector(".wn-hint")].forEach((el) => { el.classList.remove("miss"); void el.offsetWidth; el.classList.add("miss"); clearTimeout(el._miss); el._miss = setTimeout(() => el.classList.remove("miss"), 1200); });
  }
  function wizGo() { const go = document.querySelector(".wn-go"); if (go && wizStep >= 0) go.textContent = wizStep === 4 ? L("Trova la mia zona") : wizStep === 1 ? L("Avanti con {p}", undefined, { p: M.fmtEur(drumV) }) : L("Avanti"); }
  let drawn = -1, adIn = false;
  // la schermata del percorso si conta quando si vede davvero, non mentre è pronta sotto le schermate iniziali
  const wizSeenNow = () => setTimeout(() => { if (document.body.classList.contains("wiz") && !["splash", "cpick", "duo", "finder", "mf"].some((id) => $(id))) CONTA.at(["casa", "budget", "mezzi", "luoghi", "cuori"][wizStep]); });
  function wizRender() {
    if (!document.body.classList.contains("wiz")) return;
    wizSeenNow();
    const t = wizTop(), first = wizFirst(); if (wizStep < first) wizStep = first;
    ["wz0", "wz1", "wz2"].forEach((k, i) => document.body.classList.toggle(k, wizStep === i)); document.body.classList.toggle("wzh", wizStep < 2);
    const sc = SCENES.find((s) => s[0] === cityKey); if (sc) { document.body.style.setProperty("--wa", sc[2]); document.body.style.setProperty("--wb", sc[3]); }
    t.querySelectorAll(".wt-bar i").forEach((b, i) => { b.hidden = i < first; b.classList.toggle("on", i <= wizStep); });
    t.querySelector(".wt-back").style.visibility = wizStep && wizStep === first ? "hidden" : "visible";
    t.querySelector(".wt-skip").textContent = L("Salta");
    t.querySelector(".wt-k").textContent = L("Passo {n} di {t}", undefined, { n: wizStep + 1 - first, t: 5 - first });
    const tx = WIZ_TXT()[wizStep]; t.querySelector("h2").textContent = tx[0]; t.querySelector("p").textContent = tx[1];
    const wh = t.querySelector(".wt-who"), two = pair(); wh.hidden = wizStep > 0 || !!duo() || !!(state.duo && state.duo.wait); /* con un invito già mandato non si cambia da qui */ t.querySelector("p").hidden = !wh.hidden; wh.setAttribute("aria-label", L("Per chi cerchi casa?"));
    [...wh.children].forEach((b, i) => { const on = two === !!i; b.textContent = i ? L("In due") : L("Solo per me"); b.classList.toggle("on", on); b.setAttribute("aria-checked", on); });
    const wa = t.querySelector(".wt-a"); wa.hidden = !adIn || wizStep > 0; wa.innerHTML = `<b>Dimmi Dove</b> · ${esc(cname())}`; // chi arriva da un annuncio non ha visto la schermata iniziale
    wizCards().forEach((c, i) => { const on = c === wizCard(); if (on && drawn !== wizStep) setTimeout(() => { c.scrollTop = 0; }); c.classList.toggle("wizcur", on); });
    drawn = wizStep;
    const n = wizNav(), todo = (wizStep === 0 || wizStep === 2) && homeTodo(wizStep), block = !!todo || (wizStep === 3 && !wizHasPlace()), go = n.querySelector(".wn-go"), hint = n.querySelector(".wn-hint");
    wizGo();
    go.disabled = block && !todo; go.classList.toggle("wait", !!todo); go.setAttribute("aria-disabled", block);
    hint.textContent = todo ? (todo === "sqm" ? L("Scegli che casa cerchi") : todo === "modes" ? L("Scegli almeno un mezzo per continuare") : L("Ora scegli quanto ti pesa il viaggio")) : block ? L("Aggiungi almeno un luogo per continuare", "Add at least one place to continue") : "";
    hint.style.display = block ? "block" : "none";
    wizFit();
  }
  function wizNav() {
    let n = document.querySelector(".wiznav"); if (n) return n;
    n = document.createElement("div"); n.className = "wiznav"; n.setAttribute("data-noi18n", "");
    n.innerHTML = `<p class="wn-hint"></p><button type="button" class="wn-go" data-w="next"></button>`;
    document.body.appendChild(n);
    n.addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (b && !b.disabled) wizAct(b.dataset.w); });
    const ro = new ResizeObserver(wizFit); ro.observe(n); ro.observe(wizTop());
    return n;
  }
  // il riquadro parte sempre sotto la testata e finisce sopra il pulsante, qualunque sia la lunghezza dei testi
  function wizFit() {
    if (!document.body.classList.contains("wiz")) return;
    const s = document.documentElement.style;
    s.setProperty("--wt", wizTop().offsetHeight + "px"); s.setProperty("--wn", document.querySelector(".wiznav").offsetHeight + "px");
  }
  // sport della scorciatoia: il primo che ha centri in questa città (palestra, poi tennis…); null se la città non ne ha
  function quickSport() { return ["palestra", "tennis", "calcio", "nuoto", "padel"].find((k) => C.sports.some((f) => f.c === k)) || null; }
  // tutorial del primo ingresso: illumina un pezzo alla volta della schermata, senza cambiarla. Ogni passo si spiega quando ci si arriva, una volta sola; chiudendolo non torna più, a meno di ripartire da zero
  // in memoria: "p1" o "p2" = prossimo passo da spiegare, "1" = finito o chiuso
  // SPENTO dalla v84 (1/1/2027) per vedere se più persone vanno avanti: per rimetterlo basta true. La spiegazione della mappa non dipende da qui
  const TUTORIAL = false;
  const TOUR_KEY = "dimmidove-tour";
  let tourAt = -1;
  const wizSteps = () => { const c = wizCard(), go = document.querySelector(".wn-go"); return [[
    { t: L("Ti aiuto a trovare dove vivere"), d: L("Rispondi a poche domande: la casa, il budget, come ti sposti, i tuoi luoghi e cosa conta per te. Alla fine ti mostro le zone più adatte.") },
    { on: [$("homes")], t: L("Che casa cerchi"), d: L("Tocca la casa più vicina a quella che vuoi: si passa subito al budget.") }
  ], [
    { on: [$("bud")], t: L("Il tuo budget"), d: L("Gira il rullo col dito fino alla cifra giusta. Si parte dalla media per la casa che hai scelto.") },
    { on: [go], t: L("Poi tocca Avanti"), d: L("Potrai cambiare ogni risposta dal Profilo.") }
  ], [
    { on: [$("mvQ"), c.querySelector(".mvs")], t: L("I mezzi che usi"), d: L("Tocca tutti quelli che usi: si accendono. Un altro tocco li spegne.") },
    { on: [$("tlQ"), $("tline")], t: L("Il tempo in viaggio"), d: L("Scegli la risposta che ti somiglia. Se viaggiare ti pesa molto, cerco più vicino ai tuoi luoghi.") }
  ], [
    { on: [c.querySelector(".pgrid")], t: L("Dove vai spesso"), d: L("Tocca una cartolina, poi scegli dove si trova e quanti giorni ci vai.") },
    { on: [go], t: L("Per iniziare ne basta uno"), d: L("Con più luoghi la ricerca è più precisa. Quando hai finito, tocca Avanti.") }
  ], [
    { on: [...[...c.querySelectorAll(".hc")].slice(2), c.querySelector(".hl")], t: L("I tuoi sei cuori"), d: L("Tocca una cartolina per darle un cuore: più ne ha, più conta. Con il meno lo togli.") },
    { on: [go], t: L("Ultimo tocco"), d: L("Quando i cuori sono a posto, tocca qui e cerco le zone più adatte a te.") }
  ]][wizStep]; };
  // senza memoria del telefono il tutorial vale comunque per questa visita
  let tourNext = null;
  function tourStage(v) {
    if (v !== undefined) { tourNext = v; try { localStorage.setItem(TOUR_KEY, v > 4 ? "1" : "p" + v); } catch (e) { /* niente storage */ } }
    else if (tourNext === null) { let s = null; try { s = localStorage.getItem(TOUR_KEY); } catch (e) { /* niente storage */ } tourNext = !s ? 0 : s[0] === "p" ? +s[1] : 5; }
    return tourNext;
  }
  // ---------- mappa: spiegata la prima volta che si vede, con una piccola dimostrazione del movimento
  const MAPT_KEY = "dimmidove-tour-map";
  let tourKind = "wiz", mapSeen = null, demo = null;
  const tourSteps = () => (tourKind === "map" ? mapSteps() : wizSteps());
  function mapTold(v) {
    if (v !== undefined) { mapSeen = v; try { if (v) localStorage.setItem(MAPT_KEY, "1"); else localStorage.removeItem(MAPT_KEY); } catch (e) { /* niente storage */ } }
    else if (mapSeen === null) { mapSeen = false; try { mapSeen = !!localStorage.getItem(MAPT_KEY); } catch (e) { /* niente storage */ } }
    return mapSeen;
  }
  // la parte di mappa libera dai pannelli, come fosse un elemento della pagina
  const mapSpot = { getBoundingClientRect: () => {
    const r = cv.getBoundingClientRect(), [t, b] = freeBox(), f = mapFull();
    return { left: r.left + 18, right: r.right - 18, top: r.top + Math.max(f ? t - 4 : 8, demo ? 0 : cityTop() - 6), bottom: r.top + b - (f ? 18 : 0) };
  } };
  const cityTop = () => OY + cityBox()[2] * S;
  function mapSteps() {
    const mouse = matchMedia("(hover:hover) and (pointer:fine)").matches, seen = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight + 1; };
    return [
      { on: [mapSpot], t: L("La tua mappa"), d: L("In verde le zone consigliate per te: toccane una. Con «Tutte le zone» vedi quanto sono adatte le altre.") },
      { on: [mapSpot], demo: true, t: L("Muovila come vuoi"), d: mouse ? L("Trascina per spostarla, usa la rotella per ingrandirla e il tasto destro per girarla.") : L("Un dito per spostarla, due dita per ingrandirla e girarla.") },
      { on: [north], round: true, t: L("La bussola"), d: L("Trascinala per girare la mappa. Toccala per rimettere il nord in alto.") },
      { on: [$("msheet")], t: L("Le zone migliori"), d: L("Qui trovi la prima in classifica e, accanto, le altre. Toccane una per vedere i costi.") }
    ].filter((s) => (s.on[0] === mapSpot || seen(s.on[0])));
  }
  function mapTour() {
    if (mapTold() || !W || !state.result || !state.result.top.length || ["tour", "tedit", "day", "psheet", "splash", "cpick", "finder"].some((id) => $(id))) return;
    if (/\bwiz\b/.test(document.body.className) || state.picking >= 0 || state.zdet != null || routeData() || state.selected != null || state.area != null) return;
    const r = cv.getBoundingClientRect(); if (!r.height || r.top < 0 || r.bottom > innerHeight + 60) return;
    if (mview) { mview = null; state.sight = null; renderViews(); renderSheet(); drawMap(); }
    if (!home) { setTurn(homeTurn); fitView(); drawMap(); }
    openTour("map");
  }
  const mapTourSoon = () => { if (!mapTold()) setTimeout(mapTour, 700); };
  // due dita finte, appoggiate a due punti veri della mappa: la mappa gira e si ingrandisce sotto di loro, poi torna com'era
  function runDemo(on) {
    if (demo) { cancelAnimationFrame(demo.raf); const d = demo; demo = null; d.el.remove(); S = d.S; setTurn(d.T); OX = d.OX; OY = d.OY; home = d.home; drawMap(); }
    if (!on || calmMotion()) return;
    const ov = $("tour"), el = document.createElement("div"), [t, b] = freeBox(), m = [W / 2, (t + b) / 2]; el.className = "tr-fing"; el.innerHTML = matchMedia("(hover:hover) and (pointer:fine)").matches ? "" : "<i></i><i></i>"; ov.insertBefore(el, ov.querySelector(".tr-card"));
    demo = { el: el, S: S, T: TURN, OX: OX, OY: OY, home: home, raf: 0 };
    const c = unIso([(m[0] - OX) / S, (m[1] - OY) / S]), R = Math.min(W * 0.16, (b - t) * 0.26) / S, ends = [[1, 0.35], [-1, -0.35]].map((v) => { const p = iso(c); return unIso([p[0] + v[0] * R, p[1] + v[1] * R * 0.8]); }), t0 = performance.now(), d = demo;
    const step = (now) => {
      if (demo !== d || !$("tour")) return;
      const k = Math.max(0, now - t0 - 500) / 5200 * 2 * Math.PI, w = Math.sin(k); // va e viene con calma
      S = d.S * (1 + 0.32 * (1 - Math.cos(k)) / 2); setTurn(d.T + 0.55 * w);
      const v = iso(c); OX = m[0] - v[0] * S; OY = m[1] - v[1] * S; inMotion(); drawMap();
      const r = cv.getBoundingClientRect(); [...el.children].forEach((f, i) => { const p = iso(ends[i]); f.style.transform = `translate(${r.left + OX + p[0] * S}px,${r.top + OY + p[1] * S}px)`; });
      d.raf = requestAnimationFrame(step);
    };
    d.raf = requestAnimationFrame(step);
  }
  function startTour(again) {
    if (again) { tourStage(0); mapTold(false); }
    if (!TUTORIAL || tourStage() !== wizStep || $("tour") || $("tedit") || !document.body.classList.contains("wiz")) return;
    openTour("wiz");
  }
  let guide = null; // com'è stato chiuso il primo riquadro sulla casa: "si" = Mostrami come si fa, "no" = Faccio da solo (o tasto indietro)
  function openTour(kind) {
    tourKind = kind; if (kind === "wiz" && wizStep === 0) CONTA.tap("guida-vista");
    const ov = document.createElement("div"); ov.id = "tour"; ov.setAttribute("data-noi18n", "");
    ov.innerHTML = `<div class="tr-hole"></div><div class="tr-card" role="dialog" aria-modal="true" aria-labelledby="trT" aria-describedby="trD"></div>`;
    document.body.appendChild(ov); tourAt = 0; drawTour(); setTimeout(placeTour, 450); // di nuovo a schermata ferma: mentre entra le misure cambiano
    ov.addEventListener("click", (e) => { const b = e.target.closest("[data-tr]"); if (!b) return; if (tourKind === "wiz" && !tourSteps()[tourAt].on && b.dataset.tr !== "end") { guide = "si"; CONTA.tap("guida-si"); } if (b.dataset.tr === "end") endTour(); else if (tourAt === tourSteps().length - 1) endTour(true); else { tourAt++; drawTour(); } });
    ov.addEventListener("keydown", (e) => { if (e.key !== "Tab") return; const f = [...ov.querySelectorAll("button")], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); });
  }
  // done = letto fino in fondo: si continua al passo dopo; altrimenti è stato chiuso e non torna
  function endTour(done) {
    const ov = $("tour"); if (!ov) return;
    if (tourKind === "wiz" && wizStep === 0) { if (tourAt === 0) { guide = "no"; CONTA.tap("guida-no"); } else CONTA.tap("guida-fine"); }
    ov.removeAttribute("id"); ov.className = "tr-out"; ov.inert = true; setTimeout(() => ov.remove(), 220); tourAt = -1;
    if (tourKind === "map") { runDemo(false); mapTold(true); return; }
    wizCard().scrollTop = 0;
    tourStage(done === true ? wizStep + 1 : 5);
  }
  function drawTour() {
    const S = tourSteps(), s = S[tourAt], card = $("tour").querySelector(".tr-card"), first = !s.on, last = tourAt === S.length - 1, N = S.filter((x) => x.on).length, at = tourAt - (S.length - N);
    card.classList.toggle("first", first);
    card.innerHTML = (first ? MARK(true) : `<div class="tr-dots" role="img" aria-label="${at + 1} / ${N}">${Array.from({ length: N }, (_, i) => `<i${i <= at ? ' class="on"' : ""}></i>`).join("")}</div>`) + `<h3 id="trT">${esc(s.t)}</h3><p id="trD">${esc(s.d)}</p>` +
      `<div class="tr-btns">${last ? "" : `<button type="button" data-tr="end">${esc(first ? L("Faccio da solo") : L("Chiudi"))}</button>`}<button type="button" class="go" data-tr="next">${esc(first ? L("Mostrami come si fa") : last ? L("Ho capito") : L("Continua"))}</button></div>`;
    if (tourKind === "map") runDemo(!!s.demo);
    placeTour(); card.querySelector(".go").focus({ preventScroll: true });
  }
  // il foro sta attorno al pezzo da spiegare; il riquadro va sotto, sopra o, se non c'è posto, dove copre meno
  function placeTour() {
    const ov = $("tour"); if (!ov) return;
    const s = tourSteps()[tourAt], hole = ov.querySelector(".tr-hole"), card = ov.querySelector(".tr-card"), W = innerWidth, H = innerHeight, ch = card.offsetHeight, cw = card.offsetWidth;
    if (!s.on) { hole.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`; card.style.cssText = `left:${(W - cw) / 2}px;top:${Math.max(12, (H - ch) / 2)}px`; return; }
    const box = tourKind === "wiz" ? wizCard() : null, inBox = !!box && box.contains(s.on[0]), rects = () => { const r = s.on.map((e) => e.getBoundingClientRect()); return { l: Math.min(...r.map((x) => x.left)), t: Math.min(...r.map((x) => x.top)), r: Math.max(...r.map((x) => x.right)), b: Math.max(...r.map((x) => x.bottom)) }; };
    let q = rects(); const bb = (box || document.body).getBoundingClientRect();
    if (inBox && (q.b > bb.bottom || q.t < bb.top)) { box.scrollTop += q.t - bb.top - 12; q = rects(); }
    const l = Math.max(6, q.l - 10), t = Math.max(6, inBox ? Math.max(q.t - 10, bb.top + 4) : q.t - 8), r = Math.min(W - 6, q.r + 10), b = Math.min(H - 6, inBox ? Math.min(q.b + 10, bb.bottom) : q.b + 8);
    hole.style.cssText = `left:${l}px;top:${t}px;width:${r - l}px;height:${b - t}px${s.round ? ";border-radius:50%" : ""}`;
    const y = b + 14 + ch <= H - 10 ? b + 14 : t - 14 - ch >= 10 ? t - 14 - ch : t > H - b ? 10 : H - ch - 10;
    card.style.cssText = `left:${Math.min(Math.max(12, (l + r - cw) / 2), W - cw - 12)}px;top:${y}px`;
  }
  addEventListener("resize", () => placeTour());
  if (document.fonts) document.fonts.ready.then(() => placeTour());
  // clean = tutto da scegliere; step = passo da cui riprendere
  function startWizard(clean, step) {
    wizStep = step || wizFirst(); if (clean) { homeBlank(); update(); } wizPick = false; document.body.classList.add("wiz"); show("v-profile"); wizRender(); ddTranslateDom();
    window.scrollTo(0, 0);
    if (MAP_FIRST[cityKey] && !step && !wizStep && !saved() && !pair()) mapFirst(); else PARTENZA.close(true);
  }
  // ---------- partenza dalla mappa (src/partenza.js): nelle città elencate chi inizia da zero vede subito la mappa, con una sola domanda.
  // Per ogni città pochi nomi noti, che servono a orientarsi e si toccano: [nome, luogo in C.places] oppure [nome, lat, lon]. Senza la città nell'elenco si parte da "Che casa cerchi?"
  const MAP_FIRST = { milano: [["Duomo", "Duomo"], ["Centrale", "Stazione Centrale"], ["Navigli", 45.4517, 9.1750], ["CityLife", "CityLife"], ["San Siro", 45.4781, 9.1240], ["Bicocca", "Bicocca Università"], ["Città Studi", "Politecnico Leonardo"], ["Rogoredo", "Rogoredo FS (AV)"], ["Bocconi", "Bocconi"], ["Porta Nuova", "Porta Nuova / Gae Aulenti"], ["Bovisa", "Politecnico Bovisa"], ["Linate", "Aeroporto Linate"], ["Lambrate", 45.4849, 9.2370]] };
  function mapFirst() {
    const sc = SCENES.find((s) => s[0] === cityKey), cut = (typeof MAP3D !== "undefined" && MAP3D[cityKey]) || {}, flat = (p) => p.map((v) => iso(toKm(v[0], v[1]))), at = (pl) => iso(toKm(pl.lat, pl.lon));
    const P = Object.assign({}, DEFAULTS, readParams()), by = new Map(C.nils.map((n) => [n.id, n])), modes = {}; MODES.forEach((id) => { modes[id.slice(2)] = defaultsHTML[id] || (id === "m_bike" && !!C.bikeDefault); });
    const centre = C.places[C.defaultPlace], custom = (name, lat, lon) => ({ name: name, lat: lat, lon: lon, egressMin: 5 });
    // un luogo = { name: testo breve, v: chiave di C.places o punto libero, c: posizione sul disegno }; gli aeroporti lontani non hanno un punto: si usa il centro
    const spot = (name, v) => { const pl = typeof v === "string" ? C.places[v] : v; return { name: name, v: v, c: at(pl.lat != null ? pl : centre) }; };
    const kind = (v) => (typeof v === "string" && C.places[v].kind === "uni" ? "uni" : "work");
    // le cose da aggiungere dopo le prime tre zone: luoghi, preferenze (cuori) e mezzi, con gli stessi disegni del percorso
    const H0 = {}; H_IDS.forEach((id) => { H0[id] = [...$(id).options].findIndex((o) => o.value === defaultsHTML[id]); });
    const qs = quickSport(), gym = qs ? sportLabel(qs).split(" / ")[0] : "", tab = { friends: L("Amici", "Friends"), p_green: L("Verde", "Green"), p_night: L("Vita serale"), sport: gym }, heart = (id, name, word) => ({ id: id, t: "heart", name: name, word: word, art: (n) => HEART_ART.card(id, n) }), place = (id, name, word, ask) => ({ id: id, t: "place", name: name, word: word, ask: ask, art: () => CARD_ART.place(id) });
    const CARDS = [place("friends", L("Amici e famiglia"), L("amici", "friends"), L("Dove vedi amici e famiglia?", "Where do you see friends and family?")), heart("p_green", L("Verde e parchi"), L("verde", "green")), heart("p_night", L("Vita serale"), L("vita serale", "nightlife")),
      qs && { id: "sport", t: "sport", name: sportLabel(qs), word: gym.toLowerCase(), v: { sport: qs, name: SPORT_LABELS[qs] }, art: () => CARD_ART.place("sport") }, heart("p_quiet", L("Quiete"), L("quiete", "quiet")), heart("p_safe", L("Sicurezza"), L("più sicurezza", "more safety")),
      place("other", L("Altro posto"), L("un altro posto", "another place"), L("Dove vai spesso?", "Where do you often go?")), { id: "m_bike", t: "mode", name: L("Bici", "Bike"), word: L("bici", "bike"), art: () => CARD_ART.mode("m_bike") }].filter(Boolean); CARDS.forEach((c) => { c.tab = tab[c.id] || c.name; });
    const wordOf = (p) => (p.home ? L("centro", "centre") : kind(p.v) === "uni" ? L("università", "university") : L("lavoro", "work"));
    const rgbOfRamp = (t) => rgbOf(ramp(t));
    PARTENZA.open({
      L: L, esc: esc, eur: (v) => M.fmtEur(v), calm: calmMotion, city: cname(), col: [sc[2], sc[3]], ext: [EXT.w, EXT.h], base: baseOf().at, land: (cut.land || []).map(flat),
      zones: C.nils.map((n) => ({ id: n.id, name: n.name, c: at(n), polys: ((cut.zones && cut.zones[n.id]) || [n.poly]).map(flat) })),
      spots: MAP_FIRST[cityKey].map((s) => spot(s[0], s.length > 2 ? custom(s[0], s[1], s[2]) : s[1])),
      cuts: CUTS.map((c) => ({ m: c.m, n: c.m === 100 ? L("4 locali", "4 rooms") : L(c.n) })), rent: (id, m) => (by.get(id).rentSqm + (P.condoPerSqm || 0)) * m,
      mean: (m) => { const h = rents(m); return Math.round(h.reduce((a, b) => a + b, 0) / h.length / DRUM.step) * DRUM.step; },
      minutes: (p) => { const o = {}; M.rank({ sqm: 50, budget: 0, valueOfTimeHour: 15, topN: 3, modes: modes, trips: [{ label: "", place: p.v, perMonth: 20 }], prefs: {}, avoid: [], carParkingPerTrip: 0 }, C.nils, P, C.places, C.sports).all.forEach((x) => { o[x.nil.id] = x.trips[0].oneWayMin; }); return o; },
      point: (k, zone) => { const q = unIso(k), g = fromKm(q[0], q[1]), n = zone ? zone.split(" - ")[0] : L("Punto scelto", "Chosen spot"); return spot(n, custom(n, g.lat, g.lon)); },
      find: (v) => spot(placeLabel(v).split(/ [(/]/)[0], v), centre: () => Object.assign(spot(L("Centro"), C.defaultPlace), { home: true }),
      search: (txt) => {
        const norm = (v) => noAcc(v).replace(/['’.]/g, ""), q = norm(txt.trim()), of = (k) => placeNames.filter((n) => (C.places[n].kind || (isAir(n) ? "air" : "zone")) === k && !C.places[n].old && (q || !C.places[n].more)).map((n) => ({ v: n, t: placeLabel(n), s: C.places[n].addr || "" }));
        return [[L("Aziende"), of("job")], [L("Atenei"), of("uni")], [L("Ospedali"), of("hosp")], [L("Zone e stazioni"), of("zone")], [L("Comuni fuori {c}", "Towns outside {c}", { c: cname() }), comuneNames.map((n) => ({ v: n, t: n, s: "" }))], [L("Aeroporti", "Airports"), of("air")]].map((g) => [g[0], g[1].filter((o) => !q || norm(o.t + " " + o.s).includes(q))]).filter((g) => g[1].length);
      },
      step: () => {}, back: () => showCityPicker(() => {}, true),
      // le risposte diventano il profilo vero; il resto parte dai valori di sempre e si cambia da "Affina" o dal Profilo
      commit: (p, m, b, x) => {
        const k = p.home ? "other" : kind(p.v), used = CARDS.filter((c) => x.trips[c.id]); homeBlank(); homeFill(); $("sqm").value = m; $("budget").value = b; $("vot").value = defaultsHTML.vot;
        state.trips = [{ k: k, label: p.home ? L("Centro") : kindName(k), place: p.v, perMonth: p.home ? 4 : PER[k] }].concat(used.map((c) => ({ k: c.id, label: c.name, place: x.trips[c.id].v, perMonth: PER[c.id] })));
        H_IDS.forEach((id) => { $(id).selectedIndex = x.hearts[id] || 0; }); Object.keys(x.modes).forEach((id) => { $(id).checked = true; });
        state.avoid = []; state.selected = null; wizEnd(); renderTrips(); syncHome(); syncHearts(); update(); CONTA("iniziato"); CONTA("finito"); CONTA("c-" + cityKey); CONTA("f-" + cityKey); CONTA.at("fine"); try { sessionStorage.setItem("dimmidove-splash", "1"); } catch (e) { /* niente storage */ }
        const ok = state.result.eligible, fit = {}; ok.forEach((z, i) => { fit[z.nil.id] = ok.length > 1 ? i / (ok.length - 1) : 0; });
        return { fit: fit, top: state.result.top.map((z) => ({ id: z.nil.id, name: z.nil.name, price: M.fmtEur(spend(z)), trips: z.trips.map((t, i) => ({ label: i ? used[i - 1].word : wordOf(p), min: t.oneWayMin })) })) };
      },
      word: wordOf, cards: CARDS, hearts: H0, ramp: rgbOfRamp,
      map: () => { mapTold(true); show("v-map"); window.scrollTo(0, 0); PARTENZA.close(); },
      zone: (id) => { mapTold(true); show("v-map"); openZone(id); PARTENZA.close(); }
    });
  }

  // ---------- schermata iniziale: titolo + monumenti stilizzati delle città
  function monumentSvg(city) {
    const F = "#fbf0de", D = "rgba(60,30,10,.22)", g = [];
    const R = (x, y, w, h, f) => g.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f || F}"/>`);
    const P = (pts, f) => g.push(`<polygon points="${pts}" fill="${f || F}"/>`);
    if (city === "milano") { // Duomo: facciata a guglie
      R(56, 92, 188, 58); P("56,92 150,56 244,92");
      for (let x = 68; x <= 232; x += 16) { const h = 18 + ((x / 16) % 3) * 6; R(x - 2, 92 - h - 6, 4, h + 6); P(`${x - 4},${92 - h - 6} ${x},${92 - h - 20} ${x + 4},${92 - h - 6}`); }
      R(148, 24, 4, 40); P("143,26 150,6 157,26"); g.push(`<circle cx="150" cy="4" r="2.6" fill="${F}"/>`);
      for (let x = 70; x <= 230; x += 20) R(x - 2, 104, 4, 30, D);
      R(144, 116, 12, 34, D); R(40, 148, 220, 4);
    } else if (city === "barcellona") { // Sagrada Família: torri slanciate
      const hs = [70, 92, 108, 124, 136, 124, 108, 92, 70], x0 = 62, dx = 22;
      R(52, 118, 196, 32);
      hs.forEach((h, i) => { const cx = x0 + i * dx, t = 150 - h;
        P(`${cx - 8},150 ${cx - 5},${t} ${cx + 5},${t} ${cx + 8},150`);
        g.push(`<ellipse cx="${cx}" cy="${t - 3}" rx="6" ry="9" fill="${F}"/>`); g.push(`<circle cx="${cx}" cy="${t - 14}" r="2.2" fill="${F}"/>`);
        for (let y = t + 12; y < 140; y += 16) R(cx - 6, y, 12, 2.5, D); });
      R(138, 124, 24, 26, D); R(38, 148, 224, 4);
    } else if (city === "parigi") { // Tour Eiffel: base ad arco, due piattaforme, guglia
      g.push(`<path fill-rule="evenodd" d="M98 150 L131 99 L169 99 L202 150 L186 150 Q150 104 114 150 Z" fill="${F}"/>`);
      R(122, 93, 56, 7); P("133,93 142,58 158,58 167,93"); R(137, 53, 26, 6); P("144,53 148,20 152,20 156,53"); R(146.5, 13, 7, 8); R(149.2, 2, 1.6, 12);
      for (const [y, w] of [[108, 52], [122, 66], [136, 80]]) R(150 - w / 2, y, w, 2.2, D);
      for (const [y, w] of [[68, 20], [80, 26]]) R(150 - w / 2, y, w, 2, D);
      R(147, 30, 6, 2, D); R(146, 42, 8, 2, D);
      R(40, 148, 220, 4);
    } else if (city === "londra") { // Big Ben e Palazzo di Westminster
      R(40, 114, 90, 36); R(170, 120, 90, 30);
      for (let x = 46; x <= 124; x += 13) { R(x - 2, 104, 4, 10); P(`${x - 3},104 ${x},96 ${x + 3},104`); }
      for (let x = 176; x <= 254; x += 13) { R(x - 2, 110, 4, 10); P(`${x - 3},110 ${x},102 ${x + 3},110`); }
      for (let x = 48; x <= 122; x += 13) R(x, 122, 5, 18, D);
      for (let x = 178; x <= 252; x += 13) R(x, 127, 5, 14, D);
      R(134, 66, 32, 84); R(130, 40, 40, 27); R(133, 31, 34, 9); P("131,31 150,4 169,31");
      R(149.2, 0, 1.6, 7); R(128, 66, 6, 3); R(166, 66, 6, 3);
      g.push(`<circle cx="150" cy="53.5" r="10.5" fill="none" stroke="${D}" stroke-width="2.4"/>`);
      R(149, 46, 2, 8, D); R(150, 52.5, 6, 2, D);
      for (let k = 74; k < 144; k += 10) R(139, k, 22, 2, D);
      R(30, 148, 240, 4);
    } else if (city === "amsterdam") { // case sul canale: frontoni a gradini, a campana e a punta
      const houses = [[42, 58, 32, "step"], [76, 46, 30, "bell"], [108, 62, 28, "point"], [138, 38, 32, "step"], [172, 56, 28, "bell"], [202, 48, 30, "point"], [234, 64, 28, "step"]];
      houses.forEach(([x, y, w, k]) => {
        const c = x + w / 2;
        R(x, y, w, 134 - y);
        if (k === "step") { R(x + 4, y - 7, w - 8, 8); R(x + 9, y - 14, w - 18, 8); R(c - 3, y - 20, 6, 7); }
        else if (k === "bell") g.push(`<path d="M${x} ${y + 1} Q${x + 7} ${y - 2} ${x + 8} ${y - 14} Q${c} ${y - 24} ${x + w - 8} ${y - 14} Q${x + w - 7} ${y - 2} ${x + w} ${y + 1} Z" fill="${F}"/>`);
        else P(`${x},${y + 1} ${c},${y - 20} ${x + w},${y + 1}`);
        for (let r = y + 7; r < 114; r += 17) for (let q = 0; q < 3; q++) R(x + 4 + q * (w - 8 - 5) / 2, r, 5, 10, D);
        R(c - 3.500, 119, 7, 15, D);
      });
      R(30, 134, 240, 4);
      g.push(`<path d="M34 146 q9 -5 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t16 0" fill="none" stroke="${F}" stroke-width="3" stroke-linecap="round"/>`);
    } else if (city === "berlino") { // Fernsehturm: fusto, sfera e antenna; ai lati la Porta di Brandeburgo a colonne
      R(40, 148, 220, 4); R(146, 56, 8, 92); P("141,148 146,100 154,100 159,148"); g.push(`<circle cx="150" cy="58" r="17" fill="${F}"/>`);
      R(138, 100, 24, 6); R(148, 4, 4, 42); P("146,46 150,16 154,46"); g.push(`<circle cx="150" cy="58" r="17" fill="none" stroke="${D}" stroke-width="2"/>`);
      R(42, 116, 66, 8); R(42, 124, 66, 3, D); for (let x = 46; x <= 100; x += 11) R(x, 127, 6, 21); R(42, 108, 66, 4); R(70, 98, 10, 10);
      R(192, 126, 60, 22); R(198, 112, 8, 14); R(212, 104, 8, 22); R(226, 118, 8, 8); for (let x = 196; x <= 246; x += 10) R(x, 132, 4, 8, D);
    } else { // New York: Empire State e skyline
      [[34, 104, 30], [64, 84, 28], [92, 112, 26], [176, 96, 28], [204, 118, 26], [230, 100, 30]].forEach(([x, y, w]) => { R(x, y, w, 150 - y); for (let k = y + 8; k < 140; k += 10) R(x + 5, k, w - 10, 2, D); });
      R(126, 72, 48, 78); R(134, 48, 32, 24); R(142, 30, 16, 18); R(147, 16, 6, 14); R(149, 2, 2, 14);
      for (let k = 80; k < 142; k += 9) R(133, k, 34, 2, D);
      R(30, 148, 240, 4);
    }
    return `<svg viewBox="0 0 300 160" aria-hidden="true">${g.join("")}</svg>`;
  }
  const SCENES = [["milano", "Milano", "#7d3321", "#b0562f", "Italia"], ["barcellona", "Barcellona", "#1d4a72", "#3b7fb5", "Spagna"], ["newyork", "New York", "#43306b", "#7d58b8", "Stati Uniti"], ["parigi", "Parigi", "#24524a", "#4a8a7a", "Francia"], ["londra", "Londra", "#2b3447", "#55658a", "Regno Unito"], ["amsterdam", "Amsterdam", "#8a4210", "#c9752c", "Paesi Bassi"], ["berlino", "Berlino", "#5b2f4a", "#85486d", "Germania"]];
  // il simbolo di Dimmi Dove: i sei ciottoli si uniscono, il segnaposto cade e poi salta su un ciottolo diverso per ogni città
  const MARK_P = [["M70 150c10-50 70-70 110-50 30 15 30 60 5 85-30 30-120 35-115-35z", "#5f9b6e", 130, 190], ["M200 96c40-24 100-10 120 28 14 28-6 62-40 66-44 6-90-30-80-94z", "#b8c36a", 266, 146], ["M340 120c40-20 100 10 100 60 0 40-40 60-80 50-40-10-50-90-20-110z", "#e9b85c", 386, 178],
    ["M66 250c40-30 110-30 130 10 18 36-10 86-60 90-50 4-100-60-70-100z", "#d97b3f", 128, 300], ["M216 232c40-24 100-10 110 36 8 40-30 90-80 86-50-4-70-96-30-122z", "#b5472a", 266, 296], ["M350 270c30-20 90-10 98 40 6 40-40 90-90 80-40-8-40-100-8-120z", "#8a2f1e", 398, 334]];
  const MARK = (still) => `<div class="sp-pin mk${still ? " still" : ""}" aria-hidden="true"><svg viewBox="-364 -240 1240 850">${MARK_P.map((q, i) => `<path class="mk-s" style="--x:${(q[2] - 256) * 1.5}px;--y:${(q[3] - 240) * 1.7}px;--r:${i % 2 ? 50 : -50}deg;--d:${i * 70}ms" d="${q[0]}" fill="${q[1]}"/>`).join("")}` +
    `<g class="mk-drop"><g class="mk-pin"><path d="M256 92c-46 0-80 34-80 78 0 60 80 144 80 144s80-84 80-144c0-44-34-78-80-78z" fill="#2c2218"/><circle cx="256" cy="166" r="26" fill="#fff4e4" stroke="none"/></g></g></svg></div>`;
  function markHop(root, k) {
    const pin = root.querySelector(".mk-pin"), peb = root.querySelectorAll(".mk-s")[k % 6], q = MARK_P[k % 6]; if (!pin || !peb) return;
    const at = (x, y, z) => `translate(${x}px,${y}px) scale(${z})`, to = [q[2] - 256, q[3] - 314], from = pin._at || [0, 0], end = at(to[0], to[1], 0.7);
    if (from[0] === to[0] && from[1] === to[1]) return;
    const a = getComputedStyle(pin).transform; pin._at = to; pin.style.transform = end;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches || !pin.animate) return;
    pin.animate([{ transform: a === "none" ? at(0, 0, 1) : a, easing: "cubic-bezier(.2,.7,.5,1)" }, { transform: at((from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 90, 0.78), offset: 0.5, easing: "cubic-bezier(.5,0,.8,.4)" }, { transform: end }], { duration: 520 });
    peb.animate([{ transform: "none" }, { transform: "scale(1.12,.86)", offset: 0.35 }, { transform: "scale(.96,1.06)", offset: 0.7 }, { transform: "none" }], { duration: 420, delay: 500, easing: "ease-out" });
  }
  const SCENE_LANG = { milano: "it", barcellona: "es", newyork: "en", parigi: "fr", londra: "en", amsterdam: "en", berlino: "en" }; // lingua delle scritte dello splash per città
  const TL = (it, lg) => (lg === "it" ? it : (DD_DICT[lg] && DD_DICT[lg][it] !== undefined ? DD_DICT[lg][it] : it));
  // niente zoom della pagina (pizzico / doppio tocco), come nelle app vere: la mappa gestisce il suo zoom da sola
  ["gesturestart", "gesturechange", "gestureend"].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && !(e.target.closest && e.target.closest("#map"))) e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTap < 320 && !(e.target.closest && e.target.closest("#map,input,select,textarea,button,a,label,summary,.cp-it"))) e.preventDefault();
    lastTap = now;
  }, { passive: false });
  // schermata iniziale. on.start = percorso nuovo (dopo la scelta della città), on.resume = si torna a quello che c'era; niente si cancella finché non si sceglie la città
  function showSplash(on, force) {
    if ($("splash") || $("cpick")) return;
    let seen = false; try { seen = !!sessionStorage.getItem("dimmidove-splash"); } catch (e) { /* niente storage */ }
    if (seen && !force) { on.resume(); return; }
    const scenes = SCENES, was = saved();
    const ov = document.createElement("div"); ov.id = "splash";
    ov.innerHTML = scenes.map((s, i) => `<div class="sc" style="background:linear-gradient(165deg,${s[2]},${s[3]})" data-i="${i}"><div class="mon">${monumentSvg(s[0])}</div></div>`).join("") +
      `<div class="sp-top">${MARK()}<h1>Dimmi Dove</h1><p>${esc(L("Trova il quartiere giusto in cui vivere"))}</p><div class="cn" id="spCity">&nbsp;</div></div>` +
      (was ? `<div class="sp-act"><button id="spGo"><b>${esc(L("Riprendi"))}</b><small>${esc(was === "mid" ? L("{c}, passo {n} di {t}", undefined, { c: cname(), n: wizResume() + 1 - wizFirst(), t: 5 - wizFirst() }) : L("{c}, le tue zone", undefined, { c: cname() }))}</small></button><button id="spNew">${esc(L("Inizia da capo"))}</button></div>` : `<button id="spGo"><span class="sw">${esc(L("Inizia"))}</span></button>`);
    document.body.appendChild(ov);
    let i = 0, timer = null, closed = false, first = true;
    const sc = ov.querySelectorAll(".sc"), cn = ov.querySelector("#spCity");
    const step = () => {
      const k = i; i = (i + 1) % sc.length;
      if (first) { first = false; setTimeout(() => markHop(ov, k), 1500); } else markHop(ov, k); // prima il simbolo intero, poi i salti
      sc.forEach((e, j) => e.classList.toggle("on", j === k));
      const lg = SCENE_LANG[scenes[k][0]] || "en";
      const sw = [cn, ov.querySelector(".sp-top p"), ov.querySelector("#spGo .sw")].filter(Boolean);
      sw.forEach((e) => { e.style.opacity = 0; });
      setTimeout(() => {
        cn.textContent = TL(scenes[k][1], lg); sw[1].textContent = TL("Trova il quartiere giusto in cui vivere", lg); if (sw[2]) sw[2].textContent = TL("Inizia", lg);
        sw.forEach((e) => { e.style.opacity = ""; }); cn.style.opacity = ".85";
      }, 450);
    };
    const close = (again) => { if (closed) return; closed = true; clearInterval(timer); if (again) { try { sessionStorage.setItem("dimmidove-splash", "1"); } catch (e) { /* niente storage */ } on.resume(); } else showCityPicker(on.start); ov.classList.add("out"); setTimeout(() => ov.remove(), 500); };
    step(); timer = setInterval(step, 2200);
    setTimeout(() => ov.classList.add("btn"), 1200);
    ov.addEventListener("click", (e) => { if (!was) close(false); else if (e.target.closest("#spGo")) close(true); else if (e.target.closest("#spNew")) close(false); });
  }

  // scelta della città: rotella orizzontale di tondini con il monumento (scorre, si centra, scala a tante città)
  function showCityPicker(done, keep) {
    CONTA.at("citta");
    const ov = document.createElement("div"); ov.id = "cpick"; ov.setAttribute("data-noi18n", "");
    ov.innerHTML = `<div class="cp-head">${MARK(true)}<h2>${esc(L("Scegli la città"))}</h2><p>${esc(L("Scorri e tocca la tua città"))}</p></div>` +
      `<div class="cp-wrap"><button class="cp-arr" data-d="-1" aria-label="‹">‹</button><div class="cp-wheel" role="listbox" tabindex="0">` +
      SCENES.map((s) => `<button class="cp-it" role="option" data-city="${s[0]}" style="--a:${s[2]};--b:${s[3]}"><span class="cp-dot">${monumentSvg(s[0])}</span></button>`).join("") +
      `</div><button class="cp-arr" data-d="1" aria-label="›">›</button></div>` +
      `<div class="cp-name"><b id="cpName"></b><small id="cpCountry"></small></div><button id="cpGo">${esc(L("Continua"))}</button>` +
      `<div class="sp-lang" role="group" aria-label="Lingua / Language">${DD_LANGS.map((l) => `<button type="button" data-l="${l}"${l === DD_LANG ? ' class="on"' : ""}>${l.toUpperCase()}</button>`).join("")}</div>`;
    document.body.appendChild(ov);
    const wheel = ov.querySelector(".cp-wheel"), items = [...ov.querySelectorAll(".cp-it")];
    const was = cityKey; let cur = Math.max(0, SCENES.findIndex((s) => s[0] === cityKey)), closed = false, raf = 0;
    const paint = () => {
      raf = 0;
      const mid = wheel.scrollLeft + wheel.clientWidth / 2; let best = 0, bd = 1e9;
      items.forEach((it, j) => {
        const c = it.offsetLeft + it.offsetWidth / 2, d = (c - mid) / it.offsetWidth, ad = Math.min(Math.abs(d), 2.5);
        if (Math.abs(d) < bd) { bd = Math.abs(d); best = j; }
        it.style.transform = `translateY(${ad * ad * 9}px) scale(${1 - ad * 0.2})`; it.style.opacity = 1 - ad * 0.28;
      });
      if (best !== cur || !ov.dataset.ready) {
        cur = best; ov.dataset.ready = 1; const s = SCENES[cur];
        items.forEach((it, j) => { it.classList.toggle("on", j === cur); it.setAttribute("aria-selected", j === cur); });
        ov.style.setProperty("--a", s[2]); ov.style.setProperty("--b", s[3]); markHop(ov, cur);
        ov.querySelector("#cpName").textContent = L(s[1]); ov.querySelector("#cpCountry").textContent = L(s[4]);
      }
    };
    const go = (j, smooth) => { j = Math.max(0, Math.min(items.length - 1, j)); const it = items[j]; wheel.scrollTo({ left: it.offsetLeft + it.offsetWidth / 2 - wheel.clientWidth / 2, behavior: smooth ? "smooth" : "auto" }); };
    wheel.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
    items.forEach((it, j) => it.addEventListener("click", () => { if (j === cur) pick(); else go(j, true); }));
    ov.querySelectorAll(".cp-arr").forEach((b) => b.addEventListener("click", () => go(cur + +b.dataset.d, true)));
    wheel.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(cur + 1, true); else if (e.key === "ArrowLeft") go(cur - 1, true); else if (e.key === "Enter") pick(); });
    function pick() {
      if (closed) return; closed = true;
      const city = SCENES[cur][0];
      if (city !== cityKey) { $("city").value = city; $("city").dispatchEvent(new Event("change")); }
      CONTA("c-" + city);
      if (!keep || city !== was) wipe(); // tornando indietro e confermando la stessa città le risposte restano
      adIn = false; wizRender(); // la schermata dopo è già sotto mentre questa svanisce: se no si vede per un attimo il budget
      ov.classList.add("out"); setTimeout(() => { ov.remove(); wizSeenNow(); done(); }, 450);
    }
    ov.querySelector("#cpGo").addEventListener("click", pick);
    ov.querySelector(".sp-lang").addEventListener("click", (e) => {
      const b = e.target.closest("[data-l]"); if (!b) return;
      $("lang").value = b.dataset.l; $("lang").dispatchEvent(new Event("change"));
      ov.querySelectorAll(".sp-lang button").forEach((x) => x.classList.toggle("on", x === b));
      ov.querySelector(".cp-head h2").textContent = L("Scegli la città"); ov.querySelector(".cp-head p").textContent = L("Scorri e tocca la tua città");
      ov.querySelector("#cpGo").textContent = L("Continua"); delete ov.dataset.ready; paint();
    });
    requestAnimationFrame(() => { go(cur, false); paint(); ov.classList.add("in"); });
    addEventListener("resize", () => { if (document.body.contains(ov)) go(cur, false); });
  }

  function dayBad() {
    const el = document.createElement("div"); el.id = "ttoast"; el.style.zIndex = 101; el.setAttribute("role", "status"); el.setAttribute("data-noi18n", "");
    el.innerHTML = `<span>${esc(L("Questo link non è completo: chiedi di inviarlo di nuovo."))}</span>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 7000);
  }
  function start(hotData) {
    if (hotData && hotData.city && CITIES[hotData.city]) { cityKey = hotData.city; C = CITIES[cityKey]; }
    // link "giornata condivisa": si calcola con la città del link, poi si torna a quella di chi apre, senza toccare i suoi dati
    const code = (/^#g=([\w-]+)$/.exec(location.hash) || [])[1], got = code && dayUnpack(code);
    let shared = null;
    if (got) { const k = cityKey; cityKey = got.city; C = CITIES[cityKey]; setupCity(); shared = dayShared(got); cityKey = k; C = CITIES[k]; }
    // chi arriva da un annuncio su una città (utm_campaign=milano) e non ha ancora niente di salvato trova già quella città, senza schermata iniziale né scelta
    let ad = null; try { ad = (new URLSearchParams(location.search).get("utm_campaign") || "").toLowerCase(); } catch (e) { /* indirizzo illeggibile */ }
    let had = null; try { had = localStorage.getItem(CITY_KEY); } catch (e) { /* niente storage */ }
    if (location.hash || !Object.prototype.hasOwnProperty.call(CITIES, ad || "") || (had && had !== ad)) ad = null; else { cityKey = ad; C = CITIES[ad]; }
    enterCity(hotData && hotData.fields ? hotData : load());
    $("lang").value = DD_LANG; ddTranslateDom(); renderCity(); renderTrips(); update();
    show(matchMedia("(min-width:1100px)").matches ? state.view : state.view || "v-zones");
    // chi ha finito ritrova le sue zone, chi ha lasciato a metà il passo in cui era, gli altri iniziano
    const resume = () => { if (saved() === "done") mapTourSoon(); else { CONTA("iniziato"); startWizard(false, wizResume()); startTour(); } };
    const home = (force) => { const first = !wizSeen(); const go = () => startTour(!first); if (ad && !force && !saved()) go(); else showSplash({ resume: resume, start: go }, force); };
    const intro = () => { adIn = !!ad && !saved(); if (saved() !== "done") startWizard(!fresh, fresh ? wizResume() : 0); home(); };
    const clean = () => { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* pagina incorporata */ } };
    const inv = (/^#d=([\w-]+)$/.exec(location.hash) || [])[1], dl = inv && duoUnpack(inv);
    if (dl) CONTA.apart("invito"); else if (saved()) CONTA.apart("ritorno");
    if (dl) { clean(); openDuoLink(dl, intro); }
    else if (shared) { shared.onClose = () => { clean(); intro(); }; DayStory.open(shared); }
    else { intro(); if (/^#[gd]=/.test(location.hash)) { clean(); dayBad(); } }
    addEventListener("hashchange", () => { if (/^#[gd]=/.test(location.hash)) location.reload(); });
    const logo = document.querySelector("header .logo");
    logo.setAttribute("role", "button"); logo.setAttribute("aria-label", "Dimmi Dove");
    logo.addEventListener("click", () => home(true));
    CONTA("visita"); counting = true;
    addEventListener("pointerdown", () => CONTA("tocco"), { once: true, capture: true }); // distingue chi apre e se ne va da chi prova
    if (window.ddBoot) window.ddBoot(); // tutto è al suo posto: via la copertura d'avvio
  }
  // dal vecchio indirizzo si sta già andando a dimmidove.app: qui si parte solo se il passaggio non riesce
  if (window.DD_MOVING) setTimeout(start, 5000);
  else if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);

  // installabile come app quando è ospitata su un sito proprio (https)
  if ("serviceWorker" in navigator && location.protocol === "https:" && !location.hostname.endsWith("claude.ai")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
