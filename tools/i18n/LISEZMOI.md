# Version anglaise d'Eskalys

L'appli existe en deux exemplaires :
- `index.html` + `js/` : la version française, celle que tu modifies ;
- `en.html` + `js-en/` : la version anglaise, **générée automatiquement**, à ne jamais modifier à la main.

`js/i18n.js` (chargé en premier) ouvre la bonne page selon la langue choisie, sinon celle du téléphone.

## Après chaque modification du code français

```
cd tools/i18n
npm install          # une seule fois
node build-en.js ../..
```

Le script :
1. applique les petites retouches propres à l'anglais (`patches.js` : pluriels, mois, ordre des mots) ;
2. remplace chaque texte français par sa traduction (`en.json`, texte français -> texte anglais) ;
3. vérifie que chaque fichier généré est du JavaScript valide ;
4. écrit dans `missing.tsv` les textes qui ressemblent à du français et n'ont pas encore de traduction.

Pour un nouveau texte : ajoute la ligne `"texte français": "English text"` dans `en.json`, puis relance le script.
Si une retouche de `patches.js` ne trouve plus son code (tu as changé la ligne), le script l'affiche avec ✗ : mets à jour la ligne `find`.

Pense aussi à changer `VERSION` dans `sw.js` à chaque mise en ligne, comme d'habitude.
