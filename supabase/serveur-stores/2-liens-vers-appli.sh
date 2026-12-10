#!/usr/bin/env bash
# Eskalys : au lancement sur les stores, les liens des e-mails et des invitations ouvrent l'appli.
# À lancer SUR LE SERVEUR le jour où l'appli est publiée (pas avant : sans appli, ces liens mènent à la page « Télécharger »).
#   sudo env SUPABASE_DOCKER=/home/sarah/supabase-project HOME=/home/sarah bash 2-liens-vers-appli.sh
set -euo pipefail
DOCKER="${SUPABASE_DOCKER:-/home/sarah/supabase-project}"; cd "$DOCKER"
SAUV="$HOME/sauvegardes/avant-liens-appli-$(date +%Y%m%d-%H%M)"; mkdir -p "$SAUV"; cp .env docker-compose.override.yml "$SAUV/"
[ -f /etc/caddy/Caddyfile ] && cp /etc/caddy/Caddyfile "$SAUV/"
# 1. Modèles d'e-mails lus sur eskalys.com (plus sur Netlify), avec des liens qui ouvrent l'appli
sed -i -E 's#https://[^"]*/supabase/emails/#https://eskalys.com/emails/#' docker-compose.override.yml
# 2. Adresse du site et adresses de retour autorisées
sed -i -E 's#^SITE_URL=.*#SITE_URL=https://eskalys.com/app#' .env
grep -q 'eskalys.com/app' <(grep '^ADDITIONAL_REDIRECT_URLS=' .env) || sed -i -E 's#^(ADDITIONAL_REDIRECT_URLS=)(.*)#\1\2,https://eskalys.com/app/**#; s#=,#=#' .env
# 3. Caddy : le fichier qui relie eskalys.com à l'appli iPhone doit être servi comme du JSON
if [ -f /etc/caddy/Caddyfile ] && ! grep -q 'apple-app-site-association' /etc/caddy/Caddyfile; then
  python3 - <<'PY'
p = '/etc/caddy/Caddyfile'; s = open(p).read()
k = 'eskalys.com {\n'
i = s.find('\n' + k) + 1 if s.find('\n' + k) >= 0 else (0 if s.startswith(k) else -1)
if i < 0: raise SystemExit('bloc eskalys.com introuvable')
j = i + len(k)
s = s[:j] + '\t@liensappli path /.well-known/apple-app-site-association\n\theader @liensappli Content-Type application/json\n\n' + s[j:]
open(p, 'w').write(s)
PY
  caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile >/dev/null 2>&1 && systemctl reload caddy || { cp "$SAUV/Caddyfile" /etc/caddy/Caddyfile; echo "Caddy refusait la modification : remis comme avant."; }
fi
docker compose up -d auth >/dev/null 2>&1
sleep 8
echo "Vérifications :"
curl -s -o /dev/null -w "  modèle d'e-mail sur eskalys.com : %{http_code}\n" https://eskalys.com/emails/confirmation.html
curl -s -o /dev/null -w "  fichier iPhone (apple-app-site-association) : %{http_code} %{content_type}\n" https://eskalys.com/.well-known/apple-app-site-association
curl -s -o /dev/null -w "  fichier Android (assetlinks.json) : %{http_code}\n" https://eskalys.com/.well-known/assetlinks.json
grep -c 'eskalys.com/emails' docker-compose.override.yml | sed 's/^/  modèles branchés : /'
echo "Sauvegarde : $SAUV"
