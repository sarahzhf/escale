/* Eskalys : inscription, connexion, double authentification, conditions d'utilisation,
 * accueil guidé, réglages (confidentialité, sécurité, données) et démarrage de l'appli. */
'use strict';
const TERMS = CFG.termsVersion || '2026-11';
SV.eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const gate = () => $('gate');
function showGate(html, mount) { const g = gate(); g.innerHTML = `<div class="gwrapx"><div class="gbrand"><img class="gbrand-ic" src="icons/app-icon-192.png" alt="" width="26" height="26"><span>Eskalys</span></div>${html}<p class="glegal"><a href="legal/cgu.html" target="_blank" rel="noopener">Conditions</a> · <a href="legal/confidentialite.html" target="_blank" rel="noopener">Confidentialité</a> · <a href="legal/mentions-legales.html" target="_blank" rel="noopener">Mentions légales</a></p></div>`; g.hidden = false; document.body.classList.add('gated'); mount && mount(g); const f = g.querySelector('input:not([type=checkbox])'); f && setTimeout(() => f.focus(), 50); }
function hideGate() { gate().hidden = true; gate().innerHTML = ''; document.body.classList.remove('gated'); }
const busy = (btn, on) => { if (!btn) return; btn.disabled = on; btn.classList.toggle('busy', on); };
/** Supabase répond « you can only request this after 42 seconds » : on récupère le nombre. */
const waitSecs = e => { const r = /after (\d+) seconds?/i.exec((e && e.message) || ''); return r ? +r[1] : 0; };
/** Bloque un bouton d'envoi d'e-mail pendant s secondes, avec le temps restant affiché dessus. */
function cooldown(btn, s) { if (!btn || !(s > 0)) return; const txt = btn.dataset.txt || (btn.dataset.txt = btn.textContent); let n = Math.ceil(s); btn.disabled = true;
  const tick = () => { if (!btn.isConnected) return; if (n <= 0) { btn.disabled = false; btn.textContent = txt; return; } btn.textContent = `${txt} (${n} s)`; n--; setTimeout(tick, 1000); }; tick(); }
const pwRules = p => [[p.length >= 10, '10 caractères minimum'], [/[a-z]/.test(p), 'une minuscule'], [/[A-Z]/.test(p), 'une majuscule'], [/[0-9]/.test(p), 'un chiffre']];
const pwOk = p => pwRules(p).every(r => r[0]);
const hRules = h => [[h.length >= 3, '3 caractères minimum'], [!!h && /^[a-z0-9._]+$/.test(h), 'lettres, chiffres, point ou tiret bas']];
const emailOk = e => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(e);
function authError(e) {
  const m = (e && e.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('email not confirmed')) return "Ton adresse n'est pas encore confirmée : ouvre le lien reçu par e-mail.";
  if (m.includes('already registered') || m.includes('already been registered')) return 'Impossible de créer ce compte. Si tu en as déjà un, connecte-toi.';
  const w = waitSecs(e); if (w) return `Pour ta sécurité, attends ${w} secondes avant de redemander un e-mail.`;
  if (m.includes('email rate limit')) return "Beaucoup d'e-mails sont partis en peu de temps. Réessaie dans un moment, ou utilise le dernier lien reçu.";
  if (m.includes('rate limit') || m.includes('too many') || (e && e.status === 429)) return 'Trop de tentatives. Patiente quelques minutes avant de réessayer.';
  if (m.includes('expired') || m.includes('invalid') && m.includes('link') || m.includes('session missing')) return "Ce lien n'est plus valable : il a déjà servi ou il a expiré. Demande un nouveau lien.";
  if (m.includes('different from the old') || m.includes('same password')) return "Choisis un mot de passe différent de l'ancien.";
  if (m.includes('weak') || m.includes('password should')) return 'Mot de passe trop faible : 10 caractères avec majuscule, minuscule et chiffre.';
  if (isNetwork(e)) return 'Pas de connexion internet.';
  return 'Une erreur est survenue, réessaie.';
}
const googleBtn = () => CFG.googleEnabled ? `<button class="gbtn google" data-auth="google" type="button"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuer avec Google</button>${appleBtn()}<div class="gor"><span>ou</span></div>` : (CFG.appleEnabled ? appleBtn() + '<div class="gor"><span>ou</span></div>' : '');
const appleBtn = () => CFG.appleEnabled ? `<button class="gbtn apple" data-auth="apple" type="button"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.3.8 1.4 0 2.3-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1.1-2.8-4.2zM14 5.3c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z"/></svg>Continuer avec Apple</button>` : '';

