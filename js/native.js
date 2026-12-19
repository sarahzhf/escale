/* Eskalys : ce qui change quand l'appli tourne dans sa version App Store / Google Play (Capacitor).
 * Sur le site (navigateur), ce fichier ne fait rien. Dans l'appli des stores :
 *  - les fichiers (export PDF, Excel, mes données) passent par la feuille de partage du téléphone ;
 *  - les partages de texte et de liens aussi (Android n'a pas de partage dans ses pages web) ;
 *  - les liens vers d'autres sites s'ouvrent dans un navigateur par-dessus l'appli, pas à la place. */
'use strict';
(() => {
  const C = window.Capacitor;
  const NATIVE = !!(C && typeof C.isNativePlatform === 'function' && C.isNativePlatform());
  window.ESK_NATIVE = NATIVE;
  window.ESK_PLATFORM = NATIVE ? C.getPlatform() : 'web';
  if (!NATIVE) return;
  document.documentElement.classList.add('native', 'native-' + window.ESK_PLATFORM);
  // les liens envoyés par mail ou partagés pointent vers le site, pas vers l'intérieur de l'appli
  // ils passent par eskalys.com/app : avec l'appli installée, le téléphone ouvre l'appli ; sinon une page propose de la télécharger
  const SITE = 'https://eskalys.com/app';
  if (window.ESCALE_CONFIG) window.ESCALE_CONFIG = Object.freeze(Object.assign({}, window.ESCALE_CONFIG, { siteUrl: SITE }));
  window.ESK_SITE = SITE;
  const P = n => (C.Plugins && C.Plugins[n]) || null;
  // v2.19.8 : clavier. L'appli réserve elle-même la hauteur exacte du clavier (envoyée par iOS / Android),
  // empêche la page entière de glisser, puis ramène le champ où l'on écrit au milieu de ce qui reste visible.
  (() => {
    const K = P('Keyboard'); if (!K) return;
    const root = document.documentElement;
    try { K.setResizeMode && K.setResizeMode({ mode: 'none' }); } catch (_) {}
    try { K.setScroll && K.setScroll({ isDisabled: true }); } catch (_) {}
    const reveal = () => { const el = document.activeElement; if (!el || el === document.body) return;
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { el.scrollIntoView(); } window.scrollTo(0, 0); };
    // v2.21.1 : sur Android, le téléphone réduit déjà lui-même la page quand le clavier s'ouvre. On ne réserve donc
    // que la partie du clavier qui dépasse encore (sinon la place est comptée deux fois et l'écran devient vide).
    // Sur iPhone la page ne se réduit jamais (resize: none) : rien ne change, on réserve toute la hauteur du clavier.
    let h0 = window.innerHeight, kbH = 0, open = false;
    const apply = () => { if (!open) return; const shrunk = Math.max(0, h0 - window.innerHeight);
      root.style.setProperty('--kb', Math.max(0, Math.round(kbH - shrunk)) + 'px'); };
    window.addEventListener('resize', () => { if (!open) h0 = window.innerHeight; else apply(); });
    K.addListener('keyboardWillShow', i => { kbH = i.keyboardHeight || 0; open = true; apply(); document.body.classList.add('kb-open'); setTimeout(() => { apply(); reveal(); }, 300); });
    K.addListener('keyboardDidShow', i => { if (i && i.keyboardHeight) kbH = i.keyboardHeight; apply(); window.scrollTo(0, 0); reveal(); });
    K.addListener('keyboardWillHide', () => { open = false; kbH = 0; root.style.setProperty('--kb', '0px'); document.body.classList.remove('kb-open'); window.scrollTo(0, 0); });
  })();

  const toB64 = blob => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = ko; r.readAsDataURL(blob); });
  const safeName = n => String(n || 'eskalys').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120);
  /** Enregistre un fichier dans le téléphone puis ouvre la feuille de partage (Enregistrer dans Fichiers, AirDrop, mail…). */
  async function saveFiles(files, title) {
    const FS = P('Filesystem'), SH = P('Share');
    if (!FS || !SH) throw new Error('partage indisponible');
    const urls = [];
    for (const f of files) { const w = await FS.writeFile({ path: safeName(f.name), data: await toB64(f), directory: 'CACHE' }); urls.push(w.uri); }
    try { await SH.share({ title: title || files[0].name, files: urls, dialogTitle: title || files[0].name }); }
    catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
  }
  window.eskSaveFile = (blob, name) => saveFiles([new File([blob], name, { type: blob.type })], name);

  // le partage du navigateur est remplacé par celui du téléphone
  navigator.canShare = () => true;
  navigator.share = async (d = {}) => {
    if (d.files && d.files.length) return saveFiles(d.files, d.title);
    const SH = P('Share'); if (!SH) throw new Error('partage indisponible');
    try { await SH.share({ title: d.title, text: d.text, url: d.url, dialogTitle: d.title }); }
    catch (e) { if (/cancel/i.test(String(e && e.message))) { const a = new Error('annulé'); a.name = 'AbortError'; throw a; } throw e; }
  };

  // un autre site s'ouvre par-dessus l'appli (Safari ou Chrome intégré), l'appli reste là derrière
  const external = u => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) && x.origin !== location.origin; } catch (_) { return false; } };
  window.eskOpen = url => { const B = P('Browser'); if (B && external(url)) { B.open({ url: String(url), presentationStyle: 'popover' }); return true; } location.href = url; return true; };
  const open0 = window.open.bind(window);
  window.open = (url, ...rest) => { if (url && external(url)) { window.eskOpen(url); return null; } return url ? open0(url, ...rest) : null; };
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
        if (external(a.href)) { e.preventDefault(); window.eskOpen(a.href); return; }
    // v2.19.7 : les pages de l'appli ouvertes « dans un nouvel onglet » (conditions, confidentialité, mentions légales)
    // ne s'ouvraient pas du tout dans l'appli : elles s'affichent maintenant par-dessus, avec un bouton pour fermer
    if (a.target === '_blank' && /\.html(\?|#|$)/.test(a.getAttribute('href') || '')) { e.preventDefault(); openDoc(a.href); }
  }, true);
  function openDoc(url) {
    const ov = document.createElement('div'); ov.className = 'doc-ov'; ov.setAttribute('role', 'dialog');
    ov.innerHTML = `<div class="doc-bar"><button type="button" class="doc-close">Fermer</button></div><iframe src="${url.replace(/"/g, '&quot;')}" title="Document"></iframe>`;
    ov.querySelector('.doc-close').onclick = () => ov.remove();
    document.body.appendChild(ov);
  }

  /* connexion Google ou Apple : la page de connexion s'ouvre par-dessus l'appli,
   * puis revient dans l'appli par le lien com.eskalys.app://login (à autoriser dans GOTRUE_URI_ALLOW_LIST) */
  const RETOUR = 'com.eskalys.app://login';
  window.eskNativeOAuth = async provider => {
    const { data, error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: RETOUR, skipBrowserRedirect: true } });
    if (error || !data || !data.url) return { error: error || new Error('connexion impossible') };
    await P('Browser').open({ url: data.url, presentationStyle: 'popover' }); return {};
  };
  const APP = P('App');
  /* un lien Eskalys ouvre l'appli : invitation (?j=), confirmation ou nouveau mot de passe (?token_hash=…&type=…).
   * L'appli recharge sa page avec les mêmes paramètres, et son démarrage habituel fait le reste. */
  const VU = 'eskalys:lien';
  const ouvrirLien = async url => {
    const u = String(url || '');
    if (u.startsWith(RETOUR)) {   // retour de la connexion Google ou Apple
      try { await P('Browser').close(); } catch (_) { }
      const q = new URLSearchParams((u.split('#')[1] || u.split('?')[1] || ''));
      const at = q.get('access_token'), rt = q.get('refresh_token');
      if (at && rt) { const { error } = await sb.auth.setSession({ access_token: at, refresh_token: rt }); if (!error) location.reload(); else if (typeof toast === 'function') toast('Connexion impossible, réessaie'); }
      else if (q.get('error_description') && typeof toast === 'function') toast(q.get('error_description'));
      return;
    }
    let x; try { x = new URL(u); } catch (_) { return; }
    const lien = (x.protocol === 'https:' && /(^|\.)eskalys\.com$/.test(x.hostname) && /^\/app(\/|$)/.test(x.pathname)) || (x.protocol === 'com.eskalys.app:' && x.hostname === 'open');
    if (!lien || !(x.search || x.hash)) return;
    try { if (sessionStorage.getItem(VU) === u) return; sessionStorage.setItem(VU, u); } catch (_) { }
    location.replace(location.pathname + x.search + x.hash);
  };
  if (APP) {
    APP.addListener('appUrlOpen', e => ouvrirLien(e && e.url));
    // appli lancée par le lien (elle était fermée)
    if (APP.getLaunchUrl) APP.getLaunchUrl().then(r => r && r.url && ouvrirLien(r.url)).catch(() => { });
  }

  /* bouton ou geste retour d'Android : ferme ce qui est ouvert (panneau, carnet, écran),
   * et sur l'accueil sans rien d'ouvert, range l'appli comme les autres applis */
  if (APP && window.ESK_PLATFORM === 'android') APP.addListener('backButton', () => {
    const pan = document.getElementById('panel');
    const ouvert = (pan && pan.classList.contains('open')) || (typeof BK !== 'undefined' && BK)
      || (typeof current !== 'undefined' && current !== 'home') || (typeof NAV !== 'undefined' && NAV.length) || (typeof topOverlay === 'function' && topOverlay());
    if (ouvert && !document.body.classList.contains('gated')) history.back(); else APP.minimizeApp();
  });

  // barre d'état et écran de démarrage
  try { const SB = P('StatusBar'); if (SB) { SB.setOverlaysWebView({ overlay: true }); SB.setStyle({ style: document.documentElement.classList.contains('dark') ? 'DARK' : 'LIGHT' }); } } catch (_) { }
  window.addEventListener('load', () => { try { const S = P('SplashScreen'); if (S) setTimeout(() => S.hide({ fadeOutDuration: 250 }), 350); } catch (_) { } });

  /* v2.21.1 : nouvelle version sur l'App Store ou Google Play. Le serveur garde le dernier numéro de build publié
   * (table app_version). Si l'appli est plus ancienne, une petite fenêtre propose de la mettre à jour
   * (« Plus tard » la cache pour 3 jours) ; sous le numéro minimum, la mise à jour est demandée sans « Plus tard ». */
  const STORE = { ios: 'https://apps.apple.com/app/id6845644690', android: 'https://play.google.com/store/apps/details?id=com.eskalys.app' };
  const LATER = 'eskalys-maj-plus-tard';
  async function verifierMaj() {
    try {
      if (!APP || !APP.getInfo || typeof sb === 'undefined' || !STORE[window.ESK_PLATFORM]) return;
      const info = await APP.getInfo(), build = parseInt(info && info.build, 10); if (!build) return;
      const { data, error } = await sb.from('app_version').select('latest,min').eq('platform', window.ESK_PLATFORM).maybeSingle();
      if (error || !data || !(data.latest > build)) return;
      const force = data.min > build;
      if (!force) { try { const t = +localStorage.getItem(LATER) || 0; if (Date.now() - t < 3 * 864e5) return; } catch (_) { } }
      if (document.getElementById('maj-ov')) return;
      const ov = document.createElement('div'); ov.id = 'maj-ov'; ov.className = 'maj-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = `<div class="maj-sh"><img class="maj-ic" src="icons/app-icon-192.png" alt="" width="64" height="64"><h2>Une nouvelle version d'Eskalys est disponible</h2>
        <p>${force ? "Mets l'appli à jour pour continuer à l'utiliser." : "Mets l'appli à jour pour profiter des dernières améliorations et corrections."}</p>
        <button type="button" class="maj-ok">Mettre à jour</button>${force ? '' : '<button type="button" class="maj-later">Plus tard</button>'}</div>`;
      document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
      ov.querySelector('.maj-ok').onclick = () => { if (window.eskOpen) window.eskOpen(STORE[window.ESK_PLATFORM]); else location.href = STORE[window.ESK_PLATFORM]; };
      const later = ov.querySelector('.maj-later');
      if (later) later.onclick = () => { try { localStorage.setItem(LATER, String(Date.now())); } catch (_) { } ov.classList.remove('on'); setTimeout(() => ov.remove(), 250); };
    } catch (_) { /* pas de réseau ou table absente : rien à afficher */ }
  }
  window.addEventListener('load', () => setTimeout(verifierMaj, 4000));
  if (APP) APP.addListener('appStateChange', st => { if (st && st.isActive) setTimeout(verifierMaj, 1500); });
})();
