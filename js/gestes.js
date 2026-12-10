/* Eskalys : gestes du téléphone.
 *  - tirer vers le bas tout en haut d'un écran = recharger ses données, sans aucun signe à l'écran ;
 *  - bouton « retour en haut » sur les écrans longs. */
(() => {
  const phone = document.getElementById('phone') || document.body;
  const top = document.createElement('button'); top.className = 'to-top'; top.type = 'button'; top.hidden = true; top.setAttribute('aria-label', 'Revenir en haut'); top.innerHTML = SV.back; phone.appendChild(top);

  const panelOpen = () => document.getElementById('panel').classList.contains('open');
  const bookOpen = () => typeof BK !== 'undefined' && !!BK;
  const screenEl = () => document.querySelector('.screen:not([hidden])');
  const gated = () => document.body.classList.contains('gated');

  /* v2.19.7 : plus de retour en glissant depuis le bord gauche (il se déclenchait en faisant défiler une liste vers la droite) :
     chaque écran a son bouton retour. */
  const eg = null;

  /* tirer vers le bas pour recharger */
  let pg = null, busy = false;
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || busy || gated() || panelOpen() || bookOpen() || eg) return;
    const sc = screenEl(); if (!sc || sc.id === 's-carte' || sc.scrollTop > 0 || !sc.contains(e.target)) return;
    if (e.target.closest('.pile,.bc-row,.chipsrow,.vchips,.dest,.mstrip,input,textarea,select')) return;
    pg = { y: e.touches[0].clientY, x: e.touches[0].clientX, d: 0, sc };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!pg) return; const t = e.touches[0], dy = t.clientY - pg.y, dx = Math.abs(t.clientX - pg.x);
    if (pg.sc.scrollTop > 0 || dy <= 0 || (dx > dy && pg.d < 10)) { if (dy <= 0 || dx > dy) pg = null; return; }
    e.preventDefault(); pg.d = Math.min(110, dy * .5);
  }, { passive: false });
  document.addEventListener('touchend', async () => {
    if (!pg) return; const ok = pg.d > 64; pg = null;
    if (!ok) return;
    busy = true;
    try { if (typeof hasPending === 'function' && hasPending()) await sync(); await loadData(); refresh(); }
    catch (_) { toast('Pas de connexion pour le moment'); }
    finally { busy = false; }
  });

  /* retour en haut */
  document.addEventListener('scroll', e => {
    const sc = e.target; if (!sc.classList || !sc.classList.contains('screen') || sc.hidden) return;
    top.hidden = sc.scrollTop < sc.clientHeight * 1.5;
  }, true);
  top.onclick = () => { const sc = screenEl(); if (sc) sc.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); top.hidden = true; };
  // toucher l'onglet déjà ouvert remonte aussi en haut
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('nav [data-go]'); if (b && b.classList.contains('on')) { const sc = screenEl(); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); } }, true);
})();

/* lien d'évitement : place le clavier dans l'écran affiché */
(() => { const sk = document.getElementById('skipLink'); if (!sk) return;
  sk.addEventListener('click', e => { e.preventDefault(); const sc = document.querySelector('.screen:not([hidden])'); if (!sc) return; sc.setAttribute('tabindex', '-1'); sc.focus({ preventScroll: true }); }); })();

/* barre de progression pendant l'envoi des photos */
(() => { if (typeof uploadPhoto !== 'function') return;
  const bar = document.createElement('div'); bar.className = 'upbar'; bar.hidden = true; bar.setAttribute('role', 'status'); bar.innerHTML = '<i></i><span></span>';
  (document.getElementById('phone') || document.body).appendChild(bar);
  let n = 0; const show = () => { bar.hidden = n === 0; bar.querySelector('span').textContent = n > 1 ? `Envoi de ${n} photos…` : 'Envoi de la photo…'; };
  const up0 = uploadPhoto;
  uploadPhoto = async (...a) => { n++; show(); try { return await up0(...a); } finally { n--; show(); } };
})();

/* v2.19.7 : le clavier ne cache plus le champ où l'on écrit.
   Appli des stores : la page se réduit au-dessus du clavier (module Keyboard, resize native), puis le champ est ramené au milieu.
   Safari sur iPhone : les feuilles du bas remontent de la hauteur du clavier (--kb). */
(() => {
  const isField = el => el && (el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea,select,[contenteditable="true"],[contenteditable=""]'));
  document.addEventListener('focusin', e => { const el = e.target; if (!isField(el)) return;
    setTimeout(() => { if (document.activeElement !== el) return; try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { el.scrollIntoView(); } }, 350); });
  const vv = window.visualViewport; if (!vv) return;
  const root = document.documentElement;
  const fit = () => { if (window.ESK_NATIVE) return; const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)); root.style.setProperty('--kb', (kb > 80 ? kb : 0) + 'px'); document.body.classList.toggle('kb-open', kb > 80); };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
})();