/* ---------- écrans d'accès ---------- */
function welcome() {
  const shot = (n, alt) => `<figure class="lp-ph"><img src="icons/landing/${n}.webp" alt="${alt}" loading="lazy" decoding="async" width="270" height="585"></figure>`;
  const cta = `<div class="lp-cta"><button class="gbtn primary" data-auth="signup">Créer un compte</button><button class="gbtn" data-auth="login">J'ai déjà un compte</button>${(googleBtn() || appleBtn()).replace('<div class="gor"><span>ou</span></div>', '')}</div>`;
  const feat = (n, k, t, d, alt) => `<section class="lp-f ${k}"><div class="lp-tx"><h2>${t}</h2><p>${d}</p></div>${shot(n, alt)}</section>`;
  showGate(`<div class="lp">
    <section class="lp-hero"><h1>Tes voyages,<br>ton histoire.</h1><p>Le carnet de voyage qui garde tes souvenirs, tes photos et ton budget au même endroit, de la préparation au retour. Privé par défaut, à partager avec tes amis si tu veux.</p>${cta}${shot('home', "L'accueil d'Eskalys avec tes voyages")}</section>
    ${feat('carnet', '', 'Un carnet qui se feuillette', 'Chaque voyage devient un carnet en cuir. Écris ta journée où tu veux sur la page, colle tes photos, choisis typographies, cadres, stickers et décos, puis tourne les pages comme du papier.', 'Un carnet de voyage ouvert dans Eskalys')}
    ${feat('budget', 'r', 'Ton budget, sans prise de tête', 'Note une dépense en deux secondes, en euros ou en monnaie locale. Eskalys convertit, répartit les nuits d’hôtel, te dit combien il te reste par jour et te prévient quand une catégorie dérape. À plusieurs, chacun voit qui doit combien à qui.', 'Le suivi du budget de voyage')}
    ${feat('carte', '', 'Ta carte du monde', 'Tous tes voyages sur un globe en 3D ou une carte à plat : les pays visités, ceux qui te font envie, ce que chaque voyage t’a coûté et ta liste d’envies par pays.', 'La carte du monde des voyages')}
    ${feat('defis', 'r', 'Entre amis, et un peu de défi', 'Partage tes albums, réagis aux souvenirs de tes amis et lance-leur des défis photo : à plusieurs, on vote pour la plus belle. Missions de groupe, points, badges et classement entre amis.', 'Les défis photo entre amis')}
    <section class="lp-more"><h2>Et pour tout le reste</h2><ul><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 3h6"/></svg><span><b>Prépare ton départ</b>Compte à rebours, météo et heure locale sur place, et tous tes documents rangés dans le voyage : billets, réservations, assurance.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/></svg><span><b>Ton passeport à tampons</b>Un tampon par pays visité, dans un vrai livret qui se feuillette. À garder pour toi ou à montrer à tes amis.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6L20 9.5l-4 4 1 5.5-5-2.7-5 2.7 1-5.5-4-4 5.4-.9z"/></svg><span><b>Conseils et simulateur</b>Les incontournables de chaque pays, des idées de destinations selon ton budget et ta période, et une simulation de ton voyage avant de partir.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3-5.5 6.5-5.5s6 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.7c1.8.7 2.8 2.4 3 5.3"/></svg><span><b>À plusieurs</b>Dépenses partagées, remboursements entre amis, missions de groupe et « combien ça coûte vraiment » par personne.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M15 3h6v6M21 3l-9 9"/></svg><span><b>Un assistant qui te conseille</b>Il compare des destinations, estime un budget et répond à tes questions de voyage.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1"/></svg><span><b>Même sans réseau</b>Écris, ajoute tes photos et tes dépenses en plein vol : tout se synchronise au retour du réseau.</span></li></ul></section>
    <section class="lp-priv"><h2>Tes données restent à toi</h2><ul>
      <li>${SV.lock}<span><b>Privé par défaut</b>Pour chaque album ou publication, tu choisis : toi seule, tes amis ou tout le monde.</span></li>
      <li>${SV.wallet}<span><b>Tes dépenses ne sont jamais montrées</b>Sauf si tu joins toi-même un bilan à une publication.</span></li>
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg><span><b>Tout récupérer, tout effacer</b>Télécharge toutes tes données ou supprime ton compte quand tu veux. Ni publicité, ni traceur.</span></li></ul></section>
    <section class="lp-end"><h2>Prête pour ta prochaine escale ?</h2>${cta}</section></div>`, bindAuth);
}
function signupForm(prefill = {}) {
  showGate(`<button class="gback" data-auth="welcome" aria-label="Retour">${SV.back}</button><h2>Créer un compte</h2>${googleBtn()}
    <form id="su" novalidate><label class="hp" aria-hidden="true">Site web<input id="su-web" name="website" type="text" tabindex="-1" autocomplete="off"></label>
      <label class="fld"><span>Prénom ou nom affiché</span><input id="su-n" maxlength="40" autocomplete="given-name" required value="${esc(prefill.n || '')}"></label>
      <label class="fld"><span>Identifiant (pour que tes amis te trouvent)</span><div class="handle"><b>@</b><input id="su-h" maxlength="24" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="ex. sarah.voyage" value="${esc(prefill.h || '')}"></div><ul class="pwrules" id="su-hr" aria-live="polite"></ul></label>
      <label class="fld"><span>E-mail</span><input id="su-e" type="email" maxlength="254" autocomplete="email" required value="${esc(prefill.e || '')}"></label>
      <label class="fld"><span>Mot de passe</span><div class="pw"><input id="su-p" type="password" maxlength="72" autocomplete="new-password" required><button type="button" class="eye" data-auth="eye" aria-label="Afficher le mot de passe">${SV.eye}</button></div></label>
      <ul class="pwrules" id="su-r"></ul>
      <label class="check"><input type="checkbox" id="su-age"><span>J'ai 15 ans ou plus.</span></label>
      <label class="check"><input type="checkbox" id="su-cgu"><span>J'accepte les <a href="legal/cgu.html" target="_blank" rel="noopener">conditions d'utilisation</a> et j'ai lu la <a href="legal/confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a>.</span></label>
      <p class="gerr" id="su-err" role="alert"></p>
      <button class="gbtn primary" id="su-ok">Créer mon compte</button>
    </form><p class="gswitch">Déjà inscrite ? <button data-auth="login" class="lnk">Se connecter</button></p>`, g => {
    bindAuth(g);
    const hi = g.querySelector('#su-h'), hr = () => { const v = hi.value; g.querySelector('#su-hr').innerHTML = hRules(v).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); };
    hi.addEventListener('input', () => setTimeout(hr)); g.querySelector('#su-n').addEventListener('input', () => setTimeout(hr)); hr();
    const p = g.querySelector('#su-p'), rules = () => { g.querySelector('#su-r').innerHTML = pwRules(p.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); };
    p.oninput = rules; rules();
    g.querySelector('#su-n').oninput = e => { const h = g.querySelector('#su-h'); if (!h.dataset.touched) h.value = norm(e.target.value).replace(/ /g, '.').slice(0, 20); };
    g.querySelector('#su-h').oninput = e => { e.target.dataset.touched = 1; e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); };
    const shownAt = Date.now();
    g.querySelector('#su').onsubmit = async ev => { ev.preventDefault();
      // v2.20.2 : anti-robots sans rien demander aux vrais gens : champ invisible qu'un humain ne remplit jamais,
      // et un formulaire rempli en moins de 3 secondes. Le robot croit que c'est parti, mais rien n'est créé.
      if (g.querySelector('#su-web').value || Date.now() - shownAt < 3000) { const e0 = g.querySelector('#su-e').value.trim().toLowerCase(); return checkEmail(e0 || 'ton adresse'); }
      const n = g.querySelector('#su-n').value.trim(), h = g.querySelector('#su-h').value.trim(), e = g.querySelector('#su-e').value.trim().toLowerCase(), pw = p.value, err = g.querySelector('#su-err');
      err.textContent = '';
      if (!n) return err.textContent = 'Indique ton prénom.';
      if (!/^[a-z0-9._]{3,24}$/.test(h)) { g.querySelector('#su-h').focus(); return err.textContent = 'Ton identifiant doit faire au moins 3 caractères.'; }
      if (!emailOk(e)) return err.textContent = 'Adresse e-mail invalide.';
      if (!pwOk(pw)) return err.textContent = 'Le mot de passe ne respecte pas les règles.';
      if (!g.querySelector('#su-age').checked) return err.textContent = 'Eskalys est réservée aux personnes de 15 ans ou plus.';
      if (!g.querySelector('#su-cgu').checked) return err.textContent = "Tu dois accepter les conditions d'utilisation.";
      const btn = g.querySelector('#su-ok'); busy(btn, true);
      try { sessionStorage.setItem('escale:pending-terms', JSON.stringify({ v: TERMS, age: true })); } catch (_) { }
      const { data, error } = await sb.auth.signUp({ email: e, password: pw, options: { data: { display_name: n, handle: h, lang: typeof LANG !== 'undefined' ? LANG : 'fr' }, emailRedirectTo: CONFIRM_URL() } });
      busy(btn, false);
      if (error) return err.textContent = authError(error);
      if (!data.session) return checkEmail(e);
      await afterLogin();
    };
  });
}
/** Page jolie qui dit que le compte est confirmé (confirme.html). */
const CONFIRM_URL = () => (CFG.siteUrl || location.origin).replace(/\/$/, '') + '/confirme.html';
function checkEmail(email) {
  showGate(`<div class="gicon">${SV.send}</div><h2>Vérifie ta boîte mail</h2><p class="gtext">Nous avons envoyé un lien de confirmation à <b>${esc(email)}</b>. Ouvre-le pour activer ton compte, puis reviens ici.</p><p class="gtext small">Rien reçu après une minute ? Regarde dans tes courriers indésirables (surtout avec Hotmail ou Outlook).</p>
    <button class="gbtn primary" data-auth="login">J'ai confirmé, me connecter</button><button class="gbtn" id="ce-again">Renvoyer l'e-mail</button><p class="gerr" id="ce-msg" role="status"></p>`, g => {
    bindAuth(g);
    const again = g.querySelector('#ce-again'); cooldown(again, 60);
    again.onclick = async () => { busy(again, true); const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: CONFIRM_URL() } }); busy(again, false);
      g.querySelector('#ce-msg').textContent = error ? authError(error) : "E-mail renvoyé. Il peut mettre une minute à arriver : utilise le plus récent, l'ancien ne marche plus.";
      cooldown(again, error ? waitSecs(error) : 60); };
  });
}
function loginForm() {
  showGate(`<button class="gback" data-auth="welcome" aria-label="Retour">${SV.back}</button><h2>Se connecter</h2>${googleBtn()}
    <form id="li" novalidate><label class="fld"><span>E-mail</span><input id="li-e" type="email" maxlength="254" autocomplete="email" required></label>
      <label class="fld"><span>Mot de passe</span><div class="pw"><input id="li-p" type="password" maxlength="72" autocomplete="current-password" required><button type="button" class="eye" data-auth="eye" aria-label="Afficher le mot de passe">${SV.eye}</button></div></label>
      <p class="gerr" id="li-err" role="alert"></p><button class="gbtn primary" id="li-ok">Se connecter</button></form>
    <p class="gswitch"><button data-auth="forgot" class="lnk">Mot de passe oublié ?</button></p><p class="gswitch">Pas encore de compte ? <button data-auth="signup" class="lnk">Créer un compte</button></p>`, g => {
    bindAuth(g);
    g.querySelector('#li').onsubmit = async ev => { ev.preventDefault(); const e = g.querySelector('#li-e').value.trim().toLowerCase(), pw = g.querySelector('#li-p').value, err = g.querySelector('#li-err'); err.textContent = '';
      if (!emailOk(e) || !pw) return err.textContent = 'Indique ton e-mail et ton mot de passe.';
      const btn = g.querySelector('#li-ok'); busy(btn, true);
      const { error } = await sb.auth.signInWithPassword({ email: e, password: pw }); busy(btn, false);
      if (error) return err.textContent = authError(error);
      await afterLogin(); };
  });
}
function forgotForm() {
  showGate(`<button class="gback" data-auth="login" aria-label="Retour">${SV.back}</button><h2>Mot de passe oublié</h2><p class="gtext">Indique ton e-mail : si un compte existe, tu recevras un lien pour choisir un nouveau mot de passe.</p>
    <form id="fo" novalidate><label class="fld"><span>E-mail</span><input id="fo-e" type="email" maxlength="254" autocomplete="email"></label><p class="gerr" id="fo-err" role="status"></p><button class="gbtn primary" id="fo-ok">Recevoir le lien</button></form>`, g => {
    bindAuth(g);
    g.querySelector('#fo').onsubmit = async ev => { ev.preventDefault(); const e = g.querySelector('#fo-e').value.trim().toLowerCase(), m = g.querySelector('#fo-err'); if (!emailOk(e)) return m.textContent = 'Adresse e-mail invalide.';
      const btn = g.querySelector('#fo-ok'); busy(btn, true); const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: (CFG.siteUrl || location.origin) + '/?reset=1' }); busy(btn, false);
      // pour ne pas révéler qui a un compte, on n'affiche une erreur que si l'envoi a été bloqué ou s'il n'y a pas de réseau
      if (error && (error.status === 429 || isNetwork(error))) { m.textContent = authError(error); cooldown(btn, waitSecs(error)); return; }
      m.textContent = "Si un compte existe pour cette adresse, un e-mail vient de partir. Il peut mettre une minute à arriver, pense à regarder dans les indésirables. Inutile d'en redemander un : ouvre le lien reçu.";
      cooldown(btn, 60); };
  });
}
/** Lien reçu par e-mail qui ne marche plus (déjà servi, expiré, ou ouvert dans un autre navigateur). */
function linkProblem(otherBrowser) {
  showGate(`<div class="gicon">${SV.lock}</div><h2>Ce lien n'est plus valable</h2><p class="gtext">${otherBrowser ? "Ce lien a été ouvert dans un autre navigateur que celui où tu l'as demandé. Demande un nouveau lien depuis ce téléphone." : "Il a peut-être déjà servi, ou il a expiré. Demande un nouveau lien, ou connecte-toi si tu connais ton mot de passe."}</p>
    <button class="gbtn primary" data-auth="forgot">Recevoir un nouveau lien</button><button class="gbtn" data-auth="login">Me connecter</button>`, bindAuth);
}
function newPasswordForm() {
  showGate(`<h2>Nouveau mot de passe</h2><form id="np" novalidate><label class="fld"><span>Nouveau mot de passe</span><div class="pw"><input id="np-p" type="password" maxlength="72" autocomplete="new-password"><button type="button" class="eye" data-auth="eye" aria-label="Afficher le mot de passe">${SV.eye}</button></div></label><ul class="pwrules" id="np-r"></ul><p class="gerr" id="np-err" role="alert"></p><button class="gbtn primary" id="np-ok">Enregistrer</button></form>`, g => {
    bindAuth(g); const p = g.querySelector('#np-p'), rules = () => { g.querySelector('#np-r').innerHTML = pwRules(p.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); }; p.oninput = rules; rules();
    g.querySelector('#np').onsubmit = async ev => { ev.preventDefault(); if (!pwOk(p.value)) return g.querySelector('#np-err').textContent = 'Le mot de passe ne respecte pas les règles.';
      const { error } = await sb.auth.updateUser({ password: p.value }); if (error) return g.querySelector('#np-err').textContent = authError(error);
      history.replaceState(null, '', location.pathname); toast('Mot de passe modifié'); await afterLogin(); };
  });
}
async function mfaForm() {
  const { data } = await sb.auth.mfa.listFactors(); const f = (data && data.totp || []).find(x => x.status === 'verified'); if (!f) return afterLogin(true);
  showGate(`<div class="gicon">${SV.lock}</div><h2>Double authentification</h2><p class="gtext">Saisis le code à 6 chiffres affiché par ton application d'authentification.</p>
    <form id="mf" novalidate><input id="mf-c" class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-label="Code"><p class="gerr" id="mf-err" role="alert"></p><button class="gbtn primary" id="mf-ok">Valider</button></form><p class="gswitch"><button data-auth="logout" class="lnk">Se déconnecter</button></p>`, g => {
    bindAuth(g);
    g.querySelector('#mf').onsubmit = async ev => { ev.preventDefault(); const code = g.querySelector('#mf-c').value.replace(/\D/g, ''); if (code.length !== 6) return g.querySelector('#mf-err').textContent = 'Le code contient 6 chiffres.';
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code }); if (error) return g.querySelector('#mf-err').textContent = 'Code incorrect ou expiré.';
      await afterLogin(true); };
  });
}
function termsScreen() {
  let pend = {}; try { pend = JSON.parse(sessionStorage.getItem('escale:pending-terms') || '{}'); } catch (_) { }
  const update = SETTINGS && SETTINGS.terms_version && SETTINGS.terms_version !== TERMS;
  const prov = ME && ME.app_metadata && ME.app_metadata.provider, oauthNew = !update && prov && prov !== 'email';
  showGate(`<h2>${update ? 'Nos conditions évoluent' : 'Avant de commencer'}</h2><p class="gtext">${update ? "Merci de relire et d'accepter la nouvelle version pour continuer." : 'Quelques choix rapides sur tes données. Tu pourras les changer à tout moment dans les réglages.'}</p>
    <div class="gcard"><b>Ce que nous faisons de tes données</b><ul><li>Tes voyages, dépenses et notes sont privés par défaut.</li><li>Tu choisis pour chaque publication et chaque album qui peut les voir.</li><li>Nous ne vendons pas tes données et il n'y a pas de publicité.</li><li>Tu peux télécharger ou effacer toutes tes données quand tu veux.</li></ul></div>
    ${oauthNew ? `<label class="fld"><span>Ton identifiant (pour que tes amis te trouvent)</span><div class="handle"><b>@</b><input id="tm-h" maxlength="24" autocapitalize="none" spellcheck="false" value="${esc((PROFILE && PROFILE.handle) || '')}"></div><ul class="pwrules" id="tm-hr" aria-live="polite"></ul></label>` : ''}
    <label class="check"><input type="checkbox" id="tm-age" ${pend.age ? 'checked' : ''}><span>J'ai 15 ans ou plus.</span></label>
    <label class="check"><input type="checkbox" id="tm-cgu" ${pend.v === TERMS ? 'checked' : ''}><span>J'accepte les <a href="legal/cgu.html" target="_blank" rel="noopener">conditions d'utilisation</a> et j'ai lu la <a href="legal/confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a>.</span></label>
    <label class="check"><input type="checkbox" id="tm-disc" checked><span>Mes amis peuvent me trouver en cherchant mon nom ou mon identifiant. <small>(facultatif)</small></span></label>
    <p class="gerr" id="tm-err" role="alert"></p><button class="gbtn primary" id="tm-ok">Continuer</button><p class="gswitch"><button data-auth="logout" class="lnk">Se déconnecter</button></p>`, g => {
    bindAuth(g);
    const hi = g.querySelector('#tm-h'); if (hi) { const hr = () => { g.querySelector('#tm-hr').innerHTML = hRules(hi.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); };
      hi.oninput = () => { hi.value = hi.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); hr(); }; hr(); }
    g.querySelector('#tm-ok').onclick = async () => { const err = g.querySelector('#tm-err');
      if (hi && !/^[a-z0-9._]{3,24}$/.test(hi.value)) { hi.focus(); return err.textContent = 'Ton identifiant doit faire au moins 3 caractères.'; }
      if (!g.querySelector('#tm-age').checked) return err.textContent = 'Eskalys est réservée aux personnes de 15 ans ou plus.';
      if (!g.querySelector('#tm-cgu').checked) return err.textContent = "Tu dois accepter les conditions d'utilisation pour continuer.";
      try { if (hi && PROFILE && hi.value !== PROFILE.handle) await rpc('set_handle', { p_handle: hi.value });
        await rpc('accept_terms', { p_version: TERMS, p_age_ok: true, p_discoverable: g.querySelector('#tm-disc').checked }); try { sessionStorage.removeItem('escale:pending-terms'); } catch (_) { }
        await loadProfile(); await afterLogin(true); } catch (e) { err.textContent = errMsg(e); } };
  });
}
const SLIDES = [
  ['Tes carnets de voyage', 'Un carnet par voyage : pages de souvenirs, photos et lieux, jour après jour.', SV.book],
  ['Ton budget, en direct', 'Note une dépense en deux secondes, en euros ou en monnaie locale. Eskalys te dit combien il te reste par jour.', SV.wallet],
  ['Partage, à ta façon', 'Publie tes souvenirs pour tes amis ou pour tout le monde, lance-leur des défis photo. Rien n’est public sans ton choix.', SV.users],
];
function onboarding(i = 0) {
  const [t, d, ic] = SLIDES[i];
  showGate(`<div class="slide1"><div class="gicon big">${ic}</div><h2>${t}</h2><p class="gtext">${d}</p></div><div class="sdots">${SLIDES.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="gbtn primary" id="ob-next">${i < SLIDES.length - 1 ? 'Suivant' : 'Créer mon premier voyage'}</button>${i < SLIDES.length - 1 ? '<button class="gbtn" id="ob-skip">Passer</button>' : ''}`, g => {
    const done = async () => { await sb.from('account_settings').update({ onboarding_done: true }).eq('user_id', ME.id); SETTINGS.onboarding_done = true; writeCache(); hideGate(); go('home'); if (!S.trips.length) setTimeout(() => tripSheet(), 300); };
    g.querySelector('#ob-next').onclick = () => i < SLIDES.length - 1 ? onboarding(i + 1) : done();
    const sk = g.querySelector('#ob-skip'); if (sk) sk.onclick = async () => { await sb.from('account_settings').update({ onboarding_done: true }).eq('user_id', ME.id); SETTINGS.onboarding_done = true; hideGate(); go('home'); };
  });
}
function bindAuth(g) { g.querySelectorAll('[data-auth]').forEach(b => b.onclick = async e => { e.preventDefault(); const a = b.dataset.auth;
  if (a === 'welcome') welcome(); else if (a === 'signup') signupForm(); else if (a === 'login') loginForm(); else if (a === 'forgot') forgotForm();
  else if (a === 'logout') logout();
  else if (a === 'eye') { const i = b.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Afficher le mot de passe' : 'Masquer le mot de passe'); }
  else if (a === 'apple') { const { error } = window.ESK_NATIVE ? await window.eskNativeOAuth('apple') : await sb.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo: CFG.siteUrl || location.origin } }); if (error) toast(authError(error)); }
  else if (a === 'google') { const { error } = window.ESK_NATIVE ? await window.eskNativeOAuth('google') : await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: CFG.siteUrl || location.origin } }); if (error) toast(authError(error)); } }); }

