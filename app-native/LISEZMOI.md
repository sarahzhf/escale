# Eskalys sur l'App Store et Google Play

L'appli des stores, c'est la même appli que le site, emballée avec Capacitor. Le dossier `app-native` contient les deux projets (iOS dans `ios/`, Android dans `android/`). Les fichiers de l'appli viennent du dossier parent, copiés dans `www/` par `npm run sync`.

Ce qui change dans l'appli des stores (fichier js/native.js) :
- les notifications sont de vraies notifications du téléphone (Firebase), même sur iPhone sans écran d'accueil ;
- les exports (PDF, Excel, mes données) ouvrent la feuille de partage du téléphone ;
- les liens vers d'autres sites s'ouvrent par-dessus l'appli ;
- la connexion Google ou Apple revient dans l'appli (lien com.eskalys.app://login) ;
- les liens d'invitation et les e-mails pointent vers eskalys.netlify.app.

Important : une modification de l'appli publiée sur le site n'arrive dans l'appli des stores qu'avec une nouvelle version envoyée aux stores (npm run sync, puis nouvelle version dans Xcode et Android Studio).

Durée totale la première fois : compte 2 à 3 soirées, plus 1 à 7 jours d'attente pour la vérification d'Apple et de Google.


## Étape 1. Préparer le Mac (une fois)

1. Installer Xcode depuis l'App Store du Mac (gros téléchargement), l'ouvrir une fois et accepter ce qu'il propose.
2. Installer Android Studio (developer.android.com/studio), l'ouvrir une fois et laisser l'assistant installer le SDK Android.
3. Installer Node.js version 24 ou plus (nodejs.org, bouton LTS).
4. Dans le Terminal, dans le dossier du dépôt Eskalys :

```
cd app-native
npm install
npm run sync
```


## Étape 2. Le compte Apple Developer (toi)

1. developer.apple.com/programs, s'inscrire avec ton identifiant Apple (99 $ par an). En tant que particulier, c'est le plus simple ; la validation peut prendre 1 à 2 jours.
2. Une fois validé, dans Certificates, Identifiers & Profiles :
   - Identifiers, bouton +, App IDs, App : description Eskalys, Bundle ID explicite `com.eskalys.app`. Cocher Push Notifications et Sign in with Apple. Enregistrer.
   - Keys, bouton + : nom « Eskalys notifications », cocher Apple Push Notifications service (APNs). Télécharger le fichier .p8 (une seule fois possible !) et noter le Key ID et ton Team ID (en haut à droite).


## Étape 3. Le projet Firebase (toi, gratuit)

1. console.firebase.google.com, Ajouter un projet « Eskalys ». Google Analytics : non.
2. Ajouter une appli Android : nom de package `com.eskalys.app`. Télécharger `google-services.json` et le mettre dans `app-native/android/app/`.
3. Ajouter une appli iOS : ID du bundle `com.eskalys.app`. Télécharger `GoogleService-Info.plist`.
4. Paramètres du projet, Cloud Messaging, configuration de l'appli Apple : « Importer » la clé APNs (.p8) avec son Key ID et ton Team ID.
5. Paramètres du projet, Comptes de service, « Générer une nouvelle clé privée ». Tu obtiens un fichier JSON : c'est la clé qui permet au serveur d'envoyer les notifications. Ne l'envoie à personne, ne le mets pas dans le dépôt.

Ces deux fichiers (google-services.json et GoogleService-Info.plist) ne sont pas secrets, mais ils restent hors du dépôt public par prudence.


## Étape 4. Le serveur (une fois, après « publie »)

Depuis le Mac, envoyer le dossier supabase à jour et la clé Firebase :

```
scp -r ~/Chemin/vers/escale/supabase sarah@api.eskalys.com:~/eskalys-supabase
scp ~/Downloads/NOM-DU-FICHIER-firebase.json sarah@api.eskalys.com:~/cle-firebase.json
ssh sarah@api.eskalys.com
```

Puis sur le serveur :

1. Coller `eskalys-supabase/serveur-stores/1-notifications-natives.sql` dans le SQL Editor du tableau de bord Supabase, Run.
2. Lancer :

```
bash ~/eskalys-supabase/serveur/installer-sur-le-serveur.sh
bash ~/eskalys-supabase/serveur-stores/ajouter-cle-firebase.sh ~/cle-firebase.json
```

