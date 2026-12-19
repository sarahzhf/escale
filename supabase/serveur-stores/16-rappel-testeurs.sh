#!/usr/bin/env bash
# Eskalys : e-mail de rappel automatique pour les testeurs Android, pendant le test fermé.
# Installation, SUR LE SERVEUR :
#   curl -fsSL https://raw.githubusercontent.com/sarahzhf/escale/main/supabase/serveur-stores/16-rappel-testeurs.sh -o /tmp/rappel.sh && sudo bash /tmp/rappel.sh
#
# Ce que ça installe dans /home/sarah/rappel-testeurs :
#   testeurs.txt  : une adresse e-mail par ligne (celle du compte Eskalys de chaque testeur), à remplir
#   message.txt   : le texte de l'e-mail, modifiable
#   reglages.sh   : jours sans activité avant un rappel, écart minimum entre deux rappels, date de fin
#   rappel.sh     : le programme, lancé chaque jour à 18 h par cron
#   envoyes.log   : la liste des rappels envoyés
# Règles : un testeur reçoit un rappel seulement s'il n'a pas ouvert l'appli depuis JOURS_SANS jours
# (ou s'il n'a pas encore de compte), au plus une fois tous les ECART jours, et plus rien après DATE_FIN.
# Pour tester sans rien envoyer : bash /home/sarah/rappel-testeurs/rappel.sh --essai
set -euo pipefail
DIR=/home/sarah/rappel-testeurs
mkdir -p "$DIR"

[ -f "$DIR/testeurs.txt" ] || cat > "$DIR/testeurs.txt" <<'EOF'
# Une adresse par ligne : celle avec laquelle le testeur a créé son compte Eskalys.
# Les lignes qui commencent par # sont ignorées.
EOF

[ -f "$DIR/reglages.sh" ] || cat > "$DIR/reglages.sh" <<EOF
JOURS_SANS=2        # rappel si l'appli n'a pas été ouverte depuis 2 jours
ECART=3             # au plus un rappel tous les 3 jours par personne
DATE_FIN=$(date -d '+16 days' +%Y-%m-%d)   # plus aucun rappel après cette date (fin du test fermé)
OBJET="Un petit tour sur Eskalys ? ✈️"
EOF

[ -f "$DIR/message.txt" ] || cat > "$DIR/message.txt" <<'EOF'
Coucou !

Merci encore de tester Eskalys sur Android, ça m'aide énormément.

Pour que Google accepte de sortir l'appli, il faut que les testeurs l'ouvrent de temps en temps pendant le test. Ça fait quelques jours que tu n'es pas passé·e : prends juste une minute pour l'ouvrir, ajouter une photo, une dépense ou une page à ton carnet.

Si quelque chose ne marche pas ou te paraît bizarre, écris-moi à contact@eskalys.com, chaque retour compte.

Merci, et bons voyages !
Sarah, pour Eskalys
EOF

cat > "$DIR/rappel.sh" <<'PROG'
#!/usr/bin/env bash
set -uo pipefail
DIR=/home/sarah/rappel-testeurs; ENV=/home/sarah/supabase-project/.env
. "$DIR/reglages.sh"
ESSAI=0; [ "${1:-}" = "--essai" ] && ESSAI=1
AUJ=$(date +%Y-%m-%d)
if [[ "$AUJ" > "$DATE_FIN" ]]; then echo "Test terminé ($DATE_FIN) : aucun rappel."; exit 0; fi
val() { grep -E "^$1=" "$ENV" | head -1 | cut -d= -f2- | sed 's/^["'"'"']//; s/["'"'"']$//'; }
HOST=$(val SMTP_HOST); PORT=$(val SMTP_PORT); USER=$(val SMTP_USER); PASS=$(val SMTP_PASS); FROM=$(val SMTP_ADMIN_EMAIL)
LOG="$DIR/envoyes.log"; touch "$LOG"
# dernière activité de chaque compte (session rafraîchie ou dernière connexion), en jours
ACT=$(docker exec supabase-db psql -U postgres -tA -F '|' -c "
  select lower(u.email), coalesce(extract(day from now() - greatest(max(coalesce(s.refreshed_at, s.updated_at)), u.last_sign_in_at))::int, 999)
  from auth.users u left join auth.sessions s on s.user_id = u.id group by u.email, u.last_sign_in_at;")
n=0
while IFS= read -r ligne; do
  mail=$(echo "$ligne" | sed 's/#.*//' | tr -d ' \r' | tr 'A-Z' 'a-z'); [ -z "$mail" ] && continue
  jours=$(echo "$ACT" | awk -F'|' -v m="$mail" '$1==m {print $2}'); [ -z "$jours" ] && jours=999
  if [ "$jours" -lt "$JOURS_SANS" ]; then continue; fi
  der=$(grep -F " $mail" "$LOG" | tail -1 | cut -d' ' -f1)
  if [ -n "$der" ] && [ $(( ( $(date -d "$AUJ" +%s) - $(date -d "$der" +%s) ) / 86400 )) -lt "$ECART" ]; then continue; fi
  qui="inactif depuis $jours j"; [ "$jours" = 999 ] && qui="pas encore de compte ou jamais connecté"
  if [ "$ESSAI" = 1 ]; then echo "  enverrait à $mail ($qui)"; n=$((n+1)); continue; fi
  EML=$(mktemp)
  { echo "From: Eskalys <$FROM>"; echo "To: <$mail>"; echo "Reply-To: contact@eskalys.com"
    echo "Subject: =?UTF-8?B?$(printf '%s' "$OBJET" | base64 -w0)?="; echo "Date: $(date -R)"
    echo "Message-ID: <$(date +%s).$RANDOM@eskalys.com>"; echo "MIME-Version: 1.0"
    echo "Content-Type: text/plain; charset=UTF-8"; echo "Content-Transfer-Encoding: 8bit"; echo; cat "$DIR/message.txt"; } > "$EML"
  if curl -s --ssl-reqd --url "smtps://$HOST:$PORT" --user "$USER:$PASS" --mail-from "$FROM" --mail-rcpt "$mail" --upload-file "$EML"; then
    echo "$AUJ $mail" >> "$LOG"; echo "  envoyé à $mail ($qui)"; n=$((n+1))
  else echo "  ÉCHEC pour $mail"; fi
  rm -f "$EML"; sleep 3
done < "$DIR/testeurs.txt"
echo "$AUJ : $n rappel(s)$([ "$ESSAI" = 1 ] && echo ' (essai, rien envoyé)')."
PROG
chmod +x "$DIR/rappel.sh"
chown -R sarah:sarah "$DIR" 2>/dev/null || true

# tous les jours à 18 h (heure du serveur), en tant que sarah
{ { crontab -u sarah -l 2>/dev/null || true; } | { grep -v 'rappel-testeurs/rappel.sh' || true; }; echo "0 18 * * * bash $DIR/rappel.sh >> $DIR/cron.log 2>&1"; } | crontab -u sarah -
echo "Installé dans $DIR."
echo "1. Mets les adresses des testeurs dans $DIR/testeurs.txt (nano $DIR/testeurs.txt)."
echo "2. Essai sans envoi : bash $DIR/rappel.sh --essai"
echo "Rappel automatique chaque jour à 18 h, jusqu'au $(. "$DIR/reglages.sh"; echo "$DATE_FIN")."