/* ---------- après connexion ---------- */
let started = false;
async function afterLogin(skipMfa) {
  // hors connexion, getUser() échoue : on rouvre l'appli avec la session gardée sur l'appareil
  let user = null, offlineStart = false;
  try { const r = await sb.auth.getUser(); user = r.data && r.data.user; if (!user && r.error && isNetwork(r.error)) throw r.error; }
  catch (e) { const { data: { session } } = await sb.auth.getSession(); user = session && session.user; offlineStart = !!user; }
  if (!user) return welcome();
  ME = user;
  if (!skipMfa && !offlineStart) { try { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') return mfaForm(); } catch (_) { } }
  const cache = readCache();
  try { await loadProfile(); }
  catch (e) { if (cache && isNetwork(e)) { PROFILE = cache.PROFILE; SETTINGS = cache.SETTINGS; S.user = (PROFILE.display_name || '').split(' ')[0]; setOnline(false); } else { toast('Connexion au serveur impossible'); return welcome(); } }
  if (typeof syncLang === 'function' && syncLang(SETTINGS)) return; // langue du compte différente : la page dans la bonne langue prend le relais
  if (!SETTINGS.terms_accepted_at || SETTINGS.terms_version !== TERMS) return termsScreen();
  if (!offlineStart && typeof needsSignupQuestions === 'function' && needsSignupQuestions()) return signupQuestions();
  if (typeof curLoad === 'function') curLoad();
  if (cache && cache.SNAP) { S = { user: S.user, trips: cache.S.trips, envies: cache.S.envies }; SNAP = cache.SNAP; }
  try { if (cache && hasPending()) await sync(); await loadData(); } catch (e) { console.warn('chargement', e); if (!cache) { toast('Tes carnets ne peuvent pas être chargés. Vérifie ta connexion.'); } setOnline(!isNetwork(e)); }
  if (!SETTINGS.onboarding_done) return onboarding(0);
  hideGate(); started = true; go(current && $('s-' + current) && current !== 'carnet' ? current : 'home'); updateBadges(true);
}
// v2.21.1 : après la déconnexion, l'appli revient directement sur « Se connecter », sans rejouer l'animation d'ouverture
// (sur Android, l'animation donnait l'impression que l'appli s'était fermée). La déconnexion n'attend pas plus de 4 s le réseau.
async function logout(scope) {
  try { await Promise.race([sb.auth.signOut(scope ? { scope } : undefined), new Promise(r => setTimeout(r, 4000))]); } catch (_) { }
  wipeLocal(); try { sessionStorage.setItem('eskalys:quiet', '1'); sessionStorage.setItem('eskalys:bye', '1'); } catch (_) { }
  location.replace(location.pathname || '/');
}
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') { setTimeout(newPasswordForm, 0); }
  if (ev === 'SIGNED_OUT' && started) { wipeLocal(); location.replace(location.pathname); }
});
let lastLoad = Date.now();
document.addEventListener('visibilitychange', async () => { if (document.visibilityState !== 'visible' || !started) return;
  if (hasPending()) { sync(); return; }
  if (Date.now() - lastLoad > 60000) { lastLoad = Date.now(); try { await loadData(); if (!$('panel').classList.contains('open') && !['fil', 'profil', 'ami'].includes(current)) refresh(); } catch (_) { } }
  updateBadges(true); });

