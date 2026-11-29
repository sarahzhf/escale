/* Eskalys : questions de bienvenue après la création du compte (langue, comment on nous a connus,
 * fréquence de voyage, ce qui intéresse, devise principale), choix de la langue dans les réglages,
 * et bouton Français / English sur l'écran d'accueil. Les réponses restent privées (table signup_answers). */
'use strict';
const QZ_KEY = 'escale:signup-q';
const QZ = {
  source: [['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['ami', 'Un ami ou un proche'], ['youtube', 'YouTube'], ['recherche', 'Google ou un moteur de recherche'], ['store', 'App Store ou Google Play'], ['autre', 'Autre']],
  frequency: [['moins1', 'Moins d’une fois par an'], ['1', 'Une fois par an'], ['2-3', '2 à 3 fois par an'], ['4plus', '4 fois par an ou plus']],
  interests: [['souvenirs', 'Garder mes souvenirs de voyage'], ['budget', 'Suivre mon budget'], ['partage', 'Partager avec mes amis'], ['defis', 'Les défis photo'], ['preparer', 'Préparer mes prochains voyages']],
  currency: ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'MAD', 'DZD', 'TND', 'XOF'],
};
const qzLoad = () => { try { return JSON.parse(sessionStorage.getItem(QZ_KEY) || '{}'); } catch (_) { return {}; } };
const qzSave = a => { try { sessionStorage.setItem(QZ_KEY, JSON.stringify(a)); } catch (_) { } };
/** Faut-il poser les questions de bienvenue ? (une seule fois par compte) */
const needsSignupQuestions = () => SETTINGS && !SETTINGS.signup_done;

function signupQuestions(step) {
  const A = qzLoad();
  // la langue est la première question ; si elle est déjà choisie (y compris avant un changement de page), on passe à la suite
  if (step == null) step = SETTINGS.lang ? 1 : 0;
  const N = 5, dots = `<div class="sdots">${Array.from({ length: N }, (_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div>`;
  const back = step > 1 ? `<button class="gback" id="qz-back" aria-label="Retour">${SV.back}</button>` : '';
  const opt = (k, l, on, multi) => `<button type="button" class="qopt${on ? ' on' : ''}" data-v="${esc(k)}" ${multi ? `aria-pressed="${on}"` : `role="radio" aria-checked="${on}"`}><span>${l}</span>${SV.check}</button>`;
  let body = '';
  if (step === 0) body = `<h2>Choisis ta langue</h2><p class="gtext">Choose your language. Tu pourras la changer à tout moment dans les réglages.</p>
    <div class="qopts" role="radiogroup"><button type="button" class="qopt big" data-lang="fr"><span>Français</span>${SV.check}</button><button type="button" class="qopt big" data-lang="en"><span>English</span>${SV.check}</button></div>`;
  if (step === 1) body = `<h2>Comment as-tu connu Eskalys ?</h2><p class="gtext">Ça nous aide à savoir où parler de l’appli.</p>
    <div class="qopts" role="radiogroup">${QZ.source.map(([k, l]) => opt(k, l, A.source === k)).join('')}</div>
    <label class="fld" id="qz-other" ${A.source === 'autre' ? '' : 'hidden'}><span>Dis-nous où</span><input id="qz-detail" maxlength="80" value="${esc(A.source_detail || '')}" placeholder="Ex. un article, un salon, un podcast"></label>`;
  if (step === 2) body = `<h2>Tu voyages souvent ?</h2><p class="gtext">En moyenne, combien de voyages fais-tu par an ?</p>
    <div class="qopts" role="radiogroup">${QZ.frequency.map(([k, l]) => opt(k, l, A.frequency === k)).join('')}</div>`;
  if (step === 3) body = `<h2>Qu’est-ce qui t’intéresse dans Eskalys ?</h2><p class="gtext">Choisis tout ce qui te parle.</p>
    <div class="qopts">${QZ.interests.map(([k, l]) => opt(k, l, (A.interests || []).includes(k), true)).join('')}</div>`;
  if (step === 4) {
    const all = (() => { try { return Intl.supportedValuesOf('currency'); } catch (_) { return []; } })();
    const dn = (() => { try { return new Intl.DisplayNames([LANG === 'en' ? 'en' : 'fr'], { type: 'currency' }); } catch (_) { return null; } })();
    const nm = c => { const n = dn && dn.of(c); return n && n !== c ? `${c} · ${n}` : c; };
    const other = A.currency && !QZ.currency.includes(A.currency) ? A.currency : '';
    body = `<h2>Quelle est ta devise principale ?</h2><p class="gtext">La monnaie que tu utilises au quotidien, chez toi.</p>
      <div class="qopts cur">${QZ.currency.map(c => opt(c, nm(c), A.currency === c)).join('')}</div>
      ${all.length ? `<label class="fld"><span>Une autre devise</span><select id="qz-cur"><option value="">Choisir dans la liste</option>${all.filter(c => !QZ.currency.includes(c)).map(c => `<option value="${c}"${c === other ? ' selected' : ''}>${esc(nm(c))}</option>`).join('')}</select></label>` : ''}`;
  }
  const last = step === N - 1;
  showGate(`${back}${dots}${body}<p class="gerr" id="qz-err" role="alert"></p>${step ? `<button class="gbtn primary" id="qz-ok">${last ? 'C’est parti' : 'Continuer'}</button>` : ''}`, g => {
    const err = g.querySelector('#qz-err'), ok = g.querySelector('#qz-ok');
    const b = g.querySelector('#qz-back'); if (b) b.onclick = () => signupQuestions(step - 1);
    // étape 0 : langue, enregistrée tout de suite (et la page change si besoin)
    g.querySelectorAll('[data-lang]').forEach(x => x.onclick = async () => {
      const l = x.dataset.lang; g.querySelectorAll('[data-lang]').forEach(y => y.classList.toggle('on', y === x));
      try { const { error } = await sb.from('account_settings').update({ lang: l }).eq('user_id', ME.id); if (error) throw error; SETTINGS.lang = l; writeCache(); sb.auth.updateUser({ data: { lang: l } }).catch(() => { }); }
      catch (e) { err.textContent = errMsg(e); return; }
      if (l !== LANG) { setLang(l); return; } // la page anglaise (ou française) reprend à la question suivante
      setLang(l, true); signupQuestions(1);
    });
    const pick = (field, multi) => g.querySelectorAll('.qopts [data-v]').forEach(x => x.onclick = () => {
      const v = x.dataset.v;
      if (multi) { const L = new Set(A[field] || []); L.has(v) ? L.delete(v) : L.add(v); A[field] = [...L]; x.classList.toggle('on', L.has(v)); x.setAttribute('aria-pressed', L.has(v)); }
      else { A[field] = v; g.querySelectorAll('.qopts [data-v]').forEach(y => { y.classList.toggle('on', y === x); y.setAttribute('aria-checked', y === x); }); }
      if (field === 'source') { const o = g.querySelector('#qz-other'); o.hidden = v !== 'autre'; if (v === 'autre') g.querySelector('#qz-detail').focus(); }
      if (field === 'currency') { const s = g.querySelector('#qz-cur'); if (s) s.value = ''; }
      err.textContent = ''; qzSave(A);
    });
    if (step === 1) pick('source'); if (step === 2) pick('frequency'); if (step === 3) pick('interests', true); if (step === 4) pick('currency');
    const sel = g.querySelector('#qz-cur'); if (sel) sel.onchange = () => { if (sel.value) { A.currency = sel.value; g.querySelectorAll('.qopts [data-v]').forEach(y => { y.classList.remove('on'); y.setAttribute('aria-checked', false); }); qzSave(A); err.textContent = ''; } };
    if (!ok) return;
    ok.onclick = async () => {
      if (step === 1) { if (!A.source) return err.textContent = 'Choisis une réponse pour continuer.'; A.source_detail = A.source === 'autre' ? g.querySelector('#qz-detail').value.trim().slice(0, 80) : ''; if (A.source === 'autre' && !A.source_detail) return err.textContent = 'Dis-nous où tu as connu Eskalys.'; qzSave(A); }
      if (step === 2 && !A.frequency) return err.textContent = 'Choisis une réponse pour continuer.';
      if (step === 3 && !(A.interests || []).length) return err.textContent = 'Choisis au moins une réponse.';
      if (step === 4 && !A.currency) return err.textContent = 'Choisis ta devise principale.';
      if (!last) return signupQuestions(step + 1);
      busy(ok, true);
      try {
        const row = { user_id: ME.id, lang: SETTINGS.lang || LANG, source: A.source, source_detail: A.source_detail || null, frequency: A.frequency, interests: A.interests, currency: A.currency };
        const { error } = await sb.from('signup_answers').upsert(row); if (error) throw error;
        try { localStorage.setItem('escale:cur', A.currency); } catch (_) { }
        const r2 = await sb.from('account_settings').update({ signup_done: true }).eq('user_id', ME.id); if (r2.error) throw r2.error;
        SETTINGS.signup_done = true; writeCache(); try { sessionStorage.removeItem(QZ_KEY); } catch (_) { }
        busy(ok, false); afterLogin(true);
      } catch (e) { busy(ok, false); err.textContent = isNetwork(e) ? 'Pas de connexion internet.' : errMsg(e); }
    };
  });
}

/* ---------- réglages : langue de l'appli ---------- */
ACT.setLang = () => openPanel(`<h2>Langue</h2><p class="small">Language. L’appli entière passe dans la langue choisie, sur ce téléphone et tes autres appareils.</p>
  <div class="qopts" role="radiogroup"><button type="button" class="qopt${LANG === 'fr' ? ' on' : ''}" data-lang="fr" role="radio" aria-checked="${LANG === 'fr'}"><span>Français</span>${SV.check}</button><button type="button" class="qopt${LANG === 'en' ? ' on' : ''}" data-lang="en" role="radio" aria-checked="${LANG === 'en'}"><span>English</span>${SV.check}</button></div>${CLOSE()}`, p => {
  p.querySelectorAll('[data-lang]').forEach(b => b.onclick = async () => {
    const l = b.dataset.lang; if (l === LANG) { closePanel(); return; }
    try { if (ME) { const { error } = await sb.from('account_settings').update({ lang: l }).eq('user_id', ME.id); if (error) throw error; if (SETTINGS) SETTINGS.lang = l; writeCache(); sb.auth.updateUser({ data: { lang: l } }).catch(() => { }); } }
    catch (e) { toast(isNetwork(e) ? 'Pas de connexion internet.' : errMsg(e)); return; }
    setLang(l);
  });
});

/* ---------- écran d'accueil : bouton Français / English avant la connexion ---------- */
function addLangBtn(g) {
  if (!g || g.hidden || g.querySelector('.glang') || ME) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'glang';
  b.textContent = LANG === 'en' ? 'Français' : 'English';
  b.setAttribute('aria-label', LANG === 'en' ? 'Passer l’appli en français' : 'Switch the app to English');
  b.onclick = () => setLang(LANG === 'en' ? 'fr' : 'en');
  (g.querySelector('.gwrapx') || g).prepend(b);
}
{ const sg = showGate; showGate = (html, mount) => sg(html, g => { addLangBtn(g); if (mount) mount(g); }); }
addLangBtn($('gate')); // écran déjà affiché avant le chargement de ce fichier

/* ---------- v2.17 : devise d'affichage ---------- */
const CUR_MAIN = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'MAD', 'DZD', 'TND', 'XOF', 'AED', 'JPY', 'AUD'];
async function curLoad() { // au premier lancement sur cet appareil : la devise choisie à l'inscription
  try { if (!ME || localStorage.getItem('escale:cur')) return; const { data } = await sb.from('signup_answers').select('currency').eq('user_id', ME.id).maybeSingle();
    if (data && data.currency && /^[A-Z]{3}$/.test(data.currency)) { localStorage.setItem('escale:cur', data.currency); if (data.currency !== 'EUR' && typeof refresh === 'function') refresh(); } } catch (_) { }
}
ACT.setCur = () => { const cur = dispCur(), nm = c => { try { return new Intl.DisplayNames([LANG === 'en' ? 'en' : 'fr'], { type: 'currency' }).of(c); } catch (_) { return c; } };
  const all = (() => { try { return Intl.supportedValuesOf('currency'); } catch (_) { return []; } })();
  openPanel(`<h2>Devise</h2><p class="small">Les montants s’affichent dans cette devise, convertis au taux du jour. Tes dépenses restent enregistrées dans la monnaie où tu les as payées.</p>
    <div class="qopts cur" role="radiogroup">${CUR_MAIN.map(c => `<button type="button" class="qopt${c === cur ? ' on' : ''}" data-cur="${c}" role="radio" aria-checked="${c === cur}"><span>${esc(nm(c))} (${esc(curSym(c))})</span>${SV.check}</button>`).join('')}</div>
    ${all.length ? `<label class="fld"><span>Une autre devise</span><select id="cur-o"><option value="">Choisir dans la liste</option>${all.filter(c => !CUR_MAIN.includes(c)).map(c => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(nm(c))} (${c})</option>`).join('')}</select></label>` : ''}${CLOSE()}`, p => {
    const set = async c => { if (!c) return; try { localStorage.setItem('escale:cur', c); } catch (_) { }
      try { if (ME) await sb.from('signup_answers').update({ currency: c }).eq('user_id', ME.id); } catch (_) { }
      if (typeof loadRates === 'function') loadRates(); closePanel(); refresh(); toast(`Montants affichés en ${nm(c)}`); };
    p.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => set(b.dataset.cur)); const o = p.querySelector('#cur-o'); if (o) o.onchange = () => set(o.value);
  }); };
