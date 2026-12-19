/* Eskalys : inscription, connexion, double authentification, conditions d'utilisation,
 * accueil guidé, réglages (confidentialité, sécurité, données) et démarrage de l'appli. */
'use strict';
const TERMS = CFG.termsVersion || '2026-11';
SV.eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const gate = () => $('gate');
function showGate(html, mount) { const g = gate(); g.innerHTML = `<div class="gwrapx"><div class="gbrand"><img class="gbrand-ic" src="icons/app-icon-192.png" alt="" width="26" height="26"><span>Eskalys</span></div>${html}<p class="glegal"><a href="legal/en/cgu.html" target="_blank" rel="noopener">Terms</a> · <a href="legal/en/confidentialite.html" target="_blank" rel="noopener">Privacy</a> · <a href="legal/en/mentions-legales.html" target="_blank" rel="noopener">Legal notice</a></p></div>`; g.hidden = false; document.body.classList.add('gated'); mount && mount(g); const f = g.querySelector('input:not([type=checkbox])'); f && setTimeout(() => f.focus(), 50); }
function hideGate() { gate().hidden = true; gate().innerHTML = ''; document.body.classList.remove('gated'); }
const busy = (btn, on) => { if (!btn) return; btn.disabled = on; btn.classList.toggle('busy', on); };
/** Supabase répond « you can only request this after 42 seconds » : on récupère le nombre. */
const waitSecs = e => { const r = /after (\d+) seconds?/i.exec((e && e.message) || ''); return r ? +r[1] : 0; };
/** Bloque un bouton d'envoi d'e-mail pendant s secondes, avec le temps restant affiché dessus. */
function cooldown(btn, s) { if (!btn || !(s > 0)) return; const txt = btn.dataset.txt || (btn.dataset.txt = btn.textContent); let n = Math.ceil(s); btn.disabled = true;
  const tick = () => { if (!btn.isConnected) return; if (n <= 0) { btn.disabled = false; btn.textContent = txt; return; } btn.textContent = `${txt} (${n} s)`; n--; setTimeout(tick, 1000); }; tick(); }