Le premier met à jour les fonctions push et missions, autorise les pages de l'appli des stores pour l'assistant IA (capacitor://localhost et https://localhost) et ajoute le retour de connexion com.eskalys.app://login. Le second range la clé Firebase et supprime le fichier JSON du serveur.

3. MapTiler (cloud.maptiler.com, Account, Keys, ta clé) : ajouter `capacitor://localhost` et `https://localhost` aux origines autorisées, sinon la carte reste vide dans l'appli.


## Étape 5. iPhone (Xcode)

1. Dans le Terminal : `cd app-native` puis `npm run ios`. Xcode s'ouvre.
2. Glisser `GoogleService-Info.plist` dans le dossier App (à gauche, à côté d'Info.plist), cocher « Copy items if needed » et la cible App.
3. Glisser aussi les dossiers `ios/App/App/en.lproj` et `fr.lproj` de la même façon : ce sont les phrases d'autorisation (photos, appareil photo) en anglais et en français.
4. Cliquer sur App (tout en haut à gauche), onglet Signing & Capabilities :
   - Team : ton compte développeur ;
   - vérifier que Push Notifications et Background Modes (Remote notifications) sont là, sinon bouton + Capability.
5. Brancher ton iPhone, le choisir en haut, bouton Lecture. Tester : connexion, carnet, photo, notifications (Profil, Notifications, « Notifications sur ce téléphone »), export.
6. Pour envoyer : menu Product, Archive, puis Distribute App, App Store Connect.


## Étape 6. Android (Android Studio)

1. `cd app-native` puis `npm run android`. Android Studio s'ouvre (la première ouverture est longue).
2. Vérifier que `google-services.json` est bien dans `android/app/`.
3. Brancher un téléphone Android (mode développeur activé) ou utiliser l'émulateur, bouton Lecture, tester comme sur iPhone.
4. Pour envoyer : menu Build, Generate Signed App Bundle or APK, Android App Bundle. Créer une clé de signature (Create new) : garde ce fichier .jks et ses mots de passe précieusement et hors du dépôt, sans eux on ne peut plus jamais mettre l'appli à jour. Variante build « release ».
5. Le fichier .aab obtenu s'envoie dans la Play Console.


## Étape 6 bis. Les liens qui ouvrent l'appli (eskalys.com/app)

Les invitations et les e-mails (confirmation du compte, mot de passe oublié) passent par eskalys.com/app. Avec l'appli installée, le téléphone ouvre directement l'appli ; sinon, la page eskalys.com/app propose de la télécharger.

1. Apple : dans Identifiers, sur com.eskalys.app, cocher aussi Associated Domains. Dans Xcode, Signing & Capabilities, vérifier que Associated Domains affiche applinks:eskalys.com.
2. Site vitrine, fichier public/.well-known/apple-app-site-association : remplacer TEAM_ID par ton Team ID Apple (10 caractères, en haut à droite de developer.apple.com).
3. Site vitrine, fichier public/.well-known/assetlinks.json : remplacer EMPREINTE_SHA256_DE_LA_CLE_GOOGLE_PLAY par l'empreinte SHA-256 affichée dans la Play Console (Configuration, Intégrité de l'application, Signature de l'application). Pour les essais avec Android Studio, ajouter aussi l'empreinte de ta clé de signature.
4. Site vitrine, fichiers public/js/app-ouvrir.js, public/js/app-redirect.js et src/config.js : mettre les liens des deux stores.
5. Reconstruire et mettre en ligne le site vitrine.
6. Le jour de la sortie, sur le serveur : bash supabase/serveur-stores/2-liens-vers-appli.sh (modèles d'e-mails sur eskalys.com avec des liens vers l'appli, adresse du site, fichier iPhone servi en JSON). Pas avant : sans appli publiée, les liens mèneraient à la page « Télécharger ».


## Étape 7. Les fiches des stores

À préparer pour les deux :
- Nom : Eskalys. Sous-titre (Apple, 30 caractères) : par exemple « Carnet de voyage et budget ».
- Description courte et longue, en français et en anglais.
- Captures d'écran : iPhone 6,9 pouces (1320 x 2868) et téléphone Android. Je peux les fabriquer depuis l'appli.
- Icône 1024 x 1024 : `app-native/assets/icon-only.png`.
- Adresse de la politique de confidentialité et des conditions : celles du site.
- Catégorie : Voyages.
- Un compte de test pour les vérificateurs (e-mail et mot de passe d'un compte Eskalys avec un ou deux voyages déjà remplis).

App Store Connect (appstoreconnect.apple.com) :
- Mes apps, bouton +, Nouvelle app, bundle com.eskalys.app, langue principale Français.
- Confidentialité de l'app : données liées à l'utilisateur (e-mail, nom, photos, contenu), aucune donnée pour la publicité ni le suivi.
- Classification par âge : questionnaire. L'appli a du contenu créé par les utilisateurs et des échanges entre amis : il faut pouvoir signaler et bloquer (c'est déjà dans l'appli).
- Chiffrement : déjà déclaré « aucun chiffrement spécial » dans l'appli.

Play Console :
- Créer l'appli, remplir Contenu de l'appli (confidentialité, sécurité des données, classification, public cible : adultes et ados, pas d'enfants).
- Un compte personnel Google Play créé récemment doit d'abord faire un test fermé avec au moins 12 testeurs pendant 14 jours avant de pouvoir publier en production. Prévoir 12 adresses Gmail d'amis.


## Points d'attention

- Apple refuse les applis qui ne sont qu'un site emballé. Eskalys a de vraies fonctions du téléphone (notifications, partage, photos, fichiers), ça devrait passer ; si Apple fait une remarque, on la traite ensemble.
- Connexion Google et Apple : encore cachées (googleEnabled et appleEnabled à false). Si on active Google, Apple exige aussi « Se connecter avec Apple ».
- La suppression du compte est dans l'appli : obligatoire pour les deux stores.
- Plan PRO : sur l'App Store et Google Play, un abonnement vendu dans l'appli doit passer par leur paiement (15 % de commission la première année pour les petits développeurs). À prévoir avant d'allumer PRO dans l'appli des stores.
