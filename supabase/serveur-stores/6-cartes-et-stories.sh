#!/usr/bin/env bash
# Eskalys v2.20 : dossier des cartes rangées, stories, notification « a réagi à ta story ».
# À lancer SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/6-cartes-et-stories.sh -o /tmp/v220.sh && sudo bash /tmp/v220.sh
set -euo pipefail
RAW=https://raw.githubusercontent.com/sarahzhf/escale/main
DOCKER=/home/sarah/supabase-project
cd "$DOCKER"
PW=$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"'"'")
SAUV=/home/sarah/sauvegardes/avant-v2.20-$(date +%Y%m%d-%H%M); mkdir -p "$SAUV"

echo "1. Sauvegarde de la base (au cas où)"
docker compose exec -T -e PGPASSWORD="$PW" db pg_dump -h localhost -U postgres -d postgres -Fc > "$SAUV/base.dump"
echo "   $SAUV/base.dump ($(du -h "$SAUV/base.dump" | cut -f1))"

run_sql() { echo "2. SQL : $1"
  curl -fsSL "$RAW/supabase/serveur-stores/$1" | docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f - >/dev/null
  echo "   ok"; }
run_sql 4-cartes-rangees.sql
run_sql 5-stories.sql

echo "3. Fonction push (notification « a réagi à ta story »)"
FN="$DOCKER/volumes/functions/push"
cp "$FN/index.ts" "$SAUV/push-index.ts"
curl -fsSL "$RAW/supabase/functions/push/push.ts" -o "$FN/index.ts"
docker compose restart functions >/dev/null
echo "   ok"

sleep 3
echo
echo "Vérification :"
docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -tA -c "
select '  cartes rangées : ' || (count(*) = 1)::text from information_schema.columns where table_name = 'postcards' and column_name = 'archived_at';
select '  tables des stories : ' || count(*)::text || ' sur 3' from information_schema.tables where table_schema = 'public' and table_name in ('stories','story_views','story_reactions');
select '  vidéos acceptées : ' || ('video/mp4' = any(allowed_mime_types))::text from storage.buckets where id = 'media';
select '  nettoyage des 24 h programmé : ' || count(*)::text from cron.job where jobname = 'eskalys-stories';"
grep -c story_reaction "$FN/index.ts" | sed 's/^/  notification story dans push : /'
echo "Sauvegarde : $SAUV"