const pwRules = p => [[p.length >= 10, 'At least 10 characters'], [/[a-z]/.test(p), 'a lowercase letter'], [/[A-Z]/.test(p), 'an uppercase letter'], [/[0-9]/.test(p), 'a number']];
const pwOk = p => pwRules(p).every(r => r[0]);
const hRules = h => [[h.length >= 3, 'At least 3 characters'], [!!h && /^[a-z0-9._]+$/.test(h), 'letters, numbers, dot or underscore']];
const emailOk = e => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(e);
function authError(e) {
  const m = (e && e.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Incorrect email or password.';
  if (m.includes('email not confirmed')) return "Your address isn’t confirmed yet: open the link we sent you by email.";
  if (m.includes('already registered') || m.includes('already been registered')) return 'This account can’t be created. If you already have one, log in.';
  const w = waitSecs(e); if (w) return `For your security, wait ${w} seconds before asking for another email.`;
  if (m.includes('email rate limit')) return "Lots of emails were sent in a short time. Try again in a moment, or use the latest link you received.";
  if (m.includes('rate limit') || m.includes('too many') || (e && e.status === 429)) return 'Too many attempts. Wait a few minutes before trying again.';
  if (m.includes('expired') || m.includes('invalid') && m.includes('link') || m.includes('session missing')) return "This link is no longer valid: it has already been used or it has expired. Ask for a new link.";
  if (m.includes('different from the old') || m.includes('same password')) return "Choose a password different from your old one.";
  if (m.includes('weak') || m.includes('password should')) return 'Password too weak: 10 characters with an uppercase letter, a lowercase letter and a number.';
  if (isNetwork(e)) return 'No internet connection.';
  return 'Something went wrong, please try again.';
}
const googleBtn = () => CFG.googleEnabled ? `<button class="gbtn google" data-auth="google" type="button"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continue with Google</button>${appleBtn()}<div class="gor"><span>or</span></div>` : (CFG.appleEnabled ? appleBtn() + '<div class="gor"><span>or</span></div>' : '');
const appleBtn = () => CFG.appleEnabled ? `<button class="gbtn apple" data-auth="apple" type="button"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.3.8 1.4 0 2.3-1.2 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1.1-2.8-4.2zM14 5.3c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z"/></svg>Continue with Apple</button>` : '';

/* ---------- écrans d'accès ---------- */
function welcome() {
  const shot = (n, alt) => `<figure class="lp-ph"><img src="icons/landing/${n}.webp" alt="${alt}" loading="lazy" decoding="async" width="270" height="585"></figure>`;
  const cta = `<div class="lp-cta"><button class="gbtn primary" data-auth="signup">Create an account</button><button class="gbtn" data-auth="login">I already have an account</button>${(googleBtn() || appleBtn()).replace('<div class="gor"><span>or</span></div>', '')}</div>`;
  const feat = (n, k, t, d, alt) => `<section class="lp-f ${k}"><div class="lp-tx"><h2>${t}</h2><p>${d}</p></div>${shot(n, alt)}</section>`;
  showGate(`<div class="lp">
    <section class="lp-hero"><h1>Your trips,<br>your story.</h1><p>The travel journal that keeps your memories, your photos and your budget in one place, from planning to coming home. Private by default, shared with your friends if you want.</p>${cta}${shot('home', "The Eskalys home screen with your trips")}</section>
    ${feat('carnet', '', 'A journal you can flip through', 'Every trip becomes a leather-bound journal. Write about your day anywhere on the page, stick in your photos, pick fonts, frames, stickers and decorations, then turn the pages like real paper.', 'A travel journal open in Eskalys')}
    ${feat('budget', 'r', 'Your budget, stress-free', 'Log an expense in two seconds, in euros or in the local currency. Eskalys converts it, spreads hotel nights, tells you how much you have left per day and warns you when a category gets out of hand. In a group, everyone sees who owes what to whom.', 'Tracking a travel budget')}
    ${feat('carte', '', 'Your world map', 'All your trips on a 3D globe or a flat map: the countries you’ve visited, the ones you dream of, what each trip cost you and your wish list by country.', 'The world map of your trips')}
    ${feat('defis', 'r', 'With friends, and a bit of a challenge', 'Share your albums, react to your friends’ memories and send them photo challenges: in a group, everyone votes for the best one. Group missions, points, badges and a leaderboard among friends.', 'Photo challenges between friends')}
    <section class="lp-more"><h2>And for everything else</h2><ul><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 3h6"/></svg><span><b>Get ready to leave</b>Countdown, weather and local time at your destination, and all your documents stored in the trip: tickets, bookings, insurance.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 16h6"/></svg><span><b>Your stamp passport</b>A stamp for every country you visit, in a real booklet you can flip through. Keep it for yourself or show it to your friends.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6L20 9.5l-4 4 1 5.5-5-2.7-5 2.7 1-5.5-4-4 5.4-.9z"/></svg><span><b>Tips and simulator</b>The must-sees of every country, destination ideas for your budget and dates, and a simulation of your trip before you leave.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3-5.5 6.5-5.5s6 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.7c1.8.7 2.8 2.4 3 5.3"/></svg><span><b>In a group</b>Shared expenses, paying each other back, group missions and “how much it really costs” per person.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M15 3h6v6M21 3l-9 9"/></svg><span><b>An assistant that gives you advice</b>It compares destinations, estimates a budget and answers your travel questions.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1"/></svg><span><b>Even offline</b>Write, add your photos and your expenses in mid-flight: everything syncs when you’re back online.</span></li></ul></section>
    <section class="lp-priv"><h2>Your data stays yours</h2><ul>
      <li>${SV.lock}<span><b>Private by default</b>For every album or post, you choose: only you, your friends or everyone.</span></li>
      <li>${SV.wallet}<span><b>Your expenses are never shown</b>Unless you attach a summary to a post yourself.</span></li>
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg><span><b>Get it all back, erase it all</b>Download all your data or delete your account whenever you want. No ads, no trackers.</span></li></ul></section>
    <section class="lp-end"><h2>Ready for your next stop?</h2>${cta}</section></div>`, bindAuth);
}
function signupForm(prefill = {}) {
  showGate(`<button class="gback" data-auth="welcome" aria-label="Back">${SV.back}</button><h2>Create an account</h2>${googleBtn()}
    <form id="su" novalidate><label class="hp" aria-hidden="true">Site web<input id="su-web" name="website" type="text" tabindex="-1" autocomplete="off"></label>
      <label class="fld"><span>First name or display name</span><input id="su-n" maxlength="40" autocomplete="given-name" required value="${esc(prefill.n || '')}"></label>
      <label class="fld"><span>Username (so your friends can find you)</span><div class="handle"><b>@</b><input id="su-h" maxlength="24" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="e.g. sarah.travels" value="${esc(prefill.h || '')}"></div><ul class="pwrules" id="su-hr" aria-live="polite"></ul></label>
      <label class="fld"><span>Email</span><input id="su-e" type="email" maxlength="254" autocomplete="email" required value="${esc(prefill.e || '')}"></label>
      <label class="fld"><span>Password</span><div class="pw"><input id="su-p" type="password" maxlength="72" autocomplete="new-password" required><button type="button" class="eye" data-auth="eye" aria-label="Show password">${SV.eye}</button></div></label>
      <ul class="pwrules" id="su-r"></ul>
      <label class="check"><input type="checkbox" id="su-age"><span>I am 15 or older.</span></label>
      <label class="check"><input type="checkbox" id="su-cgu"><span>I accept the <a href="legal/en/cgu.html" target="_blank" rel="noopener">conditions d'utilisation</a> and I have read the <a href="legal/en/confidentialite.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>
      <p class="gerr" id="su-err" role="alert"></p>
      <button class="gbtn primary" id="su-ok">Create my account</button>
    </form><p class="gswitch">Already have an account? <button data-auth="login" class="lnk">Log in</button></p>`, g => {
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
      if (g.querySelector('#su-web').value || Date.now() - shownAt < 3000) { const e0 = g.querySelector('#su-e').value.trim().toLowerCase(); return checkEmail(e0 || 'your address'); }
      const n = g.querySelector('#su-n').value.trim(), h = g.querySelector('#su-h').value.trim(), e = g.querySelector('#su-e').value.trim().toLowerCase(), pw = p.value, err = g.querySelector('#su-err');
      err.textContent = '';
      if (!n) return err.textContent = 'Enter your first name.';
      if (!/^[a-z0-9._]{3,24}$/.test(h)) { g.querySelector('#su-h').focus(); return err.textContent = 'Your username must be at least 3 characters long.'; }
      if (!emailOk(e)) return err.textContent = 'Invalid email address.';
      if (!pwOk(pw)) return err.textContent = 'The password doesn’t meet the rules.';
      if (!g.querySelector('#su-age').checked) return err.textContent = 'Eskalys is for people aged 15 or older.';
      if (!g.querySelector('#su-cgu').checked) return err.textContent = "You must accept the terms of use.";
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
  showGate(`<div class="gicon">${SV.send}</div><h2>Check your inbox</h2><p class="gtext">We sent a confirmation link to <b>${esc(email)}</b>. Open it to activate your account, then come back here.</p><p class="gtext small">Nothing after a minute? Check your spam or junk folder (especially with Hotmail or Outlook).</p>
    <button class="gbtn primary" data-auth="login">I’ve confirmed, log me in</button><button class="gbtn" id="ce-again">Resend the email</button><p class="gerr" id="ce-msg" role="status"></p>`, g => {
    bindAuth(g);
    const again = g.querySelector('#ce-again'); cooldown(again, 60);
    again.onclick = async () => { busy(again, true); const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: CONFIRM_URL() } }); busy(again, false);
      g.querySelector('#ce-msg').textContent = error ? authError(error) : "Email sent again. It can take a minute to arrive: use the most recent one, the old one no longer works.";
      cooldown(again, error ? waitSecs(error) : 60); };
  });
}
function loginForm() {
  showGate(`<button class="gback" data-auth="welcome" aria-label="Back">${SV.back}</button><h2>Log in</h2>${googleBtn()}
    <form id="li" novalidate><label class="fld"><span>Email</span><input id="li-e" type="email" maxlength="254" autocomplete="email" required></label>
      <label class="fld"><span>Password</span><div class="pw"><input id="li-p" type="password" maxlength="72" autocomplete="current-password" required><button type="button" class="eye" data-auth="eye" aria-label="Show password">${SV.eye}</button></div></label>
      <p class="gerr" id="li-err" role="alert"></p><button class="gbtn primary" id="li-ok">Log in</button></form>
    <p class="gswitch"><button data-auth="forgot" class="lnk">Forgot your password?</button></p><p class="gswitch">No account yet? <button data-auth="signup" class="lnk">Create an account</button></p>`, g => {
    bindAuth(g);
    g.querySelector('#li').onsubmit = async ev => { ev.preventDefault(); const e = g.querySelector('#li-e').value.trim().toLowerCase(), pw = g.querySelector('#li-p').value, err = g.querySelector('#li-err'); err.textContent = '';
      if (!emailOk(e) || !pw) return err.textContent = 'Enter your email and your password.';
      const btn = g.querySelector('#li-ok'); busy(btn, true);
      const { error } = await sb.auth.signInWithPassword({ email: e, password: pw }); busy(btn, false);
      if (error) return err.textContent = authError(error);
      await afterLogin(); };
  });
}
function forgotForm() {
  showGate(`<button class="gback" data-auth="login" aria-label="Back">${SV.back}</button><h2>Forgotten password</h2><p class="gtext">Enter your email: if an account exists, you’ll get a link to choose a new password.</p>
    <form id="fo" novalidate><label class="fld"><span>Email</span><input id="fo-e" type="email" maxlength="254" autocomplete="email"></label><p class="gerr" id="fo-err" role="status"></p><button class="gbtn primary" id="fo-ok">Get the link</button></form>`, g => {
    bindAuth(g);
    g.querySelector('#fo').onsubmit = async ev => { ev.preventDefault(); const e = g.querySelector('#fo-e').value.trim().toLowerCase(), m = g.querySelector('#fo-err'); if (!emailOk(e)) return m.textContent = 'Invalid email address.';
      const btn = g.querySelector('#fo-ok'); busy(btn, true); const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: (CFG.siteUrl || location.origin) + '/?reset=1' }); busy(btn, false);
      // pour ne pas révéler qui a un compte, on n'affiche une erreur que si l'envoi a été bloqué ou s'il n'y a pas de réseau
      if (error && (error.status === 429 || isNetwork(error))) { m.textContent = authError(error); cooldown(btn, waitSecs(error)); return; }
      m.textContent = "If an account exists for this address, an email is on its way. It can take a minute to arrive, remember to check your spam folder. No need to ask for another one: open the link you received.";
      cooldown(btn, 60); };
  });
}
/** Lien reçu par e-mail qui ne marche plus (déjà servi, expiré, ou ouvert dans un autre navigateur). */
function linkProblem(otherBrowser) {
  showGate(`<div class="gicon">${SV.lock}</div><h2>This link is no longer valid</h2><p class="gtext">${otherBrowser ? "This link was opened in a different browser from the one you requested it in. Ask for a new link from this phone." : "It may have already been used, or it has expired. Ask for a new link, or log in if you know your password."}</p>
    <button class="gbtn primary" data-auth="forgot">Get a new link</button><button class="gbtn" data-auth="login">Log me in</button>`, bindAuth);
}
function newPasswordForm() {
  showGate(`<h2>New password</h2><form id="np" novalidate><label class="fld"><span>New password</span><div class="pw"><input id="np-p" type="password" maxlength="72" autocomplete="new-password"><button type="button" class="eye" data-auth="eye" aria-label="Show password">${SV.eye}</button></div></label><ul class="pwrules" id="np-r"></ul><p class="gerr" id="np-err" role="alert"></p><button class="gbtn primary" id="np-ok">Save</button></form>`, g => {
    bindAuth(g); const p = g.querySelector('#np-p'), rules = () => { g.querySelector('#np-r').innerHTML = pwRules(p.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); }; p.oninput = rules; rules();
    g.querySelector('#np').onsubmit = async ev => { ev.preventDefault(); if (!pwOk(p.value)) return g.querySelector('#np-err').textContent = 'The password doesn’t meet the rules.';
      const { error } = await sb.auth.updateUser({ password: p.value }); if (error) return g.querySelector('#np-err').textContent = authError(error);
      history.replaceState(null, '', location.pathname); toast('Password changed'); await afterLogin(); };
  });
}
async function mfaForm() {
  const { data } = await sb.auth.mfa.listFactors(); const f = (data && data.totp || []).find(x => x.status === 'verified'); if (!f) return afterLogin(true);
  showGate(`<div class="gicon">${SV.lock}</div><h2>Two-factor authentication</h2><p class="gtext">Enter the 6-digit code shown in your authenticator app.</p>
    <form id="mf" novalidate><input id="mf-c" class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-label="Code"><p class="gerr" id="mf-err" role="alert"></p><button class="gbtn primary" id="mf-ok">Confirm</button></form><p class="gswitch"><button data-auth="logout" class="lnk">Log out</button></p>`, g => {
    bindAuth(g);
    g.querySelector('#mf').onsubmit = async ev => { ev.preventDefault(); const code = g.querySelector('#mf-c').value.replace(/\D/g, ''); if (code.length !== 6) return g.querySelector('#mf-err').textContent = 'The code has 6 digits.';
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code }); if (error) return g.querySelector('#mf-err').textContent = 'Incorrect or expired code.';
      await afterLogin(true); };
  });
}
function termsScreen() {
  let pend = {}; try { pend = JSON.parse(sessionStorage.getItem('escale:pending-terms') || '{}'); } catch (_) { }
  const update = SETTINGS && SETTINGS.terms_version && SETTINGS.terms_version !== TERMS;
  const prov = ME && ME.app_metadata && ME.app_metadata.provider, oauthNew = !update && prov && prov !== 'email';
  showGate(`<h2>${update ? 'Our terms are changing' : 'Before you start'}</h2><p class="gtext">${update ? "Please read and accept the new version to continue." : 'A few quick choices about your data. You can change them at any time in the settings.'}</p>
    <div class="gcard"><b>What we do with your data</b><ul><li>Your trips, expenses and notes are private by default.</li><li>For every post and every album, you choose who can see it.</li><li>We don’t sell your data and there are no ads.</li><li>You can download or erase all your data whenever you want.</li></ul></div>
    ${oauthNew ? `<label class="fld"><span>Your username (so your friends can find you)</span><div class="handle"><b>@</b><input id="tm-h" maxlength="24" autocapitalize="none" spellcheck="false" value="${esc((PROFILE && PROFILE.handle) || '')}"></div><ul class="pwrules" id="tm-hr" aria-live="polite"></ul></label>` : ''}
    <label class="check"><input type="checkbox" id="tm-age" ${pend.age ? 'checked' : ''}><span>I am 15 or older.</span></label>
    <label class="check"><input type="checkbox" id="tm-cgu" ${pend.v === TERMS ? 'checked' : ''}><span>I accept the <a href="legal/en/cgu.html" target="_blank" rel="noopener">conditions d'utilisation</a> and I have read the <a href="legal/en/confidentialite.html" target="_blank" rel="noopener">privacy policy</a>.</span></label>
    <label class="check"><input type="checkbox" id="tm-disc" checked><span>My friends can find me by searching for my name or my username. <small>(optional)</small></span></label>
    <p class="gerr" id="tm-err" role="alert"></p><button class="gbtn primary" id="tm-ok">Continue</button><p class="gswitch"><button data-auth="logout" class="lnk">Log out</button></p>`, g => {
    bindAuth(g);
    const hi = g.querySelector('#tm-h'); if (hi) { const hr = () => { g.querySelector('#tm-hr').innerHTML = hRules(hi.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); };
      hi.oninput = () => { hi.value = hi.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); hr(); }; hr(); }
    g.querySelector('#tm-ok').onclick = async () => { const err = g.querySelector('#tm-err');
      if (hi && !/^[a-z0-9._]{3,24}$/.test(hi.value)) { hi.focus(); return err.textContent = 'Your username must be at least 3 characters long.'; }
      if (!g.querySelector('#tm-age').checked) return err.textContent = 'Eskalys is for people aged 15 or older.';
      if (!g.querySelector('#tm-cgu').checked) return err.textContent = "You must accept the terms of use to continue.";
      try { if (hi && PROFILE && hi.value !== PROFILE.handle) await rpc('set_handle', { p_handle: hi.value });
        await rpc('accept_terms', { p_version: TERMS, p_age_ok: true, p_discoverable: g.querySelector('#tm-disc').checked }); try { sessionStorage.removeItem('escale:pending-terms'); } catch (_) { }
        await loadProfile(); await afterLogin(true); } catch (e) { err.textContent = errMsg(e); } };
  });
}
const SLIDES = [
  ['Your travel journals', 'One journal per trip: pages of memories, photos and places, day after day.', SV.book],
  ['Your budget, live', 'Log an expense in two seconds, in euros or in the local currency. Eskalys tells you how much you have left per day.', SV.wallet],
  ['Share, your way', 'Post your memories for your friends or for everyone, send them photo challenges. Nothing is public unless you choose.', SV.users],
];
function onboarding(i = 0) {
  const [t, d, ic] = SLIDES[i];
  showGate(`<div class="slide1"><div class="gicon big">${ic}</div><h2>${t}</h2><p class="gtext">${d}</p></div><div class="sdots">${SLIDES.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="gbtn primary" id="ob-next">${i < SLIDES.length - 1 ? 'Next' : 'Create my first trip'}</button>${i < SLIDES.length - 1 ? '<button class="gbtn" id="ob-skip">Skip</button>' : ''}`, g => {
    const done = async () => { await sb.from('account_settings').update({ onboarding_done: true }).eq('user_id', ME.id); SETTINGS.onboarding_done = true; writeCache(); hideGate(); go('home'); if (!S.trips.length) setTimeout(() => tripSheet(), 300); };
    g.querySelector('#ob-next').onclick = () => i < SLIDES.length - 1 ? onboarding(i + 1) : done();
    const sk = g.querySelector('#ob-skip'); if (sk) sk.onclick = async () => { await sb.from('account_settings').update({ onboarding_done: true }).eq('user_id', ME.id); SETTINGS.onboarding_done = true; hideGate(); go('home'); };
  });
}
function bindAuth(g) { g.querySelectorAll('[data-auth]').forEach(b => b.onclick = async e => { e.preventDefault(); const a = b.dataset.auth;
  if (a === 'welcome') welcome(); else if (a === 'signup') signupForm(); else if (a === 'login') loginForm(); else if (a === 'forgot') forgotForm();
  else if (a === 'logout') logout();
  else if (a === 'eye') { const i = b.parentNode.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password'); }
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
  catch (e) { if (cache && isNetwork(e)) { PROFILE = cache.PROFILE; SETTINGS = cache.SETTINGS; S.user = (PROFILE.display_name || '').split(' ')[0]; setOnline(false); } else { toast('Can’t connect to the server'); return welcome(); } }
  if (typeof syncLang === 'function' && syncLang(SETTINGS)) return; // langue du compte différente : la page dans la bonne langue prend le relais
  if (!SETTINGS.terms_accepted_at || SETTINGS.terms_version !== TERMS) return termsScreen();
  if (!offlineStart && typeof needsSignupQuestions === 'function' && needsSignupQuestions()) return signupQuestions();
  if (typeof curLoad === 'function') curLoad();
  if (cache && cache.SNAP) { S = { user: S.user, trips: cache.S.trips, envies: cache.S.envies }; SNAP = cache.SNAP; }
  try { if (cache && hasPending()) await sync(); await loadData(); } catch (e) { console.warn('chargement', e); if (!cache) { toast('Your journals can’t be loaded. Check your connection.'); } setOnline(!isNetwork(e)); }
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
  openPanel(`<h2>Settings</h2><p class="small">${esc(PROFILE.display_name)}, @${esc(PROFILE.handle)} · ${esc(ME.email || '')}</p>
   <p class="setsec">Profile and privacy</p><div class="menulist">
    <button data-act="editProfile">${SV.edit}Edit my profile</button>
    <button data-act="setNotifs">${SV.bell}Notifications</button>
    <button data-act="setTheme">${SV.spark}Appearance<span class="small" style="margin-left:auto">${{ auto: 'automatic', light: 'light', dark: 'dark' }[themePref()]}</span></button>
    <button data-act="setCur">${SV.wallet || SV.spark}Currency<span class="small" style="margin-left:auto">${esc(typeof dispCur === 'function' ? dispCur() : 'EUR')}</span></button>
    <button data-act="setLang">${SV.globeS || SV.globe || SV.spark}Language<span class="small" style="margin-left:auto">${LANG === 'en' ? 'English' : 'Français'}</span></button>
    <button data-act="setPrivacy">${SV.lock}Privacy</button>
    <button data-act="setAI">${SV.spark}AI assistant<span class="small" style="margin-left:auto">${SETTINGS.ai_enabled ? 'on' : 'off'}</span></button>
    <button data-act="homeSet">${SV.pin}Where I live<span class="small" style="margin-left:auto">${esc(homeOf().n)}</span></button>
    <button data-act="passSet">${SV.globe || SV.pin}My passport<span class="small" style="margin-left:auto">${esc((COUNTRIES[myPassport()] || {}).n || myPassport())}</span></button></div>
   <p class="setsec">Your feedback</p><div class="menulist">
    <button data-act="rateApp">${SV.star}Rate the app</button>
    <button data-act="feedback">${SV.edit}Give feedback or suggest an improvement</button></div>
   <p class="setsec">Security</p><div class="menulist">
    <button data-act="setPassword">${SV.lock}Change my password</button>
    <button data-act="setMfa">${SV.check}Two-factor authentication</button>
    <button data-act="logoutAll">${SV.users}Log out of all devices</button></div>
   <p class="setsec">My data</p><div class="menulist">
    <button data-act="exportData">${SV.down}Download all my data</button>
    <button data-act="deleteAccount" class="red">${SV.trash}Delete my account</button></div>
   <p class="setsec">Information</p><div class="menulist">
    <a href="legal/en/confidentialite.html" target="_blank" rel="noopener">${SV.page}Privacy policy</a>
    <a href="legal/en/cgu.html" target="_blank" rel="noopener">${SV.page}Terms of use</a>
    <a href="legal/en/mentions-legales.html" target="_blank" rel="noopener">${SV.page}Legal notice</a>
    <button data-act="faq">${SV.spark}Help and FAQ</button>
    <button data-act="guide">${SV.book}See the discovery guide again</button>
    <a href="mailto:${esc(CFG.contactEmail || '')}">${SV.send}Contact us</a></div>
   <p class="setmeta">A copy of your journals (${ko} KB) is kept on this device so it works offline. It’s erased when you log out.</p>
   <button class="danger" data-act="logout">Log out</button>${CLOSE('Close')}`, null, { nofocus: true }); };
ACT.logout = () => logout();
ACT.setTheme = () => { const cur = themePref();
  openPanel(`<h2>Appearance</h2><p class="small">Eskalys is light by default. “Automatic” follows your phone’s setting. Your journal always keeps its paper look.</p>
    <div class="theme-opts">${[['light', 'l', 'Light'], ['dark', 'd', 'Dark'], ['auto', 'a', 'Automatic']].map(([k, c, n]) => `<button class="${c} ${cur === k ? 'on' : ''}" data-act="pickTheme" data-v="${k}"><span class="sw2"></span>${n}</button>`).join('')}</div>${CLOSE('Close')}`, null, { nofocus: true }); };
ACT.pickTheme = d => { setTheme(d.v); document.querySelectorAll('.theme-opts button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); };
const FAQ = [
  ['How do I create a trip?', 'Tap the green + button, then “A new trip”. Choose the country, the dates and your budget: a journal is created with its diary, its photos and its expenses.'],
  ['How do I log an expense in another currency?', 'In “Add an expense”, choose the country’s currency: Eskalys converts it to euros at today’s rate. You can also spread a hotel over several nights or over the whole stay.'],
  ['Who can see my photos and my expenses?', 'Everything is private by default. For every album or post, you choose: only you, your friends or everyone. Your expenses and your budget are never shown, unless you attach the summary to a post yourself.'],
  ['How do I write in my journal?', 'Open the journal, tap a page to open it full screen, then tap an empty spot to write. The Style, Photo and Sticker buttons decorate the page.'],
  ['Does Eskalys work offline?', 'Yes. Your journals stay on your phone and your new expenses are sent as soon as you’re back online. Pull the screen down to refresh.'],
  ['Which devices can I use Eskalys on?', 'Eskalys is available on the App Store for iPhone and on Google Play for Android. Log in with the same account on several phones: your journals follow you everywhere.'],
  ['How does the assistant work?', 'In simple mode, it answers directly on your phone. If you turn on the AI assistant in your profile, it can compare destinations and estimate a budget from your trip totals. The AI assistant answers 10 questions a week: the counter is shown under your question.'],
  ['How do challenges work?', 'Challenge one or more friends: a place to photograph before time runs out. In a group, everyone posts their photo and the group votes for the best one. You earn 10 points per challenge completed, 5 more if you do it within 24 h, 15 if your photo wins, and badges along the way.'],
  ['Do my friends know when I’m travelling?', 'Only if you share the trip’s album with them: during its dates, they see that you’re travelling in that country and can send you a challenge. A private album is never shown.'],
  ['I forgot my password, what do I do?', 'On the login screen, tap “Forgot your password?” and enter your email. Open the link you receive (one is enough, no need to ask again) and choose your new password. If the link no longer works, the app offers to send you a new one.'],
  ['How do I get or delete my data?', 'Profile, then “Download all my data” for a full copy, or “Delete my account” to erase everything for good.']
];
ACT.faq = () => openPanel(`<h2>Help</h2><p class="small">Answers to the most frequently asked questions.</p><div class="faq">${FAQ.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('')}</div>
  <p class="small" style="margin-top:14px">Another question? <a href="mailto:${esc(CFG.contactEmail || '')}">Write to us</a>, we reply quickly.</p>${CLOSE('Close')}`, null, { nofocus: true });
ACT.logoutAll = () => openPanel(`<h2>Log out of all devices?</h2><p class="small" style="line-height:1.5">You’ll be logged out everywhere, including here. Useful if you lost a phone or used a shared computer.</p><button class="danger" data-act="logoutAllOk" style="margin-top:16px">Log out everywhere</button>${CLOSE()}`, null, { nofocus: true });
ACT.logoutAllOk = () => logout('global');
ACT.setPrivacy = async () => { const { data: bl } = await sb.from('blocks').select('blocked_id, created_at'); const ids = (bl || []).map(b => b.blocked_id);
  const prof = ids.length ? (await sb.from('profiles').select('id,display_name,handle,avatar_path').in('id', ids)).data || [] : [];
  openPanel(`<h2>Privacy</h2>
   <button type="button" class="togrow ${PROFILE.discoverable ? 'on' : ''}" id="pv-disc"><div><b>Show up in search</b><span>Your friends can find you by your name or your username</span></div><i class="sw"></i></button>
   <p class="small" style="margin-top:14px">Default visibility of your posts: <b>${VIS[SETTINGS.default_visibility].n}</b>. You can change it in “Edit my profile”, and for each post.</p>
   <p class="small" style="margin-top:8px">Your albums stay private until you choose “Friends” or “Public” on each one. The details of your expenses are never visible to others.</p>
   <button type="button" class="togrow ${SETTINGS.share_costs ? 'on' : ''}" id="pv-cost"><div><b>Share the total of my trips</b><span>Your friends planning the same country see the total, the number of people and the length, never the details</span></div><i class="sw"></i></button>
   <p class="setsec">Blocked accounts</p><div class="flist">${prof.map(u => `<div class="frow">${avatar(u)}<div class="m"><b>${esc(u.display_name)}</b><span>@${esc(u.handle)}</span></div><button class="btn2" data-act="unblock" data-u="${u.id}">Unblock</button></div>`).join('') || '<p class="small">None.</p>'}</div>${CLOSE('Close')}`, p => {
    p.querySelector('#pv-cost').onclick = async e => { const b = e.currentTarget, v = !SETTINGS.share_costs; const { error } = await sb.from('account_settings').update({ share_costs: v }).eq('user_id', ME.id); if (error) { toast('Setting not saved'); return; } SETTINGS.share_costs = v; b.classList.toggle('on', v); toast(v ? 'Your trip totals are shared with your friends' : 'Your trip totals are no longer shared'); };
    p.querySelector('#pv-disc').onclick = async e => { const b = e.currentTarget, v = !PROFILE.discoverable; try { await rpc('set_discoverable', { p_value: v }); PROFILE.discoverable = v; b.classList.toggle('on', v); toast(v ? 'You show up in search' : 'You no longer show up in search'); } catch (er) { toast(errMsg(er)); } };
  }, { nofocus: true }); };
ACT.unblock = async d => { try { await rpc('unblock_user', { p_target: d.u }); toast('Member unblocked'); ACT.setPrivacy(); } catch (e) { toast(errMsg(e)); } };
ACT.setAI = () => openPanel(`<h2>AI assistant</h2><p class="small" style="line-height:1.55">When the assistant is on, your questions and a numerical summary of your trips (countries, dates, budgets and expense totals by category) are sent to our subcontractor Anthropic to generate the answer. Your notes, your photos, your email and your friends are never sent. This data is not used to train any model. When it’s off, the assistant works in simple mode, directly on your phone.</p>
   <button type="button" class="togrow ${SETTINGS.ai_enabled ? 'on' : ''}" id="ai-t"><div><b>Turn on the AI assistant</b><span>10 questions a week. You can turn it off at any time</span></div><i class="sw"></i></button>${CLOSE('Close')}`, p => {
  p.querySelector('#ai-t').onclick = async e => { const b = e.currentTarget, v = !SETTINGS.ai_enabled; try { await rpc('set_ai_consent', { p_enabled: v }); SETTINGS.ai_enabled = v; writeCache(); b.classList.toggle('on', v); toast(v ? 'AI assistant on' : 'AI assistant off'); if (current === 'ia') renderScope(); } catch (er) { toast(errMsg(er)); } };
}, { nofocus: true });
ACT.setPassword = () => { const hasPw = (ME.app_metadata && (ME.app_metadata.providers || [ME.app_metadata.provider])).includes('email');
  openPanel(`<h2>Change my password</h2>${hasPw ? `<label class="fld"><span>Current password</span><input id="cp-old" type="password" maxlength="72" autocomplete="current-password"></label>` : '<p class="small">You log in with Google: you can add a password so you can also log in with your email.</p>'}
   <label class="fld"><span>New password</span><input id="cp-new" type="password" maxlength="72" autocomplete="new-password"></label><ul class="pwrules" id="cp-r"></ul>
   <button class="btn full" id="cp-ok">Save<i>${SV.right}</i></button>${CLOSE()}`, p => {
    const n = p.querySelector('#cp-new'), r = () => { p.querySelector('#cp-r').innerHTML = pwRules(n.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); }; n.oninput = r; r();
    p.querySelector('#cp-ok').onclick = async () => { if (!pwOk(n.value)) { toast('The new password doesn’t meet the rules'); return; }
      if (hasPw) { const { error } = await sb.auth.signInWithPassword({ email: ME.email, password: p.querySelector('#cp-old').value }); if (error) { toast('Incorrect current password'); return; } }
      const { error } = await sb.auth.updateUser({ password: n.value }); if (error) { toast(authError(error)); return; } closePanel(); toast('Password changed'); };
  }); };
ACT.setMfa = async () => { const { data } = await sb.auth.mfa.listFactors(); const f = (data && data.totp || []).find(x => x.status === 'verified');
  if (f) return openPanel(`<h2>Two-factor authentication</h2><p class="small" style="line-height:1.5">It’s on: a code from your authenticator app is asked for every time you log in.</p><button class="danger" id="mfa-off" style="margin-top:16px">Turn off</button>${CLOSE('Close')}`, p => {
    p.querySelector('#mfa-off').onclick = () => confirmIn(p, 'Turn off two-factor authentication?', async () => { const { error } = await sb.auth.mfa.unenroll({ factorId: f.id }); if (error) { toast('To turn it off, log in again with your code then try again'); return; } closePanel(); toast('Two-factor authentication turned off'); }, 'Turn off'); }, { nofocus: true });
  for (const x of (data && data.all || []).filter(x => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id });
  const { data: en, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Eskalys ' + new Date().toISOString().slice(0, 10) });
  if (error) { toast('Can’t turn it on right now'); return; }
  openPanel(`<h2>Turn on two-factor authentication</h2><p class="small" style="line-height:1.5">1. Scan this code with an app like Google Authenticator, 1Password or Authy.<br>2. Enter the 6-digit code it shows.</p>
   <div class="qr"><img alt="Setup QR code" src="${esc(en.totp.qr_code)}"></div><p class="small center">Or enter this key: <code class="secret">${esc(en.totp.secret)}</code></p>
   <label class="fld"><span>6-digit code</span><input id="mfa-c" class="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>
   <button class="btn full" id="mfa-ok">Turn on<i>${SV.right}</i></button>${CLOSE()}`, p => {
    p.querySelector('#mfa-ok').onclick = async () => { const code = p.querySelector('#mfa-c').value.replace(/\D/g, ''); const { error: er } = await sb.auth.mfa.challengeAndVerify({ factorId: en.id, code }); if (er) { toast('Incorrect code, try again'); return; } closePanel(); toast('Two-factor authentication turned on'); };
  }); };
ACT.exportData = () => openPanel(`<h2>Download my data</h2><p class="small" style="line-height:1.55">You get a ZIP file with all your data in JSON format (account, profile, consents, trips, expenses, journal, wishes, posts, comments, reactions, friends, challenges) and all your photos.</p><p class="small" id="ex-st" role="status"></p><button class="btn full" id="ex-ok">Prepare the file<i>${SV.down}</i></button>${CLOSE()}`, p => {
  p.querySelector('#ex-ok').onclick = async () => { const st = p.querySelector('#ex-st'), btn = p.querySelector('#ex-ok'); busy(btn, true);
    try { st.textContent = 'Reading your data…'; const data = await rpc('export_my_data'); await loadScript('vendor/jszip.min.js'); const zip = new JSZip();
      // v2.21 : les Messages (partages entre amis) sont dans le même fichier
      if (typeof window.msgExport === 'function') { const m = await window.msgExport(); if (m && data && !data.messages) data.messages = m; }
      zip.file('eskalys-donnees.json', JSON.stringify(data, null, 2));
      zip.file('README.txt', `Eskalys export from ${new Date().toLocaleString('en-GB')}\n\neskalys-donnees.json: all your data, in JSON format.\nphotos/: your original photos as they are stored.\n\nFor any question: ${CFG.contactEmail || ''}\n`);
      const files = data.media_files || []; let n = 0;
      for (let i = 0; i < files.length; i += 50) { const part = files.slice(i, i + 50); const { data: urls } = await sb.storage.from('media').createSignedUrls(part, 600);
        for (const u of (urls || [])) { if (!u.signedUrl) continue; const r = await fetch(u.signedUrl); if (r.ok) { zip.file('photos/' + u.path.split('/').slice(1).join('/'), await r.blob()); } n++; st.textContent = `Photos: ${n} of ${files.length}`; } }
      st.textContent = 'Creating the file…'; const blob = await zip.generateAsync({ type: 'blob' });
      const zname = `eskalys-mes-donnees-${new Date().toISOString().slice(0, 10)}.zip`; if (window.ESK_NATIVE && window.eskSaveFile) { await window.eskSaveFile(blob, zname); st.textContent = 'File ready.'; busy(btn, false); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = zname; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      st.textContent = 'File downloaded.'; toast('Your data has been downloaded'); }
    catch (e) { st.textContent = 'Export failed: ' + errMsg(e); }
    busy(btn, false); };
}, { nofocus: true });
ACT.deleteAccount = () => { const hasPw = (ME.app_metadata && (ME.app_metadata.providers || [ME.app_metadata.provider])).includes('email');
  openPanel(`<h2>Delete my account</h2><p class="small" style="line-height:1.55">This action is <b>permanent</b>. Your account, your trips, your expenses, your journal, your photos, your posts, your comments, your reactions, your friendships and your challenges will be erased from our servers immediately. Remember to download your data first.</p>
   ${hasPw ? `<label class="fld"><span>Your password</span><input id="da-p" type="password" maxlength="72" autocomplete="current-password"></label>` : ''}
   <label class="fld"><span>Type DELETE to confirm</span><input id="da-c" maxlength="12" autocapitalize="characters" autocomplete="off"></label>
   <button class="danger" id="da-ok" style="margin-top:16px">Delete permanently</button>${CLOSE()}`, p => {
    p.querySelector('#da-ok').onclick = async () => { const btn = p.querySelector('#da-ok');
      if (p.querySelector('#da-c').value.trim().toUpperCase() !== 'DELETE') { toast('Type DELETE to confirm'); return; }
      if (hasPw) { const { error } = await sb.auth.signInWithPassword({ email: ME.email, password: p.querySelector('#da-p').value }); if (error) { toast('Incorrect password'); return; } }
      busy(btn, true); const { data, error } = await sb.functions.invoke('delete-account', { body: { confirm: 'SUPPRIMER' } }); busy(btn, false);
      if (error || !data || !data.deleted) { toast('Deletion failed, try again or contact us'); return; }
      wipeLocal(); try { await sb.auth.signOut({ scope: 'local' }); } catch (_) { } started = false; closePanel(); showGate(`<div class="gicon">${SV.check}</div><h2>Account deleted</h2><p class="gtext">Your account and all your data have been erased from our servers. Thanks for travelling with Eskalys.</p><button class="gbtn primary" id="bye">Close</button>`, g => g.querySelector('#bye').onclick = () => location.replace(location.pathname)); };
  }); };

/* ---------- démarrage ---------- */
(async function boot() {
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) { showGate('<h2>Missing configuration</h2><p class="gtext">Fill in js/config.js with the address and the public key of your Supabase project.</p>'); return; }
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
    if (error) return isNetwork(error) ? showGate('<h2>No connection</h2><p class="gtext">Reconnect to the internet, then open the link from your email again.</p>') : linkProblem();
    session = data.session;
  } else if (!session && h.get('access_token') && h.get('refresh_token')) {
    const { data, error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }); clean();
    if (error) return linkProblem(); session = data.session;
  } else if (!session && q.has('code')) { clean(); if (q.has('confirmed')) { loginForm(); const n = document.querySelector('#li'); if (n) n.insertAdjacentHTML('beforebegin', '<p class="gok">Your account is confirmed. Log in here once, after that you won’t have to do it again.</p>'); return; } return linkProblem(true); }
  if (isReset && session) return newPasswordForm();
  if (INV_TOKEN) return guestBoot();
  if (session) { if (new URLSearchParams(location.search).has('code')) history.replaceState(null, '', location.pathname); await afterLogin(); if (q.has('confirmed') && typeof toast === 'function') setTimeout(() => toast('Account confirmed, welcome to Eskalys'), 600); }
  else { let bye = false; try { bye = sessionStorage.getItem('eskalys:bye') === '1'; sessionStorage.removeItem('eskalys:bye'); } catch (_) { }
    if (bye) { loginForm(); if (typeof toast === 'function') setTimeout(() => toast('You\'re logged out. See you soon!'), 400); } else welcome(); }
})();
