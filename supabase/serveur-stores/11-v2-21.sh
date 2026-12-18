#!/usr/bin/env bash
# Eskalys v2.21 : Messages (partages entre amis, sans écrire) et sa notification.
# À lancer SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/11-v2-21.sh -o /tmp/v221.sh && sudo bash /tmp/v221.sh
set -euo pipefail
RAW=${RAW:-https://raw.githubusercontent.com/sarahzhf/escale/main}
DOCKER=/home/sarah/supabase-project
cd "$DOCKER"
PW=$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"'"'")
SAUV=/home/sarah/sauvegardes/avant-v2.21-$(date +%Y%m%d-%H%M); mkdir -p "$SAUV"

echo "1. Sauvegarde de la base (au cas où)"
docker compose exec -T -e PGPASSWORD="$PW" db pg_dump -h localhost -U postgres -d postgres -Fc > "$SAUV/base.dump"
echo "   $SAUV/base.dump ($(du -h "$SAUV/base.dump" | cut -f1))"

run_sql() { echo "2. SQL : $1"
  curl -fsSL "$RAW/supabase/serveur-stores/$1" | docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f - >/dev/null
  echo "   ok"; }
run_sql 10-messages.sql

echo "3. Fonction push (notification « a partagé quelque chose avec toi »)"
FN="$DOCKER/volumes/functions/push"
cp "$FN/index.ts" "$SAUV/push-index.ts"
curl -fsSL "$RAW/supabase/functions/push/push.ts" -o "$FN/index.ts"
docker compose restart functions >/dev/null
echo "   ok"
sleep 3

echo
echo "Vérification :"
docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -tA -c "
select '  table des Messages : ' || (count(*) = 1)::text from information_schema.tables where table_schema = 'public' and table_name = 'shares';
select '  fonctions des Messages : ' || count(*)::text || ' sur 9' from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'share\\_%';
select '  accès protégé (RLS) : ' || relrowsecurity::text from pg_class where oid = 'public.shares'::regclass;
select '  notification share acceptée : ' || (pg_get_constraintdef(oid) like '%share%')::text from pg_constraint where conname = 'notifications_kind_check';"
grep -c '"share"' "$FN/index.ts" | sed 's/^/  notification Messages dans push : /'
echo "Sauvegarde : $SAUV"
