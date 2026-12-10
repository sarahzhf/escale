#!/usr/bin/env bash
# Eskalys v2.19.5 : branche la clé Apple (notifications de l'appli iPhone, envoyées directement par Apple) sur le serveur.
# Usage, sur le serveur : bash ajouter-cle-apple.sh ~/AuthKey_XXXXXXXXXX.p8
# L'identifiant de la clé est lu dans le nom du fichier. La clé est encodée sur une ligne dans le .env de Supabase,
# branchée sur les fonctions (docker-compose.override.yml, avec une copie de sauvegarde), puis le fichier .p8 est supprimé du serveur.
set -euo pipefail
P8="${1:-}"; TEAM="${APNS_TEAM_ID:-RQ568645RU}"; TOPIC="${APNS_TOPIC:-com.eskalys.app}"
[ -f "$P8" ] || { echo "Donne le chemin du fichier .p8 : bash $0 ~/AuthKey_XXXXXXXXXX.p8"; exit 1; }
P8=$(readlink -f "$P8")
grep -q "BEGIN PRIVATE KEY" "$P8" || { echo "Ce fichier n'est pas une clé .p8 d'Apple."; exit 1; }
KID="${APNS_KEY_ID:-$(basename "$P8" | sed -n 's/^AuthKey_\([A-Z0-9]\{10\}\)\.p8$/\1/p')}"
[ -n "$KID" ] || { echo "Identifiant de la clé introuvable dans le nom du fichier. Relance avec : APNS_KEY_ID=XXXXXXXXXX bash $0 $P8"; exit 1; }
DOCKER="${SUPABASE_DOCKER:-}"
if [ -z "$DOCKER" ]; then for d in "$HOME/supabase-project" "$HOME/supabase/docker" "$HOME/supabase" /opt/supabase/docker /root/supabase/docker; do
  if [ -f "$d/docker-compose.yml" ] && [ -d "$d/volumes" ] && [ -f "$d/.env" ]; then DOCKER="$d"; break; fi; done; fi
[ -n "$DOCKER" ] || { echo "Je ne trouve pas le dossier Supabase. Relance avec : SUPABASE_DOCKER=/chemin/vers/docker bash $0 $P8"; exit 1; }
STAMP=$(date +%Y%m%d-%H%M%S)

# 1. les secrets dans le .env (copie de sauvegarde avant)
ENVF="$DOCKER/.env"; cp "$ENVF" "$ENVF.avant-apple-$STAMP"
V=$(base64 -w0 "$P8")
grep -v -E '^APNS_(KEY|KEY_ID|TEAM_ID|TOPIC)=' "$ENVF.avant-apple-$STAMP" > "$ENVF"
printf 'APNS_KEY=%s\nAPNS_KEY_ID=%s\nAPNS_TEAM_ID=%s\nAPNS_TOPIC=%s\n' "$V" "$KID" "$TEAM" "$TOPIC" >> "$ENVF"; chmod 600 "$ENVF"

# 2. les fonctions reçoivent ces secrets : 4 lignes ajoutées juste après FCM_SERVICE_ACCOUNT, sans rien toucher d'autre
OV="$DOCKER/docker-compose.override.yml"
if grep -q 'APNS_KEY:' "$OV" 2>/dev/null; then echo "Les fonctions reçoivent déjà la clé Apple."
elif grep -q '^\( *\)FCM_SERVICE_ACCOUNT:' "$OV" 2>/dev/null; then
  cp "$OV" "$OV.avant-apple-$STAMP"
  IND=$(grep -m1 'FCM_SERVICE_ACCOUNT:' "$OV" | sed 's/FCM_SERVICE_ACCOUNT:.*//')
  awk -v ind="$IND" '{ print } /FCM_SERVICE_ACCOUNT:/ && !done { print ind "APNS_KEY: \"${APNS_KEY:-}\""; print ind "APNS_KEY_ID: \"${APNS_KEY_ID:-}\""; print ind "APNS_TEAM_ID: \"${APNS_TEAM_ID:-}\""; print ind "APNS_TOPIC: \"${APNS_TOPIC:-com.eskalys.app}\""; done = 1 }' "$OV.avant-apple-$STAMP" > "$OV"
  echo "Clé Apple branchée sur les fonctions (sauvegarde : $OV.avant-apple-$STAMP)."
else
  echo "Je ne trouve pas FCM_SERVICE_ACCOUNT dans $OV : ajoute à la main, sous functions > environment, les 4 lignes APNS_* de supabase/serveur/emails-override.yml."; exit 1
fi

# 3. redémarrage des fonctions, puis le fichier .p8 est effacé du serveur
cd "$DOCKER"
SUDO=""; docker ps >/dev/null 2>&1 || SUDO="sudo"
$SUDO docker compose config >/dev/null || { echo "Le fichier docker-compose n'est plus valide : remets la sauvegarde ($OV.avant-apple-$STAMP) et préviens Claude."; exit 1; }
$SUDO docker compose up -d functions >/dev/null && $SUDO docker compose restart functions >/dev/null
shred -u "$P8" 2>/dev/null || rm -f "$P8"
echo "Clé Apple installée (identifiant $KID, équipe $TEAM), fichier .p8 supprimé du serveur."
echo "Vérification : $SUDO docker compose exec functions printenv APNS_KEY_ID"
