# Dimmi Dove · prototipo Milano

Classifica i quartieri (NIL) di Milano per **costo mensile totale**:

    totale = affitto + spese condominiali
           + ore di viaggio al mese × valore del tuo tempo (€/h)
           + costi di trasporto (biglietti o abbonamento, il più conveniente; Malpensa Express/bus a parte; auto €/km + parcheggio)
           − bonus preferenze (verde, vita serale, quiete: €/punto sopra o sotto la media 3)

Le zone con casa oltre il budget sono escluse (grigie sulla mappa). Per le prime 3 il prototipo spiega il compromesso
rispetto alla zona migliore, a quella con l'affitto più basso e a quella con meno ore di viaggio.

## Come usarlo
- Il prezzo mostrato è sempre la spesa vera, casa + trasporti (`spend` in `src/ui.js`). Il totale del modello (`x.total`, con tempo, preferenze e posizione) serve solo a ordinare e a colorare la mappa; si vede nella pagina zona, voce "Come nasce la classifica".
- È un'app a schede (Profilo, Mappa, Zone) con barra in basso su telefono e tre colonne su computer. Salva i dati inseriti nel browser.
- Apri `dist/index.html` in un browser (file unico, funziona offline).
- Per installarla sul telefono come app vera (icona, schermo intero, offline): pubblica la cartella `dist/` su un hosting https (es. GitHub Pages, Netlify) e usa "Aggiungi a schermata Home". `manifest.webmanifest`, icone e `sw.js` sono già pronti.
- Modifica il codice in `src/`, poi `python3 build.py` per rigenerare `dist/index.html`.
- Test del modello: `node tests/test_model.js`.

## File
- `src/sports.js`: 567 centri sportivi reali (open data Comune di Milano), rigenerabile con `python3 tools/fetch_sports.py`.
- `src/data.js`: quartieri (centroidi, affitto €/m², minuti a piedi alla metro, punteggi), luoghi predefiniti, tariffe.
- `src/model.js`: calcolo del costo e testo delle spiegazioni (funziona anche in Node).
- `src/ui.js`, `src/index.template.html`: interfaccia e mappa (canvas, nessuna libreria esterna).
- `src/pwa/`: manifest, icone e service worker per l'installazione come app.

## Cosa è stimato (importante)
Da questo ambiente i portali open data (Comune di Milano, Agenzia Entrate/OMI, ATM, OpenStreetMap) non erano raggiungibili, quindi:
- **Affitti**: quotazioni OMI 2025/2 (Agenzia delle Entrate) per zona, riportate sui quartieri con `tools/build_milano_rents.py`; il livello generale è tarato sugli annunci (stima).
- **Quartieri**: 79 NIL residenziali su 88 (esclusi i NIL solo parco/agricoli), confini ufficiali del Comune (ds964) semplificati, centri messi a mano.
- **Tempi**: orari ufficiali dei mezzi (GTFS) in tutte le città, vedi "Orari veri". Restano stimati Overground ed Elizabeth a Londra, bici, auto e piedi.
- **Tariffe**: biglietto 2,20 €, mensile 39 €, Malpensa Express ~13 €, bus Orio ~10 € (da verificare).
- **Preferenze**: punteggi 1-5 soggettivi.
- **Centri sportivi**: dati reali del Comune (ds34 impianti sportivi, ds2941 impianti in concessione), ma mancano molte palestre e circoli privati, soprattutto di padel (solo 17 censiti).

## Sostituire le stime con dati reali (prossimo passo)
1. **Confini NIL**: dataset ds964 "NIL vigenti PGT 2030" su dati.comune.milano.it (GeoJSON, ora raggiungibile da qui) → centroidi veri e poligoni sulla mappa.
2. **Affitti** (fatto il 22/12, vedi `tools/build_milano_rents.py`): quotazioni OMI semestrali (Agenzia Entrate, zone OMI → NIL per sovrapposizione geografica), canone di locazione min/max.
3. **Tempi** (fatto il 23/12, vedi "Orari veri").
4. **Verde / vita serale**: OpenStreetMap (parchi, bar/ristoranti per km²) invece dei punteggi manuali.

## Casa in due (dic 2026)
- Sulla prima domanda ("Che casa cerchi?") c'è l'interruttore "Solo per me / In due" (`whoSet` in `src/ui.js`, `state.duo.plan`), acceso su "Solo per me": nessuna schermata in più (tolta con la v81). In due, casa e budget sono già quelli comuni. Chi ha scelto da solo trova "Cercate casa in due?" in Zone e nel Profilo.
- L'altra persona risponde con un link (`#d=`, dati solo nel link, nessun server) e rimanda il suo, oppure dallo stesso telefono (`duoHere`, `hereEnd`), senza link. La risposta si può anche incollare nell'app installata.
- Se le risposte cambiano dopo l'ultimo link, l'app dice di rimandarlo (`duoStale`).
- Modello: `prof.mate` in `evaluateTwo` (src/model.js). Una casa sola (m² e budget comuni), tempi, trasporti e preferenze sommati, più metà della differenza tra i due tempi (`FAIR` = 0,5, scelto da noi): chi sta peggio pesa di più.
- Prova: `node tests/test_due.js`.

## Valuta un annuncio (sospeso)
- Tolto dall'app il 29/12/2026 su richiesta di Andrea. Il codice resta: `ADS = true` in `src/ui.js` lo riaccende.

