// Carica città e modello come nel browser (stesso ordine dei test).
const fs = require("fs"), path = require("path"), S = path.join(__dirname, "../../src");
for (const f of ["data.js", "sports.js", "metro.js", "bcn_data.js", "bcn_metro.js", "nyc_data.js", "nyc_areas.js", "paris_data.js", "london_data.js", "london_areas.js", "amsterdam_data.js", "berlin_data.js", "aziende.js", "osm_sports.js", "orari.js", "cities.js"])
  (0, eval)(fs.readFileSync(path.join(S, f), "utf8").replace(/if \(typeof module[^\n]*/g, "").replace(/^(const|let) /gm, "var "));
global.window = globalThis;
const all = (0, eval)("CITIES");
exports.M = require(process.env.MODEL || path.join(S, "model.js"));
exports.CITIES = all;
exports.params = (c) => Object.assign({}, require(path.join(S, "data.js")).DEFAULTS, exports.CITIES[c].params, { metroStations: exports.CITIES[c].metro.stations, metroMin: exports.CITIES[c].metro.min });
