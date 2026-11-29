// Retouches de code pour la version anglaise : grammaire (pluriels, prépositions, ordre des mots),
// mots isolés que l'extraction automatique ne peut pas distinguer d'un identifiant, formats de date et de nombre.
// { file, find, repl } : appliqué sur le code français avant traduction.
// { file: 'after:x.js', ... } : appliqué sur le code déjà traduit.
'use strict';
module.exports = [
  // ---- auth.js
  { file: 'auth.js', find: "auto: 'automatique', light: 'clair', dark: 'sombre'", repl: "auto: 'automatic', light: 'light', dark: 'dark'" },
  { file: 'after:auth.js', find: '<span>ou</span></div>', repl: '<span>or</span></div>', all: true },

  // ---- conseil-ui.js : mois, « en/au/aux Pays », listes « a, b et c »
  { file: 'conseil-ui.js', find: "const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];", repl: "const MOIS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];" },
  { file: 'conseil-ui.js', find: "`${MOIS[a - 1]} à ${MOIS[b - 1]}`", repl: "`${MOIS[a - 1]} to ${MOIS[b - 1]}`" },
  { file: 'conseil-ui.js', find: "L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1];\nconst enPays", repl: "L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];\nconst enPays" },
  { file: 'conseil-ui.js', find: "const enPays = cc => { const n = COUNTRIES[cc].n;", repl: "const enPays = cc => { const n = COUNTRIES[cc].n; return (['US', 'NL', 'AE', 'MV', 'PH', 'KM', 'SC', 'BS', 'GB', 'CZ', 'DO', 'CF', 'CD', 'CG', 'GM', 'MH', 'SB'].includes(cc) ? 'in the ' : 'in ') + n;" },
  { file: 'conseil-ui.js', find: "`Des villes ${enPays(home.cc).replace(/^(en|au|aux|à) /, m => ({ 'en ': 'en ', 'au ': 'du ', 'aux ': 'des ', 'à ': 'de ' })[m] || m)}, sans prendre l'avion depuis ${home.n}.`", repl: "`Cities ${enPays(home.cc)}, without flying from ${home.n}.`" },
  { file: 'conseil-ui.js', find: "return `environ ${String(h).replace('.', ',')} h de train ou de voiture`", repl: "return `about ${String(h)} h by train or car`" },
  { file: 'conseil-ui.js', find: "${String(h).replace('.', ',')} h de vol", repl: "${String(h)} h flight" },
  { file: 'conseil-ui.js', find: "? 'les Amériques' : CONT[cc] === 'Océanie' ? \"l'Océanie\" : CONT[cc] === 'Asie' ? \"l'Asie\" : CONT[cc] === 'Afrique' ? \"l'Afrique\" : \"l'Europe\"", repl: "? 'the Americas' : CONT[cc] === 'Océanie' ? 'Oceania' : CONT[cc] === 'Asie' ? 'Asia' : CONT[cc] === 'Afrique' ? 'Africa' : 'Europe'" },
  { file: 'conseils.js', find: "const STYLE_N = { culture: 'culture', gastronomie: 'gastronomie', plage: 'plage', ville: 'villes', nature: 'nature', iles: 'îles', desert: 'désert', aventure: 'aventure', roadtrip: 'roadtrip', fete: 'sorties' };", repl: "const STYLE_N = { culture: 'culture', gastronomie: 'food', plage: 'beach', ville: 'cities', nature: 'nature', iles: 'islands', desert: 'desert', aventure: 'adventure', roadtrip: 'road trip', fete: 'nightlife' };" },

  // ---- carnet-plus.js
  { file: 'carnet-plus.js', find: "L.slice(0, -1).join(', ') + ' et ' + L[L.length - 1];", repl: "L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1];" },
  { file: 'carnet-plus.js', find: "acts.replace(/^a /, 'as ')", repl: "acts" },

  // ---- comptes.js
  { file: 'comptes.js', find: "join(', ')) : 'toi'}", repl: "join(', ')) : 'you'}" },
  { file: 'comptes.js', find: 'today ? "jour" : d.toLocale', repl: 'today ? "today" : d.toLocale' },

  // ---- monde.js
  { file: 'monde.js', find: "<span>pays visité${W.n > 1 ? 's' : ''}</span>", repl: "<span>${W.n > 1 ? 'countries' : 'country'} visited</span>" },
  { file: 'monde.js', find: "tile(kmTxt(W.km), 'parcourus',", repl: "tile(kmTxt(W.km), 'travelled'," },

  // ---- plus.js : compte à rebours
  { file: 'plus.js', find: "const UNITS = [['j', 'jours', 'jour'], ['h', 'heures', 'heure'], ['m', 'minutes', 'minute'], ['s', 'secondes', 'seconde']];", repl: "const UNITS = [['j', 'days', 'day'], ['h', 'hours', 'hour'], ['m', 'minutes', 'minute'], ['s', 'seconds', 'second']];" },

  // ---- pratique.js
  { file: 'pratique.js', find: "' jours', days > 7", repl: "' days', days > 7" },

  // ---- passeport.js : mois abrégés
  { file: 'passeport.js', find: "'MARS', 'AVR.', 'MAI', 'JUIN',", repl: "'MAR.', 'AVR.', 'MAY', 'JUNE'," },

  // ---- social.js : « il y a 3 min » -> « 3 min ago »
  { file: 'social.js', find: 'if (m < 1) return "à l\'instant"; if (m < 60) return `il y a ${m} min`; const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`; const d = Math.round(h / 24); if (d < 7) return `il y a ${d} j`;', repl: "if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; const d = Math.round(h / 24); if (d < 7) return `${d} d ago`;" },
  { file: 'social.js', find: "${full} bocal${full > 1 ? 'x' : ''} rempli${full > 1 ? 's' : ''}", repl: "${full} full jar${full > 1 ? 's' : ''}" },

  // ---- stats.js
  { file: 'stats.js', find: "unit = by === 'countries' ? 'pays' : by === 'trips' ? 'voyages' : 'jours'", repl: "unit = by === 'countries' ? 'countries' : by === 'trips' ? 'trips' : 'days'" },
  { file: 'stats.js', find: "`tu es ${me1}e sur ${ranked.length}${tie ? ', à égalité' : ''}`", repl: "`you’re ${me1}${me1 % 10 === 2 && me1 !== 12 ? 'nd' : me1 % 10 === 3 && me1 !== 13 ? 'rd' : 'th'} of ${ranked.length}${tie ? ', tied' : ''}`" },
  { file: 'stats.js', find: "m.n + ' passage' + (m.n > 1 ? 's' : '')", repl: "m.n + ' visit' + (m.n > 1 ? 's' : '')" },
  { file: 'stats.js', find: "m.n + ' fois'", repl: "m.n + (m.n > 1 ? ' times' : ' time')" },
  { file: 'stats.js', find: "over + ' dépassé' + (over > 1 ? 's' : '')", repl: "over + ' over'" },
  { file: 'stats.js', find: "Intl.DisplayNames(['fr'], { type: 'region' })", repl: "Intl.DisplayNames(['en'], { type: 'region' })" },

  // ---- ui.js
  { file: 'ui.js', find: "const fmt = n => Math.round(n || 0).toLocaleString('fr-FR') + ' €';", repl: "const fmt = n => Math.round(n || 0).toLocaleString('en-GB') + ' €';" },
  { file: 'ui.js', find: "const short = t => place(t).split(' et ')[0];", repl: "const short = t => place(t).split(/ et | and /)[0];" },
  { file: 'ui.js', find: "unit: 'nuit', units: 'nuits'", repl: "unit: 'night', units: 'nights'" },
  { file: 'ui.js', find: "unit: 'jour', units: 'jours'", repl: "unit: 'day', units: 'days'" },
  { file: 'ui.js', find: "${t.lieux.length} lieu${t.lieux.length > 1 ? 'x' : ''} noté${t.lieux.length > 1 ? 's' : ''}", repl: "${t.lieux.length} place${t.lieux.length > 1 ? 's' : ''} noted" },
  // assistant simple : comprend aussi les questions en anglais (mots-clés anglais ramenés aux mots-clés français)
  { file: 'ui.js', find: "const n = String(q || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), has = (...w) => w.some(x => n.includes(x));",
    repl: "const n0 = String(q || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), EN_KW = [[/compar/, 'compar'], [/most expensive|priciest|expensive/, 'plus cher'], [/cheapest|least expensive/, 'moins cher'], [/which trip/, 'quel voyage'], [/\\bcan i\\b|enough|afford/, 'peux'], [/biggest|most|where does my money|where do i spend/, 'gros poste'], [/per day|a day|daily/, 'par jour'], [/average/, 'moyenne'], [/left|remaining|on track|over budget/, 'reste'], [/plan|how much for|estimate|budget for/, 'prevoir'], [/total|how much|spent|spend/, 'combien depense'], [/hotel|accommodation|lodging|stay|night|airbnb/, 'logement'], [/food|meal|restaurant|eat|dinner|lunch|breakfast|coffee/, 'repas'], [/transport|flight|plane|taxi|car\\b|train|bus|metro/, 'transport'], [/activit|museum|tour|visit|excursion|ticket/, 'activit'], [/shopping|souvenir|clothes|gift|bought|buy/, 'shopping']], n = n0 + ' ' + EN_KW.filter(([r]) => r.test(n0)).map(([, w]) => w).join(' '), has = (...w) => w.some(x => n.includes(x));" },
  { file: 'ui.js', find: "Demande-moi par exemple ce qu'il te reste, ta moyenne par jour, une catégorie comme les repas ou le transport, ou de comparer deux voyages.", repl: "Ask me for example what you have left, your average per day, a category like meals or transport, or to compare two trips." },

  // ---- itinéraire
  { file: 'itineraire.js', find: "${L.length} lieu${L.length > 1 ? 'x' : ''} visité${L.length > 1 ? 's' : ''}", repl: "${L.length} place${L.length > 1 ? 's' : ''} visited" },

  // ---- confirme.js : page de confirmation du compte en anglais si l'appli est en anglais
];

