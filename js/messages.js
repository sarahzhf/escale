/* Eskalys v2.21 : Messages, comme sur Instagram mais sans écrire.
   Une conversation par ami. On y partage ce qui est déjà dans l'appli (envie de voyage, dépense,
   infos d'un pays, adresse, carnet, publication) et on répond d'un émoji. Aucun texte libre.
   Serveur : supabase/serveur-stores/10-messages.sql (table shares, fonctions share_*). */
(() => {
  const NS = (p, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    plane: NS('<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', 21),
    envie: NS('<path d="M2 16l20-8-6 12-4-5-5 3z"/>'),
    depense: NS('<path d="M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9"/>'),
    infos: NS('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>'),
    adresse: NS('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    carnet: NS('<path d="M4 5h11a3 3 0 0 1 3 3v11H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h4"/>'),
    post: NS('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 15l5-5 4 4 3-3 4 4"/>'),
    search: NS('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 18),
    plus: NS('<path d="M12 5v14M5 12h14"/>', 18),
    dots: NS('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
    smile: NS('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>', 16)
  };
  const KINDS = [['envie', 'Envie'], ['depense', 'Dépense'], ['infos', 'Infos pays'], ['adresse', 'Adresse'], ['carnet', 'Carnet'], ['post', 'Post']];
  const QUICK = ['❤️', '🙏', '😂'], REACT = ['❤️', '😍', '😂', '🙏', '👍', '🔥'];
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const cname = cc => (COUNTRIES[cc] || {}).n || cc || '';
  const euro = n => (Math.round(Number(n || 0) * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
  const HANDLE = /^[A-Za-z0-9._-]{2,40}$/;
  const payKey = () => 'escale:pay:' + (ME && ME.id);
  const getPay = () => { try { return JSON.parse(localStorage.getItem(payKey()) || '{}') || {}; } catch (_) { return {}; } };
  const setPay = v => { try { localStorage.setItem(payKey(), JSON.stringify(v)); } catch (_) { } };
  // paiement : dans l'appli des stores, on quitte Eskalys pour que le téléphone ouvre directement l'appli Revolut ou PayPal
  // (lien universel), ou leur site si l'appli n'est pas installée. Dans un navigateur : nouvel onglet.
  const openPay = u => { if (window.ESK_NATIVE) location.href = u; else { const w = window.open(u, '_blank', 'noopener'); if (!w) location.href = u; } };

  let MV = null; // { view: 'list' | 'thread', other, items, timer }
  let THREADS = [], FRIENDS = null, unreadN = 0;

  /* ---------- le bouton avion dans l'en-tête de Posts, avec son badge ---------- */
  { const rf = renderFil; renderFil = function (more) { const pr = rf.apply(this, arguments);
      if (!more) { const h = document.querySelector('#s-fil .fhead .r'); if (h && !h.querySelector('[data-act="messages"]')) h.insertAdjacentHTML('afterbegin', `<button class="iconbtn" data-act="messages" aria-label="Messages">${IC.plane}<span class="bdg" id="msgBadge"${unreadN ? '' : ' hidden'}>${unreadN > 9 ? '9+' : unreadN || ''}</span></button>`); msgBadge(); }
      return pr; }; }
  let lastB = 0;
  async function msgBadge(force) {
    if (typeof ME === 'undefined' || !ME || (!force && Date.now() - lastB < 20000)) return; lastB = Date.now();
    try { unreadN = (await rpc('share_unread')) || 0; } catch (_) { return; }
    const b = $('msgBadge'); if (b) { b.hidden = !unreadN; b.textContent = unreadN > 9 ? '9+' : unreadN; }
  }
  setInterval(() => { if (document.visibilityState === 'visible') msgBadge(true); }, 60000);

  /* ---------- l'écran Messages (par-dessus l'appli, comme les stories) ---------- */
  function view() { let v = $('msgView'); if (!v) { v = document.createElement('div'); v.id = 'msgView'; v.className = 'ms-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Messages'); $('phone').appendChild(v); } return v; }
  function closeMsgs() { const v = $('msgView'); if (MV && MV.timer) clearInterval(MV.timer); MV = null; if (v) { v.classList.remove('on'); setTimeout(() => v.remove(), 260); } msgBadge(true); }
  ACT.msgClose = () => closeMsgs();
  ACT.messages = async () => { closePanel(); MV = { view: 'list' }; const v = view(); requestAnimationFrame(() => v.classList.add('on')); renderList(true); };

  async function renderList(load) {
    const v = $('msgView'); if (!v || !MV) return; MV.view = 'list'; if (MV.timer) { clearInterval(MV.timer); MV.timer = null; }
    const q = MV.q || '';
    v.innerHTML = `<div class="ms-top"><button class="ms-back" data-act="msgClose" aria-label="Fermer">${SV.back}</button><h1>Messages</h1><button class="ms-new" data-act="msgNew" aria-label="Nouveau partage">${IC.plus}</button></div>
      <label class="ms-search">${IC.search}<input id="msQ" placeholder="Chercher un ami" aria-label="Chercher un ami" autocomplete="off" maxlength="40" value="${esc(q)}"></label>
      <div class="ms-away" id="msAway"></div>
      <div class="ms-list" id="msList">${load ? '<div class="skel" role="status" aria-label="Chargement"></div>' : ''}</div>`;
    v.querySelector('#msQ').oninput = e => { MV.q = e.target.value; fillList(); };
    if (load) { try { [THREADS, FRIENDS] = await Promise.all([rpc('share_threads'), rpc('my_friends')]); FRIENDS = (FRIENDS || []).filter(f => f.relation === 'friend'); }
      catch (e) { const l = $('msList'); if (l) l.innerHTML = `<p class="ms-empty">${isNetwork(e) ? 'Pas de connexion. Tes messages reviennent dès que le réseau est là.' : 'Les messages ne peuvent pas être chargés pour le moment.'}</p>`; return; } }
    fillList();
  }
  function fillList() {
    const l = $('msList'); if (!l || !MV) return; const q = (MV.q || '').trim().toLowerCase();
    const match = n => !q || String(n || '').toLowerCase().includes(q);
    const known = new Set(THREADS.map(t => t.other_id));
    const rows = THREADS.filter(t => match(t.display_name) || match(t.handle));
    const others = (FRIENDS || []).filter(f => !known.has(f.id) && (match(f.display_name) || match(f.handle)));
    // amis en voyage en ce moment : leur voyage en cours (si visible) n'est pas connu ici ; on montre les amis sans conversation
    const away = $('msAway'); if (away) away.innerHTML = '';
    l.innerHTML = rows.map(t => `<button class="ms-row ${t.unread ? 'unread' : ''}" data-act="msgOpen" data-u="${t.other_id}">${avatar({ id: t.other_id, display_name: t.display_name, avatar_path: t.avatar_path })}
        <span class="ms-rt"><b>${esc(t.display_name)}</b><span>${esc(preview(t))}</span></span><span class="ms-rr"><i>${esc(shortAgo(t.last_at))}</i>${t.unread ? '<em aria-label="Non lu"></em>' : ''}</span></button>`).join('')
      + (others.length ? `<p class="ms-sec">${rows.length ? 'Tes autres amis' : 'Tes amis'}</p>` + others.map(f => `<button class="ms-row" data-act="msgOpen" data-u="${f.id}">${avatar(f)}<span class="ms-rt"><b>${esc(f.display_name)}</b><span>Partage-lui un voyage, une adresse…</span></span></button>`).join('') : '')
      || `<div class="ms-empty">${IC.plane}<b>${q ? 'Personne à ce nom' : 'Pas encore de messages'}</b><span>${q ? 'Vérifie l’orthographe, ou ajoute cet ami depuis ton profil.' : 'Ajoute des amis pour partager tes envies, tes adresses et tes carnets.'}</span>${q ? '' : '<button class="btn2 g" data-act="findFriends">Trouver des amis</button>'}</div>`;
  }
  function preview(t) { const p = t.last_payload || {}, me = t.last_from_me;
    const what = { envie: `${cname(p.cc)}, on y va ensemble ?`, depense: me ? `Sa part : ${euro(p.part)}` : `Ta part : ${euro(p.part)}`, infos: `Infos pratiques : ${cname(p.cc)}`, adresse: `Adresse : ${p.name || ''}`, carnet: `Carnet : ${p.name || ''}`, post: `Post : ${p.place || ''}`, emoji: p.e || '' }[t.last_kind] || '';
    return (me ? 'Toi : ' : '') + what; }
  function shortAgo(iso) { const d = new Date(iso), m = Math.round((Date.now() - d) / 6e4); if (m < 1) return 'maintenant'; if (m < 60) return m + ' min'; const h = Math.round(m / 60); if (h < 24) return h + ' h';
    const j = Math.round(h / 24); if (j < 7) return d.toLocaleDateString('fr-FR', { weekday: 'short' }); return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); }
  ACT.msgNew = () => pickFriend(f => openThread(f.id));

  /* ---------- une conversation ---------- */
  ACT.msgOpen = d => openThread(d.u);
  async function openThread(uid, fresh) {
    if (!MV) { MV = { view: 'thread' }; const v0 = view(); requestAnimationFrame(() => v0.classList.add('on')); }
    const v = $('msgView'); MV.view = 'thread'; MV.other = uid; if (MV.timer) clearInterval(MV.timer);
    let who = THREADS.find(t => t.other_id === uid) || (FRIENDS || []).find(f => f.id === uid);
    if (!who) { try { const fr = await rpc('my_friends'); FRIENDS = fr.filter(f => f.relation === 'friend'); who = FRIENDS.find(f => f.id === uid); } catch (_) { } }
    const u = who ? { id: uid, display_name: who.display_name, handle: who.handle, avatar_path: who.avatar_path } : { id: uid, display_name: '' };
    MV.who = u;
    v.innerHTML = `<div class="ms-top ms-th"><button class="ms-back" data-act="msgBack" aria-label="Retour">${SV.back}</button>${avatar(u)}<button class="ms-who" data-act="msgProfile"><b>${esc(u.display_name || 'Ton ami')}</b>${u.handle ? `<span>@${esc(u.handle)}</span>` : ''}</button><button class="ms-more" data-act="msgMenu" aria-label="Options">${IC.dots}</button></div>
      <div class="ms-feed" id="msFeed" aria-live="polite"><div class="skel" role="status" aria-label="Chargement"></div></div>
      <div class="ms-bar"><button class="ms-share" data-act="msgShare">${IC.plus}Partager</button>${QUICK.map(e => `<button class="ms-q" data-act="msgQuick" data-e="${e}" aria-label="Envoyer ${e}">${e}</button>`).join('')}</div>`;
    await loadThread(true);
    // v2.21.1 : toutes les 15 s quand la conversation bouge, puis toutes les 45 s si rien de nouveau depuis 2 minutes
    MV.calm = 0; MV.timer = setInterval(() => { if (document.visibilityState !== 'visible' || !MV || MV.view !== 'thread') return; MV.calm = (MV.calm || 0) + 1; if (MV.calm > 8 && MV.calm % 3) return; loadThread(false); }, 15000);
  }
  ACT.msgBack = () => { if (!MV) return; MV.view = 'list'; renderList(true); };
  ACT.msgProfile = () => { const u = MV && MV.other; closeMsgs(); setTimeout(() => ACT.openUser({ u }), 280); };

  async function loadThread(scroll) {
    if (!MV || MV.view !== 'thread') return; const uid = MV.other, f = $('msFeed'); if (!f) return;
    let L; try { L = await rpc('share_thread', { p_with: uid, p_before: null, p_limit: 60 }); }
    catch (e) { if (scroll) f.innerHTML = `<p class="ms-empty">${isNetwork(e) ? 'Pas de connexion.' : 'Cette conversation ne peut pas être chargée.'}</p>`; return; }
    if (!MV || MV.other !== uid) return;
    const key = JSON.stringify(L.map(x => [x.id, x.answer, x.reaction])); if (!scroll && key === MV.key) return; MV.key = key; MV.items = L; MV.calm = 0;
    const nearEnd = f.scrollHeight - f.scrollTop - f.clientHeight < 80;
    const rows = L.slice().reverse(); let html = '', lastDay = '';
    rows.forEach(s => { const day = dayLabel(s.created_at); if (day !== lastDay) { html += `<p class="ms-day">${esc(day)}</p>`; lastDay = day; } html += itemHTML(s); });
    f.innerHTML = html || `<div class="ms-empty ms-first">${avatar(MV.who)}<b>${esc(first(MV.who.display_name))}</b><span>Partage-lui une envie de voyage, une adresse, un carnet… Ici on ne s'écrit pas : on se répond d'un émoji.</span></div>`;
    if (scroll || nearEnd) f.scrollTop = f.scrollHeight;
    if (L.some(s => s.receiver_id === ME.id && !s.read_at)) { try { await rpc('share_read', { p_with: uid }); } catch (_) { } lastB = 0; msgBadge(true); }
  }
  function dayLabel(iso) { const d = new Date(iso), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1);
    if (d.toDateString() === t.toDateString()) return "Aujourd'hui"; if (d.toDateString() === y.toDateString()) return 'Hier';
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }

  /* une carte de la conversation */
  function itemHTML(s) {
    const mine = s.sender_id === ME.id, p = s.payload || {}, who = first(MV.who && MV.who.display_name) || 'Ton ami';
    if (s.kind === 'emoji') return `<div class="ms-it ${mine ? 'me' : 'them'}"><span class="ms-emo">${esc(p.e)}</span>${mine ? `<button class="ms-x" data-act="msgDel" data-id="${s.id}" aria-label="Retirer">${IC.dots}</button>` : ''}</div>`;
    let body = '', act = '';
    if (s.kind === 'envie') {
      body = `<div class="ms-c envie"><svg class="ms-art" viewBox="0 0 270 96" aria-hidden="true"><rect width="270" height="96" fill="#264D33"/><circle cx="214" cy="34" r="20" fill="#B8452C"/><path d="M0 80 L60 48 L96 66 L150 30 L206 70 L270 52 L270 96 L0 96 Z" fill="#163020"/><path d="M150 30 L140 42 L147 41 L150 46 L154 40 L160 42 Z" fill="#F4F3EF"/></svg>
        <div class="ms-cb"><i>${flag(p.cc)}Envie de voyage</i><b class="ms-serif">${esc(cname(p.cc))}, on y va ensemble ?</b>${p.when ? `<span>${esc(p.when)}</span>` : ''}</div></div>`;
      if (s.answer === 'oui') act = `<p class="ms-ans ok">${mine ? `${esc(who)} a dit oui !` : 'Tu as dit oui'}</p>`;
      else if (s.answer === 'plus_tard') act = `<p class="ms-ans">${mine ? `${esc(who)} préfère plus tard` : 'Tu as répondu plus tard'}</p>`;
      else if (!mine) act = `<div class="ms-btns"><button class="on" data-act="msgEnvieOui" data-id="${s.id}">Oui, on y va</button><button data-act="msgAns" data-id="${s.id}" data-a="plus_tard">Plus tard</button></div>`;
    } else if (s.kind === 'depense') {
      body = `<div class="ms-c depense"><div class="ms-cb"><i>${IC.depense}Dépense à partager</i><b>${mine ? 'Sa part :' : 'Ta part :'} ${euro(p.part)}</b><span>${esc(p.label || 'Dépense')}${p.place ? ' · ' + esc(p.place) : ''} · total ${euro(p.total)}</span></div></div>`;
      const A = { acceptee: mine ? `${esc(who)} a accepté sa part` : 'Tu as accepté ta part', reglee: mine ? `${esc(who)} dit que c'est réglé` : 'Réglé', refusee: mine ? `${esc(who)} n'est pas d'accord` : "Tu n'es pas d'accord" }[s.answer];
      act = A ? `<p class="ms-ans ${s.answer === 'refusee' ? '' : 'ok'}">${A}</p>` : !mine ? `<div class="ms-btns"><button class="on clay" data-act="msgDep" data-id="${s.id}">Voir la dépense</button></div>` : '';
    } else if (s.kind === 'infos') {
      body = `<button class="ms-c infos" data-act="msgInfos" data-cc="${esc(p.cc)}"><span class="ms-ci">${IC.infos}</span><span class="ms-cb"><i>Infos pratiques</i><b>${flag(p.cc)}${esc(cname(p.cc))}</b><span>Visa, monnaie, santé, sécurité</span></span></button>`;
    } else if (s.kind === 'adresse') {
      body = `<button class="ms-c adresse" data-act="msgAdr" data-id="${s.id}"><span class="ms-ci">${IC.adresse}</span><span class="ms-cb"><i>Adresse${p.cat ? ' · ' + esc(p.cat) : ''}</i><b>${esc(p.name || '')}</b><span>${esc([p.city, cname(p.cc)].filter(Boolean).join(', '))}</span></span></button>`;
    } else if (s.kind === 'carnet') {
      body = `<button class="ms-c carnet" data-act="openAlbum" data-trip="${esc(p.trip)}"><span class="ms-book">${p.cover ? IMG(p.cover) : ''}</span><span class="ms-cb"><i>Carnet</i><b>${esc(p.name || '')}</b><span>${p.days ? esc(String(p.days)) + ' jours · ' : ''}Feuilleter</span></span></button>`;
    } else if (s.kind === 'post') {
      body = `<button class="ms-c post" data-act="openPost" data-p="${esc(p.post)}">${p.photo ? `<span class="ms-pp">${MEDIA(p.photo, p.place || '')}</span>` : ''}<span class="ms-cb"><i>Post${p.by ? ' de ' + esc(p.by) : ''}</i><b>${p.cc ? flag(p.cc) : ''}${esc(p.place || '')}</b><span>Voir le post</span></span></button>`;
    }
    const rx = s.reaction ? `<span class="ms-rx" aria-label="Réaction">${esc(s.reaction)}</span>` : '';
    const tools = mine ? `<button class="ms-x" data-act="msgDel" data-id="${s.id}" aria-label="Retirer">${IC.dots}</button>` : `<button class="ms-x" data-act="msgReact" data-id="${s.id}" aria-label="Réagir">${IC.smile}</button>`;
    return `<div class="ms-it ${mine ? 'me' : 'them'}" data-id="${s.id}"><div class="ms-wrap">${body}${act}${rx}</div>${tools}</div>`;
  }

  /* ---------- répondre ---------- */
  const item = id => (MV && MV.items || []).find(x => x.id === id);
  ACT.msgQuick = async d => { if (!MV) return; try { await rpc('share_send', { p_to: MV.other, p_kind: 'emoji', p_payload: { e: d.e } }); loadThread(true); } catch (e) { toast(e.code === 'P0429' ? e.message : errMsg(e)); } };
  ACT.msgReact = d => { const s = item(d.id); if (!s) return;
    openPanel(`<h2>Réagir</h2><div class="ms-rgrid">${REACT.map(e => `<button class="${s.reaction === e ? 'on' : ''}" data-act="msgReactDo" data-id="${s.id}" data-e="${e}" aria-label="Réagir ${e}">${e}</button>`).join('')}</div>${s.reaction ? `<button class="ghostbtn" data-act="msgReactDo" data-id="${s.id}" data-e="">Retirer ma réaction</button>` : ''}${CLOSE('Fermer')}`, null, { nofocus: true }); };
  ACT.msgReactDo = async d => { closePanel(); try { await rpc('share_react', { p_id: d.id, p_emoji: d.e || null }); loadThread(false); } catch (e) { toast(errMsg(e)); } };
  ACT.msgAns = async d => { try { await rpc('share_answer', { p_id: d.id, p_answer: d.a }); closePanel(); loadThread(false); } catch (e) { toast(errMsg(e)); } };
  ACT.msgDel = d => { const s = item(d.id); if (!s) return;
    openPanel(`<h2>Retirer ce partage ?</h2><p class="small">Il disparaît de la conversation, pour vous deux.</p><button class="danger" data-act="msgDelOk" data-id="${s.id}">Retirer</button>${CLOSE()}`, null, { nofocus: true }); };
  ACT.msgDelOk = async d => { closePanel(); try { await rpc('share_delete', { p_id: d.id }); loadThread(true); toast('Partage retiré'); } catch (e) { toast(errMsg(e)); } };
  ACT.msgMenu = () => { if (!MV) return; const u = MV.who || {};
    openPanel(`<h2>${esc(u.display_name || 'Options')}</h2><div class="ms-menu"><button data-act="msgProfile">Voir le profil</button><button data-act="report" data-kind="user" data-id="${MV.other}">Signaler</button><button class="dng" data-act="blockUser" data-u="${MV.other}">Bloquer</button></div>${CLOSE('Fermer')}`, null, { nofocus: true }); };

  /* envie : « Oui, on y va » crée un carnet à plusieurs et y invite l'ami */
  ACT.msgEnvieOui = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, name = first(MV.who && MV.who.display_name);
    try { await rpc('share_answer', { p_id: s.id, p_answer: 'oui' }); } catch (e) { toast(errMsg(e)); return; }
    loadThread(false);
    const t0 = S.trips.find(t => paysOf(t).includes(p.cc) && (info(t).futur || info(t).enCours));
    openPanel(`<h2>${esc(cname(p.cc))}, c'est parti !</h2><p class="small">Crée le carnet de ce voyage. ${esc(name || 'Ton ami')} pourra le remplir avec toi.</p>
      <button class="btn full" data-act="msgEnvieTrip" data-id="${s.id}">Créer le carnet à deux<i>${SV.arrow}</i></button>${t0 ? `<button class="ghostbtn" data-act="msgEnvieJoin" data-id="${s.id}" data-trip="${t0.id}">L'inviter dans mon carnet ${esc(place(t0))}</button>` : ''}${CLOSE('Plus tard')}`, null, { nofocus: true });
  };
  const inviteIn = async (tid, uid, name) => {
    for (let i = 0; i < 15 && PENDING && PENDING.has && PENDING.has(tid); i++) await new Promise(r => setTimeout(r, 700));
    try { await rpc('collab_set', { p_trip: tid, p_user: uid, p_on: true }); toast(`Invitation envoyée à ${name || 'ton ami'}`); }
    catch (e) { toast(navigator.onLine ? "L'invitation n'est pas partie : invite ton ami depuis le carnet (menu ⋯, Carnet à plusieurs)" : 'Pas de connexion : invite ton ami depuis le carnet plus tard'); } };
  ACT.msgEnvieTrip = d => { const s = item(d.id); if (!s) return; const name = first(MV.who && MV.who.display_name), uid = s.sender_id; closePanel(); closeMsgs();
    setTimeout(() => tripSheet(null, { pays: (s.payload || {}).cc, onCreate: nt => setTimeout(() => inviteIn(nt.id, uid, name), 900) }), 320); };
  ACT.msgEnvieJoin = d => { const s = item(d.id); if (!s) return; closePanel(); inviteIn(d.trip, s.sender_id, first(MV.who && MV.who.display_name)); };

  /* dépense : rembourser (Revolut, PayPal), ajouter sa part à son voyage, ou dire que c'est réglé */
  ACT.msgDep = d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, name = first(MV.who && MV.who.display_name) || 'Ton ami';
    const rev = HANDLE.test(p.rev || '') ? p.rev : null, pp = HANDLE.test(p.pp || '') ? p.pp : null;
    openPanel(`<div class="ms-dep"><p class="ms-k">${esc(name)} partage une dépense avec toi</p>
      <div class="ms-ticket"><i>${esc(p.place || 'Dépense')}</i><b class="ms-serif">${esc(p.label || 'Dépense')}</b>${p.day ? `<span>${esc(p.day)}, payé par ${esc(name)}</span>` : `<span>Payé par ${esc(name)}</span>`}
        <div class="ms-l"><span>Total</span><span>${euro(p.total)}</span></div><div class="ms-part"><span>Ta part</span><b class="ms-serif">${euro(p.part)}</b></div></div>
      ${rev || pp ? `<p class="ms-k">Rembourser ${esc(name)}</p><div class="ms-pay">${rev ? `<button data-act="msgPay" data-w="rev" data-id="${s.id}"><span class="ms-logo rev">R</span>Revolut</button>` : ''}${pp ? `<button data-act="msgPay" data-w="pp" data-id="${s.id}"><span class="ms-logo pp">P</span>PayPal</button>` : ''}</div>` : ''}
      <button class="btn full" data-act="msgDepOk" data-id="${s.id}">Ajouter ma part à mon voyage<i>${SV.arrow}</i></button>
      <div class="ms-two"><button class="btn2" data-act="msgAns" data-id="${s.id}" data-a="reglee">C'est déjà réglé</button><button class="btn2" data-act="msgAns" data-id="${s.id}" data-a="refusee">Pas d'accord</button></div>
      <p class="small ms-note">Eskalys ne fait aucun paiement : le bouton ouvre l'appli de paiement de ${esc(name)}, c'est toi qui valides.</p></div>${CLOSE('Fermer')}`, null, { nofocus: true }); };
  ACT.msgPay = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, part = Math.round(Number(p.part || 0) * 100) / 100;
    if (d.w === 'rev' && HANDLE.test(p.rev || '')) { try { await navigator.clipboard.writeText(String(part).replace('.', ',')); } catch (_) { } toast(`Montant ${euro(part)} copié : colle-le dans Revolut`); openPay('https://revolut.me/' + encodeURIComponent(p.rev)); }
    else if (d.w === 'pp' && HANDLE.test(p.pp || '')) openPay(`https://paypal.me/${encodeURIComponent(p.pp)}/${Number.isInteger(part) ? part : part.toFixed(2)}EUR`); };
  ACT.msgDepOk = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {};
    if (noTrip()) return;
    const L = S.trips.filter(t => paysOf(t).includes(p.cc)).sort((a, b) => D(b.du) - D(a.du)), t = L[0] || sorted()[0];
    try { await rpc('share_answer', { p_id: s.id, p_answer: 'acceptee' }); } catch (e) { toast(errMsg(e)); return; }
    closePanel(); closeMsgs();
    setTimeout(() => expSheet(t.id, null, false, { amt: Math.round(Number(p.part || 0) * 100) / 100, cur: 'EUR', mer: String(p.label || '').slice(0, 60) }), 340); };

  ACT.msgInfos = d => { const cc = String(d.cc || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(cc)) return;
    openPanel(`<h2>${flag(cc)} ${esc(cname(cc))}</h2><p class="small">Les formalités et la situation, d'après les Conseils aux voyageurs.</p><div class="ip-slot" data-c="${cc}"></div>${CLOSE('Fermer')}`, null, { nofocus: true }); };
  ACT.msgAdr = d => { const s = item(d.id); if (!s) return; const p = s.payload || {};
    openPanel(`<h2>${esc(p.name || 'Adresse')}</h2><p class="small">${esc([p.cat, p.city, cname(p.cc)].filter(Boolean).join(' · '))}</p>${p.note ? `<p class="ms-quote">${esc(p.note)}</p>` : ''}
      ${p.id ? `<button class="btn full" data-act="msgAdrSave" data-r="${esc(p.id)}">Enregistrer dans mes adresses<i>${SV.arrow}</i></button>` : ''}${CLOSE('Fermer')}`, null, { nofocus: true }); };
  ACT.msgAdrSave = async d => { const { error } = await sb.from('reco_saves').insert({ reco_id: d.r }); closePanel();
    toast(error ? (/duplicate|unique/i.test(error.message || '') ? 'Déjà dans tes adresses enregistrées' : 'Cette adresse n’est plus disponible') : 'Enregistrée, retrouve-la dans Posts, Adresses'); };

  /* ---------- partager : choisir quoi, puis quel élément ---------- */
  ACT.msgShare = () => { if (!MV) return; shareSheet(MV.other, first(MV.who && MV.who.display_name), 'envie'); };
  function shareSheet(to, name, kind) {
    openPanel(`<h2>Partager avec ${esc(name || 'ton ami')}</h2><p class="small">Choisis ce que tu veux lui envoyer</p>
      <div class="ms-kinds" role="tablist">${KINDS.map(([k, n]) => `<button role="tab" class="k-${k} ${k === kind ? 'on' : ''}" data-k="${k}" aria-selected="${k === kind}"><span>${IC[k]}</span>${n}</button>`).join('')}</div>
      <div id="msPick"></div>${CLOSE('Fermer')}`, p => {
      const go2 = k => { p.querySelectorAll('.ms-kinds button').forEach(b => { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-selected', b.dataset.k === k); }); pickList(p.querySelector('#msPick'), k, to, name); };
      p.querySelectorAll('.ms-kinds button').forEach(b => b.onclick = () => go2(b.dataset.k)); go2(kind);
    }, { nofocus: true });
  }
  const rowHTML = (i, x) => `<button class="ms-pr" data-i="${i}">${x.img ? `<span class="ms-pi">${MEDIA(x.img)}</span>` : `<span class="ms-pi ${x.tint || ''}">${x.ic || ''}</span>`}<span class="ms-rt"><b>${x.t}</b><span>${x.s || ''}</span></span><span class="ms-go">Envoyer</span></button>`;
  async function pickList(box, kind, to, name) {
    let L = [], title = '', extra = '';
    if (kind === 'envie') { title = 'Tes envies de voyage';
      const mine = (S.envies || []).map(w => w.pays), trips = S.trips.filter(t => info(t).futur).map(t => t.pays);
      L = [...new Set([...mine, ...trips])].filter(cc => COUNTRIES[cc]).map(cc => ({ t: esc(cname(cc)), ic: flag(cc), s: mine.includes(cc) ? 'Dans tes envies' : 'Voyage à venir', kind, payload: { cc } }));
      extra = countrySearch('envie');
    } else if (kind === 'infos') { title = 'Pays';
      L = [...new Set([...S.trips.filter(t => info(t).futur || info(t).enCours).flatMap(t => paysOf(t)), ...(S.envies || []).map(w => w.pays)])].filter(cc => COUNTRIES[cc]).slice(0, 8).map(cc => ({ t: esc(cname(cc)), ic: flag(cc), s: 'Visa, monnaie, santé, sécurité', kind, payload: { cc } }));
      extra = countrySearch('infos');
    } else if (kind === 'depense') { title = 'Tes dernières dépenses';
      const all = S.trips.flatMap(t => t.depenses.map(d => ({ t, d }))).sort((a, b) => String(b.d.at || '').localeCompare(String(a.d.at || ''))).slice(0, 20);
      L = all.map(({ t, d }) => { const lab = d.m || d.l || (CATS[d.c] || {}).n || 'Dépense'; return { t: esc(lab), s: `${esc(short(t))} · ${euro(d.eur)}`, ic: IC.depense, tint: 'clay', dep: { label: lab, total: Math.round(Number(d.eur || 0) * 100) / 100, cc: t.pays, place: short(t), day: d.at ? new Date(d.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '' } }; });
    } else if (kind === 'adresse') { title = 'Tes adresses';
      try { const { data } = await sb.from('recommendations').select('id,name,category,city,country_code,note,visibility').eq('owner_id', ME.id).order('created_at', { ascending: false }).limit(30);
        const sv = (await sb.from('reco_saves').select('reco_id')).data || [];
        const saved = sv.length ? ((await sb.from('recommendations').select('id,name,category,city,country_code,note').in('id', sv.map(x => x.reco_id).slice(0, 30))).data || []) : [];
        const CN = { resto: 'Restaurant', activite: 'Activité', endroit: 'Endroit sympa', hotel: 'Hébergement', autre: 'Autre' };
        L = [...(data || []), ...saved.filter(r => !(data || []).some(x => x.id === r.id))].map(r => ({ t: esc(r.name), s: esc([CN[r.category] || 'Adresse', r.city, cname(r.country_code)].filter(Boolean).join(' · ')), ic: IC.adresse, tint: 'kraft', kind, payload: { id: r.id, name: String(r.name || '').slice(0, 80), cat: CN[r.category] || '', city: String(r.city || '').slice(0, 60), cc: r.country_code, note: String(r.note || '').slice(0, 200) } }));
      } catch (_) { L = []; }
    } else if (kind === 'carnet') { title = 'Tes carnets';
      L = sorted().map(t => ({ t: esc(place(t)), s: `${esc(cname(t.pays))} · ${info(t).jours || ''} jours${(t.vis || 'prive') === 'prive' ? ' · privé' : ''}`, img: t.cover || null, ic: IC.carnet, tint: 'lilac', kind, trip: t, payload: { trip: t.id, name: place(t).slice(0, 60), cc: t.pays, days: info(t).jours || null, cover: t.cover || null } }));
    } else if (kind === 'post') { title = 'Tes posts';
      try { const r = await rpc('feed', { p_scope: 'user', p_user: ME.id, p_limit: 20 });
        L = (r || []).map(x => ({ t: esc(x.place || 'Post'), s: `${ago(x.created_at)}${x.visibility === 'private' ? ' · privé' : ''}`, img: (x.photos || [])[0] || null, ic: IC.post, kind, post: x, payload: { post: x.id, place: String(x.place || '').slice(0, 80), cc: x.country_code || null, photo: (x.photos || [])[0] || null, by: first(PROFILE && PROFILE.display_name) } }));
      } catch (_) { L = []; }
    }
    if (!box.isConnected) return;
    box.innerHTML = `${extra}<p class="ms-sec">${title}</p><div class="ms-plist">${L.map((x, i) => rowHTML(i, x)).join('') || `<p class="ms-none">${{ envie: 'Ajoute des pays à « Mes envies » sur l’accueil, ou cherche un pays.', depense: 'Aucune dépense pour l’instant.', adresse: 'Partage d’abord une adresse dans Posts, Adresses, ou enregistre celle d’un ami.', carnet: 'Crée ton premier carnet de voyage.', post: 'Tu n’as pas encore publié de souvenir.', infos: 'Cherche un pays.' }[kind]}</p>`}</div>`;
    box.querySelectorAll('.ms-pr').forEach(b => b.onclick = () => { const x = L[+b.dataset.i]; if (!x) return;
      if (x.dep) return depSheet(to, name, x.dep);
      if (x.trip && (x.trip.vis || 'prive') === 'prive') return privSheet(to, name, x, 'carnet');
      if (x.post && x.post.visibility === 'private') return privSheet(to, name, x, 'post');
      send(to, name, x.kind, x.payload); });
    const q = box.querySelector('.ms-cq');
    if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(), res = box.querySelector('.ms-cres');
      const hits = v.length < 2 ? [] : Object.entries(COUNTRIES).filter(([, c]) => c.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').startsWith(v.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).slice(0, 5);
      res.innerHTML = hits.map(([cc, c]) => `<button class="ms-pr" data-cc="${cc}"><span class="ms-pi">${flag(cc)}</span><span class="ms-rt"><b>${esc(c.n)}</b></span><span class="ms-go">Envoyer</span></button>`).join('');
      res.querySelectorAll('button').forEach(b => b.onclick = () => send(to, name, q.dataset.k, { cc: b.dataset.cc })); };
  }
  const countrySearch = k => `<label class="ms-search sm">${IC.search}<input class="ms-cq" data-k="${k}" placeholder="Chercher un pays" aria-label="Chercher un pays" autocomplete="off" maxlength="40"></label><div class="ms-cres"></div>`;

  function privSheet(to, name, x, what) {
    openPanel(`<h2>${what === 'carnet' ? 'Ce carnet est privé' : 'Ce post est privé'}</h2><p class="small">${esc(name || 'Ton ami')} verra la carte dans la conversation, mais ne pourra pas l'ouvrir tant qu'il reste privé.</p>
      ${what === 'carnet' ? `<button class="btn full" id="msVis">Le rendre visible par mes amis et l'envoyer<i>${SV.arrow}</i></button>` : ''}<button class="btn2 full" id="msAny">Envoyer quand même</button>${CLOSE()}`, p => {
      const v = p.querySelector('#msVis'); if (v) v.onclick = () => { x.trip.vis = 'amis'; save(); send(to, name, x.kind, x.payload); };
      p.querySelector('#msAny').onclick = () => send(to, name, x.kind, x.payload);
    }, { nofocus: true });
  }
  function depSheet(to, name, dep) {
    const pay = getPay(), half = Math.round(dep.total / 2 * 100) / 100;
    openPanel(`<h2>Combien te doit ${esc(name || 'ton ami')} ?</h2><p class="small">${esc(dep.label)} · ${esc(dep.place)} · total ${euro(dep.total)}</p>
      <div class="seg wide" id="msPart" role="radiogroup" aria-label="Part"><button type="button" role="radio" aria-checked="true" class="on" data-v="${half}">La moitié · ${euro(half)}</button><button type="button" role="radio" aria-checked="false" data-v="${dep.total}">Tout · ${euro(dep.total)}</button><button type="button" role="radio" aria-checked="false" data-v="">Autre</button></div>
      <label class="fld" id="msOther" hidden><span>Montant en euros</span><input id="msAmt" type="number" inputmode="decimal" min="0.01" max="100000" step="0.01"></label>
      <p class="ms-sec">Pour te rembourser <i class="opt">facultatif</i></p>
      <label class="fld"><span>Ton Revtag Revolut (revolut.me/…)</span><input id="msRev" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="ex. sarahz" value="${esc(pay.rev || '')}"></label>
      <label class="fld"><span>Ton nom PayPal.me (paypal.me/…)</span><input id="msPp" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="ex. sarahzahaf" value="${esc(pay.pp || '')}"></label>
      <p class="small">Gardés sur ce téléphone pour la prochaine fois. Seul ${esc(name || 'ton ami')} les voit, dans cette dépense.</p>
      <button class="btn full" id="msDepGo">Envoyer à ${esc(name || 'ton ami')}<i>${SV.arrow}</i></button>${CLOSE()}`, p => {
      let part = half; const seg = p.querySelector('#msPart'), oth = p.querySelector('#msOther');
      seg.querySelectorAll('button').forEach(b => b.onclick = () => { seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); oth.hidden = b.dataset.v !== ''; part = b.dataset.v === '' ? null : +b.dataset.v; });
      p.querySelector('#msDepGo').onclick = () => {
        if (part === null) { part = Math.round(Number(String(p.querySelector('#msAmt').value).replace(',', '.')) * 100) / 100; if (!(part > 0) || part > 100000) { part = null; toast('Indique un montant'); return; } }
        const rev = p.querySelector('#msRev').value.trim().replace(/^@/, ''), pp = p.querySelector('#msPp').value.trim().replace(/^@/, '');
        if (rev && !HANDLE.test(rev)) { toast('Revtag Revolut non valide'); return; } if (pp && !HANDLE.test(pp)) { toast('Nom PayPal.me non valide'); return; }
        setPay({ rev: rev || undefined, pp: pp || undefined });
        send(to, name, 'depense', { ...dep, part, rev: rev || null, pp: pp || null });
      };
    }, { nofocus: true });
  }
  async function send(to, name, kind, payload) {
    try { await rpc('share_send', { p_to: to, p_kind: kind, p_payload: payload }); }
    catch (e) { toast(e.code === 'P0429' ? e.message : /amis/.test(e.message || '') ? 'Tu ne peux partager qu’avec tes amis' : 'Envoi impossible : ' + errMsg(e)); return; }
    closePanel();
    if (MV && MV.view === 'thread' && MV.other === to) { loadThread(true); toast(`Envoyé à ${name || 'ton ami'}`); }
    else { toast(`Envoyé à ${name || 'ton ami'}`); }
  }

  /* ---------- choisir un ami (depuis un post, une adresse, un carnet, ou « nouveau ») ---------- */
  async function pickFriend(then, title) {
    let fr = FRIENDS; if (!fr) { try { fr = (await rpc('my_friends')).filter(f => f.relation === 'friend'); FRIENDS = fr; } catch (e) { toast(isNetwork(e) ? 'Pas de connexion' : errMsg(e)); return; } }
    if (!fr.length) { toast('Ajoute d’abord des amis'); ACT.findFriends(); return; }
    openPanel(`<h2>${esc(title || 'Envoyer à…')}</h2><label class="ms-search sm">${IC.search}<input id="msF" placeholder="Chercher un ami" aria-label="Chercher un ami" autocomplete="off" maxlength="40"></label><div class="ms-plist" id="msFL"></div>${CLOSE()}`, p => {
      const fill = () => { const q = p.querySelector('#msF').value.trim().toLowerCase();
        const L = fr.filter(f => !q || String(f.display_name).toLowerCase().includes(q) || String(f.handle || '').toLowerCase().includes(q));
        p.querySelector('#msFL').innerHTML = L.map(f => `<button class="ms-pr" data-u="${f.id}">${avatar(f)}<span class="ms-rt"><b>${esc(f.display_name)}</b><span>@${esc(f.handle || '')}</span></span><span class="ms-go">Choisir</span></button>`).join('') || '<p class="ms-none">Personne à ce nom.</p>';
        p.querySelectorAll('#msFL .ms-pr').forEach(b => b.onclick = () => { const f = fr.find(x => x.id === b.dataset.u); closePanel(); setTimeout(() => then(f), 260); }); };
      p.querySelector('#msF').oninput = fill; fill(); }, { nofocus: true });
  }
  window.msgSendTo = (kind, payload, title, privacy) => pickFriend(f => {
    const nm = first(f.display_name);
    if (privacy) return privSheet(f.id, nm, { kind, payload, ...privacy }, privacy.trip ? 'carnet' : 'post');
    send(f.id, nm, kind, payload); }, title);

  /* ---------- envoyer depuis le reste de l'appli ---------- */
  // le bouton ✈️ d'une publication : l'envoyer à un ami (ou copier le texte, comme avant)
  { const old = ACT.sharePost; ACT.sharePost = d => { const p = POSTS.get(d.p); if (!p) return old && old(d);
      if (p.author_id === ME.id && p.visibility === 'private') return old(d);
      openPanel(`<h2>Partager ce post</h2><div class="ms-menu"><button data-act="msgSendPost" data-p="${p.id}">${IC.plane}Envoyer à un ami</button><button data-act="msgCopyPost" data-p="${p.id}">${SV.share || ''}Copier le texte</button></div>${CLOSE('Fermer')}`, null, { nofocus: true }); };
    ACT.msgCopyPost = d => { closePanel(); old(d); };
    ACT.msgSendPost = d => { const p = POSTS.get(d.p); if (!p) return; closePanel();
      setTimeout(() => window.msgSendTo('post', { post: p.id, place: String(p.place || '').slice(0, 80), cc: p.country_code || null, photo: (p.photos || [])[0] || null, by: first(p.author && p.author.display_name) }, 'Envoyer ce post à…'), 260); }; }
  // une adresse de l'onglet Adresses
  ACT.msgSendReco = d => { const r = typeof RECOS !== 'undefined' && RECOS[d.id]; if (!r) return; const CN = { resto: 'Restaurant', activite: 'Activité', endroit: 'Endroit sympa', hotel: 'Hébergement', autre: 'Autre' };
    window.msgSendTo('adresse', { id: r.id, name: String(r.name || '').slice(0, 80), cat: CN[r.category] || '', city: String(r.city || '').slice(0, 60), cc: r.country_code, note: String(r.note || '').slice(0, 200) }, 'Envoyer cette adresse à…'); };
  // un carnet : « Envoyer à un ami » dans la page du voyage
  ACT.msgSendTrip = d => { const t = trip(d.trip); if (!t) return;
    const payload = { trip: t.id, name: place(t).slice(0, 60), cc: t.pays, days: info(t).jours || null, cover: t.cover || null };
    window.msgSendTo('carnet', payload, 'Envoyer ce carnet à…', (t.vis || 'prive') === 'prive' ? { trip: t } : null); };
  if (typeof tripLinksHTML === 'function') { const tl = tripLinksHTML; tripLinksHTML = t => { const h = tl(t);
      const btn = `<button data-act="msgSendTrip" data-trip="${t.id}">${IC.plane}<span><b>Envoyer à un ami</b><em>Ton carnet ${esc(short(t))}, dans vos Messages</em></span>${SV.chev || ''}</button>`;
      return h ? h.replace(/<\/div>$/, btn + '</div>') : `<div class="tlinks">${btn}</div>`; }; }

  /* notifications : « X a partagé quelque chose avec toi » ouvre la conversation */
  if (typeof NK !== 'undefined') NK.share = 'a partagé quelque chose avec toi';
  { const on = ACT.openNotif; ACT.openNotif = d => { if (d.k !== 'share') return on(d); closePanel(); if (d.u) setTimeout(() => openThread(d.u), 280); else setTimeout(() => ACT.messages(), 280); }; }

  /* « Télécharger toutes mes données » : les Messages vont dans le fichier ZIP */
  window.msgExport = async () => { try { return await rpc('share_export'); } catch (_) { return null; } };

  // depuis le profil d'un ami : bouton « Partager »
  window.msgOpenWith = uid => { closePanel(); MV = null; openThread(uid); };
  ACT.msgWith = d => window.msgOpenWith(d.u);
})();