## Orari veri (dic 2026)
- `tools/orari_gtfs.js` legge un GTFS (giorno feriale, 7:00-10:30, solo l'area della città); `tools/build_orari.js <cartella zip> [città]` calcola i tempi porta a porta partendo ogni 3 minuti tra le 8 e le 9 e scrive `src/orari.js`, più i minuti tra stazioni nei file di rete. Per calcolare più città insieme: `OUT=file.js`, poi si uniscono.
- Strada-binario e cambi (28/12/2026): `STATION` in `tools/build_orari.js`. `acc` = minuti per stazione tra l'ingresso e il binario, contati a salire e a scendere (tram e bus: zero); `chg` = cambio minimo tra due treni. Fonti: `pathways.txt` e `transfers.txt` di Parigi, Berlino e Barcellona, `transfers.txt` della MTA; Londra dalla controprova con TfL. Accessi di Milano, New York e Amsterdam: media di Parigi e Berlino, STIMA.
- Controprova di Londra con l'API di TfL (`api.tfl.gov.uk/Journey/JourneyResults`, senza chiave, partenza feriale 8-9, massimo 50 richieste al minuto): 180 tragitti per trovare l'errore, 149 tragitti nuovi per verificarlo. Scarto medio assoluto da 9,9 a 4,6 minuti, tragitti sbagliati di oltre 10 minuti da 74 a 11, differenza media da -8,8 a -2,4. I risultati di TfL non sono conservati, qui ci sono solo le statistiche.
- Controprova di Berlino con `v6.vbb.transport.rest` (senza chiave, a volte non risponde): 114 tragitti, scarto medio assoluto da 5,2 a 3,4 minuti, oltre 10 minuti da 11 a 1.
- Controprova con OpenTripPlanner 2.8.1 (altro codice, STESSI orari GTFS, strade di Overture/OSM), 150 tragitti per città: scarto medio assoluto Parigi 2,9, Berlino 3,6, Barcellona 3,9, New York 4,9, Amsterdam 5,0, Milano 5,1 minuti; noi in media un po' più ottimisti (da 0,7 a 4,8 minuti). Non è una fonte indipendente di orari. OTP aggiunge già 2 minuti per scendere in metropolitana (`subwayAccessTime`): non sommarli di nuovo; per i treni di Milano, New York e Amsterdam abbiamo aggiunto noi 2,1 minuti.
- Camminate misurate sulle strade vere: strada/linea d'aria tra 1,21 e 1,34 secondo la città, il nostro 1,25 resta.
- Se un feed di `build_orari.js` manca nelle copie di Mobility Database: Metro-North è su `rrgtfsfeeds.s3.amazonaws.com/gtfsmnr.zip`; lo zip del traghetto di Staten Island ha i file in una sottocartella e va ricompresso. Londra richiede circa 25 minuti, le altre città da 10 secondi a 3 minuti.
- Nomi degli zip: `m` (dati.comune.milano.it ds929), `lomb` (dati.lombardia.it 3z4k-mxz9), `tmb fgc cercanias tbx tbs amb`, `idfm`, `nl` (OVapi), `nysub nym nyb nybx nyq nysi nybusco` (MTA), quasi tutti dalle copie di Mobility Database; `lon` da data.bus-data.dft.gov.uk (`/timetable/download/gtfs-file/london/`). I siti di TfL rifiutano il download automatico: non usarli.
- Nel modello `C.params.orari`: strato `b` solo bus e tram, strato `m` bus e metro insieme o treni (solo se fa risparmiare 3 minuti). Punti qualunque: media dei 3 punti calcolati più vicini. Senza `orari` si torna alla stima a distanza.
- Frequenza: minuti tra due corse nella stessa direzione tra le 7:30 e le 9:30. Alta fino a 8, media fino a 15, bassa oltre (soglie scelte da noi). Con più linee conta la più rara.
- Un carattere per tempo: fino a 60 minuti a passi di uno, poi di due (116 al massimo); verso i comuni fuori città sempre a passi di due (fino a 176). Dove l'orario non trova una corsa resta la stima a distanza, con un tetto di 125 minuti (190 fuori città).
- Comuni fuori città (`comune: true`): valgono anche le corse della rete oltre le stazioni disegnate (FGC, Rodalies, RER C). A New York in più PATH, NJ Transit, LIRR e Metro-North (`out` in build_orari.js; zip `nypath njrail njbus nylirr nymnr`), con un biglietto in più stimato per comune (`fare` in src/cities.js). Il traghetto di Staten Island (`siferry`, gratis) vale per tutti.
- A piedi, in bici e in auto l'Hudson e i Narrows costano `params.ferry` (minuti di traghetto, tunnel e pedaggio, stime nostre).
- New York: esclusi i bus express (biglietto più caro). Londra: Overground ed Elizabeth non sono nel file, corse ricostruite (`est` in build_orari.js).

## Barcellona (dic 2026)
- Selettore città nell'intestazione; ogni città ha il suo salvataggio (localStorage) e le sue tariffe.
- `tools/build_bcn.py` → `src/bcn_data.js` da Open Data BCN tramite API CKAN `datastore_search` (i link `/download` danno 403): 73 barris con confini ufficiali, reddito 2023, 212 stazioni metro/FGC/Rodalies, 910 centri sportivi.
- `src/cities.js`: configurazione per città (quartieri, luoghi, comuni, sport, rete, tariffe, confini mappa, sfondo, note sulle fonti).
- Affitti per barri STIMATI (media ~17,5 €/m² corretta per reddito e distanza dal centro).
- Rete: `tools/build_bcn_metro.py` → `src/bcn_metro.js`. Sequenze delle fermate scritte a mano (metro L1-L5, L9, L10, L11; FGC L6, L7, L8, L12; Rodalies R1, R2, R4), matrice dei minuti con cambi. Tram escluso.
- Test: `node tests/test_bcn.js`.

## New York (dic 2026)
- `tools/build_nyc.py <cartella download>` → `src/nyc_data.js`. Fonti: NYC Open Data (NTA 2020 9nt8-h7nd, MODZCTA pri4-ifjk, NYPD 5uac-w243, NYC Parks enfh-gkve + qnem-b8re), Zillow ZORI per ZIP, MTA GTFS subway (rrgtfsfeeds.s3.amazonaws.com).
- Affitti: ZORI del ZIP / 65 m² (stima). Sicurezza: crimini violenti NYPD per abitante del ZIP, quintili 1-5 (dato reale, ma ZIP con pochi residenti penalizzati).
- Subway: matrice minuti dagli orari reali (base64 di byte in nyc_data.js, decodificata in cities.js). Valuta in $ (`window.DD_CURRENCY`).
- Test: `node tests/test_nyc.js`.

## Lingue: IT, EN, FR, ES (dic 2026)
- Tutte le traduzioni stanno in `tools/i18n_table.txt` (righe `IT ||| EN ||| FR ||| ES`, chiave = testo italiano). `python3 tools/build_i18n.py` genera `src/i18n.js` (NON modificarlo a mano), poi `python3 build.py`.
- `DD_LANG` (salvato in localStorage `dimmidove-lang`, all'inizio la lingua del browser, altrimenti EN). `L(it, en, vars)` per i testi generati (segnaposto `{x}`), `DD_X(prefisso, chiave)` per sport:, place:, mode:, short:, note:, facility:.
- Testi delle città (nome, stazione, interruttore mappa, fonti) in `C.loc[en|fr|es]` in `src/cities.js`. Spiegazioni del modello in `model.js` via `L()`; numeri e valuta formattati per lingua (fr/es: "1 225 €").
- Se si cambia un testo italiano nel template, va cambiata anche la riga nella tabella, altrimenti resta in italiano.

## Parigi (dic 2026)
- `tools/build_paris.py <cartella download>` → `src/paris_data.js`. Fonti (export Opendatasoft): opendata.paris.fr `quartier_paris` (80 quartieri) e `logement-encadrement-des-loyers` (loyer de référence 2025, 2 pièces non meublé); data.iledefrance-mobilites.fr `emplacement-des-gares-idf` e `traces-du-reseau-ferre-idf` (metro 1-14, RER A-E, tratti stazione-stazione); equipements.sports.gouv.fr `data-es` (dipartimento 75). Le risposte arrivano compresse gzip.
- Sicurezza, verde, vita serale, quiete: STIME per arrondissement con correzioni per quartiere (in build_paris.py).
- Test: `node tests/test_par.js`.

## Londra (dic 2026)
- `tools/build_london.py <cartella download>` → `src/london_data.js`. Fonti: London Datastore (data.london.gov.uk) `20od9` confini MSOA 2021, `2jkxd` prezzi delle case per MSOA, `exy3m` reati MPS per LSOA (ultimi 12 mesi), `2z0yn` MSOA Atlas (popolazione, densità), `2w1g8` locali della night time economy, `29j80` affitti VOA per borough (Q1 2019); nomi dei quartieri House of Commons Library (raw.githubusercontent.com/houseofcommonslibrary/houseofcommonslibrary.github.io/.../MSOA-Names-Latest2.csv); rete da github.com/oobrien/vis (tubecreature/data/tfl_lines.json, tfl_stations.json).
- 552 MSOA entro 13 km da Charing Cross. Affitti STIMATI: mediana VOA 2 camere del borough × (2.350 £ ONS ott. 2026 / media VOA Londra 2019) / 62 m², variata per MSOA con la radice del rapporto dei prezzi delle case. Sicurezza = reati violenti per residente (quintili su tutta Londra). Verde = STIMA dalla distanza dai grandi parchi.
- Centri sportivi non inclusi (Overpass non risponde da qui). Test: `node tests/test_lon.js`.

- Aeroporti di Gatwick, Luton e Stansted: `links` in `PLACES_LON` (`src/cities.js`), una riga per stazione di partenza con minuti, prezzo e nota; il modello sceglie la stazione migliore. Dati scritti a mano il 28/12/2026, non da un orario: minuti da stanstedairport.com, london-luton.co.uk, lutonairportexpress.co.uk (32 minuti "a partire da" con la navetta DART, noi 35), londontravelgeek.co.uk e rome2rio (Clapham Junction); prezzi contactless fuori punta da ltfares.com e destinationwellknown.com. In punta (6:30-9:30 e 16-19) costano di più, fino a £19,20 per Gatwick. L'attesa del treno non è inclusa. Cambiando una nota vanno cambiate anche `NOTE_KEYS` in `ui.js` e la riga `note:` in `tools/i18n_table.txt`.

## Aree di Londra (dic 2026)
- I 552 MSOA sono raggruppati in 89 aree riconoscibili: nomi, parte di città, riferimento in 4 lingue e id in `tools/london_areas.txt`. `tools/build_london_areas.py` genera `src/london_areas.js` (contorni delle aree e Tamigi, ricavato dallo sfondo OSM).
- Raggruppamento nostro, controllato con le posizioni dei quartieri (riferimenti OS del pacchetto npm `london-districts`, dall'elenco di Wikipedia) e delle stazioni TfL; "a nord di", "tra X e Y" verificati con le coordinate.
- In `ui.js` si attiva da solo per le città con `C.areas` in `cities.js`: un'area vale quanto la sua zona migliore nel budget; il modello di calcolo non cambia.

## Aree di New York (dic 2026)
- 197 NTA raggruppate nelle 59 Community District Tabulation Areas ufficiali (il codice CDTA è l'inizio del codice NTA). Nomi brevi e riferimenti in `tools/nyc_areas.txt`, `tools/build_nyc_areas.py` genera `src/nyc_areas.js`.

## Berlino (dic 2026)
- `tools/build_berlin.py <cartella>` → `src/berlin_data.js`. File in `<cartella>` (tutti pubblici, senza chiave):
  - `bzr.json`: WFS `https://gdi.berlin.de/services/wfs/lor_2021?service=WFS&version=2.0.0&request=GetFeature&typeNames=lor_2021:b_lor_bzr_2021&outputFormat=application/json&srsName=EPSG:4326` (143 Bezirksregionen, licenza dl-de/zero-2.0).
  - `wl0..wl4.json`: Wohnlagen 2024, un indirizzo per riga, a pagine di 100.000: `https://gdi.berlin.de/services/wfs/wohnlagenadr2024?service=WFS&version=2.0.0&request=GetFeature&typeNames=wohnlagenadr2024:wohnlagenadr2024&count=100000&startIndex=<0,100000,...>&outputFormat=application/json&propertyName=wol,plr_name,schluessel&sortBy=schluessel` (le coordinate sono nel `bbox`, in UTM 33N).
  - `brw.json`: Bodenrichtwerte 2025, WFS `https://gdi.berlin.de/services/wfs/brw2025` (`brw2025:brw_2025_vector`, EPSG:4326).
  - `hz.xlsx`: `https://www.berlin.de/polizei/_assets/dienststellen/lka/fallzahlen_hz-2016-2025.xlsx` (Kriminalitätsatlas, fogli HZ_2024 e HZ_2025).
  - `places.json`, `lc.json`, `lu.json`, `sg.json`: `python3 tools/fetch_berlin_overture.py <cartella>` (Overture Maps, ODbL).
  - `vbb.json`: GTFS VBB (`https://www.vbb.de/vbbgtfs`) ridotto con `node tools/orari_gtfs.js vbb.zip 52.33 52.68 13.05 13.78 vbb.json`.
- Affitto: media delle nuove locazioni 2025 (15,80 €/m², Wohnmarktreport 2026 di Berlin Hyp e CBRE) variata col valore dei terreni residenziali (esponente 0,2). Voti: sicurezza = reati contro persone e case (media 2024-2025), verde = quota di parchi e boschi, vita serale = bar, locali e ristoranti per km², quiete = poche strade grandi e pochi locali.
- Orari: `node tools/build_orari.js <cartella con vbb.zip> berlino`. Non incluse le palestre e i centri sportivi.

## Amsterdam (dic 2026)
- `tools/build_amsterdam.py <cartella download>` → `src/amsterdam_data.js`. File da scaricare (tutti pubblici, senza chiave):
  - `https://maps.amsterdam.nl/open_geodata/geojson_lnglat.php?KAARTLAAG=<livello>&THEMA=<tema>`: `wijk.json` (INDELING_WIJK, gebiedsindeling), `buurt.json` (INDELING_BUURT, gebiedsindeling), `woz.json` (WONINGWAARDE_2025, woningwaarde), `lijnen.json` e `punten.json` (TRAMMETRO_LIJNEN_2026 / TRAMMETRO_PUNTEN_2026, trammetro). Se un nome cambia anno: elenco su `maps.amsterdam.nl/open_geodata/`.
  - `kc/<indicatore>.csv` da BBGA: `https://api.data.amsterdam.nl/v1/bbga/kerncijfers?_format=csv&_pageSize=20000&indicatorDefinitieId=<indicatore>&jaar[gte]=2022` per BEVTOTAAL, VMISDRIJF_1000INW, VVEILIGAVOND_R, ORGROEN_R, ORGAFSPARK_M, ORGROEN_P, BHLOCVKPHORECA, VKVERKEERSLAWAAI_R, LHORECAOVERLAST_R, VGELUID_P.
  - Sport, WFS `https://api.data.amsterdam.nl/v1/wfs/sport/v2` (GeoJSON, EPSG:4326): `velden.json` (velden), `binnen.json` (binnenlocaties); `zwem.json` da `.../sport/v1` (zwembad). `stations.json`: WFS PDOK `prorail/spoorwegen`, livello `station`.
- 101 wijken su 110: esclusi Weesp, Driemond, Waterland e le zone sotto i 1.000 abitanti o senza prezzi. Nessuna macroarea: sono poche, il distretto è nel nome.
- Affitti STIMATI: 28,56 €/m² (Pararius Q3 2026) × (prezzo di vendita al m² della zona / media)^0,6. Sicurezza, verde, vita serale e quiete sono quintili di dati veri (vedi le note in `cities.js`).
- Rete: tram sui tracciati ufficiali, metro in sequenza, treni NS tra le stazioni in città. `C.tramNet` cambia i nomi dei mezzi ("Tram e metro", "Bus"); `C.bikeDefault` accende la bici in partenza; `params.ferry` aggiunge i minuti del traghetto a piedi e in bici quando si attraversa l'IJ.
- Controllo del 21/12: tempi entro 4 min da quelli pubblicati (Wikipedia, Rome2rio) su metro 52 e 53 e tram 2, 17, 19, 25 e 26; affitti per distretto entro il 10% dagli annunci di buurtje.nl (ott. 2026) riportati alla stessa media, tranne Oost (+28%: lì gli annunci comprendono molte case grandi a IJburg).
- Palestre private e padel mancano (Overpass non risponde). Test: `node tests/test_ams.js`.

## Giornata tipo (dic 2026)
- `src/day.js` (`DayStory.open`): storia a card dalla sveglia al rientro, più una serie per ogni altro luogo (massimo 3) e il riepilogo. Si apre dopo la card delle 3 zone e dalla pagina di ogni zona. `dayData()` in `ui.js` prepara i tragitti veri; i minuti sommano sempre a quelli del modello.
- Ipotesi: inizio alle 9 e 8 ore di lavoro (modificabili, localStorage `dimmidove-day`), 1 ora di pausa da 6 ore in su, 45 min per prepararsi, 8 ore di sonno, sport 1 ora, amici 2 ore. Gli aeroporti non compaiono.
- Tempo libero tipico: `src/day_city.js` ha una scena per città (Navigli, tapas, rooftop, bistrot, pub, canale). Appare con i luoghi "amici"; se non ce ne sono, è un'idea finale "Tempo libero", solo se resta almeno 1 ora prima di dormire (il viaggio per arrivarci non è calcolato, e la card lo dice). Sport all'aperto e altri luoghi hanno il monumento sullo sfondo. Nuova città: aggiungere `LAND`, `FOOD`, `SCENE`, `IDEA`, `TOGETHER` e le traduzioni.
- Condivisione: dal riepilogo, link (`APP_URL#g=…`) o immagine. `dayPack()` mette nel link solo zona, orari, mezzo e luoghi scelti (codificati, non cifrati; dopo il # quindi non arrivano al server); `dayUnpack()` controlla, `dayShared()` ricalcola con il modello. Chi apre non perde i propri dati. Se cambia l'indirizzo del sito, aggiornare `APP_URL` in `ui.js`.
- Video: `src/video.js` ridisegna ogni fotogramma della storia su canvas (720 × 1280, 25 al secondo) e lo codifica in H.264 sul dispositivo con WebCodecs; `src/mp4_muxer.js` (mp4-muxer 5.2.2, licenza MIT) crea il file. Se il browser non ha il codificatore, l'app propone il link. I nuovi disegni SVG devono usare solo path, rect, circle, ellipse, text, g e svg.
- Affluenza: `tools/build_crowd.py <cartella download>` → `src/crowd.js`. `CROWD` = per stazione: Londra (TfL), Parigi (Île-de-France Mobilités), New York (MTA), Barcellona solo Rodalies (Renfe 2018). `CROWD_EST` = metro e FGC di Barcellona, stimate dai treni vicini (errore medio 11 punti nella prova), con la scritta "Dato stimato". `CROWD_ALL` = valore generale, usato se manca la stazione e dichiarato nella card: Milano (Regione Lombardia, matrice OD 2016 scenario 2020, metro/treni e bus), Amsterdam (Translink, tutti i Paesi Bassi). A Londra, Parigi e New York le stazioni senza dato non mostrano il grafico. Ritardi per ora: nessuna fonte trovata.
- Bici, piedi, bus e auto: `dayVia()` mostra fino a 6 tappe (zone attraversate e luoghi noti a meno di 300 m) sulla LINEA RETTA casa-meta, perché il modello non conosce le strade; la card lo dice. Se la rete disegnata non collega due stazioni (tram 29 ad Amsterdam) si mostrano solo partenza e arrivo.

## Stress test ed evoluzione del modello (dic 2026)
- `tools/sim/run.js <città> <n> <file.json>` crea profili tipici (ufficio, ibrido, lavoro fuori città, coppia, famiglia, studente, chi viaggia) sempre uguali a parità di città; `EVO='{"long":1,"city":0.5,"cheap":0.5}'` li ripete con il modello nuovo. `tools/sim/report.py <cartella>` riassume; `tools/sim/one_place.js` prova un solo luogo. Quote di profili, budget e pesi sono ipotesi, non dati su persone vere.
- Debolezze trovate: poche zone vincono quasi sempre (Comasina 37% dei profili di Milano, Ciutat Meridiana 28% a Barcellona, Bedford Park 40% a New York) perché l'affitto basso conta tutto come un affare; tragitti lunghi accettati anche se evitabili; zone poco sicure spesso prime; la 1ª cambia con ±10% sugli affitti in oltre metà dei casi; studenti trattati come chi affitta una casa intera; nelle coppie uno può viaggiare molto più dell'altro.
- `M.EVO` in `model.js`, acceso da `readParams()` in `ui.js` (`P.evo`, `P.centre`); senza `P.evo` il modello è quello di partenza.
- Evoluzione 2 (22/12), stessi profili: 4.200 per versione, `SAFE0=10` = sicurezza "Un po'" per chi non sceglie. Pesi scelti da noi, da tarare con feedback veri.
  - Tempo: un tragitto di m minuti vale m·(1 + 0,8·(m/60)²), fino a 90 minuti, aeroporti esclusi.
  - "Posizione" (`place`): metà del prezzo della centralità + metà dello scarto tra affitto atteso (parabola sui minuti dal centro) e affitto della zona, nei due sensi, centrata sul quartiere medio. Non è una spesa; zero senza luoghi.
  - Sicurezza: di partenza "Un po'"; scala asimmetrica `SAFE_U` (−2,6 / −1,2 / 0 / 0,8 / 1,4) per 4. Indizio di mercato: a pari distanza dal centro un gradino di sicurezza vale 33-158 al mese su 50 m² a seconda della città (correlazione, non causa).
  - Preferenze in proporzione all'affitto medio della città per quella metratura (prima 10/20/40 fissi in ogni valuta).
  - Quasi pari: `M.tied(b, a)` se la probabilità che b costi meno di a è almeno 25%, con errore dell'8% su affitto e tempo di ogni zona.
  - Limiti: la 1ª cambia ancora in 3 casi su 4 con ±10% sugli affitti (dove cambia poco, ora lo si dice); studenti ancora trattati come chi affitta una casa intera.
- Affitti Milano: `python3 tools/build_milano_rents.py` (OMI 2025/2). Le condizioni OMI chiedono di citare la fonte e vietano di vendere o cedere la banca dati: da verificare prima di un uso commerciale. Test: `node tests/test_evo.js`.


## Mappa

- `drawRelief()` in `src/ui.js`: una lastra piatta, ruotata e inclinata (`iso`). `bestTurn()` sceglie il verso di ogni città; la freccia N indica il nord.
- Le prime tre zone (o aree) hanno un bordo scuro, il numero e il nome (`outlineTop`). `fitView()` apre la mappa da vicino su di loro e sui luoghi di chi cerca; `fitCity()` inquadra la città intera. Il pulsante di inquadratura alterna le due.
- Da vicino, un riquadro in basso mostra la città intera e la parte che si guarda (`miniBox`, `drawMini`).
- Riferimenti (strade, acqua, parchi, nomi delle vie): `python3 tools/build_base.py <cartella> [città ...]` → `src/base.js`, da OpenStreetMap attraverso Overture Maps (ODbL). Solo dati semplificati, nessuna immagine di mappa.
- Forme: `python3 tools/build_map3d.py <cartella>` → `src/map3d.js` (NIL di Milano dal Comune, rive del Tamigi).

## Casa e luoghi a cartoline

- Disegni in `src/cards.js` (`CARD_ART`), logica in `src/ui.js`: `syncHome()` per casa e banconota con spazio e budget (campi veri dentro il disegno), mezzi e peso del viaggio; `renderTrips()` per la griglia dei luoghi e `openTrip(i)` per il pannello che li modifica (`#tedit`).
- I valori restano nei campi veri (`#sqm`, `#budget`, `#vot`, `m_*`). "Quanto ti pesa il tempo in viaggio?" usa sempre i quattro valori di `#vot`: 8 (per niente), 15 (un po'), 25 (abbastanza), 40 €/ora (molto).
- Frequenza dei luoghi: `perMonth` = giorni a settimana × 4 (7 giorni = 30), oppure 1 o 2 volte al mese. I profili vecchi conservano il loro numero finché non lo si cambia.
- Telefono: il tasto Indietro chiude il pannello aperto (`topLayer`/`backGuard` in ui.js), i pannelli salgono sopra la tastiera (`--kb`), le stazioni vicine sono memorizzate (`nearStations` in model.js).
- Caricamento della ricerca: `src/finder.js` disegna una città inventata di ciottoli, uguale per tutte le città (affitti, strada, cuori, poi 1, 2 e 3). Non mostra zone né numeri veri; un tocco la salta.
- Percorso guidato: la pagina non scorre, scorre solo il contenuto del riquadro. Misure ridotte sotto 780, 640 e 600 px di altezza. "Escludi le zone meno sicure" e i parametri avanzati stanno solo nel Profilo.

## Preferenze con i cuori (dic 2026)
- Sei cuori da mettere su quattro cartoline (`src/hearts.js` disegni, `syncHearts()` in `ui.js`), al massimo tre per cartolina. I `<select>` nascosti `p_green/p_night/p_quiet/p_safe` tengono il valore: 0, 1, 2, 3 cuori = 0, 10, 20, 40. Il modello non cambia.
- Di partenza un solo cuore, sulla sicurezza (prima verde "Abbastanza" e quiete "Un po'" erano già scelti). Un profilo salvato con più di sei cuori resta com'è: si può solo togliere.

## Fonti, licenze e privacy (dic 2026)
- La mappa classica (immagini da tile.openstreetmap.org) è stata tolta: le regole di OSM vietano di scaricarle in blocco e usarle offline. Resta solo la mappa in rilievo. `tools/build_london_areas.py` vuole ancora `basemap_lon.jpg` per il Tamigi: è nella storia di git (commit 8ef68b5), prima di rigenerare le aree va trovata una fonte diversa.
- `src/credits.js`: chi pubblica i dati e con quale licenza, città per città (pagina "Da dove vengono i numeri"). Dove la licenza non è dichiarata c'è solo il nome: aggiornare quando si chiarisce.
- Pagina Privacy (`#v-priv`): se si aggiungono contatori, account o server, il testo va cambiato.
- Carattere Overpass dentro la pagina (`src/overpass.woff2`, SIL OFL 1.1): l'app non chiama più server esterni.

## Visuali della mappa (24 dic 2026)
- Pulsanti `#mviews` sulla mappa: "Per te" (classifica) oppure sicurezza, vita serale, verde, quiete. `VIEWS`, `viewList`, `renderViews` in `ui.js`: colore dal chiaro al scuro per il voto 1-5, zone in piano, colorate anche se fuori budget; un'area (Londra, New York) vale la media delle sue zone.
- `VIEWS[..].real` elenca le città con voti misurati: nelle altre la legenda scrive "(stima)". Aggiornarlo quando si sostituiscono le stime.
- Con un tragitto aperto o mentre si sceglie un punto la mappa torna "Per te". La scelta non si salva.
- "Da vedere" (`VIEWS.sights`, `drawSights`, `sightSheet`): 12-14 luoghi noti per città in `src/sights.js`, scelti e posizionati a mano (punti arrotondati, controllati con zone e fermate vicine). Mappa chiara, prime tre zone in verde; toccando un luogo si leggono i minuti dalle prime tre zone con i mezzi del profilo. Non entrano nel calcolo. Un simbolo che ne coprirebbe un altro diventa un puntino.
- Linee dei mezzi e centri sportivi sono due pulsanti sotto lo zoom (`.lay`, `syncLayers()`); quello degli sport compare solo se tra i luoghi c'è uno sport. I nomi delle zone consigliate compaiono da soli ingrandendo la mappa.

## Percorso guidato: niente di già scelto (24 dic 2026)
- Chi inizia o riparte da zero trova mezzi, peso del viaggio e cuori non selezionati (`fresh`, `votBlank`, `homeBlank()` in `ui.js`); "Avanti" si accende quando ha scelto entrambi e la riga sopra dice cosa manca (`homeTodo()`). "Salta" mette i valori di partenza (`homeFill()`).
- Scelto = colore pieno più anello staccato; da scegliere = tinta chiara con bordo sottile (`.mvs i::after`, `.tline i::after`). Niente cerchietti sul disegno.
- "Che casa cerchi?": quattro tagli (`CUTS`: 30, 50, 75, 100 m²) scrivono in `#sqm` (campo nascosto). Una metratura diversa, da vecchi profili o link in due, accende il taglio più vicino e resta com'è.
- Casa e budget sono i primi due dei cinque passi (`wzh`, sfondo pieno nel colore della città). Casa: quattro cartoline (`CARD_ART.home`), un tocco porta avanti. Budget: rullo `#drum` (`syncBud`, una riga ogni 50) che parte dalla media degli affitti più spese per la casa scelta (`budMean`); il valore vero sta nel campo nascosto `#budget` e si salva quando il rullo si ferma o con "Avanti" (`budKeep`). Sotto resta lo spazio per la frase (`budNote`). `blank` dice cosa manca; nei mezzi "Avanti" toccato presto scuote quello che manca (`showTodo`).
- Quattro passi, due domande per schermata, tutto visibile senza scorrere: casa e budget (`wz0`), mezzi e peso del viaggio (`wz1`, stessa scheda del Profilo), luoghi, cuori. Chi è invitato in due parte dal secondo (`wizFirst()`).
- Ripartenza: la schermata iniziale mostra "Inizia" se non c'è niente, altrimenti "Riprendi" (passo lasciato a metà o le proprie zone) e "Inizia da capo". Si cancella solo dopo aver scelto la città (`wipe()`), mai toccando il logo. `saved()` dice cosa c'è, `wizResume()` da quale passo; il passo sta nel salvataggio (`step`).

## Partenza dalla mappa (gen 2027, in prova)
- `src/partenza.js` (disegno e tocchi) e `mapFirst()` in `src/ui.js` (dati e calcoli). Vale per le città in `MAP_FIRST` (solo Milano) e solo per chi non ha niente di salvato; senza la città nell'elenco si parte da "Che casa cerchi?".
- Tre schermate: "Dove lavori o studi?" (nomi noti da toccare, un punto qualunque della mappa o la ricerca), zone colorate con i minuti e budget che spegne quelle care (bilocale di partenza, si cambia lì), tre zone migliori. I calcoli sono quelli del modello: mezzi, peso del viaggio e sicurezza partono dai valori di sempre. 
- Le prime tre zone sono una risposta a metà: "E per il resto della tua vita?". Si aggiunge una cosa alla volta (`CARDS` in `mapFirst()`): amici, verde, vita serale, palestra, quiete, sicurezza, altro posto, bici. Un luogo si tocca sulla mappa e un altro tocco lo toglie; una preferenza prende un cuore per tocco (fino a tre, sei in tutto). Ogni volta `commit` riscrive il profilo e ricalcola: cambiano colori (posto in classifica), zone e una frase che dice chi entra e chi esce. Frequenze di partenza: `PER`.
- Misurato il 1/1/2027 su 39 casi (13 luoghi di lavoro, 3 tagli, budget medio): la classifica delle tre cambia nel 62% dei casi con gli amici, 77% con la palestra, 38% con un cuore sul verde, 77% con tre.
- "Lavoro da casa" = centro città, una volta a settimana.
- Contatore: finché mancano i passi della mappa, chi arriva alle tre zone fa scattare `CONTA.at("fine")`, che segna come viste anche casa, budget, mezzi, luoghi e cuori (mai viste), e /conteggi dà per entrato su "Che casa cerchi?" chi arriva con utm_campaign=milano: numeri falsi se si pubblicasse così.
- Da fare prima di pubblicare: passi nuovi nel contatore (`PATH` in `src/conta.js`, `worker/index.js`, `worker/disegna.txt`; ora si contano solo "iniziato" e "finito") e traduzioni FR/ES in `tools/i18n_table.txt` (ora in inglese).

## Indirizzo del sito (dimmidove.app)
- Hosting: Cloudflare (Worker `dimmidove`: file statici più il contatore, vedi `wrangler.jsonc`), cartella `docs`. Non aggiungere un file `CNAME` in `docs`: GitHub Pages rimanderebbe subito al dominio e i dati salvati sul vecchio indirizzo non si potrebbero più passare.
- `src/trasloco.js`: sul vecchio indirizzo prende i dati salvati e apre dimmidove.app, che li importa solo se arrivano dal vecchio sito e se non ce ne sono già. Si pubblica in due passi: prima con `GO = false`, poi, quando dimmidove.app ha la versione nuova, con `GO = true`.
- Repo privata: GitHub Pages gratuito si spegne, e con lui il passaggio dal vecchio indirizzo.
- Anteprima del link: `node tools/anteprima/fai.js` rifà `src/pwa/anteprima.png`.

## Contatore anonimo (dic 2026)
- `src/conta.js` manda a `/conta` un passo alla volta, una volta per apertura, con la provenienza `utm_source/utm_campaign/utm_content` (oppure "diretto" o "link-condiviso") e la versione dell'app (`__VER__`, presa da `CACHE` in `src/pwa/sw.js`). Niente cookie, niente salvato sul telefono.
- Passi generali: visita, tocco, iniziato, finito, condiviso, due, utile-si, utile-no, guida-si e guida-no (primo riquadro della guida), resta-10/30/60 (secondi con la pagina visibile), `v-...` (schede e pagine aperte).
- Tutorial sulla casa (dalla v83): `guida-vista` = compare il primo riquadro, `guida-no` = "Faccio da solo" (o tasto indietro), `guida-si` = "Mostrami come si fa", `guida-fine` = finisce la spiegazione, `casa-no` e `casa-si` = dopo quella scelta va avanti dalla casa (scelta o Salta). Fino alla v82 `guida-si` e `guida-no` contavano anche chi tornava.
- Tutorial del percorso SPENTO dalla v84: `TUTORIAL = false` in `ui.js`, `true` per rimetterlo (testi e codice sono rimasti). Resta la spiegazione della mappa dopo il risultato. La pagina /conteggi confronta le versioni 81-83 con quelle dalla 84 in poi ("Con e senza tutorial"): se si riaccende, mettere lì un limite.
- `tocca-due` (dalla v82) = nel percorso ha acceso "In due" su "Che casa cerchi?"; nella pagina sta sotto quella schermata. `due` = ha poi continuato in due, o ha mandato un invito.
- Percorso: citta, casa, budget, mezzi, luoghi, cuori, fine. `p-` = arrivata fin lì o oltre (`CONTA.at`), `t-` = lì ha toccato lo schermo (la guida non conta), `s-` = lì ha toccato Salta. `chi` è la vecchia schermata "Per chi cerchi casa?" (fino alla v80): il contatore la accetta ancora, la pagina non la mostra. `iniziato` = prima risposta data ("Che casa cerchi?" dalla v81). Se si aggiunge o si sposta una schermata: `PATH` in `src/conta.js`, `worker/index.js` e `worker/disegna.txt`. Chi torna con risposte salvate (`ritorno`) o arriva da un invito (`invito`) non entra nel percorso.
- Schede: `v-map` non conta la mappa aperta solo per piazzare un luogo; `v-src` e `v-priv` contano anche sul computer (dalla v85).
- Città: `c-milano` = città scelta (nella rotella, o confermata rispondendo alla prima domanda), `f-milano` = con quella città arriva al risultato. Chi arriva dall'annuncio di una città non la sceglie, quindi `c-` parte solo se risponde alla prima domanda: la pagina conta come entrate in quella città le sue `p-casa`, leggendo la città dalla provenienza. Una città nuova va aggiunta a `CITIES` in `worker/index.js` e `worker/disegna.txt`.
- Pagina `/conteggi`: `worker/pagina.js` e `worker/disegna.txt` (codice che gira nel browser; resta .txt perché impacchettato si rompe). Le provenienze che contengono `prova` sono nascoste. In "Prima e dopo" ogni versione ha la sua riga: per darle un nome, `NEW` in `disegna.txt`. I numeri fino alla v78 stanno nella tabella `c`, senza versione; gli altri in `c2`.
- `worker/index.js` somma i totali per giorno in un Durable Object SQLite (piano gratuito di Cloudflare). I file di `docs` restano serviti direttamente, senza passare dal Worker. Le copie di prova dei rami hanno un contatore separato.
- I numeri si leggono su dimmidove.app/conteggi con la parola segreta `CHIAVE` (Secret del Worker, mai nella repo).
- Annuncio su una città: con `utm_campaign` uguale a una chiave di `CITIES` (es. `milano`) chi non ha niente di salvato entra subito in quella città, su "Che casa cerchi?", con il nome dell'app sopra la domanda.
- Prova locale: `npx wrangler dev --var CHIAVE:prova`. Se cambia cosa si conta, aggiornare la pagina Privacy.
