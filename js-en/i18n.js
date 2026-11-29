/* Eskalys : langue de l'appli (français ou anglais).
 * L'appli existe en deux exemplaires : index.html + js/ (français) et en.html + js-en/ (anglais, généré par
 * tools/i18n/build-en.js). Ce fichier, chargé en premier sur les deux pages, ouvre la bonne page selon la langue
 * choisie, et en anglais traduit au vol les messages d'erreur renvoyés par le serveur. */
'use strict';
(() => {
  const KEY = 'eskalys:lang';
  const PAGE = document.documentElement.lang === 'en' ? 'en' : 'fr';
  const saved = () => { try { const v = localStorage.getItem(KEY); return v === 'en' || v === 'fr' ? v : null; } catch (_) { return null; } };
  // sans choix enregistré : anglais seulement si le téléphone est réglé en anglais
  const guess = () => /^en\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'en' : 'fr';
  const pageFor = l => (l === 'en' ? 'en.html' : './') + location.search + location.hash;
  const want = saved() || guess();
  if (want !== PAGE) { document.documentElement.style.visibility = 'hidden'; location.replace(pageFor(want)); }

  window.LANG = PAGE;
  /** Change la langue : la retient sur ce téléphone, puis ouvre l'appli dans cette langue. */
  window.setLang = (l, stay) => {
    if (l !== 'en' && l !== 'fr') return;
    try { localStorage.setItem(KEY, l); } catch (_) { }
    if (l !== PAGE && !stay) location.replace(pageFor(l));
  };
  /** Après la connexion : la langue du compte l'emporte (même compte sur un autre téléphone). */
  window.syncLang = settings => { const l = settings && settings.lang; if ((l === 'en' || l === 'fr') && l !== PAGE) { setLang(l); return true; } if (l) try { localStorage.setItem(KEY, l); } catch (_) { } return false; };

  /* missions surprises : le texte vient du serveur en français, on l'affiche en anglais d'après sa clé */
  const MISSION_EN = {
    ami: 'Group photo with your travel companions, mid-jump.', banc: 'Sit on a bench for 5 minutes and photograph what you see.', boisson: 'Try a local drink you’ve never had.', cafe: 'Have a coffee on a terrace and photograph your cup with the street behind it.', carte: 'Write a postcard (even to yourself) and photograph it.', chien: 'Photograph a local dog or cat.', ciel: 'Look up: photograph the sky between two buildings or two trees.', coucher: 'Catch the sunset, wherever you are.', couleur: 'Find something the colour of your T-shirt.', dessert: 'Try a typical dessert and photograph the first bite.', detail: 'Photograph a detail nobody notices.', eau: 'Find some water: a fountain, the sea, a lake, a river.', enseigne: 'Find the funniest or prettiest shop sign in {ville}.', escalier: 'Find the most beautiful staircase in {ville}.', fenetre: 'Photograph a window that tells a story.', fleur: 'Find the most beautiful flower of the day.', glace: 'An ice cream or sorbet in a flavour you’ve never tried.', heure: 'Photograph a clock or a sundial.', livre: 'Find a bookshop or a newsstand and photograph a title in the local language.', local: 'Order a dish you can’t pronounce, and photograph it.', lumiere: 'Photograph the most beautiful light of the day.', marche: 'Go to the market and photograph the strangest fruit.', mot: 'Learn a word in the local language and photograph the place where you learned it.', motif: 'Find a typical pattern: tiles, fabric, mosaic.', musique: 'Find someone playing music in the street.', ombre: 'Photograph your shadow on cobblestones, sand or a wall.', pain: 'Buy some local bread or pastry and photograph it.', panneau: 'Photograph a sign you don’t understand.', pieds: 'Photograph your feet on the most unusual ground of the day.', porte: 'Find the most beautiful door in {ville}.', reflet: 'Photograph a reflection: a shop window, a puddle, sunglasses, a river.', rue: 'Pick a random street, walk for 5 minutes and photograph what you find.', selfie: 'A selfie with the most famous monument, but from behind.', sourire: 'Make a stranger smile (a thank you in their language is enough) and photograph the place.', souvenir: 'Find a souvenir for under €3 and photograph it.', street: 'Find a piece of street art.', transport: 'Take a local transport you’ve never taken here.', velo: 'Photograph the coolest bike or scooter.', vert: 'Find a hidden green spot in the middle of the city.', vue: 'Climb as high as you can and photograph the view.',
  };
  const MISSION_FR = { enseigne: "Trouve l'enseigne la plus drôle ou la plus jolie de {ville}.", escalier: 'Trouve le plus bel escalier de {ville}.', porte: 'Trouve la plus belle porte de {ville}.' };
  window.missionText = m => {
    if (!m) return '';
    if (PAGE !== 'en' || !MISSION_EN[m.k]) return m.txt || '';
    let en = MISSION_EN[m.k];
    if (en.includes('{ville}')) {
      const fr = MISSION_FR[m.k], i = fr.indexOf('{ville}');
      const head = fr.slice(0, i), tail = fr.slice(i + 7), t = String(m.txt || '');
      let city = t.startsWith(head) && t.endsWith(tail) ? t.slice(head.length, t.length - tail.length) : '';
      if (!city || city === 'ta ville') city = 'your city';
      en = en.replace('{ville}', city);
    }
    return en;
  };

  if (PAGE !== 'en') return;
  /* messages d'erreur du serveur (base de données, fonctions) : traduits avant d'arriver à l'appli */
  const ERR = {
    '10 amis au maximum par carnet': '10 friends maximum per journal', '10 appareils au maximum': '10 devices maximum', '20 amis maximum': '20 friends maximum', '200 pages au maximum': '200 pages maximum', '8 amis au maximum par défi de groupe': '8 friends maximum per group challenge', "Accepte d'abord les conditions d'utilisation": 'Accept the terms of use first', 'Action impossible': 'Action not possible', "Ajoute d'abord cet ami aux amis du voyage, dans Entre amis": 'First add this friend to the trip’s friends, in Between friends', "C'est déjà ton carnet": 'It’s already your journal', 'Catégorie inconnue': 'Unknown category', "Ce carnet n'est pas le tien": 'This journal isn’t yours', 'Ce défi est terminé': 'This challenge is over', 'Cet ami fait déjà partie du défi': 'This friend is already in the challenge', 'Cet identifiant est déjà pris': 'This username is already taken', 'Cette capsule est déjà scellée': 'This capsule is already sealed', 'Commentaire introuvable': 'Comment not found', 'Demande introuvable': 'Request not found', 'Défi introuvable': 'Challenge not found', 'Délai invalide': 'Invalid deadline', 'Groupe de défi invalide': 'Invalid challenge group', 'Identifiant : 3 à 24 caractères, lettres, chiffres, point ou tiret bas': 'Username: 3 to 24 characters, letters, numbers, dot or underscore', 'Il faut avoir au moins 15 ans pour utiliser Eskalys': 'You must be at least 15 to use Eskalys', 'Le mot est vide': 'The note is empty', 'Le vote est réservé aux membres du défi': 'Only challenge members can vote', 'Le vote est terminé': 'Voting is over', 'Le voyage est complet': 'The trip is full', 'Lien invalide': 'Invalid link', 'Membre introuvable': 'Member not found', 'Mission introuvable': 'Mission not found', 'Mission introuvable ou déjà relevée': 'Mission not found or already completed', 'Mission terminée': 'Mission over', 'Montant invalide': 'Invalid amount', 'Page introuvable': 'Page not found', 'Page trop lourde': 'Page too large', 'Partage invalide': 'Invalid split', 'Participant inconnu': 'Unknown participant', 'Pas de vote pour soi': 'You can’t vote for yourself', 'Photo introuvable': 'Photo not found', 'Photo invalide': 'Invalid photo', 'Photo non visible': 'Photo not visible', 'Prénom invalide': 'Invalid first name', 'Publication du défi introuvable': 'Challenge post not found', 'Publication introuvable': 'Post not found', 'Seulement tes amis': 'Only your friends', "Trop d'actions en peu de temps, réessaie plus tard": 'Too many actions in a short time, try again later', "Trop d'avis envoyés aujourd'hui": 'Too much feedback sent today', 'Trop de dépenses': 'Too many expenses', "Tu as déjà envoyé 5 demandes aujourd'hui, réessaie demain": 'You’ve already sent 5 requests today, try again tomorrow', 'Tu ne fais plus partie de ce carnet': 'You’re no longer part of this journal', 'Tu ne peux pas voter pour ta propre photo': 'You can’t vote for your own photo', 'Tu peux inviter seulement tes amis': 'You can only invite your friends', 'Vote impossible': 'Vote not possible', 'Voyage introuvable': 'Trip not found', 'chemin de photo invalide': 'invalid photo path', 'demande invalide': 'invalid request', 'défi introuvable': 'challenge not found', 'impossible': 'not possible', 'mise en page invalide': 'invalid layout', 'non connecté': 'not logged in', 'photo invalide': 'invalid photo', 'stickers invalides': 'invalid stickers', 'version invalide': 'invalid version', 'voyage introuvable': 'trip not found',
    'Méthode non permise': 'Method not allowed', 'Méthode non autorisée': 'Method not allowed', 'Connexion requise': 'Login required', 'Pays invalide': 'Invalid country', 'Recherche indisponible': 'Search unavailable', 'Réponse illisible': 'Unreadable answer', 'Requête invalide': 'Invalid request', 'Origine non autorisée': 'Origin not allowed', 'Session invalide ou expirée': 'Invalid or expired session', 'Confirmation manquante': 'Confirmation missing', 'Requête trop grande': 'Request too large', 'Suppression des photos impossible, réessaie': 'Couldn’t delete the photos, try again', 'Suppression du compte impossible, réessaie': 'Couldn’t delete the account, try again', 'Assistant momentanément indisponible': 'Assistant temporarily unavailable', "L'assistant IA n'est pas encore configuré.": 'The AI assistant isn’t set up yet.', 'Connecte-toi pour utiliser l’assistant.': 'Log in to use the assistant.', 'Pose ta question.': 'Ask your question.', "Active l'assistant IA dans les réglages pour l'utiliser.": 'Turn on the AI assistant in the settings to use it.',
  };
  const tr = s => {
    if (typeof s !== 'string') return s;
    if (ERR[s]) return ERR[s];
    let m = /^Tu as posé (\d+) questions aujourd'hui, reviens demain\.$/.exec(s); if (m) return `You’ve asked ${m[1]} questions today, come back tomorrow.`;
    return s;
  };
  const deep = o => { if (!o || typeof o !== 'object') return o; for (const k of ['message', 'error', 'msg', 'error_description', 'details', 'hint']) if (typeof o[k] === 'string') o[k] = tr(o[k]); return o; };
  const f0 = window.fetch.bind(window);
  window.fetch = async (...a) => {
    const r = await f0(...a);
    if (r.ok) return r;
    try {
      if (!/json/.test(r.headers.get('content-type') || '')) return r;
      const body = deep(await r.clone().json());
      return new Response(JSON.stringify(body), { status: r.status, statusText: r.statusText, headers: r.headers });
    } catch (_) { return r; }
  };
})();
