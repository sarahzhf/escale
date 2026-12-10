#!/usr/bin/env bash
# Eskalys : met à jour les fonctions et les modèles d'e-mails de ton Supabase sur le serveur IONOS.
# À lancer SUR LE SERVEUR, depuis le dossier où tu as copié le dossier « supabase » d'Eskalys :
#   bash supabase/serveur/installer-sur-le-serveur.sh
# Il ne touche pas à la base de données (ça, c'est le fichier SQL à coller dans le SQL Editor).
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"        # le dossier supabase d'Eskalys
SITE="${SITE:-https://eskalys.netlify.app}"     # adresse du site où sont publiés les modèles d'e-mails

# 1. Trouver l'installation Supabase (le dossier docker avec docker-compose.yml)
DOCKER="${SUPABASE_DOCKER:-}"
if [ -z "$DOCKER" ]; then
  for d in "$HOME/supabase/docker" "$HOME/supabase-project" "$HOME/supabase" /opt/supabase/docker /root/supabase/docker; do
    if [ -f "$d/docker-compose.yml" ] && [ -d "$d/volumes" ]; then DOCKER="$d"; break; fi
  done
fi
if [ -z "$DOCKER" ]; then echo "Je ne trouve pas ton dossier Supabase. Relance avec : SUPABASE_DOCKER=/chemin/vers/docker bash $0"; exit 1; fi
echo "Supabase trouvé dans : $DOCKER"

# 2. Les fonctions Edge : chaque fonction va dans volumes/functions/<nom>/index.ts
FN="$DOCKER/volumes/functions"; mkdir -p "$FN"
copy() { mkdir -p "$FN/$1"; if [ -f "$FN/$1/index.ts" ]; then cp "$FN/$1/index.ts" "$FN/$1/index.ts.avant-v2.17"; fi; cp "$2" "$FN/$1/index.ts"; echo "  fonction $1 mise à jour"; }
copy assistant  "$SRC/functions/assistant/index.ts"
copy push       "$SRC/functions/push/push.ts"
copy missions   "$SRC/functions/missions/missions.ts"
copy prix       "$SRC/functions/prix/index.ts"
copy infos-pays "$SRC/functions/infos-pays/index.ts"
# v2.19 : envoi vers les applis des stores, utilisé par push et missions (v2.19.5 : iPhone directement par Apple, apns.ts)
for f in fcm.ts apns.ts; do cp "$SRC/functions/push/$f" "$FN/push/$f"; cp "$SRC/functions/push/$f" "$FN/missions/$f"; done; echo "  envoi vers les applis (Apple pour iPhone, Firebase pour Android) ajouté à push et missions"

# 3. Les e-mails bilingues (confirmation, mot de passe oublié, changement d'adresse, lien de connexion)
OV="$DOCKER/docker-compose.override.yml"
if [ -f "$OV" ] && ! grep -q "GOTRUE_MAILER_TEMPLATES_CONFIRMATION" "$OV"; then
  echo "Un fichier docker-compose.override.yml existe déjà : ajoute-y à la main le bloc qui est dans supabase/serveur/emails-override.yml"
else
  sed "s#__SITE__#$SITE#g" "$SRC/serveur/emails-override.yml" > "$OV"
  echo "  modèles d'e-mails branchés sur $SITE/supabase/emails/"
fi

# 3 bis (v2.19). Applis des stores : l'assistant accepte leurs pages, et la connexion Google ou Apple peut revenir dans l'appli
ajoute() { # ajoute() FICHIER NOM VALEUR : ajoute VALEUR à la liste NOM (séparée par des virgules) si elle n'y est pas
  grep -q "$3" "$1" && return 0
  if grep -qE "^[[:space:]]*$2=" "$1"; then sed -i.avant-v2.19 -E "s#^([[:space:]]*$2=\"?)([^\"]*)(\"?)[[:space:]]*\$#\1\2,$3\3#; s#=,#=#" "$1"; echo "  $2 : $3 ajouté"; return 0; fi
  return 1
}
ENVF="$DOCKER/.env"
if [ -f "$ENVF" ]; then
  for o in capacitor://localhost https://localhost; do
    ajoute "$ENVF" ALLOWED_ORIGINS "$o" || { grep -q "ALLOWED_ORIGINS" "$DOCKER/docker-compose.yml" && echo "  ALLOWED_ORIGINS est dans docker-compose.yml : ajoutes-y $o à la main" || echo "  ALLOWED_ORIGINS introuvable : ajoute la ligne ALLOWED_ORIGINS=https://eskalys.netlify.app,capacitor://localhost,https://localhost dans .env"; }
  done
  ajoute "$ENVF" ADDITIONAL_REDIRECT_URLS "com.eskalys.app://login" || echo "ADDITIONAL_REDIRECT_URLS=com.eskalys.app://login" >> "$ENVF"
fi

# 4. Redémarrer les services concernés
cd "$DOCKER"
docker compose up -d auth functions kong
docker compose restart functions
echo
echo "Terminé. Vérifie : docker compose ps (auth et functions doivent être « Up »)."
echo "Les fonctions ont besoin de leurs secrets dans le fichier .env : ANTHROPIC_API_KEY, PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY."
