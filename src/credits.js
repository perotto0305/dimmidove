// Fonti dei dati per città: [chi li pubblica, licenza o dicitura richiesta, indirizzo].
// Dove la licenza non è dichiarata dalla fonte si scrive solo chi pubblica i dati. Nomi e diciture non si traducono.
var CREDITS = {
  milano: [
    ["Agenzia Entrate - OMI", "", "https://www.agenziaentrate.gov.it"],
    ["Comune di Milano", "CC BY 4.0", "https://dati.comune.milano.it"],
    ["Regione Lombardia, Trenord", "CC BY 4.0, CC0", "https://www.dati.lombardia.it"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  barcellona: [
    ["Ajuntament de Barcelona, Open Data BCN", "CC BY 4.0", "https://opendata-ajuntament.barcelona.cat"],
    ["Incasòl, Portal de Dades (Ajuntament de Barcelona)", "CC BY 4.0", "https://portaldades.ajuntament.barcelona.cat"],
    ["TMB, FGC, TRAM, AMB", "", ""],
    ["Renfe", "CC BY 4.0", "https://data.renfe.com"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  newyork: [
    ["NYC Open Data", "", "https://opendata.cityofnewyork.us"],
    ["Metropolitan Transportation Authority (MTA)", "", "https://www.mta.info/developers"],
    ["NJ Transit, Port Authority (PATH), NYC DOT (Staten Island Ferry)", "", ""],
    ["Zillow", "", "https://www.zillow.com/research/data/"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  parigi: [
    ["Ville de Paris", "ODbL", "https://opendata.paris.fr"],
    ["Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin", "Licence Ouverte 2.0", "https://www.data.gouv.fr/datasets/693aa2feed1bf4da603faa49/"],
    ["Île-de-France Mobilités", "Licence Ouverte 2.0, ODbL, Licence Mobilités", "https://prim.iledefrance-mobilites.fr/en/licences"],
    ["Ministère des Sports, Data ES", "Licence Ouverte 2.0", "https://equipements.sports.gouv.fr"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  londra: [
    ["Powered by TfL Open Data", "Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights 2019", "https://tfl.gov.uk/info-for/open-data-users/"],
    ["London Datastore, Metropolitan Police, VOA, ONS, HM Land Registry, Bus Open Data Service", "Contains public sector information licensed under the Open Government Licence v3.0 (v2.0 for some datasets)", "https://data.london.gov.uk"],
    ["House of Commons Library, Oliver O'Brien", "", ""],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  amsterdam: [
    ["Gemeente Amsterdam", "", "https://data.amsterdam.nl"],
    ["PDOK, ProRail", "", "https://www.pdok.nl"],
    ["OVapi, Translink", "", "https://translink.nl/open-data"],
    ["Pararius", "", "https://www.pararius.com"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]],
  berlino: [
    ["Geoportal Berlin / LOR 2021, Wohnlagen 2024", "Datenlizenz Deutschland - Zero - Version 2.0", "https://gdi.berlin.de"],
    ["Polizei Berlin, Kriminalitätsatlas", "", "https://www.berlin.de/polizei"],
    ["Verkehrsverbund Berlin-Brandenburg (VBB)", "CC BY 4.0", "https://www.vbb.de/vbb-services/api-open-data/datensaetze/"],
    ["Investitionsbank Berlin (IBB), Wohnungsmarktbericht 2025; VALUE Marktdatenbank, RegioKontext", "", "https://www.ibb.de"],
    ["© OpenStreetMap contributors, Overture Maps Foundation", "ODbL", "https://www.openstreetmap.org/copyright"]]
};
var CREDITS_APP = [["Overpass", "SIL Open Font License 1.1", "https://github.com/RedHatOfficial/Overpass"], ["mp4-muxer", "MIT", "https://github.com/Vanilagy/mp4-muxer"]];
