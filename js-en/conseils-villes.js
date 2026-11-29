/* Eskalys : incontournables par ville ou région (France), pour « Près de chez moi » et le simulateur.
   [nom, une phrase, à réserver à l'avance (1) ou non (0)] */
const CITY_INC = {
  paris: [['Eiffel Tower', 'Go up at sunset, tickets online.', 1], ['Louvre Museum', 'Timed slot required.', 1], ['Montmartre', 'Sacré-Cœur early in the morning, before the crowds.', 0], ['Seine river cruise', 'Most beautiful at nightfall.', 0]],
  lyon: [['Old Lyon and traboules', 'Secret passages between the buildings.', 0], ['Fourvière', 'Basilica and a view over the whole city.', 0], ['A Lyon bouchon', 'Book for the evening, especially at weekends.', 1], ['Les Halles Paul Bocuse', 'Saturday morning for the atmosphere.', 0]],
  marseille: [['Old Port and Le Panier', 'Colourful lanes and soap shops.', 0], ['Calanques', 'Trails sometimes closed in summer, check the day before.', 0], ['Notre-Dame-de-la-Garde', 'The “Good Mother”, with a 360° view.', 0], ['Mucem', 'The footbridge to Fort Saint-Jean.', 0]],
  nice: [['Promenade des Anglais', 'By bike or on foot, at sunrise.', 0], ['Old Nice and Cours Saleya', 'Flower market in the morning, try the socca.', 0], ['Castle Hill', 'The best view over the Baie des Anges.', 0], ['Èze and Villefranche', '20 minutes by bus.', 0]],
  bordeaux: [['Water Mirror', 'At dusk for the reflections.', 0], ['Cité du Vin', 'Ticket with a tasting at the top.', 1], ['Saint-Émilion', 'Château visit to book.', 1], ['Chartrons district', 'Flea markets and cafés on Sundays.', 0]],
  toulouse: [['Place du Capitole', 'The heart of the Pink City.', 0], ['Basilica of Saint-Sernin', 'The largest Romanesque building in Europe.', 0], ['Cité de l’espace (space park)', 'A whole day, tickets online.', 1], ['Banks of the Garonne', 'Prairie des Filtres at sunset.', 0]],
  nantes: [['Les Machines de l’île', 'The Great Elephant, check the times.', 1], ['Castle of the Dukes of Brittany', 'Free ramparts.', 0], ['Le Voyage à Nantes', 'Follow the green line on the ground.', 0], ['Passage Pommeraye', 'A 19th-century arcade.', 0]],
  strasbourg: [['Petite France', 'Half-timbered houses by the water.', 0], ['Notre-Dame Cathedral', 'Astronomical clock at 12:30.', 0], ['Boat trip', 'Book in summer and in December.', 1], ['Christmas market', 'Late November to late December.', 0]],
  lille: [['Grand-Place and the Old Stock Exchange', 'Second-hand booksellers in the courtyard.', 0], ['Old Lille', 'Shops and traditional taverns.', 0], ['Palais des Beaux-Arts', 'One of the largest museums in France.', 0], ['A waffle at Méert', 'The local speciality since 1761.', 0]],
  montpellier: [['Place de la Comédie', 'Where everything starts.', 0], ['L’Écusson', 'The historic centre and its lanes.', 0], ['Promenade du Peyrou', 'Aqueduct and sunset.', 0], ['Palavas beaches', '20 minutes by tram and bus.', 0]],
  rennes: [['Parliament of Brittany', 'Guided tour to book.', 1], ['Marché des Lices', 'Saturday morning, one of the largest in France.', 0], ['Rue Saint-Michel', 'Timber-framed houses.', 0], ['Thabor Park', 'Rose garden and French formal garden.', 0]],
  annecy: [['Old town and canals', 'Photograph the Palais de l’Isle.', 0], ['Around the lake by bike', 'Rental on site, cycle path.', 0], ['Swimming in the lake', 'Free beaches in summer.', 0], ['Col de la Forclaz', 'View and paragliders.', 0]],
  biarritz: [['Rocher de la Vierge', 'Footbridge facing the ocean.', 0], ['Grande Plage', 'Surf and sunset.', 0], ['Biarritz Lighthouse', 'A view over the whole coast.', 0], ['Biarritz covered market', 'Tapas and Basque produce.', 0]],
  'la rochelle': [['Old Port and its towers', 'One ticket for all three towers.', 0], ['Île de Ré', 'By bike, bridge from La Rochelle.', 0], ['Aquarium', 'Tickets online in summer.', 1], ['Arcaded streets', 'The historic centre on foot.', 0]],
  avignon: [['Palace of the Popes', 'Combined ticket with the bridge.', 1], ['Pont d’Avignon', 'The famous Saint-Bénézet bridge.', 0], ['Avignon Festival', 'In July, book very early.', 1], ['Rocher des Doms', 'Garden and view over the Rhône.', 0]],
  'aix en provence': [['Cours Mirabeau', 'Plane trees and fountains.', 0], ['Cézanne’s studio', 'Timed visit.', 1], ['Mont Sainte-Victoire', 'Hike early in the morning in summer.', 0], ['Provençal markets', 'Every morning, on Place Richelme.', 0]],
  cannes: [['La Croisette', 'A stroll past the grand hotels.', 0], ['Le Suquet', 'The old town and its view.', 0], ['Lérins Islands', 'Boat from the harbour, 15 minutes.', 0], ['Forville Market', 'In the morning, except Mondays.', 0]],
  'saint malo': [['Intra-Muros ramparts', 'The full loop at sunset.', 0], ['Fort National', 'Reachable at low tide.', 0], ['Bon-Secours sea pool', 'Filled by the sea.', 0], ['Dinard by boat', 'A 10-minute crossing.', 0]],
  chamonix: [['Aiguille du Midi', 'Cable car to book, set off early.', 1], ['Mer de Glace', 'Montenvers train.', 1], ['Lac Blanc', 'Day hike, in summer.', 0], ['Chamonix town centre', 'View of Mont Blanc.', 0]],
  ajaccio: [['Sanguinaires Islands', 'At sunset, from La Parata.', 0], ['Bonaparte House', 'Napoleon’s birthplace.', 0], ['Ajaccio market', 'Corsican produce in the morning.', 0], ['Beaches along the Sanguinaires road', 'Turquoise water.', 0]],
  bastia: [['Old Port', 'The prettiest harbour on the island.', 0], ['Citadel', 'Lanes and sea views.', 0], ['Cap Corse', 'Village road, a full day.', 0], ['Saint-Florent', 'Lotu beach by boat.', 0]],
  rouen: [['Notre-Dame Cathedral', 'Painted by Monet.', 0], ['Gros-Horloge clock', 'Climb up for the view.', 0], ['Place du Vieux-Marché', 'Where Joan of Arc was burned.', 0], ['Rue du Gros-Horloge', 'Half-timbered houses.', 0]],
  dijon: [['Owl Trail', 'Follow the arrows on the ground.', 0], ['Palace of the Dukes', 'Free Museum of Fine Arts.', 0], ['Dijon covered market', 'Mustard and gingerbread.', 0], ['Route des Grands Crus', 'Tasting to book.', 1]],
  colmar: [['Little Venice', 'A boat ride.', 0], ['Maison des Têtes', 'Sculpted façade.', 0], ['Unterlinden Museum', 'The Isenheim Altarpiece.', 0], ['Wine Route', 'Riquewihr and Eguisheim nearby.', 0]],
  arcachon: [['Dune du Pilat', 'Climb early or at sunset.', 0], ['Cap Ferret', 'Boat from the Thiers pier.', 0], ['Winter Town', '19th-century villas.', 0], ['Oyster tasting', 'In a harbour hut.', 0]],
  corse: [['Calanques de Piana', 'A drive at sunset.', 0], ['Bonifacio', 'Cliffs and boat trips to the caves.', 0], ['Palombaggia beach', 'Arrive early in summer.', 0], ['The GR20 or one stage of it', 'Book the mountain huts.', 1]],
  bretagne: [['Pink Granite Coast', 'The customs officers’ path in Ploumanac’h.', 0], ['Pointe du Raz', 'The Breton end of the world.', 0], ['Gulf of Morbihan', 'Islands by boat.', 0], ['Crêperie', 'Ham, cheese and egg galette with cider.', 0]],
  normandie: [['Mont-Saint-Michel', 'Arrive early or stay into the evening.', 0], ['Étretat', 'Cliffs and the hollow needle.', 0], ['D-Day beaches', 'Omaha Beach and the American cemetery.', 0], ['Honfleur', 'Old harbour and galleries.', 0]],
  provence: [['Lavender fields', 'Valensole Plateau, late June to mid-July.', 0], ['Gordes and Roussillon', 'Hilltop villages of the Luberon.', 0], ['Verdon Gorge', 'Kayak or pedalo.', 0], ['Provençal market', 'A morning in a village.', 0]],
  'cote d azur': [['Èze', 'Hilltop village and exotic garden.', 0], ['Saint-Paul-de-Vence', 'Artists’ village.', 0], ['Monaco', 'The Rock and the changing of the guard at 11:55.', 0], ['Villefranche-sur-Mer', 'Bay, beach and old town.', 0], ['Antibes and Juan-les-Pins', 'Old town and the Picasso museum.', 0]],
  alsace: [['Wine Route', 'Riquewihr, Eguisheim, Kaysersberg.', 0], ['Haut-Kœnigsbourg Castle', 'Tickets online.', 1], ['Christmas markets', 'Late November to late December.', 0], ['Colmar and Little Venice', 'A boat ride.', 0]],
  'pays basque': [['Saint-Jean-de-Luz', 'Harbour and family beach.', 0], ['Espelette', 'Dried peppers on the façades.', 0], ['La Rhune', 'Little train, book in summer.', 1], ['Bayonne', 'Chocolate and ham.', 0]],
  dordogne: [['Lascaux IV cave', 'Timed tickets.', 1], ['Sarlat', 'Saturday market.', 0], ['La Roque-Gageac', 'Traditional boat on the Dordogne.', 0], ['Beynac Castle', 'A view over the valley.', 0]],
  alpes: [['Lake Annecy', 'Around it by bike.', 0], ['Chamonix and Mont Blanc', 'Book the Aiguille du Midi.', 1], ['Lake Serre-Ponçon', 'Swimming in summer.', 0], ['Ski resorts', 'Cheaper ski passes online.', 1]],
  occitanie: [['Carcassonne’s walled city', 'In the evening, when the crowds leave.', 0], ['Pont du Gard', 'Swimming under the bridge in summer.', 0], ['Collioure', 'Painters’ village.', 0], ['Rocamadour', 'A town clinging to the cliff.', 0]],
  auvergne: [['Puy de Dôme', 'Scenic railway.', 0], ['Vulcania', 'Volcano park, tickets online.', 1], ['Le Puy-en-Velay', 'Rocks and the Saint-Michel chapel.', 0], ['Salers', 'Village and cheese.', 0]],
};
/** incontournables d'une ville : la ville si on la connaît, sinon ceux du pays qui la citent, sinon ceux du pays */
function cityInc(cc, city) { const k = String(city || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (CITY_INC[k]) return CITY_INC[k];
  const all = (typeof INC !== 'undefined' && INC[cc]) || [];
  if (k) { const w = all.filter(([n, d]) => (n + ' ' + d).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().includes(k)); if (w.length) return w; }
  return k && cc === 'FR' ? [] : all; }
/* v2.17 : incontournables d'une ville seulement (jamais ceux de tout le pays) */
const cityKey = c => String(c || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'-]/g, ' ').replace(/\s+/g, ' ').trim();
function cityIncOnly(cc, city) { const k = cityKey(city); if (!k) return [];
  if (CITY_INC[k]) return CITY_INC[k];
  const alt = typeof PLACE_IDX !== 'undefined' ? Object.keys(CITY_INC).find(x => x !== k && PLACE_IDX[x] && PLACE_IDX[k] && PLACE_IDX[x].some(a => PLACE_IDX[k].some(b => a.cc === b.cc && Math.abs(a.ll[0] - b.ll[0]) < .05 && Math.abs(a.ll[1] - b.ll[1]) < .05))) : null;
  if (alt) return CITY_INC[alt];
  const all = (typeof INC !== 'undefined' && INC[cc]) || [];
  return all.filter(([n, d]) => cityKey(n + ' ' + d).includes(k)); }
/** Pour un voyage : ce qu'il y a à faire dans ses villes, puis le reste du pays à part. */
function incForTrip(t) {
  const cities = [...String(t.ville || '').split(/\s*(?:,|;|\/|\+|&|\bet\b|→|->)\s*/i), ...(t.lieux || [])].map(x => String(x).trim()).filter(Boolean);
  const ccs = [t.pays, ...(t.pays2 || [])].filter(Boolean), here = [], seen = new Set();
  cities.forEach(c => { let L = []; for (const cc of ccs) { L = cityIncOnly(cc, c); if (L.length) break; } L.forEach(x => { if (!seen.has(x[0])) { seen.add(x[0]); here.push({ c, x }); } }); });
  const rest = ccs.flatMap(cc => ((typeof INC !== 'undefined' && INC[cc]) || []).filter(x => !seen.has(x[0])).map(x => ({ cc, x })));
  return { cities, here, rest }; }
