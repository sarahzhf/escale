#!/usr/bin/env bash
# Eskalys v2.19 : branche la clé Firebase (notifications des applis App Store et Google Play) sur le serveur.
# Usage, sur le serveur : bash ajouter-cle-firebase.sh ~/cle-firebase.json
# Le fichier JSON est encodé sur une ligne dans le .env de Supabase, puis supprimé.
set -euo pipefail
JSON="${1:-}"
[ -f "$JSON" ] || { echo "Donne le chemin du fichier JSON : bash $0 ~/cle-firebase.json"; exit 1; }
JSON=$(readlink -f "$JSON")
grep -q '"private_key"' "$JSON" && grep -q '"client_email"' "$JSON" || { echo "Ce fichier n'est pas une clé de compte de service Firebase."; exit 1; }
DOCKER="${SUPABASE_DOCKER:-}"
if [ -z "$DOCKER" ]; then for d in "$HOME/supabase/docker" "$HOME/supabase-project" "$HOME/supabase" /opt/supabase/docker /root/supabase/docker; do
  if [ -f "$d/docker-compose.yml" ] && [ -d "$d/volumes" ]; then DOCKER="$d"; break; fi; done; fi
[ -n "$DOCKER" ] || { echo "Je ne trouve pas le dossier Supabase. Relance avec : SUPABASE_DOCKER=/chemin/vers/docker bash $0 $JSON"; exit 1; }
ENVF="$DOCKER/.env"; cp "$ENVF" "$ENVF.avant-firebase"
V=$(base64 -w0 "$JSON")
grep -v '^FCM_SERVICE_ACCOUNT=' "$ENVF.avant-firebase" > "$ENVF"; echo "FCM_SERVICE_ACCOUNT=$V" >> "$ENVF"; chmod 600 "$ENVF"
grep -q FCM_SERVICE_ACCOUNT "$DOCKER/docker-compose.override.yml" 2>/dev/null || echo "Attention : lance d'abord installer-sur-le-serveur.sh (il branche FCM_SERVICE_ACCOUNT sur les fonctions)."
cd "$DOCKER" && docker compose up -d functions >/dev/null && docker compose restart functions >/dev/null
shred -u "$JSON" 2>/dev/null || rm -f "$JSON"
echo "Clé Firebase installée, fichier JSON supprimé du serveur. Test : docker compose exec functions printenv FCM_SERVICE_ACCOUNT | head -c 20"
