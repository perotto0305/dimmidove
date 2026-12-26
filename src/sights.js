// Luoghi da vedere per città: [nome locale, lat, lon, simbolo]. Servono solo a orientarsi, non entrano nel calcolo.
// m = monumento, a = museo o arte, p = parco o spiaggia, q = piazza o quartiere vivo, s = stadio. In ordine di importanza: con poco spazio restano i nomi dei primi.
var SIGHTS = {
  milano: [["Duomo", 45.4641, 9.1919, "m"], ["Navigli", 45.451, 9.1725, "q"], ["Castello Sforzesco", 45.4705, 9.1793, "m"], ["San Siro", 45.4781, 9.124, "s"],
    ["Brera", 45.4719, 9.188, "a"], ["Piazza Gae Aulenti", 45.4837, 9.1901, "q"], ["Fondazione Prada", 45.4443, 9.2053, "a"], ["Cenacolo", 45.466, 9.1709, "a"],
    ["Pirelli HangarBicocca", 45.5206, 9.219, "a"], ["CityLife", 45.478, 9.156, "q"], ["Giardini Montanelli", 45.4745, 9.2, "p"], ["Cimitero Monumentale", 45.486, 9.1785, "m"]],
  barcellona: [["Sagrada Família", 41.4036, 2.1744, "m"], ["Park Güell", 41.4145, 2.1527, "p"], ["La Rambla", 41.3817, 2.1716, "q"], ["Barceloneta", 41.3785, 2.1925, "p"],
    ["Camp Nou", 41.3809, 2.1228, "s"], ["Casa Batlló", 41.3917, 2.1649, "m"], ["Montjuïc", 41.3685, 2.1533, "a"], ["Tibidabo", 41.4225, 2.1186, "m"],
    ["Museu Picasso", 41.3852, 2.1809, "a"], ["Parc de la Ciutadella", 41.3881, 2.186, "p"], ["La Pedrera", 41.3954, 2.162, "m"], ["Bunkers del Carmel", 41.4193, 2.1617, "p"]],
  newyork: [["Times Square", 40.758, -73.9855, "q"], ["Central Park", 40.7829, -73.9654, "p"], ["Brooklyn Bridge", 40.7061, -73.9969, "m"], ["Empire State Building", 40.7484, -73.9857, "m"],
    ["9/11 Memorial", 40.7115, -74.0134, "m"], ["Coney Island", 40.5749, -73.9786, "p"], ["Yankee Stadium", 40.8296, -73.9262, "s"], ["Prospect Park", 40.6602, -73.969, "p"],
    ["The Met", 40.7794, -73.9632, "a"], ["High Line", 40.748, -74.0048, "p"], ["Washington Square", 40.7308, -73.9973, "q"], ["Flushing Meadows", 40.7462, -73.8447, "p"], ["MoMA", 40.7614, -73.9776, "a"]],
  parigi: [["Tour Eiffel", 48.8584, 2.2945, "m"], ["Louvre", 48.8606, 2.3376, "a"], ["Sacré-Cœur", 48.8867, 2.3431, "m"], ["Notre-Dame", 48.853, 2.3499, "m"],
    ["Arc de Triomphe", 48.8738, 2.295, "m"], ["Bastille", 48.8532, 2.3692, "q"], ["Jardin du Luxembourg", 48.8462, 2.3372, "p"], ["La Villette", 48.8938, 2.3903, "p"],
    ["Père-Lachaise", 48.8614, 2.3933, "m"], ["Buttes-Chaumont", 48.8809, 2.3828, "p"], ["Catacombes", 48.8338, 2.3324, "m"], ["Opéra Garnier", 48.872, 2.3316, "m"], ["Centre Pompidou", 48.8607, 2.3522, "a"], ["Musée d'Orsay", 48.86, 2.3266, "a"]],
  londra: [["Big Ben", 51.5007, -0.1246, "m"], ["Tower Bridge", 51.5055, -0.0754, "m"], ["Hyde Park", 51.5073, -0.1657, "p"], ["Camden Market", 51.5415, -0.1465, "q"],
    ["Greenwich", 51.4769, -0.0005, "p"], ["Notting Hill", 51.517, -0.206, "q"], ["Wembley", 51.556, -0.2796, "s"], ["Kew Gardens", 51.4787, -0.2956, "p"],
    ["British Museum", 51.5194, -0.127, "a"], ["Brick Lane", 51.5219, -0.0717, "q"], ["Hampstead Heath", 51.5608, -0.1629, "p"], ["Natural History Museum", 51.4967, -0.1764, "a"], ["Buckingham Palace", 51.5014, -0.1419, "m"], ["Tate Modern", 51.5076, -0.0994, "a"]],
  amsterdam: [["Dam", 52.3731, 4.8926, "q"], ["Rijksmuseum", 52.36, 4.8852, "a"], ["Anne Frank Huis", 52.3752, 4.884, "a"], ["Vondelpark", 52.358, 4.8686, "p"],
    ["NDSM", 52.401, 4.893, "q"], ["Johan Cruijff ArenA", 52.3143, 4.9418, "s"], ["Amsterdamse Bos", 52.313, 4.827, "p"], ["Artis", 52.366, 4.9165, "p"],
    ["Eye", 52.3843, 4.9003, "a"], ["Westergas", 52.3862, 4.872, "q"], ["Albert Cuypmarkt", 52.3559, 4.8949, "q"], ["NEMO", 52.3738, 4.9123, "a"]],
  berlino: [["Brandenburger Tor", 52.5163, 13.3777, "m"], ["Fernsehturm", 52.5208, 13.4094, "m"], ["Museumsinsel", 52.5169, 13.4019, "a"], ["Tiergarten", 52.5145, 13.3501, "p"],
    ["East Side Gallery", 52.5050, 13.4397, "m"], ["Tempelhofer Feld", 52.4730, 13.4010, "p"], ["Reichstag", 52.5186, 13.3762, "m"], ["Schloss Charlottenburg", 52.5207, 13.2955, "m"],
    ["Olympiastadion", 52.5147, 13.2395, "s"], ["Mauerpark", 52.5435, 13.4025, "q"], ["Oberbaumbrücke", 52.5014, 13.4457, "q"], ["Gedenkstätte Berliner Mauer", 52.5352, 13.3903, "m"]]
};
