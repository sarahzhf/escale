#!/usr/bin/env bash
# Eskalys v2.21.1 : notifications plus rapides (index), totaux du profil (voyages et pays), annonce des nouvelles versions de l'appli.
# Peut être relancé sans risque.
# À lancer SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/14-v2-21-1.sh -o /tmp/v2211.sh && sudo bash /tmp/v2211.sh
set -euo pipefail
RAW=${RAW:-https://raw.githubusercontent.com/sarahzhf/escale/main}
DOCKER=/home/sarah/supabase-project
cd "$DOCKER"
PW=$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"'"'")
SAUV=/home/sarah/sauvegardes/avant-v2.21.1-$(date +%Y%m%d-%H%M); mkdir -p "$SAUV"

echo "1. Sauvegarde de la base (au cas où)"
docker compose exec -T -e PGPASSWORD="$PW" db pg_dump -h localhost -U postgres -d postgres -Fc > "$SAUV/base.dump"
echo "   $SAUV/base.dump ($(du -h "$SAUV/base.dump" | cut -f1))"

run_sql() { echo "2. SQL : $1"
  curl -fsSL "$RAW/supabase/serveur-stores/$1" | docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f - >/dev/null
  echo "   ok"; }
run_sql 12-notifications-rapides.sql
run_sql 13-totaux-profil.sql
run_sql 15-version-appli.sql

echo
echo "Vérification :"
docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -tA -c "
select '  index des notifications : ' || count(*)::text || ' sur 2' from pg_indexes where schemaname = 'public' and indexname in ('notifications_user_created_idx', 'notifications_user_unread_idx');
select '  totaux du profil : ' || (count(*) = 1)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'profile_totals';
select '  versions de l''appli : ' || string_agg(platform || ' ' || latest, ', ' order by platform) from public.app_version;"
echo "Sauvegarde : $SAUV"
