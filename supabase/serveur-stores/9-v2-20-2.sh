#!/usr/bin/env bash
# Eskalys v2.20.2 : vidéos courtes dans les publications, ménage des inscriptions jamais confirmées.
# À lancer SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/9-v2-20-2.sh -o /tmp/v2202.sh && sudo bash /tmp/v2202.sh
set -euo pipefail
RAW=${RAW:-https://raw.githubusercontent.com/sarahzhf/escale/main}
DOCKER=/home/sarah/supabase-project
cd "$DOCKER"
PW=$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"'"'")
SAUV=/home/sarah/sauvegardes/avant-v2.20.2-$(date +%Y%m%d-%H%M); mkdir -p "$SAUV"

echo "1. Sauvegarde de la base (au cas où)"
docker compose exec -T -e PGPASSWORD="$PW" db pg_dump -h localhost -U postgres -d postgres -Fc > "$SAUV/base.dump"
echo "   $SAUV/base.dump ($(du -h "$SAUV/base.dump" | cut -f1))"

run_sql() { echo "2. SQL : $1"
  curl -fsSL "$RAW/supabase/serveur-stores/$1" | docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -v ON_ERROR_STOP=1 -q -f - >/dev/null
  echo "   ok"; }
run_sql 7-comptes-non-confirmes.sql
run_sql 8-videos-posts.sql

echo
echo "Vérification :"
docker compose exec -T -e PGPASSWORD="$PW" db psql -h localhost -U postgres -d postgres -tA -c "
select '  vidéos dans les publications acceptées : ' || private.valid_media_path('11111111-1111-1111-1111-111111111111/post/abcdefgh12.mp4', '11111111-1111-1111-1111-111111111111')::text;
select '  taille maximale d''un fichier : ' || (file_size_limit / 1024 / 1024)::text || ' Mo' from storage.buckets where id = 'media';
select '  ménage des comptes non confirmés programmé : ' || count(*)::text from cron.job where jobname = 'eskalys-non-confirmes';
select '  comptes jamais confirmés de plus de 7 jours (supprimés cette nuit) : ' || count(*)::text from auth.users
 where email_confirmed_at is null and confirmed_at is null and last_sign_in_at is null and created_at < now() - interval '7 days';"
LIM=$(grep -E '^FILE_SIZE_LIMIT=' .env | cut -d= -f2- || true)
echo "  limite du service de stockage (.env FILE_SIZE_LIMIT) : ${LIM:-pas réglée, 50 Mo par défaut}"
echo "Sauvegarde : $SAUV"
