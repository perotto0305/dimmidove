// Immagine per l'anteprima del link in chat: node tools/anteprima/fai.js → src/pwa/anteprima.png
const { chromium } = require("playwright"), path = require("path");
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto("file://" + path.join(__dirname, "anteprima.html")); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(__dirname, "../../src/pwa/anteprima.png") }); await b.close(); })();
