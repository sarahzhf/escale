/* Eskalys : noter l'appli et donner son avis.
 *
 * Dans les réglages : « Noter l'appli » (5 étoiles) et « Donner mon avis ou une idée d'amélioration »
 * (idée, bug ou autre). Tout part dans la table feedback, que seule l'équipe peut lire.
 *
 * La note est aussi demandée une fois au bon moment, jamais au premier lancement :
 * après un premier voyage terminé, ou à la 4e ouverture de l'appli. Si on passe, on ne redemande
 * pas avant 60 jours, et au plus 3 fois. Après une note, on ne redemande plus. */
'use strict';
(() => {
  const key = k => `escale:avis:${k}:${(typeof ME !== 'undefined' && ME && ME.id) || 'x'}`;
  const get = k => { try { return JSON.parse(localStorage.getItem(key(k)) || 'null'); } catch (_) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch (_) { } };
  const MAIL = 'contact@eskalys.com';

  async function send(row) {
    try { const { error } = await sb.from('feedback').insert({ user_id: ME.id, app_version: 'v2.9', ...row }); if (error) throw error; return true; }
    catch (_) { return false; }
  }
  const mailto = (subj, body) => `mailto:${MAIL}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  const stars = n => [1, 2, 3, 4, 5].map(i => `<button type="button" class="avis-star ${i <= n ? 'on' : ''}" data-s="${i}" aria-label="${i} star${i !== 1 ? 's' : ''}">★</button>`).join('');

  /** Fenêtre de notation, ouverte depuis les réglages ou au bon moment. */
  function rateSheet(auto) {
    let n = 0;
    openPanel(`<div class="avis"><h2>${auto ? 'Enjoying Eskalys?' : 'Rate the app'}</h2><p class="small">Your rating helps us know what works, and what needs to improve.</p>
      <div class="avis-stars" id="av-s" role="group" aria-label="Your rating">${stars(0)}</div>
      <div id="av-more" hidden><label class="fld"><span id="av-q">Anything to tell us?</span><textarea id="av-t" maxlength="1000" rows="3" placeholder="Optional"></textarea></label></div>
      <button class="btn full" id="av-ok" disabled>Send<i>${SV.arrow}</i></button></div>${CLOSE(auto ? 'Later' : 'Cancel')}`, p => {
      const bind = () => p.querySelectorAll('.avis-star').forEach(b => b.onclick = () => { n = +b.dataset.s; p.querySelector('#av-s').innerHTML = stars(n); bind(); p.querySelector('#av-more').hidden = false; p.querySelector('#av-ok').disabled = false;
        p.querySelector('#av-q').textContent = n <= 3 ? 'What could we improve?' : 'What do you like most about Eskalys?'; });
      bind();
      p.querySelector('#av-ok').onclick = async () => { if (!n) return; const msg = p.querySelector('#av-t').value.trim().slice(0, 1000);
        const ok = await send({ kind: 'note', rating: n, message: msg || null }); put('rated', Date.now());
        if (ok) { closePanel(); toast(n >= 4 ? 'Thanks a lot for your rating!' : 'Thanks, we read every review to improve Eskalys'); }
        else p.querySelector('.avis').innerHTML = `<h2>Can’t send right now</h2><p class="small">You can write to us directly, we read everything.</p><a class="btn full" href="${mailto('My rating for Eskalys: ' + n + '/5', msg)}">Write to the team<i>${SV.arrow}</i></a>`; };
    }, { nofocus: true });
    if (auto) { const a = get('ask') || { n: 0 }; put('ask', { n: a.n + 1, at: Date.now() }); }
  }
  /* v2.20.2 : notes sur l'App Store et Google Play.
     Dans l'appli des stores, au bon moment, c'est la fenêtre officielle d'Apple ou de Google qui s'affiche
     (c'est eux qui décident si elle apparaît, 3 fois par an au plus sur iPhone). La note va directement sur la page du store.
     On ne filtre pas selon la note privée : tout le monde voit la même fenêtre. */
  const STORE = { ios: 'itms-apps://apps.apple.com/app/id6845644690?action=write-review', android: 'market://details?id=com.eskalys.app' };
  const native = () => !!(window.ESK_NATIVE && STORE[window.ESK_PLATFORM]);
  const reviewPlugin = () => { const C = window.Capacitor; return (C && C.Plugins && C.Plugins.CapgoInAppReview) || null; };
  async function storeAsk() {
    const r = reviewPlugin(); if (!r) return false;
    try { await r.requestReview(); put('store', Date.now()); return true; } catch (_) { return false; }
  }
  /** Ouvre la page « Écrire un avis » du store (depuis les réglages, toujours possible). */
  function storePage() { put('store', Date.now()); location.href = STORE[window.ESK_PLATFORM]; }
  ACT.rateApp = () => { closePanel(); setTimeout(() => native() ? storeSheet() : rateSheet(false), 380); };
  function storeSheet() {
    const ios = window.ESK_PLATFORM === 'ios';
    openPanel(`<div class="avis"><h2>Rate Eskalys</h2><p class="small">${ios ? "A rating and a few words on the App Store help lots of other travellers discover Eskalys." : "A rating and a few words on Google Play help lots of other travellers discover Eskalys."}</p>
      <button class="btn full" id="av-store">${ios ? "Rate on the App Store" : 'Rate on Google Play'}<i>${SV.star}</i></button>
      <button class="ghostbtn full" id="av-prive">Send private feedback to the team</button></div>${CLOSE('Cancel')}`, p => {
      p.querySelector('#av-store').onclick = () => { closePanel(); storePage(); };
      p.querySelector('#av-prive').onclick = () => { closePanel(); setTimeout(() => rateSheet(false), 380); };
    }, { nofocus: true });
  }

  ACT.feedback = () => { closePanel(); setTimeout(() => { let kind = 'idee';
    openPanel(`<div class="avis"><h2>Your opinion matters</h2><p class="small">An idea, a bug, a comment: everything goes straight to the Eskalys team.</p>
      <div class="seg wide" id="fb-k">${[['idee', 'An idea'], ['bug', 'A bug'], ['autre', 'Other']].map(([k, l]) => `<button type="button" data-k="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="fld"><span>Your message</span><textarea id="fb-t" maxlength="2000" rows="5" placeholder="Tell us everything"></textarea></label>
      <p class="small">For a bug, tell us what you were doing and on which screen. Your message is sent with your account so we can reply to you, it’s never made public.</p>
      <button class="btn full" id="fb-ok">Send<i>${SV.arrow}</i></button></div>${CLOSE()}`, p => {
      p.querySelectorAll('#fb-k button').forEach(b => b.onclick = () => { kind = b.dataset.k; p.querySelectorAll('#fb-k button').forEach(x => x.classList.toggle('on', x === b)); });
      p.querySelector('#fb-ok').onclick = async () => { const msg = p.querySelector('#fb-t').value.trim().slice(0, 2000); if (msg.length < 3) { toast('Write your message'); p.querySelector('#fb-t').focus(); return; }
        const ok = await send({ kind, message: msg, screen: (typeof prev !== 'undefined' && prev) || null });
        if (ok) { closePanel(); toast('Thanks! Your message has arrived'); }
        else p.querySelector('.avis').innerHTML = `<h2>Can’t send right now</h2><p class="small">Your message isn’t lost: send it by email.</p><a class="btn full" href="${mailto('My feedback on Eskalys (' + kind + ')', msg)}">Write to the team<i>${SV.arrow}</i></a>`; };
    }); }, 380); };

  /* demande au bon moment : premier voyage terminé, ou 4e ouverture */
  function maybeAsk() {
    if (typeof ME === 'undefined' || !ME || document.body.classList.contains('gated')) return;
    if (document.querySelector('.guide') || $('panel').classList.contains('open')) return;
    const opens = get('opens') || 0, done = (S.trips || []).some(t => !info(t).futur && !info(t).enCours);
    if (!(opens >= 4 || done)) return;
    // appli des stores : fenêtre officielle d'Apple ou de Google, au plus une demande tous les 120 jours de notre côté
    if (native() && reviewPlugin()) { const st = get('store'); if (st && Date.now() - st < 120 * 864e5) return; put('store', Date.now()); storeAsk(); return; }
    if (get('rated')) return;
    const a = get('ask') || { n: 0, at: 0 }; if (a.n >= 3 || Date.now() - a.at < 60 * 864e5) return;
    rateSheet(true);
  }
  let counted = false;
  const go0 = go;
  go = (s, mode) => { go0(s, mode); if (s !== 'home' || typeof ME === 'undefined' || !ME) return;
    if (!counted) { counted = true; put('opens', (get('opens') || 0) + 1); }
    if (get('opens') > 1 || (S.trips || []).length) setTimeout(() => { const gt = document.querySelector('.gate'); if (current === 'home' && (!gt || gt.hidden) && !document.querySelector('.tour, .guide')) maybeAsk(); }, 2500); };
})();
