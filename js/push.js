/* Eskalys : notifications sur le téléphone (Web Push) et ouverture de l'écran visé par une notification. */
(() => {
  const KEY = (window.ESCALE_CONFIG || {}).vapidPublicKey || '';
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  /* appli des stores (v2.19.5) : notifications natives par le module officiel de Capacitor.
     iPhone : jeton Apple (APNs), envoyé directement par Apple. Android : jeton Firebase (FCM). Le serveur choisit selon le téléphone. */
  const FM = window.ESK_NATIVE && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications;
  const TOKK = 'eskalys:fcm';
  let natPerm = 'default';
  const mapPerm = r => (r && r.receive === 'granted' ? 'granted' : r && r.receive === 'denied' ? 'denied' : 'default');
  const perm = () => (FM ? natPerm : (typeof Notification !== 'undefined' ? Notification.permission : 'denied'));
  const supported = () => (FM ? true : 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!KEY);
  const lsTok = v => { try { if (v === undefined) return localStorage.getItem(TOKK) || ''; if (v) localStorage.setItem(TOKK, v); else localStorage.removeItem(TOKK); } catch (_) { return ''; } };
  // le téléphone donne son jeton par un événement, après register()
  let tokWait = null;
  const sendTok = async token => { if (!token || typeof ME === 'undefined' || !ME) return false;
    await rpc('native_push_register', { p_token: token, p_platform: window.ESK_PLATFORM === 'ios' ? 'ios' : 'android' }); lsTok(token); return true; };
  function natRegister() {
    return new Promise((ok, ko) => { const to = setTimeout(() => { tokWait = null; ko(new Error('pas de jeton')); }, 20000);
      tokWait = { ok: v => { clearTimeout(to); tokWait = null; ok(v); }, ko: e => { clearTimeout(to); tokWait = null; ko(e); } };
      FM.register().catch(e => tokWait && tokWait.ko(e)); });
  }
  async function natEnable() {
    natPerm = mapPerm(await FM.requestPermissions());
    if (natPerm !== 'granted') { toast(natPerm === 'denied' ? 'Notifications bloquées : autorise-les pour Eskalys dans les réglages du téléphone' : 'Notifications non activées'); return false; }
    try { return await natRegister(); } catch (_) { toast('Notifications indisponibles pour le moment, réessaie plus tard'); return false; }
  }
  async function natDisable() { const t = lsTok(); lsTok(''); try { if (t) await rpc('native_push_unregister', { p_token: t }); } catch (_) { } try { await FM.unregister(); } catch (_) { } }
  if (FM) {
    FM.checkPermissions().then(r => { natPerm = mapPerm(r); }).catch(() => { });
    if (window.ESK_PLATFORM === 'android') FM.createChannel({ id: 'eskalys', name: 'Eskalys', description: 'Défis, amis, cartes postales et rappels', importance: 4, visibility: 1 }).catch(() => { });
    // nouveau jeton (premier enregistrement, ou jeton changé par le téléphone)
    FM.addListener('registration', async e => { const v = e && e.value; try { const sent = v && (v !== lsTok() || tokWait) ? await sendTok(v) : !!v; if (tokWait) tokWait.ok(sent); } catch (err) { if (tokWait) tokWait.ko(err); } });
    FM.addListener('registrationError', e => { if (tokWait) tokWait.ko(new Error((e && e.error) || 'erreur')); });
    // toucher une notification ouvre le bon écran, même si l'appli était fermée
    FM.addListener('pushNotificationActionPerformed', e => { const u = e && e.notification && e.notification.data && e.notification.data.url; if (!u) return;
      let n = 0; const t = setInterval(() => { n++; const ok = typeof ME !== 'undefined' && ME && typeof current !== 'undefined' && current; if (ok || n > 100) { clearInterval(t); if (ok) openTarget(u); } }, 150); });
    // à la déconnexion, ce téléphone ne reçoit plus les notifications du compte
    window.addEventListener('load', () => { if (typeof logout === 'function') { const l0 = logout; logout = async scope => { await natDisable(); return l0(scope); }; } });
  }
  const b64 = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error('service hors ligne')), 6000))]);
  const subscription = async () => { if (!supported()) return null; try { const r = await swReady(); return await r.pushManager.getSubscription(); } catch (_) { return null; } };
  async function enable() {
    if (FM) return natEnable();
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast(perm === 'denied' ? 'Notifications bloquées : autorise-les pour Eskalys dans les réglages du téléphone' : 'Notifications non activées'); return false; }
    const r = await swReady(); let s = await r.pushManager.getSubscription();
    if (s && !sameKey(s)) { try { await s.unsubscribe(); } catch (_) { } s = null; }
    if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(KEY) });
    const j = s.toJSON(); await rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
    return true;
  }
  // v2.18.2 : depuis le passage sur le serveur Eskalys, la clé des notifications a changé. Un téléphone abonné avec
  // l'ancienne clé ne reçoit plus rien : on le réabonne tout seul avec la nouvelle, sans rien demander.
  function sameKey(s) { try { const k = s.options && s.options.applicationServerKey; if (!k) return true; const a = new Uint8Array(k), b = b64(KEY);
    return a.length === b.length && a.every((x, i) => x === b[i]); } catch (_) { return true; } }
  async function refreshSub() { try { if (!supported() || perm() !== 'granted' || typeof ME === 'undefined' || !ME) return;
    if (FM) { await natRegister(); return; } // le jeton du téléphone est remis à jour à chaque lancement
    const s = await subscription(); if (s && !sameKey(s)) await enable(); } catch (_) { } }
  { let n = 0; const tick = setInterval(() => { n++; if ((typeof ME !== 'undefined' && ME) || n > 20) { clearInterval(tick); refreshSub(); } }, 3000); }
  async function disable() { if (FM) return natDisable(); const s = await subscription(); if (!s) return; try { await rpc('push_unsubscribe', { p_endpoint: s.endpoint }); } catch (_) { } try { await s.unsubscribe(); } catch (_) { } }
  window.pushReady = async () => supported() && perm() === 'granted' && (FM ? !!lsTok() : !!(await subscription()));
  window.pushCanAsk = () => supported() && perm() === 'default';

  const CATS = [['defis', 'Défis', 'Un ami te lance un défi ou relève le tien'], ['social', 'Réactions et commentaires', 'Sur tes publications'], ['amis', 'Amis', 'Demandes d’ami et acceptations'], ['budget', 'Alerte budget', 'À 80 % du budget d’un voyage, puis s’il est dépassé'], ['voyage', 'Avant le départ', 'La veille, un petit mot « bon voyage » avec un rappel']];
  const prefs = () => Object.assign({ defis: true, social: true, amis: true, budget: true, voyage: true }, (typeof SETTINGS !== 'undefined' && SETTINGS && SETTINGS.push_prefs) || {});
  ACT.setNotifs = async () => {
    const on = await window.pushReady(), p = prefs();
    let head;
    if (!supported()) head = isIOS && !standalone()
      ? `<div class="ntip">${SV.bell}<p>Sur iPhone, les notifications marchent quand Eskalys est sur ton écran d'accueil : dans Safari, touche <b>Partager</b> puis <b>« Sur l'écran d'accueil »</b>, ouvre Eskalys depuis la nouvelle icône et reviens ici.</p></div>`
      : `<div class="ntip">${SV.bell}<p>Ce navigateur ne permet pas les notifications. Essaie avec Safari sur iPhone (appli ajoutée à l'écran d'accueil) ou Chrome.</p></div>`;
    else if (perm() === 'denied') head = `<div class="ntip">${SV.bell}<p>Les notifications sont bloquées pour Eskalys. Autorise-les dans les réglages du téléphone (Réglages, Notifications, Eskalys), puis reviens ici.</p></div>`;
    else head = `<button type="button" class="togrow ${on ? 'on' : ''}" id="nt-dev" aria-pressed="${on}"><div><b>Notifications sur ce téléphone</b><span>${on ? 'Activées' : 'Touche pour les activer'}</span></div><i class="sw"></i></button>`;
    openPanel(`<h2>Notifications</h2><p class="small">Choisis ce qui te prévient.${FM ? '' : ' Les messages sont chiffrés : seul ton téléphone peut les lire.'}</p>${head}
      <p class="setsec" style="margin-top:18px">Me prévenir pour</p>${CATS.map(([k, n, d]) => `<button type="button" class="togrow ${p[k] ? 'on' : ''}" data-cat="${k}" aria-pressed="${!!p[k]}"><div><b>${n}</b><span>${d}</span></div><i class="sw"></i></button>`).join('')}${CLOSE('Fermer')}`, el => {
      const dev = el.querySelector('#nt-dev');
      if (dev) dev.onclick = async () => { dev.disabled = true; try { if (dev.classList.contains('on')) { await disable(); dev.classList.remove('on'); toast('Notifications désactivées sur ce téléphone'); } else if (await enable()) { dev.classList.add('on'); toast('Notifications activées'); } } catch (e) { toast('Activation impossible : ' + errMsg(e)); }
        dev.disabled = false; const o = dev.classList.contains('on'); dev.setAttribute('aria-pressed', o); dev.querySelector('span').textContent = o ? 'Activées' : 'Touche pour les activer'; };
      el.querySelectorAll('[data-cat]').forEach(b => b.onclick = async () => { const np = prefs(); np[b.dataset.cat] = !b.classList.contains('on');
        const { error } = await sb.from('account_settings').update({ push_prefs: np }).eq('user_id', ME.id);
        if (error) { toast('Réglage non enregistré'); return; } if (SETTINGS) SETTINGS.push_prefs = np; b.classList.toggle('on', np[b.dataset.cat]); b.setAttribute('aria-pressed', np[b.dataset.cat]); });
    }, { nofocus: true });
  };
  ACT.notifAsk = async () => { try { if (await enable()) { toast('Notifications activées'); const c = document.querySelector('.ncard'); if (c) c.remove(); } } catch (e) { toast('Activation impossible : ' + errMsg(e)); } };
  ACT.notifLater = () => { try { localStorage.setItem('escale:notif-later', String(Date.now())); } catch (_) { } const c = document.querySelector('.ncard'); if (c) c.remove(); };
  /** Petite carte qui propose d'activer les notifications (écran Défis), pas plus d'une fois par semaine. */
  window.notifCardHTML = () => {
    if (!window.pushCanAsk()) return '';
    try { if (Date.now() - Number(localStorage.getItem('escale:notif-later') || 0) < 7 * 864e5) return ''; } catch (_) { }
    return `<div class="ncard">${SV.bell}<div><b>Ne rate aucun défi</b><span>Reçois une notification quand un ami te défie ou réagit à tes souvenirs.</span></div><button class="btn2 g" data-act="notifAsk">Activer</button><button class="x" data-act="notifLater" aria-label="Plus tard">${SV.x}</button></div>`;
  };

  /* ouvrir l'écran visé par une notification */
  function openTarget(href) {
    const q = new URL(href, location.href).searchParams, to = q.get('go'), post = q.get('post'), mi = q.get('mission'), gm = q.get('gmission');
    if (!to && !post && !mi && !gm) return false;
    if (gm && ACT.gmOpen) { ACT.gmOpen({ id: gm }); return true; }
    if (mi && ACT.missionOpen) ACT.missionOpen({ id: mi });
    else if (post) ACT.openPost({ p: post });
    else if (to === 'defis') ACT.openChals();
    else if (to === 'amis') ACT.findFriends();
    else if (to === 'fil') go('fil');
    else if (to === 'cartes' && ACT.cartes) ACT.cartes();
    else if (to === 'messages' && ACT.messages) ACT.messages();
    return true;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'open' && typeof ME !== 'undefined' && ME) openTarget(e.data.url); });
  if (/[?&](go|post|mission|gmission)=/.test(location.search)) {
    const href = location.href; let n = 0;
    const t = setInterval(() => { n++;
      const ready = typeof ME !== 'undefined' && ME && !document.body.classList.contains('gated') && typeof current !== 'undefined' && current;
      if (ready || n > 100) { clearInterval(t); if (ready) { openTarget(href); try { history.replaceState(null, '', location.pathname); } catch (_) { } } }
    }, 150);
  }
})();