/* ---------- réglages ---------- */
ACT.profile = () => { let ko = 0; try { ko = Math.round((localStorage.getItem(cacheKey()) || '').length / 1024); } catch (e) { }
  openPanel(`<h2>Réglages</h2><p class="small">${esc(PROFILE.display_name)}, @${esc(PROFILE.handle)} · ${esc(ME.email || '')}</p>
   <p class="setsec">Profil et confidentialité</p><div class="menulist">
    <button data-act="editProfile">${SV.edit}Modifier mon profil</button>
    <button data-act="setNotifs">${SV.bell}Notifications</button>
    <button data-act="setTheme">${SV.spark}Apparence<span class="small" style="margin-left:auto">${{ auto: 'automatique', light: 'clair', dark: 'sombre' }[themePref()]}</span></button>
    <button data-act="setCur">${SV.wallet || SV.spark}Devise<span class="small" style="margin-left:auto">${esc(typeof dispCur === 'function' ? dispCur() : 'EUR')}</span></button>
    <button data-act="setLang">${SV.globeS || SV.globe || SV.spark}Langue<span class="small" style="margin-left:auto">${LANG === 'en' ? 'English' : 'Français'}</span></button>
    <button data-act="setPrivacy">${SV.lock}Confidentialité</button>
    <button data-act="setAI">${SV.spark}Assistant IA<span class="small" style="margin-left:auto">${SETTINGS.ai_enabled ? 'activé' : 'désactivé'}</span></button>
    <button data-act="homeSet">${SV.pin}Mon lieu de vie<span class="small" style="margin-left:auto">${esc(homeOf().n)}</span></button>
    <button data-act="passSet">${SV.globe || SV.pin}Mon passeport<span class="small" style="margin-left:auto">${esc((COUNTRIES[myPassport()] || {}).n || myPassport())}</span></button></div>
   <p class="setsec">Ton avis</p><div class="menulist">
    <button data-act="rateApp">${SV.star}Noter l'appli</button>
    <button data-act="feedback">${SV.edit}Donner mon avis ou une idée d'amélioration</button></div>
   <p class="setsec">Sécurité</p><div class="menulist">
    <button data-act="setPassword">${SV.lock}Changer mon mot de passe</button>
    <button data-act="setMfa">${SV.check}Double authentification</button>
    <button data-act="logoutAll">${SV.users}Me déconnecter de tous les appareils</button></div>
   <p class="setsec">Mes données</p><div class="menulist">
    <button data-act="exportData">${SV.down}Télécharger toutes mes données</button>
    <button data-act="deleteAccount" class="red">${SV.trash}Supprimer mon compte</button></div>
   <p class="setsec">Informations</p><div class="menulist">
    <a href="legal/confidentialite.html" target="_blank" rel="noopener">${SV.page}Politique de confidentialité</a>
    <a href="legal/cgu.html" target="_blank" rel="noopener">${SV.page}Conditions d'utilisation</a>
    <a href="legal/mentions-legales.html" target="_blank" rel="noopener">${SV.page}Mentions légales</a>
    <button data-act="faq">${SV.spark}Aide et questions fréquentes</button>
    <button data-act="guide">${SV.book}Revoir le guide de découverte</button>
    <a href="mailto:${esc(CFG.contactEmail || '')}">${SV.send}Nous contacter</a></div>
   <p class="setmeta">Une copie de tes carnets (${ko} Ko) est gardée sur cet appareil pour fonctionner hors connexion. Elle est effacée quand tu te déconnectes.</p>
   <button class="danger" data-act="logout">Se déconnecter</button>${CLOSE('Fermer')}`, null, { nofocus: true }); };
