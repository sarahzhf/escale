#!/usr/bin/env bash
# Eskalys : tout passe par eskalys.com, plus rien par Netlify (10 déc. 2026).
# À lancer SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/3-finir-liens.sh -o /tmp/finir.sh && sudo bash /tmp/finir.sh
set -euo pipefail
RAW=https://raw.githubusercontent.com/sarahzhf/escale/main
WWW=/var/www/eskalys
DOCKER=/home/sarah/supabase-project
IOS='https://apps.apple.com/app/id6845644690'
SAUV=/home/sarah/sauvegardes/avant-fin-netlify-$(date +%Y%m%d-%H%M); mkdir -p "$SAUV/www"
cp -a "$WWW/.well-known" "$WWW/js" "$SAUV/www/"; [ -d "$WWW/en/js" ] && mkdir -p "$SAUV/www/en" && cp -a "$WWW/en/js" "$SAUV/www/en/"
cp "$DOCKER/.env" "$SAUV/"

# 1. Le fichier qui relie eskalys.com à l'appli iPhone : vrai Team ID
sed -i 's/"TEAM_ID\.com\.eskalys\.app"/"RQ568645RU.com.eskalys.app"/' "$WWW/.well-known/apple-app-site-association"
# 2. Lien App Store dans les pages « Télécharger » et « Ouvrir dans Eskalys » (Google Play : plus tard)
for f in "$WWW/js/app-ouvrir.js" "$WWW/js/app-redirect.js" "$WWW/en/js/app-redirect.js" "$WWW/en/js/app-ouvrir.js"; do
  [ -f "$f" ] && sed -i -E "s#var STORES = \{ ios: '[^']*'#var STORES = { ios: '$IOS'#" "$f"
done
# 3. Image d'aperçu des liens partagés
mkdir -p "$WWW/icons" && curl -fsSL "$RAW/icons/og.jpg" -o "$WWW/icons/og.jpg"
chmod -R a+rX "$WWW"

# 4. Modèles d'e-mails, adresse du site et Caddy (script prévu pour ça)
curl -fsSL "$RAW/supabase/serveur-stores/2-liens-vers-appli.sh" -o /tmp/2-liens.sh
env SUPABASE_DOCKER="$DOCKER" HOME=/home/sarah bash /tmp/2-liens.sh

# 5. Netlify retiré des adresses autorisées
cd "$DOCKER"
sed -i -E '/^(ADDITIONAL_REDIRECT_URLS|ALLOWED_ORIGINS)=/{s#https://eskalys\.netlify\.app[^,]*,?##g; s#,$##}' .env
docker compose up -d auth functions >/dev/null 2>&1 || docker compose up -d >/dev/null 2>&1
sleep 6
echo
echo "Fin :"
grep -c 'RQ568645RU' "$WWW/.well-known/apple-app-site-association" | sed 's/^/  Team ID dans le fichier iPhone : /'
grep -c 'id6845644690' "$WWW/js/app-ouvrir.js" | sed 's/^/  lien App Store : /'
curl -s -o /dev/null -w "  image d'aperçu : %{http_code}\n" https://eskalys.com/icons/og.jpg
grep -ci netlify .env docker-compose.override.yml | sed 's/^/  reste de Netlify (doit finir par :0) : /'
echo "Sauvegarde : $SAUV"
