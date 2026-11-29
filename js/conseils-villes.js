/* Eskalys : incontournables par ville ou région (France), pour « Près de chez moi » et le simulateur.
   [nom, une phrase, à réserver à l'avance (1) ou non (0)] */
const CITY_INC = {
  paris: [['Tour Eiffel', 'Monter au coucher du soleil, billets en ligne.', 1], ['Musée du Louvre', 'Créneau horaire obligatoire.', 1], ['Montmartre', 'Le Sacré-Cœur tôt le matin, avant la foule.', 0], ['Croisière sur la Seine', 'Plus belle à la tombée de la nuit.', 0]],
  lyon: [['Vieux Lyon et traboules', 'Passages secrets entre les immeubles.', 0], ['Fourvière', 'Basilique et vue sur toute la ville.', 0], ['Un bouchon lyonnais', 'Réserver le soir, surtout le week-end.', 1], ['Halles Paul Bocuse', 'Le samedi matin pour l’ambiance.', 0]],
  marseille: [['Vieux-Port et Panier', 'Ruelles colorées et savonneries.', 0], ['Calanques', 'Sentiers parfois fermés l’été, vérifier la veille.', 0], ['Notre-Dame-de-la-Garde', 'La Bonne Mère, vue à 360°.', 0], ['Mucem', 'La passerelle vers le fort Saint-Jean.', 0]],
  nice: [['Promenade des Anglais', 'À vélo ou à pied, au lever du soleil.', 0], ['Vieux-Nice et cours Saleya', 'Marché aux fleurs le matin, socca à goûter.', 0], ['Colline du Château', 'La plus belle vue sur la Baie des Anges.', 0], ['Èze et Villefranche', 'À 20 minutes en bus.', 0]],
  bordeaux: [['Miroir d’eau', 'Au crépuscule pour les reflets.', 0], ['Cité du Vin', 'Billet avec dégustation au sommet.', 1], ['Saint-Émilion', 'Visite de château à réserver.', 1], ['Quartier des Chartrons', 'Brocantes et cafés le dimanche.', 0]],
  toulouse: [['Place du Capitole', 'Le cœur de la Ville rose.', 0], ['Basilique Saint-Sernin', 'Le plus grand édifice roman d’Europe.', 0], ['Cité de l’espace', 'Une journée entière, billets en ligne.', 1], ['Bords de Garonne', 'Prairie des Filtres au coucher du soleil.', 0]],
  nantes: [['Les Machines de l’île', 'Le Grand Éléphant, horaires à vérifier.', 1], ['Château des ducs de Bretagne', 'Remparts gratuits.', 0], ['Le Voyage à Nantes', 'Suivre la ligne verte au sol.', 0], ['Passage Pommeraye', 'Galerie du XIXe siècle.', 0]],
  strasbourg: [['Petite France', 'Maisons à colombages au bord de l’eau.', 0], ['Cathédrale Notre-Dame', 'Horloge astronomique à 12 h 30.', 0], ['Balade en bateau', 'Réserver en été et en décembre.', 1], ['Marché de Noël', 'Fin novembre à fin décembre.', 0]],
  lille: [['Grand-Place et Vieille Bourse', 'Bouquinistes dans la cour.', 0], ['Vieux-Lille', 'Boutiques et estaminets.', 0], ['Palais des Beaux-Arts', 'Un des plus grands musées de France.', 0], ['Une gaufre chez Méert', 'La spécialité depuis 1761.', 0]],
  montpellier: [['Place de la Comédie', 'Le point de départ de tout.', 0], ['Écusson', 'Le centre historique en ruelles.', 0], ['Promenade du Peyrou', 'Aqueduc et coucher de soleil.', 0], ['Plages de Palavas', 'À 20 minutes en tram et bus.', 0]],
  rennes: [['Parlement de Bretagne', 'Visite guidée à réserver.', 1], ['Marché des Lices', 'Le samedi matin, un des plus grands de France.', 0], ['Rue Saint-Michel', 'Maisons à pans de bois.', 0], ['Parc du Thabor', 'Roseraie et jardin à la française.', 0]],
  annecy: [['Vieille ville et canaux', 'Le Palais de l’Isle en photo.', 0], ['Tour du lac à vélo', 'Location sur place, piste cyclable.', 0], ['Baignade au lac', 'Plages gratuites l’été.', 0], ['Col de la Forclaz', 'Vue et parapentes.', 0]],
  biarritz: [['Rocher de la Vierge', 'Passerelle face à l’océan.', 0], ['Grande Plage', 'Surf et coucher de soleil.', 0], ['Phare de Biarritz', 'Vue sur toute la côte.', 0], ['Halles de Biarritz', 'Tapas et produits basques.', 0]],
  'la rochelle': [['Vieux-Port et ses tours', 'Billet commun pour les trois tours.', 0], ['Île de Ré', 'À vélo, pont depuis La Rochelle.', 0], ['Aquarium', 'Billets en ligne en été.', 1], ['Rues à arcades', 'Le centre historique à pied.', 0]],
  avignon: [['Palais des Papes', 'Billet couplé avec le pont.', 1], ['Pont d’Avignon', 'Le célèbre pont Saint-Bénézet.', 0], ['Festival d’Avignon', 'En juillet, réserver très tôt.', 1], ['Rocher des Doms', 'Jardin et vue sur le Rhône.', 0]],
  'aix en provence': [['Cours Mirabeau', 'Platanes et fontaines.', 0], ['Atelier de Cézanne', 'Visite sur créneau.', 1], ['Montagne Sainte-Victoire', 'Randonnée tôt le matin l’été.', 0], ['Marchés provençaux', 'Tous les matins, place Richelme.', 0]],
  cannes: [['La Croisette', 'Balade le long des palaces.', 0], ['Le Suquet', 'La vieille ville et sa vue.', 0], ['Îles de Lérins', 'Bateau depuis le port, 15 minutes.', 0], ['Marché Forville', 'Le matin, sauf le lundi.', 0]],
  'saint malo': [['Remparts d’Intra-Muros', 'Le tour complet au coucher du soleil.', 0], ['Fort National', 'Accessible à marée basse.', 0], ['Piscine de Bon-Secours', 'Remplie par la mer.', 0], ['Dinard en bateau', '10 minutes de traversée.', 0]],
  chamonix: [['Aiguille du Midi', 'Téléphérique à réserver, partir tôt.', 1], ['Mer de Glace', 'Train du Montenvers.', 1], ['Lac Blanc', 'Randonnée de la journée, l’été.', 0], ['Centre de Chamonix', 'Vue sur le mont Blanc.', 0]],
  ajaccio: [['Îles Sanguinaires', 'Au coucher du soleil, depuis la Parata.', 0], ['Maison Bonaparte', 'Maison natale de Napoléon.', 0], ['Marché d’Ajaccio', 'Produits corses le matin.', 0], ['Plages de la route des Sanguinaires', 'Eau turquoise.', 0]],
  bastia: [['Vieux-Port', 'Le plus joli port de l’île.', 0], ['Citadelle', 'Ruelles et vue sur la mer.', 0], ['Cap Corse', 'Route des villages, une journée.', 0], ['Saint-Florent', 'Plage du Lotu en bateau.', 0]],
  rouen: [['Cathédrale Notre-Dame', 'Peinte par Monet.', 0], ['Gros-Horloge', 'Monter pour la vue.', 0], ['Place du Vieux-Marché', 'Là où Jeanne d’Arc a été brûlée.', 0], ['Rue du Gros-Horloge', 'Maisons à colombages.', 0]],
  dijon: [['Parcours de la Chouette', 'Suivre les flèches au sol.', 0], ['Palais des ducs', 'Musée des Beaux-Arts gratuit.', 0], ['Halles de Dijon', 'Moutarde et pain d’épices.', 0], ['Route des Grands Crus', 'Dégustation à réserver.', 1]],
  colmar: [['Petite Venise', 'Balade en barque.', 0], ['Maison des Têtes', 'Façade sculptée.', 0], ['Musée Unterlinden', 'Le retable d’Issenheim.', 0], ['Route des vins', 'Riquewihr et Eguisheim à côté.', 0]],
  arcachon: [['Dune du Pilat', 'Monter tôt ou au coucher du soleil.', 0], ['Cap Ferret', 'Bateau depuis la jetée Thiers.', 0], ['Ville d’Hiver', 'Villas du XIXe siècle.', 0], ['Dégustation d’huîtres', 'Dans une cabane de port.', 0]],
  corse: [['Calanques de Piana', 'Route au coucher du soleil.', 0], ['Bonifacio', 'Falaises et bateau vers les grottes.', 0], ['Plage de Palombaggia', 'Arriver tôt l’été.', 0], ['GR20 ou une étape', 'Refuges à réserver.', 1]],
  bretagne: [['Côte de Granit rose', 'Sentier des douaniers à Ploumanac’h.', 0], ['Pointe du Raz', 'Le bout du monde breton.', 0], ['Golfe du Morbihan', 'Îles en bateau.', 0], ['Crêperie', 'Galette complète et cidre.', 0]],
  normandie: [['Mont-Saint-Michel', 'Arriver tôt ou rester le soir.', 0], ['Étretat', 'Falaises et aiguille creuse.', 0], ['Plages du Débarquement', 'Omaha Beach et cimetière américain.', 0], ['Honfleur', 'Vieux bassin et galeries.', 0]],
  provence: [['Champs de lavande', 'Plateau de Valensole, fin juin à mi-juillet.', 0], ['Gordes et Roussillon', 'Villages perchés du Luberon.', 0], ['Gorges du Verdon', 'Kayak ou pédalo.', 0], ['Marché provençal', 'Un matin dans un village.', 0]],
  'cote d azur': [['Èze', 'Village perché et jardin exotique.', 0], ['Saint-Paul-de-Vence', 'Village d’artistes.', 0], ['Monaco', 'Le Rocher et la relève de la garde à 11 h 55.', 0], ['Villefranche-sur-Mer', 'Rade, plage et vieille ville.', 0], ['Antibes et Juan-les-Pins', 'Vieille ville et musée Picasso.', 0]],
  alsace: [['Route des vins', 'Riquewihr, Eguisheim, Kaysersberg.', 0], ['Château du Haut-Kœnigsbourg', 'Billets en ligne.', 1], ['Marchés de Noël', 'Fin novembre à fin décembre.', 0], ['Colmar et la Petite Venise', 'Balade en barque.', 0]],
  'pays basque': [['Saint-Jean-de-Luz', 'Port et plage familiale.', 0], ['Espelette', 'Piments séchés sur les façades.', 0], ['La Rhune', 'Petit train, réserver en été.', 1], ['Bayonne', 'Chocolat et jambon.', 0]],
  dordogne: [['Grotte de Lascaux IV', 'Billets horaires.', 1], ['Sarlat', 'Marché du samedi.', 0], ['La Roque-Gageac', 'Gabare sur la Dordogne.', 0], ['Château de Beynac', 'Vue sur la vallée.', 0]],
  alpes: [['Lac d’Annecy', 'Tour à vélo.', 0], ['Chamonix et le mont Blanc', 'Aiguille du Midi à réserver.', 1], ['Lac de Serre-Ponçon', 'Baignade l’été.', 0], ['Stations de ski', 'Forfaits moins chers en ligne.', 1]],
  occitanie: [['Cité de Carcassonne', 'Le soir, quand la foule part.', 0], ['Pont du Gard', 'Baignade sous le pont l’été.', 0], ['Collioure', 'Village de peintres.', 0], ['Rocamadour', 'Cité accrochée à la falaise.', 0]],
  auvergne: [['Puy de Dôme', 'Train panoramique.', 0], ['Vulcania', 'Parc des volcans, billets en ligne.', 1], ['Le Puy-en-Velay', 'Rochers et chapelle Saint-Michel.', 0], ['Salers', 'Village et fromage.', 0]],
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