ACT.logout = () => logout();
ACT.setTheme = () => { const cur = themePref();
  openPanel(`<h2>Apparence</h2><p class="small">Eskalys est en clair par défaut. « Automatique » suit le réglage de ton téléphone. Ton carnet garde toujours son papier.</p>
    <div class="theme-opts">${[['light', 'l', 'Clair'], ['dark', 'd', 'Sombre'], ['auto', 'a', 'Automatique']].map(([k, c, n]) => `<button class="${c} ${cur === k ? 'on' : ''}" data-act="pickTheme" data-v="${k}"><span class="sw2"></span>${n}</button>`).join('')}</div>${CLOSE('Fermer')}`, null, { nofocus: true }); };
ACT.pickTheme = d => { setTheme(d.v); document.querySelectorAll('.theme-opts button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); };
const FAQ = [
  ['Comment créer un voyage ?', 'Touche le bouton + vert, puis « Un nouveau voyage ». Choisis le pays, les dates et ton budget : un carnet est créé avec son journal, ses photos et ses dépenses.'],
  ['Comment noter une dépense dans une autre monnaie ?', 'Dans « Ajouter une dépense », choisis la monnaie du pays : Eskalys convertit en euros avec le taux du jour. Tu peux aussi répartir un hôtel sur plusieurs nuits ou sur tout le séjour.'],
  ['Qui peut voir mes photos et mes dépenses ?', 'Tout est privé par défaut. Pour chaque album ou publication, tu choisis : toi seule, tes amis ou tout le monde. Tes dépenses et ton budget ne sont jamais montrés, sauf si tu joins toi-même le bilan à une publication.'],
  ['Comment écrire dans mon carnet ?', 'Ouvre le carnet, touche une page pour l’ouvrir en grand, puis touche un endroit vide pour écrire. Les boutons Style, Photo et Sticker décorent la page.'],
  ['Eskalys fonctionne-t-elle sans réseau ?', 'Oui. Tes carnets restent sur ton téléphone et tes nouvelles dépenses sont envoyées dès que le réseau revient. Tire l’écran vers le bas pour recharger.'],
  ['Sur quels appareils utiliser Eskalys ?', 'Eskalys se télécharge sur l’App Store pour iPhone et sur Google Play pour Android. Connecte-toi avec le même compte sur plusieurs téléphones : tes carnets suivent partout.'],
  ['Comment fonctionne l’assistant ?', 'En mode simple, il répond directement sur ton téléphone. Si tu actives l’assistant IA dans le profil, il peut comparer des destinations et estimer un budget à partir des totaux de tes voyages. L’assistant IA répond à 10 questions par semaine : le compteur est affiché sous ta question.'],
  ['Comment marchent les défis ?', 'Défie un ou plusieurs amis : un lieu à photographier avant la fin du délai. À plusieurs, chacun publie sa photo et le groupe vote pour la plus belle. Tu gagnes 10 points par défi relevé, 5 de plus en moins de 24 h, 15 si ta photo est élue, et des badges en chemin.'],
  ['Mes amis savent-ils quand je voyage ?', 'Seulement si tu partages l\u2019album du voyage avec eux : pendant ses dates, ils voient que tu es en voyage dans ce pays et peuvent te lancer un défi. Un album privé n\u2019est jamais signalé.'],
  ['J’ai oublié mon mot de passe, comment faire ?', 'Sur l’écran de connexion, touche « Mot de passe oublié ? » et indique ton e-mail. Ouvre le lien reçu (un seul suffit, inutile d’en redemander) et choisis ton nouveau mot de passe. Si le lien ne marche plus, l’appli te propose d’en recevoir un nouveau.'],
  ['Comment récupérer ou supprimer mes données ?', 'Profil, puis « Télécharger toutes mes données » pour une copie complète, ou « Supprimer mon compte » pour tout effacer définitivement.']
];
ACT.faq = () => openPanel(`<h2>Aide</h2><p class="small">Les réponses aux questions les plus fréquentes.</p><div class="faq">${FAQ.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('')}</div>
  <p class="small" style="margin-top:14px">Une autre question ? <a href="mailto:${esc(CFG.contactEmail || '')}">Écris-nous</a>, on répond rapidement.</p>${CLOSE('Fermer')}`, null, { nofocus: true });
ACT.logoutAll = () => openPanel(`<h2>Déconnecter tous les appareils ?</h2><p class="small" style="line-height:1.5">Tu seras déconnectée partout, y compris ici. Utile si tu as perdu un téléphone ou utilisé un ordinateur partagé.</p><button class="danger" data-act="logoutAllOk" style="margin-top:16px">Tout déconnecter</button>${CLOSE()}`, null, { nofocus: true });
ACT.logoutAllOk = () => logout('global');
ACT.setPrivacy = async () => { const { data: bl } = await sb.from('blocks').select('blocked_id, created_at'); const ids = (bl || []).map(b => b.blocked_id);
  const prof = ids.length ? (await sb.from('profiles').select('id,display_name,handle,avatar_path').in('id', ids)).data || [] : [];
  openPanel(`<h2>Confidentialité</h2>
   <button type="button" class="togrow ${PROFILE.discoverable ? 'on' : ''}" id="pv-disc"><div><b>Apparaître dans la recherche</b><span>Tes amis peuvent te trouver par ton nom ou ton identifiant</span></div><i class="sw"></i></button>
   <p class="small" style="margin-top:14px">Visibilité par défaut de tes publications : <b>${VIS[SETTINGS.default_visibility].n}</b>. Tu la changes dans « Modifier mon profil », et pour chaque publication.</p>
   <p class="small" style="margin-top:8px">Tes albums sont privés tant que tu ne choisis pas « Amis » ou « Public » sur chacun. Le détail de tes dépenses n'est jamais visible par les autres.</p>
   <button type="button" class="togrow ${SETTINGS.share_costs ? 'on' : ''}" id="pv-cost"><div><b>Partager le total de mes voyages</b><span>Tes amis qui préparent le même pays voient le total, le nombre de personnes et la durée, jamais le détail</span></div><i class="sw"></i></button>
   <p class="setsec">Comptes bloqués</p><div class="flist">${prof.map(u => `<div class="frow">${avatar(u)}<div class="m"><b>${esc(u.display_name)}</b><span>@${esc(u.handle)}</span></div><button class="btn2" data-act="unblock" data-u="${u.id}">Débloquer</button></div>`).join('') || '<p class="small">Aucun.</p>'}</div>${CLOSE('Fermer')}`, p => {
    p.querySelector('#pv-cost').onclick = async e => { const b = e.currentTarget, v = !SETTINGS.share_costs; const { error } = await sb.from('account_settings').update({ share_costs: v }).eq('user_id', ME.id); if (error) { toast('Réglage non enregistré'); return; } SETTINGS.share_costs = v; b.classList.toggle('on', v); toast(v ? 'Le total de tes voyages est partagé avec tes amis' : 'Le total de tes voyages n’est plus partagé'); };
    p.querySelector('#pv-disc').onclick = async e => { const b = e.currentTarget, v = !PROFILE.discoverable; try { await rpc('set_discoverable', { p_value: v }); PROFILE.discoverable = v; b.classList.toggle('on', v); toast(v ? 'Tu apparais dans la recherche' : 'Tu n’apparais plus dans la recherche'); } catch (er) { toast(errMsg(er)); } };
  }, { nofocus: true }); };
ACT.unblock = async d => { try { await rpc('unblock_user', { p_target: d.u }); toast('Membre débloqué'); ACT.setPrivacy(); } catch (e) { toast(errMsg(e)); } };
ACT.setAI = () => openPanel(`<h2>Assistant IA</h2><p class="small" style="line-height:1.55">Quand l'assistant est activé, tes questions et un résumé chiffré de tes voyages (pays, dates, budgets et totaux de dépenses par catégorie) sont envoyés à notre sous-traitant Anthropic pour générer la réponse. Tes notes, tes photos, ton e-mail et tes amis ne sont jamais envoyés. Ces données ne servent pas à entraîner de modèle. Sans activation, l'assistant fonctionne en mode simple, directement sur ton téléphone.</p>
   <button type="button" class="togrow ${SETTINGS.ai_enabled ? 'on' : ''}" id="ai-t"><div><b>Activer l'assistant IA</b><span>10 questions par semaine. Tu peux le désactiver à tout moment</span></div><i class="sw"></i></button>${CLOSE('Fermer')}`, p => {
  p.querySelector('#ai-t').onclick = async e => { const b = e.currentTarget, v = !SETTINGS.ai_enabled; try { await rpc('set_ai_consent', { p_enabled: v }); SETTINGS.ai_enabled = v; writeCache(); b.classList.toggle('on', v); toast(v ? 'Assistant IA activé' : 'Assistant IA désactivé'); if (current === 'ia') renderScope(); } catch (er) { toast(errMsg(er)); } };
}, { nofocus: true });
ACT.setPassword = () => { const hasPw = (ME.app_metadata && (ME.app_metadata.providers || [ME.app_metadata.provider])).includes('email');
  openPanel(`<h2>Changer mon mot de passe</h2>${hasPw ? `<label class="fld"><span>Mot de passe actuel</span><input id="cp-old" type="password" maxlength="72" autocomplete="current-password"></label>` : '<p class="small">Tu te connectes avec Google : tu peux ajouter un mot de passe pour te connecter aussi avec ton e-mail.</p>'}
   <label class="fld"><span>Nouveau mot de passe</span><input id="cp-new" type="password" maxlength="72" autocomplete="new-password"></label><ul class="pwrules" id="cp-r"></ul>
   <button class="btn full" id="cp-ok">Enregistrer<i>${SV.right}</i></button>${CLOSE()}`, p => {
    const n = p.querySelector('#cp-new'), r = () => { p.querySelector('#cp-r').innerHTML = pwRules(n.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); }; n.oninput = r; r();
    p.querySelector('#cp-ok').onclick = async () => { if (!pwOk(n.value)) { toast('Le nouveau mot de passe ne respecte pas les règles'); return; }
      if (hasPw) { const { error } = await sb.auth.signInWithPassword({ email: ME.email, password: p.querySelector('#cp-old').value }); if (error) { toast('Mot de passe actuel incorrect'); return; } }
      const { error } = await sb.auth.updateUser({ password: n.value }); if (error) { toast(authError(error)); return; } closePanel(); toast('Mot de passe modifié'); };
  }); };
ACT.setMfa = async () => { const { data } = await sb.auth.mfa.listFactors(); const f = (data && data.totp || []).find(x => x.status === 'verified');
  if (f) return openPanel(`<h2>Double authentification</h2><p class="small" style="line-height:1.5">Elle est activée : un code de ton application d'authentification t'est demandé à chaque connexion.</p><button class="danger" id="mfa-off" style="margin-top:16px">Désactiver</button>${CLOSE('Fermer')}`, p => {
    p.querySelector('#mfa-off').onclick = () => confirmIn(p, 'Désactiver la double authentification ?', async () => { const { error } = await sb.auth.mfa.unenroll({ factorId: f.id }); if (error) { toast('Pour désactiver, reconnecte-toi avec ton code puis réessaie'); return; } closePanel(); toast('Double authentification désactivée'); }, 'Désactiver'); }, { nofocus: true });
  for (const x of (data && data.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id });
  const { data: en, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Eskalys ' + new Date().toISOString().slice(0, 10) });
  if (error) { toast('Activation impossible pour le moment'); return; }
  openPanel(`<h2>Activer la double authentification</h2><p class="small" style="line-height:1.5">1. Scanne ce code avec une application comme Google Authenticator, 1Password ou Authy.<br>2. Saisis le code à 6 chiffres qu'elle affiche.</p>
   <div class="qr"><img alt="Code QR de configuration" src="${esc(en.totp.qr_code)}"></div><p class="small center">Ou saisis cette clé : <code class="secret">${esc(en.totp.secret)}</code></p>
   <label class="fld"><span>Code à 6 chiffres</span><input id="mfa-c" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
   <button class="btn full" id="mfa-ok">Activer<i>${SV.right}</i></button>${CLOSE()}`, p => {
    p.querySelector('#mfa-ok').onclick = async () => { const code = p.querySelector('#mfa-c').value.replace(/\D/g, ''); const { error: er } = await sb.auth.mfa.challengeAndVerify({ factorId: en.id, code }); if (er) { toast('Code incorrect, réessaie'); return; } closePanel(); toast('Double authentification activée'); };
  }); };
ACT.exportData = () => openPanel(`<h2>Télécharger mes données</h2><p class="small" style="line-height:1.55">Tu reçois un fichier ZIP avec toutes tes données au format JSON (compte, profil, consentements, voyages, dépenses, journal, envies, publications, commentaires, réactions, amis, défis) et toutes tes photos.</p><p class="small" id="ex-st" role="status"></p><button class="btn full" id="ex-ok">Préparer le fichier<i>${SV.down}</i></button>${CLOSE()}`, p => {
  p.querySelector('#ex-ok').onclick = async () => { const st = p.querySelector('#ex-st'), btn = p.querySelector('#ex-ok'); busy(btn, true);
    try { st.textContent = 'Lecture de tes données…'; const data = await rpc('export_my_data'); await loadScript('vendor/jszip.min.js'); const zip = new JSZip();
      // v2.21 : les Messages (partages entre amis) sont dans le même fichier
      if (typeof window.msgExport === 'function') { const m = await window.msgExport(); if (m && data && !data.messages) data.messages = m; }
      zip.file('eskalys-donnees.json', JSON.stringify(data, null, 2));
      zip.file('LISEZMOI.txt', `Export Eskalys du ${new Date().toLocaleString('fr-FR')}\n\neskalys-donnees.json : toutes tes données, au format JSON.\nphotos/ : tes photos originales telles qu'elles sont stockées.\n\nPour toute question : ${CFG.contactEmail || ''}\n`);
      const files = data.media_files || []; let n = 0;
      for (let i = 0; i < files.length; i += 50) { const part = files.slice(i, i + 50); const { data: urls } = await sb.storage.from('media').createSignedUrls(part, 600);
        for (const u of (urls || [])) { if (!u.signedUrl) continue; const r = await fetch(u.signedUrl); if (r.ok) { zip.file('photos/' + u.path.split('/').slice(1).join('/'), await r.blob()); } n++; st.textContent = `Photos : ${n} sur ${files.length}`; } }
      st.textContent = 'Création du fichier…'; const blob = await zip.generateAsync({ type: 'blob' });
      const zname = `eskalys-mes-donnees-${new Date().toISOString().slice(0, 10)}.zip`; if (window.ESK_NATIVE && window.eskSaveFile) { await window.eskSaveFile(blob, zname); st.textContent = 'Fichier prêt.'; busy(btn, false); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = zname; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      st.textContent = 'Fichier téléchargé.'; toast('Tes données sont téléchargées'); }
    catch (e) { st.textContent = 'Export impossible : ' + errMsg(e); }
    busy(btn, false); };
}, { nofocus: true });
ACT.deleteAccount = () => { const hasPw = (ME.app_metadata && (ME.app_metadata.providers || [ME.app_metadata.provider])).includes('email');
  openPanel(`<h2>Supprimer mon compte</h2><p class="small" style="line-height:1.55">Cette action est <b>définitive</b>. Ton compte, tes voyages, tes dépenses, ton journal, tes photos, tes publications, tes commentaires, tes réactions, tes amitiés et tes défis seront effacés immédiatement de nos serveurs. Pense à télécharger tes données avant.</p>
   ${hasPw ? `<label class="fld"><span>Ton mot de passe</span><input id="da-p" type="password" maxlength="72" autocomplete="current-password"></label>` : ''}
   <label class="fld"><span>Écris SUPPRIMER pour confirmer</span><input id="da-c" maxlength="12" autocapitalize="characters" autocomplete="off"></label>
   <button class="danger" id="da-ok" style="margin-top:16px">Supprimer définitivement</button>${CLOSE()}`, p => {
    p.querySelector('#da-ok').onclick = async () => { const btn = p.querySelector('#da-ok');
      if (p.querySelector('#da-c').value.trim().toUpperCase() !== 'SUPPRIMER') { toast('Écris SUPPRIMER pour confirmer'); return; }
      if (hasPw) { const { error } = await sb.auth.signInWithPassword({ email: ME.email, password: p.querySelector('#da-p').value }); if (error) { toast('Mot de passe incorrect'); return; } }
      busy(btn, true); const { data, error } = await sb.functions.invoke('delete-account', { body: { confirm: 'SUPPRIMER' } }); busy(btn, false);
      if (error || !data || !data.deleted) { toast('La suppression a échoué, réessaie ou contacte-nous'); return; }
      wipeLocal(); try { await sb.auth.signOut({ scope: 'local' }); } catch (_) { } started = false; closePanel(); showGate(`<div class="gicon">${SV.check}</div><h2>Compte supprimé</h2><p class="gtext">Ton compte et toutes tes données ont été effacés de nos serveurs. Merci d'avoir voyagé avec Eskalys.</p><button class="gbtn primary" id="bye">Fermer</button>`, g => g.querySelector('#bye').onclick = () => location.replace(location.pathname)); };
  }); };

/* ---------- démarrage ---------- */
(async function boot() {
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) { showGate('<h2>Configuration manquante</h2><p class="gtext">Renseigne js/config.js avec l’adresse et la clé publique de ton projet Supabase.</p>'); return; }
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.ESK_NATIVE) { // pas de service worker dans l'appli des stores : les fichiers y sont déjà
    // nouvelle version en ligne : elle prend la main et la page se recharge une fois, sans rien faire
    const had = !!navigator.serviceWorker.controller; let reloaded = false;
    // la mise à jour attend que l'appli passe en arrière-plan : plus de rechargement (ni d'animation d'ouverture) en pleine utilisation
    const swReload = () => { if (reloaded) return; reloaded = true; try { sessionStorage.setItem('eskalys:quiet', '1'); } catch (_) { } location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || reloaded) return;
      if (document.visibilityState === 'hidden') swReload(); else document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') swReload(); }); });
    navigator.serviceWorker.register('sw.js').then(reg => {
      const check = () => reg.update().catch(() => { });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      setInterval(check, 30 * 60e3);
    }).catch(() => { });
  }
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
  let { data: { session } } = await sb.auth.getSession();
  Promise.all([window.SPLASH || Promise.resolve(), new Promise(r => setTimeout(r, 300))]).then(() => $('splash') && $('splash').classList.add('out'));
  // Liens reçus par e-mail. Le mode « token_hash » marche dans n'importe quel navigateur (appli Gmail, autre téléphone) ;
  // les liens envoyés depuis le tableau de bord Supabase arrivent avec les jetons dans l'adresse.
  const type = q.get('type') || h.get('type'), th = q.get('token_hash'), clean = () => history.replaceState(null, '', location.pathname);
  const isReset = q.has('reset') || type === 'recovery';
  if (q.get('error_code') || h.get('error_code') || q.get('error') || h.get('error')) { clean(); return linkProblem(); }
  if (th && ['recovery', 'signup', 'email', 'invite', 'magiclink', 'email_change'].includes(type)) {
    const { data, error } = await sb.auth.verifyOtp({ token_hash: th, type }); clean();
    if (error) return isNetwork(error) ? showGate('<h2>Pas de connexion</h2><p class="gtext">Reconnecte-toi à internet puis rouvre le lien reçu par e-mail.</p>') : linkProblem();
    session = data.session;
  } else if (!session && h.get('access_token') && h.get('refresh_token')) {
    const { data, error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }); clean();
    if (error) return linkProblem(); session = data.session;
  } else if (!session && q.has('code')) { clean(); if (q.has('confirmed')) { loginForm(); const n = document.querySelector('#li'); if (n) n.insertAdjacentHTML('beforebegin', '<p class="gok">Ton compte est confirmé. Connecte-toi une première fois ici, ensuite tu n’auras plus à le refaire.</p>'); return; } return linkProblem(true); }
  if (isReset && session) return newPasswordForm();
  if (INV_TOKEN) return guestBoot();
  if (session) { if (new URLSearchParams(location.search).has('code')) history.replaceState(null, '', location.pathname); await afterLogin(); if (q.has('confirmed') && typeof toast === 'function') setTimeout(() => toast('Compte confirmé, bienvenue sur Eskalys'), 600); }
  else { let bye = false; try { bye = sessionStorage.getItem('eskalys:bye') === '1'; sessionStorage.removeItem('eskalys:bye'); } catch (_) { }
    if (bye) { loginForm(); if (typeof toast === 'function') setTimeout(() => toast('Tu es déconnecté·e. À bientôt !'), 400); } else welcome(); }
})();
