# Mettre à jour le Supabase du serveur IONOS (api.eskalys.com)

Le message « Could not find the 'lang' column of 'account_settings' » vient de là : la version de test (dossier eskalys-test-serveur) parle au Supabase du serveur, et ce Supabase n'avait pas encore reçu les mises à jour de la base. Le Supabase en ligne, lui, est déjà à jour.

## 1. La base (5 minutes)
1. Ouvre https://api.eskalys.com et connecte-toi (identifiant sarah).
2. Va dans SQL Editor, nouvelle requête.
3. Colle tout le fichier `1-a-coller-dans-le-sql-editor.sql`, puis Run.
4. Le tableau du bas doit afficher « ok » partout. Si une ligne dit « pg_cron à activer » : Database > Extensions, active pg_cron, puis relance le fichier.

## 2. Les fonctions et les e-mails (10 minutes)
Depuis ton Mac, dans le Terminal :
```
scp -r ~/Chemin/vers/escale/supabase sarah@api.eskalys.com:~/eskalys-supabase
ssh sarah@api.eskalys.com
bash ~/eskalys-supabase/serveur/installer-sur-le-serveur.sh
```
Le script copie les 5 fonctions (assistant, push, missions, prix, infos-pays), branche les e-mails bilingues et redémarre ce qu'il faut. Les e-mails sont lus sur le site publié : il faut donc que le site soit en ligne avec la v2.17 (dossier supabase/emails).

## 3. Vérifier le stockage
Colle `2-verification-stockage.sql` dans le SQL Editor. Compare avec les chiffres notés en haut du fichier. Ouvre ensuite un carnet avec des photos dans la version de test : si les vignettes restent grises, les fichiers des photos n'ont pas été copiés (seulement leur fiche), il faut relancer la copie des photos.

## 4. Les secrets à vérifier (fichier .env sur le serveur)
- ANTHROPIC_API_KEY : assistant, prix, infos pays.
- PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY : notifications. VAPID_PUBLIC_KEY doit être exactement la clé `vapidPublicKey` de js/config.js (87 caractères). Sur le Supabase en ligne, cette clé est mal renseignée : les notifications ne partent pas (erreur « Vapid public key should be 65 bytes long »).
