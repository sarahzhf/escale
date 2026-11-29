/* Eskalys : page d'arrivée du lien de confirmation du compte.
 * Supabase confirme l'adresse avant de rediriger ici. Si le lien a expiré ou a déjà servi,
 * l'adresse contient une erreur : on affiche alors le message adapté. Rien n'est lu ni envoyé. */
'use strict';
(() => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const bad = q.get('error') || h.get('error') || q.get('error_code') || h.get('error_code');
  // Lien avec token_hash (marche dans n'importe quel navigateur) ou code (même navigateur) :
  // on file dans l'appli, qui connecte la personne sans lui redemander son mot de passe.
  if (!bad && h.get('access_token')) { location.replace('./?confirmed=1' + location.hash); return; }   // lien classique : les jetons sont dans l'adresse, marche dans n'importe quel navigateur
  const th = q.get('token_hash'), code = q.get('code');
  if (!bad && (th || code)) {
    const to = new URLSearchParams(); if (th) { to.set('token_hash', th); to.set('type', q.get('type') || 'email'); } else to.set('code', code);
    to.set('confirmed', '1'); location.replace('./?' + to.toString()); return;
  }
  // texte en anglais si l'appli est en anglais sur ce téléphone (ou, à défaut, si le téléphone est en anglais)
  let en = false; try { const l = localStorage.getItem('eskalys:lang'); en = l ? l === 'en' : /^en\b/i.test(navigator.language || ''); } catch (_) { }
  if (en) {
    document.documentElement.lang = 'en'; document.title = 'Account confirmed - Eskalys';
    const T = { ok: ['Welcome', 'All good,<br>you’re confirmed!', 'Your account is active. You can log in and open your first travel journal.', 'If the app is already open on this phone, you can close this page and log in there.'], ko: ['Oops', 'This link is no longer valid', 'It may have already been used, or it has expired. Try logging in: if your account is already confirmed, everything will work.', 'Otherwise, ask for a new link from the app, with “Resend the email”.'] };
    for (const id of ['ok', 'ko']) { const sec = document.getElementById(id); if (!sec) continue; const [a, b, c, d] = T[id];
      sec.querySelector('.hello').textContent = a; sec.querySelector('h1').innerHTML = b; sec.querySelector('.txt').textContent = c; sec.querySelector('p.small').textContent = d;
      const btn = sec.querySelector('a.btn'); if (btn && btn.firstChild) btn.firstChild.textContent = 'Log me in'; }
  }
  if (bad) { document.getElementById('ok').hidden = true; document.getElementById('ko').hidden = false; document.title = en ? 'Link expired - Eskalys' : 'Link expired - Eskalys'; }
  // on retire le code de l'adresse, pour qu'il ne reste pas dans l'historique
  if (location.search || location.hash) history.replaceState(null, '', location.pathname);
})();
