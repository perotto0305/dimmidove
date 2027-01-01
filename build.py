"""Assembla dist/index.html (file unico, apribile offline) da src/."""
from pathlib import Path

root = Path(__file__).resolve().parent
src = root / "src"
html = (src / "index.template.html").read_text(encoding="utf-8")
for marker, name in [("/*__TRASLOCO__*/", "trasloco.js"), ("/*__DATA__*/", "data.js"), ("/*__I18N__*/", "i18n.js"), ("/*__SPORTS__*/", "sports.js"), ("/*__METRO__*/", "metro.js"), ("/*__BCN__*/", "bcn_data.js"), ("/*__BCNMETRO__*/", "bcn_metro.js"), ("/*__NYC__*/", "nyc_data.js"), ("/*__NYCAREAS__*/", "nyc_areas.js"), ("/*__PARIS__*/", "paris_data.js"), ("/*__AMSTERDAM__*/", "amsterdam_data.js"), ("/*__BERLIN__*/", "berlin_data.js"), ("/*__AZIENDE__*/", "aziende.js"), ("/*__LONDON__*/", "london_data.js"), ("/*__LONDONAREAS__*/", "london_areas.js"), ("/*__OSM__*/", "osm_sports.js"), ("/*__ORARI__*/", "orari.js"), ("/*__MAP3D__*/", "map3d.js"), ("/*__BASE__*/", "base.js"), ("/*__CITIES__*/", "cities.js"), ("/*__CREDITS__*/", "credits.js"), ("/*__SIGHTS__*/", "sights.js"), ("/*__MODEL__*/", "model.js"), ("/*__CROWD__*/", "crowd.js"), ("/*__MP4__*/", "mp4_muxer.js"), ("/*__VIDEO__*/", "video.js"), ("/*__DAYCITY__*/", "day_city.js"), ("/*__DAY__*/", "day.js"), ("/*__HEARTS__*/", "hearts.js"), ("/*__CARDS__*/", "cards.js"), ("/*__FINDER__*/", "finder.js"), ("/*__ARRIVO__*/", "arrivo.js"), ("/*__PARTENZA__*/", "partenza.js"), ("/*__CONTA__*/", "conta.js"), ("/*__UI__*/", "ui.js")]:
    html = html.replace(marker, (src / name).read_text(encoding="utf-8"))
import base64
import re
html = html.replace("__VER__", re.search(r"dimmidove-v(\d+)", (src / "pwa" / "sw.js").read_text(encoding="utf-8")).group(1))  # versione dell'app, per il contatore
html = html.replace("__OVERPASS__", base64.b64encode((src / "overpass.woff2").read_bytes()).decode())
out = root / "dist" / "index.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"scritto {out} ({len(html) // 1024} KB)")

# file per installarla come app (PWA) quando è ospitata su un sito proprio
import shutil
for f in (src / "pwa").iterdir():
    shutil.copy(f, root / "dist" / f.name)
print("copiati i file PWA in dist/")