// remplacements globaux sur tout le code anglais généré (regex)
module.exports.GLOBAL = [
  // décimales françaises « 2,5 » -> « 2.5 »
  [/\.replace\('\.', ','\)/g, ''],
  // locales
  [/toLocaleString\('fr-FR'/g, "toLocaleString('en-GB'"], [/toLocaleDateString\('fr-FR'/g, "toLocaleDateString('en-GB'"], [/toLocaleTimeString\('fr-FR'/g, "toLocaleTimeString('en-GB'"],
  [/localeCompare\(([^,()]+(?:\([^()]*\))?[^,()]*), 'fr'\)/g, "localeCompare($1, 'en')"], [/localeCompare\(([^,]+),\s*"fr"\)/g, 'localeCompare($1, "en")'],
  [/Intl\.Segmenter\('fr'/g, "Intl.Segmenter('en'"],
  // adjectifs anglais invariables : « visited${n > 1 ? 's' : ''} » -> « visited »
  [/\b(visited|noted|saved|sent|chosen|simulated|completed|full|planned|spent|over|done)\$\{[^{}]*?\? 's' : ''\}/g, '$1'],
  // « wish${n > 1 ? 's' : ''} » -> « wishes »
  [/\bwish\$\{([^{}]*?)\? 's' : ''\}/g, "wish${$1? 'es' : ''}"],
  // liens vers les pages légales anglaises
  [/legal\/cgu\.html/g, 'legal/en/cgu.html'], [/legal\/confidentialite\.html/g, 'legal/en/confidentialite.html'], [/legal\/mentions-legales\.html/g, 'legal/en/mentions-legales.html'],
];

// mots isolés dans les gabarits `...${x} mot ${y}...` (texte affiché) : traduction mot à mot
module.exports.QUASI = {
  sur: 'of', jour: 'day', jours: 'days', facultatif: 'optional', en: 'in', au: 'to', pour: 'for', voyage: 'trip', et: 'and', pays: 'countries', soit: 'that’s', amis: 'friends', envie: 'wish', du: 'from', voyageurs: 'travellers', ami: 'friend', lieu: 'place', carnet: 'journal', relevé: 'completed', par: 'per', dépensés: 'spent', ou: 'or', doit: 'owes', simulé: 'simulated', depuis: 'from', rembourse: 'pays back', visité: 'visited', mois: 'months', billet: 'ticket', fichier: 'file', puis: 'then', merci: 'thanks', nuit: 'night', choisie: 'chosen', réaction: 'reaction', série: 'streak', "jusqu'au": 'until', dépensé: 'spent', prévu: 'planned', sous: 'under', fois: 'times', contre: 'versus', coûtent: 'cost', pèse: 'makes up', revient: 'comes back', autre: 'other', modification: 'change', enregistrée: 'saved', prévus: 'planned', point: 'item', noté: 'noted', carnets: 'journals', dépenses: 'expenses', envies: 'wishes', texte: 'text', dans: 'in', le: 'on', défi: 'challenge', dépense: 'expense', étoile: 'star', définitive: 'permanent', aux: 'in the',
};
module.exports.push(
  { file: 'auth.js', find: "value.trim().toUpperCase() !== 'SUPPRIMER')", repl: "value.trim().toUpperCase() !== 'DELETE')" },
);
// continents : les noms servent aussi de clés (monde.js, prix.js) ; traduits partout de la même façon
for (const f of ['monde.js', 'prix.js']) for (const [a, b] of [["'Amériques'", "'Americas'"], ["'Océanie'", "'Oceania'"], ["'Afrique'", "'Africa'"], ["'Asie'", "'Asia'"]]) module.exports.push({ file: f, find: a, repl: b, all: true });
// pluriel anglais : « 0 photos », pas « 0 photo »
module.exports.GLOBAL.push([/ > 1 \? (['"])s\1 : (['"])\2/g, " !== 1 ? 's' : ''"]);
module.exports.push(
  { file: 'ui.js', find: "<strong class=\"num\">${vis}</strong> pays visité${vis > 1 ? 's' : ''}", repl: "<strong class=\"num\">${vis}</strong> ${vis !== 1 ? 'countries' : 'country'} visited" },
  { file: 'ui.js', find: "fmt(t.budget - s) + ' restants'", repl: "fmt(t.budget - s) + ' left'" },
  { file: 'ui.js', find: "${f.futur ? 'de voyage' : 'restants'}", repl: "${f.futur ? 'de voyage' : 'left'}" },
  { file: 'ui.js', find: "`il reste ${money(left)}`", repl: "`${money(left)} left`" },
  { file: 'stats-pro.js', find: "`il reste ${left} jour${left > 1 ? 's' : ''}`", repl: "`${left} day${left !== 1 ? 's' : ''} left`" },
);
module.exports.GLOBAL.push([/\} %/g, '}%'], [/(['"`]) % /g, '$1% ']);
