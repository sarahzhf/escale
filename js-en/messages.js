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
  const KINDS = [['envie', 'Wish'], ['depense', 'Expense'], ['infos', 'Country info'], ['adresse', 'Address'], ['carnet', 'Journal'], ['post', 'Post']];
  const QUICK = ['❤️', '🙏', '😂'], REACT = ['❤️', '😍', '😂', '🙏', '👍', '🔥'];
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const cname = cc => (COUNTRIES[cc] || {}).n || cc || '';
  const euro = n => (Math.round(Number(n || 0) * 100) / 100).toLocaleString('en-GB', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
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
    v.innerHTML = `<div class="ms-top"><button class="ms-back" data-act="msgClose" aria-label="Close">${SV.back}</button><h1>Messages</h1><button class="ms-new" data-act="msgNew" aria-label="New share">${IC.plus}</button></div>
      <label class="ms-search">${IC.search}<input id="msQ" placeholder="Search for a friend" aria-label="Search for a friend" autocomplete="off" maxlength="40" value="${esc(q)}"></label>
      <div class="ms-away" id="msAway"></div>
      <div class="ms-list" id="msList">${load ? '<div class="skel" role="status" aria-label="Loading"></div>' : ''}</div>`;
    v.querySelector('#msQ').oninput = e => { MV.q = e.target.value; fillList(); };
    if (load) { try { [THREADS, FRIENDS] = await Promise.all([rpc('share_threads'), rpc('my_friends')]); FRIENDS = (FRIENDS || []).filter(f => f.relation === 'friend'); }
      catch (e) { const l = $('msList'); if (l) l.innerHTML = `<p class="ms-empty">${isNetwork(e) ? 'No connection. Your messages will be back as soon as you\'re online.' : 'Messages can\'t be loaded right now.'}</p>`; return; } }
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
        <span class="ms-rt"><b>${esc(t.display_name)}</b><span>${esc(preview(t))}</span></span><span class="ms-rr"><i>${esc(shortAgo(t.last_at))}</i>${t.unread ? '<em aria-label="Unread"></em>' : ''}</span></button>`).join('')
      + (others.length ? `<p class="ms-sec">${rows.length ? 'Your other friends' : 'Your friends'}</p>` + others.map(f => `<button class="ms-row" data-act="msgOpen" data-u="${f.id}">${avatar(f)}<span class="ms-rt"><b>${esc(f.display_name)}</b><span>Share a trip, an address…</span></span></button>`).join('') : '')
      || `<div class="ms-empty">${IC.plane}<b>${q ? 'No one by that name' : 'No messages yet'}</b><span>${q ? 'Check the spelling, or add this friend from your profile.' : 'Add friends to share your travel wishes, addresses and notebooks.'}</span>${q ? '' : '<button class="btn2 g" data-act="findFriends">Find friends</button>'}</div>`;
  }
  function preview(t) { const p = t.last_payload || {}, me = t.last_from_me;
    const what = { envie: `${cname(p.cc)}, shall we go together?`, depense: me ? `Their share: ${euro(p.part)}` : `Your share: ${euro(p.part)}`, infos: `Practical info: ${cname(p.cc)}`, adresse: `Address: ${p.name || ''}`, carnet: `Notebook: ${p.name || ''}`, post: `Post: ${p.place || ''}`, emoji: p.e || '' }[t.last_kind] || '';
    return (me ? 'Toi : ' : '') + what; }
  function shortAgo(iso) { const d = new Date(iso), m = Math.round((Date.now() - d) / 6e4); if (m < 1) return 'maintenant'; if (m < 60) return m + ' min'; const h = Math.round(m / 60); if (h < 24) return h + ' h';
    const j = Math.round(h / 24); if (j < 7) return d.toLocaleDateString('en-GB', { weekday: 'short' }); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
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
    v.innerHTML = `<div class="ms-top ms-th"><button class="ms-back" data-act="msgBack" aria-label="Back">${SV.back}</button>${avatar(u)}<button class="ms-who" data-act="msgProfile"><b>${esc(u.display_name || 'Your friend')}</b>${u.handle ? `<span>@${esc(u.handle)}</span>` : ''}</button><button class="ms-more" data-act="msgMenu" aria-label="Options">${IC.dots}</button></div>
      <div class="ms-feed" id="msFeed" aria-live="polite"><div class="skel" role="status" aria-label="Loading"></div></div>
      <div class="ms-bar"><button class="ms-share" data-act="msgShare">${IC.plus}Share</button>${QUICK.map(e => `<button class="ms-q" data-act="msgQuick" data-e="${e}" aria-label="Send ${e}">${e}</button>`).join('')}</div>`;
    await loadThread(true);
    // v2.21.1 : toutes les 15 s quand la conversation bouge, puis toutes les 45 s si rien de nouveau depuis 2 minutes
    MV.calm = 0; MV.timer = setInterval(() => { if (document.visibilityState !== 'visible' || !MV || MV.view !== 'thread') return; MV.calm = (MV.calm || 0) + 1; if (MV.calm > 8 && MV.calm % 3) return; loadThread(false); }, 15000);
  }
  ACT.msgBack = () => { if (!MV) return; MV.view = 'list'; renderList(true); };
  ACT.msgProfile = () => { const u = MV && MV.other; closeMsgs(); setTimeout(() => ACT.openUser({ u }), 280); };

  async function loadThread(scroll) {
    if (!MV || MV.view !== 'thread') return; const uid = MV.other, f = $('msFeed'); if (!f) return;
    let L; try { L = await rpc('share_thread', { p_with: uid, p_before: null, p_limit: 60 }); }
    catch (e) { if (scroll) f.innerHTML = `<p class="ms-empty">${isNetwork(e) ? 'No connection.' : 'This conversation can\'t be loaded.'}</p>`; return; }
    if (!MV || MV.other !== uid) return;
    const key = JSON.stringify(L.map(x => [x.id, x.answer, x.reaction])); if (!scroll && key === MV.key) return; MV.key = key; MV.items = L; MV.calm = 0;
    const nearEnd = f.scrollHeight - f.scrollTop - f.clientHeight < 80;
    const rows = L.slice().reverse(); let html = '', lastDay = '';
    rows.forEach(s => { const day = dayLabel(s.created_at); if (day !== lastDay) { html += `<p class="ms-day">${esc(day)}</p>`; lastDay = day; } html += itemHTML(s); });
    f.innerHTML = html || `<div class="ms-empty ms-first">${avatar(MV.who)}<b>${esc(first(MV.who.display_name))}</b><span>Share a travel wish, an address, a notebook… No typing here: you reply with an emoji.</span></div>`;
    if (scroll || nearEnd) f.scrollTop = f.scrollHeight;
    if (L.some(s => s.receiver_id === ME.id && !s.read_at)) { try { await rpc('share_read', { p_with: uid }); } catch (_) { } lastB = 0; msgBadge(true); }
  }
  function dayLabel(iso) { const d = new Date(iso), t = new Date(); const y = new Date(t); y.setDate(t.getDate() - 1);
    if (d.toDateString() === t.toDateString()) return "Today"; if (d.toDateString() === y.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }

  /* une carte de la conversation */
  function itemHTML(s) {
    const mine = s.sender_id === ME.id, p = s.payload || {}, who = first(MV.who && MV.who.display_name) || 'Your friend';
    if (s.kind === 'emoji') return `<div class="ms-it ${mine ? 'me' : 'them'}"><span class="ms-emo">${esc(p.e)}</span>${mine ? `<button class="ms-x" data-act="msgDel" data-id="${s.id}" aria-label="Remove">${IC.dots}</button>` : ''}</div>`;
    let body = '', act = '';
    if (s.kind === 'envie') {
      body = `<div class="ms-c envie"><svg class="ms-art" viewBox="0 0 270 96" aria-hidden="true"><rect width="270" height="96" fill="#264D33"/><circle cx="214" cy="34" r="20" fill="#B8452C"/><path d="M0 80 L60 48 L96 66 L150 30 L206 70 L270 52 L270 96 L0 96 Z" fill="#163020"/><path d="M150 30 L140 42 L147 41 L150 46 L154 40 L160 42 Z" fill="#F4F3EF"/></svg>
        <div class="ms-cb"><i>${flag(p.cc)}Travel wish</i><b class="ms-serif">${esc(cname(p.cc))}, shall we go together?</b>${p.when ? `<span>${esc(p.when)}</span>` : ''}</div></div>`;
      if (s.answer === 'oui') act = `<p class="ms-ans ok">${mine ? `${esc(who)} said yes!` : 'You said yes'}</p>`;
      else if (s.answer === 'plus_tard') act = `<p class="ms-ans">${mine ? `${esc(who)} would rather wait` : 'You said later'}</p>`;
      else if (!mine) act = `<div class="ms-btns"><button class="on" data-act="msgEnvieOui" data-id="${s.id}">Yes, let's go</button><button data-act="msgAns" data-id="${s.id}" data-a="plus_tard">Later</button></div>`;
    } else if (s.kind === 'depense') {
      body = `<div class="ms-c depense"><div class="ms-cb"><i>${IC.depense}Expense to split</i><b>${mine ? 'Their share:' : 'Your share:'} ${euro(p.part)}</b><span>${esc(p.label || 'Expense')}${p.place ? ' · ' + esc(p.place) : ''} · total ${euro(p.total)}</span></div></div>`;
      const A = { acceptee: mine ? `${esc(who)} accepted their share` : 'You accepted your share', reglee: mine ? `${esc(who)} says it's settled` : 'Settled', refusee: mine ? `${esc(who)} doesn't agree` : "You don't agree" }[s.answer];
      act = A ? `<p class="ms-ans ${s.answer === 'refusee' ? '' : 'ok'}">${A}</p>` : !mine ? `<div class="ms-btns"><button class="on clay" data-act="msgDep" data-id="${s.id}">See the expense</button></div>` : '';
    } else if (s.kind === 'infos') {
      body = `<button class="ms-c infos" data-act="msgInfos" data-cc="${esc(p.cc)}"><span class="ms-ci">${IC.infos}</span><span class="ms-cb"><i>Practical info</i><b>${flag(p.cc)}${esc(cname(p.cc))}</b><span>Visa, currency, health, safety</span></span></button>`;
    } else if (s.kind === 'adresse') {
      body = `<button class="ms-c adresse" data-act="msgAdr" data-id="${s.id}"><span class="ms-ci">${IC.adresse}</span><span class="ms-cb"><i>Address${p.cat ? ' · ' + esc(p.cat) : ''}</i><b>${esc(p.name || '')}</b><span>${esc([p.city, cname(p.cc)].filter(Boolean).join(', '))}</span></span></button>`;
    } else if (s.kind === 'carnet') {
      body = `<button class="ms-c carnet" data-act="openAlbum" data-trip="${esc(p.trip)}"><span class="ms-book">${p.cover ? IMG(p.cover) : ''}</span><span class="ms-cb"><i>Journal</i><b>${esc(p.name || '')}</b><span>${p.days ? esc(String(p.days)) + ' jours · ' : ''}Browse</span></span></button>`;
    } else if (s.kind === 'post') {
      body = `<button class="ms-c post" data-act="openPost" data-p="${esc(p.post)}">${p.photo ? `<span class="ms-pp">${MEDIA(p.photo, p.place || '')}</span>` : ''}<span class="ms-cb"><i>Post${p.by ? ' de ' + esc(p.by) : ''}</i><b>${p.cc ? flag(p.cc) : ''}${esc(p.place || '')}</b><span>See the post</span></span></button>`;
    }
    const rx = s.reaction ? `<span class="ms-rx" aria-label="Reaction">${esc(s.reaction)}</span>` : '';
    const tools = mine ? `<button class="ms-x" data-act="msgDel" data-id="${s.id}" aria-label="Remove">${IC.dots}</button>` : `<button class="ms-x" data-act="msgReact" data-id="${s.id}" aria-label="React">${IC.smile}</button>`;
    return `<div class="ms-it ${mine ? 'me' : 'them'}" data-id="${s.id}"><div class="ms-wrap">${body}${act}${rx}</div>${tools}</div>`;
  }

  /* ---------- répondre ---------- */
  const item = id => (MV && MV.items || []).find(x => x.id === id);
  ACT.msgQuick = async d => { if (!MV) return; try { await rpc('share_send', { p_to: MV.other, p_kind: 'emoji', p_payload: { e: d.e } }); loadThread(true); } catch (e) { toast(e.code === 'P0429' ? e.message : errMsg(e)); } };
  ACT.msgReact = d => { const s = item(d.id); if (!s) return;
    openPanel(`<h2>React</h2><div class="ms-rgrid">${REACT.map(e => `<button class="${s.reaction === e ? 'on' : ''}" data-act="msgReactDo" data-id="${s.id}" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>${s.reaction ? `<button class="ghostbtn" data-act="msgReactDo" data-id="${s.id}" data-e="">Remove my reaction</button>` : ''}${CLOSE('Close')}`, null, { nofocus: true }); };
  ACT.msgReactDo = async d => { closePanel(); try { await rpc('share_react', { p_id: d.id, p_emoji: d.e || null }); loadThread(false); } catch (e) { toast(errMsg(e)); } };
  ACT.msgAns = async d => { try { await rpc('share_answer', { p_id: d.id, p_answer: d.a }); closePanel(); loadThread(false); } catch (e) { toast(errMsg(e)); } };
  ACT.msgDel = d => { const s = item(d.id); if (!s) return;
    openPanel(`<h2>Remove this share?</h2><p class="small">It disappears from the conversation, for both of you.</p><button class="danger" data-act="msgDelOk" data-id="${s.id}">Remove</button>${CLOSE()}`, null, { nofocus: true }); };
  ACT.msgDelOk = async d => { closePanel(); try { await rpc('share_delete', { p_id: d.id }); loadThread(true); toast('Share removed'); } catch (e) { toast(errMsg(e)); } };
  ACT.msgMenu = () => { if (!MV) return; const u = MV.who || {};
    openPanel(`<h2>${esc(u.display_name || 'Options')}</h2><div class="ms-menu"><button data-act="msgProfile">See profile</button><button data-act="report" data-kind="user" data-id="${MV.other}">Report</button><button class="dng" data-act="blockUser" data-u="${MV.other}">Block</button></div>${CLOSE('Close')}`, null, { nofocus: true }); };

  /* envie : « Oui, on y va » crée un carnet à plusieurs et y invite l'ami */
  ACT.msgEnvieOui = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, name = first(MV.who && MV.who.display_name);
    try { await rpc('share_answer', { p_id: s.id, p_answer: 'oui' }); } catch (e) { toast(errMsg(e)); return; }
    loadThread(false);
    const t0 = S.trips.find(t => paysOf(t).includes(p.cc) && (info(t).futur || info(t).enCours));
    openPanel(`<h2>${esc(cname(p.cc))}, here we go!</h2><p class="small">Create this trip's notebook. ${esc(name || 'Your friend')} will be able to fill it in with you.</p>
      <button class="btn full" data-act="msgEnvieTrip" data-id="${s.id}">Create a shared notebook<i>${SV.arrow}</i></button>${t0 ? `<button class="ghostbtn" data-act="msgEnvieJoin" data-id="${s.id}" data-trip="${t0.id}">Invite them to my notebook ${esc(place(t0))}</button>` : ''}${CLOSE('Later')}`, null, { nofocus: true });
  };
  const inviteIn = async (tid, uid, name) => {
    for (let i = 0; i < 15 && PENDING && PENDING.has && PENDING.has(tid); i++) await new Promise(r => setTimeout(r, 700));
    try { await rpc('collab_set', { p_trip: tid, p_user: uid, p_on: true }); toast(`Invitation sent to ${name || 'your friend'}`); }
    catch (e) { toast(navigator.onLine ? "The invitation didn't go through: invite your friend from the notebook (⋯ menu, Shared notebook)" : 'No connection: invite your friend from the notebook later'); } };
  ACT.msgEnvieTrip = d => { const s = item(d.id); if (!s) return; const name = first(MV.who && MV.who.display_name), uid = s.sender_id; closePanel(); closeMsgs();
    setTimeout(() => tripSheet(null, { pays: (s.payload || {}).cc, onCreate: nt => setTimeout(() => inviteIn(nt.id, uid, name), 900) }), 320); };
  ACT.msgEnvieJoin = d => { const s = item(d.id); if (!s) return; closePanel(); inviteIn(d.trip, s.sender_id, first(MV.who && MV.who.display_name)); };

  /* dépense : rembourser (Revolut, PayPal), ajouter sa part à son voyage, ou dire que c'est réglé */
  ACT.msgDep = d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, name = first(MV.who && MV.who.display_name) || 'Your friend';
    const rev = HANDLE.test(p.rev || '') ? p.rev : null, pp = HANDLE.test(p.pp || '') ? p.pp : null;
    openPanel(`<div class="ms-dep"><p class="ms-k">${esc(name)} is splitting an expense with you</p>
      <div class="ms-ticket"><i>${esc(p.place || 'Expense')}</i><b class="ms-serif">${esc(p.label || 'Expense')}</b>${p.day ? `<span>${esc(p.day)}, paid by ${esc(name)}</span>` : `<span>Paid by ${esc(name)}</span>`}
        <div class="ms-l"><span>Total</span><span>${euro(p.total)}</span></div><div class="ms-part"><span>Your share</span><b class="ms-serif">${euro(p.part)}</b></div></div>
      ${rev || pp ? `<p class="ms-k">Pay back ${esc(name)}</p><div class="ms-pay">${rev ? `<button data-act="msgPay" data-w="rev" data-id="${s.id}"><span class="ms-logo rev">R</span>Revolut</button>` : ''}${pp ? `<button data-act="msgPay" data-w="pp" data-id="${s.id}"><span class="ms-logo pp">P</span>PayPal</button>` : ''}</div>` : ''}
      <button class="btn full" data-act="msgDepOk" data-id="${s.id}">Add my share to my trip<i>${SV.arrow}</i></button>
      <div class="ms-two"><button class="btn2" data-act="msgAns" data-id="${s.id}" data-a="reglee">Already settled</button><button class="btn2" data-act="msgAns" data-id="${s.id}" data-a="refusee">I don't agree</button></div>
      <p class="small ms-note">Eskalys makes no payment: the button opens the payment app of ${esc(name)}, and you confirm.</p></div>${CLOSE('Close')}`, null, { nofocus: true }); };
  ACT.msgPay = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {}, part = Math.round(Number(p.part || 0) * 100) / 100;
    if (d.w === 'rev' && HANDLE.test(p.rev || '')) { try { await navigator.clipboard.writeText(String(part)); } catch (_) { } toast(`Amount ${euro(part)} copied: paste it in Revolut`); openPay('https://revolut.me/' + encodeURIComponent(p.rev)); }
    else if (d.w === 'pp' && HANDLE.test(p.pp || '')) openPay(`https://paypal.me/${encodeURIComponent(p.pp)}/${Number.isInteger(part) ? part : part.toFixed(2)}EUR`); };
  ACT.msgDepOk = async d => { const s = item(d.id); if (!s) return; const p = s.payload || {};
    if (noTrip()) return;
    const L = S.trips.filter(t => paysOf(t).includes(p.cc)).sort((a, b) => D(b.du) - D(a.du)), t = L[0] || sorted()[0];
    try { await rpc('share_answer', { p_id: s.id, p_answer: 'acceptee' }); } catch (e) { toast(errMsg(e)); return; }
    closePanel(); closeMsgs();
    setTimeout(() => expSheet(t.id, null, false, { amt: Math.round(Number(p.part || 0) * 100) / 100, cur: 'EUR', mer: String(p.label || '').slice(0, 60) }), 340); };

  ACT.msgInfos = d => { const cc = String(d.cc || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(cc)) return;
    openPanel(`<h2>${flag(cc)} ${esc(cname(cc))}</h2><p class="small">Entry requirements and the current situation, from the official travel advice.</p><div class="ip-slot" data-c="${cc}"></div>${CLOSE('Close')}`, null, { nofocus: true }); };
  ACT.msgAdr = d => { const s = item(d.id); if (!s) return; const p = s.payload || {};
    openPanel(`<h2>${esc(p.name || 'Address')}</h2><p class="small">${esc([p.cat, p.city, cname(p.cc)].filter(Boolean).join(' · '))}</p>${p.note ? `<p class="ms-quote">${esc(p.note)}</p>` : ''}
      ${p.id ? `<button class="btn full" data-act="msgAdrSave" data-r="${esc(p.id)}">Save to my addresses<i>${SV.arrow}</i></button>` : ''}${CLOSE('Close')}`, null, { nofocus: true }); };
  ACT.msgAdrSave = async d => { const { error } = await sb.from('reco_saves').insert({ reco_id: d.r }); closePanel();
    toast(error ? (/duplicate|unique/i.test(error.message || '') ? 'Already in your saved addresses' : 'This address is no longer available') : 'Saved, find it in Posts, Addresses'); };

  /* ---------- partager : choisir quoi, puis quel élément ---------- */
  ACT.msgShare = () => { if (!MV) return; shareSheet(MV.other, first(MV.who && MV.who.display_name), 'envie'); };
  function shareSheet(to, name, kind) {
    openPanel(`<h2>Share with ${esc(name || 'your friend')}</h2><p class="small">Choose what to send</p>
      <div class="ms-kinds" role="tablist">${KINDS.map(([k, n]) => `<button role="tab" class="k-${k} ${k === kind ? 'on' : ''}" data-k="${k}" aria-selected="${k === kind}"><span>${IC[k]}</span>${n}</button>`).join('')}</div>
      <div id="msPick"></div>${CLOSE('Close')}`, p => {
      const go2 = k => { p.querySelectorAll('.ms-kinds button').forEach(b => { b.classList.toggle('on', b.dataset.k === k); b.setAttribute('aria-selected', b.dataset.k === k); }); pickList(p.querySelector('#msPick'), k, to, name); };
      p.querySelectorAll('.ms-kinds button').forEach(b => b.onclick = () => go2(b.dataset.k)); go2(kind);
    }, { nofocus: true });
  }
  const rowHTML = (i, x) => `<button class="ms-pr" data-i="${i}">${x.img ? `<span class="ms-pi">${MEDIA(x.img)}</span>` : `<span class="ms-pi ${x.tint || ''}">${x.ic || ''}</span>`}<span class="ms-rt"><b>${x.t}</b><span>${x.s || ''}</span></span><span class="ms-go">Send</span></button>`;
  async function pickList(box, kind, to, name) {
    let L = [], title = '', extra = '';
    if (kind === 'envie') { title = 'Your travel wishes';
      const mine = (S.envies || []).map(w => w.pays), trips = S.trips.filter(t => info(t).futur).map(t => t.pays);
      L = [...new Set([...mine, ...trips])].filter(cc => COUNTRIES[cc]).map(cc => ({ t: esc(cname(cc)), ic: flag(cc), s: mine.includes(cc) ? 'In your wish list' : 'Upcoming trip', kind, payload: { cc } }));
      extra = countrySearch('envie');
    } else if (kind === 'infos') { title = 'Country';
      L = [...new Set([...S.trips.filter(t => info(t).futur || info(t).enCours).flatMap(t => paysOf(t)), ...(S.envies || []).map(w => w.pays)])].filter(cc => COUNTRIES[cc]).slice(0, 8).map(cc => ({ t: esc(cname(cc)), ic: flag(cc), s: 'Visa, currency, health, safety', kind, payload: { cc } }));
      extra = countrySearch('infos');
    } else if (kind === 'depense') { title = 'Your latest expenses';
      const all = S.trips.flatMap(t => t.depenses.map(d => ({ t, d }))).sort((a, b) => String(b.d.at || '').localeCompare(String(a.d.at || ''))).slice(0, 20);
      L = all.map(({ t, d }) => { const lab = d.m || d.l || (CATS[d.c] || {}).n || 'Expense'; return { t: esc(lab), s: `${esc(short(t))} · ${euro(d.eur)}`, ic: IC.depense, tint: 'clay', dep: { label: lab, total: Math.round(Number(d.eur || 0) * 100) / 100, cc: t.pays, place: short(t), day: d.at ? new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '' } }; });
    } else if (kind === 'adresse') { title = 'Your addresses';
      try { const { data } = await sb.from('recommendations').select('id,name,category,city,country_code,note,visibility').eq('owner_id', ME.id).order('created_at', { ascending: false }).limit(30);
        const sv = (await sb.from('reco_saves').select('reco_id')).data || [];
        const saved = sv.length ? ((await sb.from('recommendations').select('id,name,category,city,country_code,note').in('id', sv.map(x => x.reco_id).slice(0, 30))).data || []) : [];
        const CN = { resto: 'Restaurant', activite: 'Activity', endroit: 'Nice spot', hotel: 'Accommodation', autre: 'Other' };
        L = [...(data || []), ...saved.filter(r => !(data || []).some(x => x.id === r.id))].map(r => ({ t: esc(r.name), s: esc([CN[r.category] || 'Address', r.city, cname(r.country_code)].filter(Boolean).join(' · ')), ic: IC.adresse, tint: 'kraft', kind, payload: { id: r.id, name: String(r.name || '').slice(0, 80), cat: CN[r.category] || '', city: String(r.city || '').slice(0, 60), cc: r.country_code, note: String(r.note || '').slice(0, 200) } }));
      } catch (_) { L = []; }
    } else if (kind === 'carnet') { title = 'Your journals';
      L = sorted().map(t => ({ t: esc(place(t)), s: `${esc(cname(t.pays))} · ${info(t).jours || ''} days${(t.vis || 'prive') === 'prive' ? ' · private' : ''}`, img: t.cover || null, ic: IC.carnet, tint: 'lilac', kind, trip: t, payload: { trip: t.id, name: place(t).slice(0, 60), cc: t.pays, days: info(t).jours || null, cover: t.cover || null } }));
    } else if (kind === 'post') { title = 'Your posts';
      try { const r = await rpc('feed', { p_scope: 'user', p_user: ME.id, p_limit: 20 });
        L = (r || []).map(x => ({ t: esc(x.place || 'Post'), s: `${ago(x.created_at)}${x.visibility === 'private' ? ' · private' : ''}`, img: (x.photos || [])[0] || null, ic: IC.post, kind, post: x, payload: { post: x.id, place: String(x.place || '').slice(0, 80), cc: x.country_code || null, photo: (x.photos || [])[0] || null, by: first(PROFILE && PROFILE.display_name) } }));
      } catch (_) { L = []; }
    }
    if (!box.isConnected) return;
    box.innerHTML = `${extra}<p class="ms-sec">${title}</p><div class="ms-plist">${L.map((x, i) => rowHTML(i, x)).join('') || `<p class="ms-none">${{ envie: 'Add countries to “My wishes” on the home screen, or search for a country.', depense: 'No expenses yet.', adresse: 'First share an address in Posts, Addresses, or save one from a friend.', carnet: 'Create your first travel notebook.', post: 'You haven\'t posted a memory yet.', infos: 'Search for a country.' }[kind]}</p>`}</div>`;
    box.querySelectorAll('.ms-pr').forEach(b => b.onclick = () => { const x = L[+b.dataset.i]; if (!x) return;
      if (x.dep) return depSheet(to, name, x.dep);
      if (x.trip && (x.trip.vis || 'prive') === 'prive') return privSheet(to, name, x, 'carnet');
      if (x.post && x.post.visibility === 'private') return privSheet(to, name, x, 'post');
      send(to, name, x.kind, x.payload); });
    const q = box.querySelector('.ms-cq');
    if (q) q.oninput = () => { const v = q.value.trim().toLowerCase(), res = box.querySelector('.ms-cres');
      const hits = v.length < 2 ? [] : Object.entries(COUNTRIES).filter(([, c]) => c.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').startsWith(v.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).slice(0, 5);
      res.innerHTML = hits.map(([cc, c]) => `<button class="ms-pr" data-cc="${cc}"><span class="ms-pi">${flag(cc)}</span><span class="ms-rt"><b>${esc(c.n)}</b></span><span class="ms-go">Send</span></button>`).join('');
      res.querySelectorAll('button').forEach(b => b.onclick = () => send(to, name, q.dataset.k, { cc: b.dataset.cc })); };
  }
  const countrySearch = k => `<label class="ms-search sm">${IC.search}<input class="ms-cq" data-k="${k}" placeholder="Search for a country" aria-label="Search for a country" autocomplete="off" maxlength="40"></label><div class="ms-cres"></div>`;

  function privSheet(to, name, x, what) {
    openPanel(`<h2>${what === 'carnet' ? 'This notebook is private' : 'This post is private'}</h2><p class="small">${esc(name || 'Your friend')} will see the card in the conversation, but can't open it while it stays private.</p>
      ${what === 'carnet' ? `<button class="btn full" id="msVis">Make it visible to my friends and send it<i>${SV.arrow}</i></button>` : ''}<button class="btn2 full" id="msAny">Send anyway</button>${CLOSE()}`, p => {
      const v = p.querySelector('#msVis'); if (v) v.onclick = () => { x.trip.vis = 'amis'; save(); send(to, name, x.kind, x.payload); };
      p.querySelector('#msAny').onclick = () => send(to, name, x.kind, x.payload);
    }, { nofocus: true });
  }
  function depSheet(to, name, dep) {
    const pay = getPay(), half = Math.round(dep.total / 2 * 100) / 100;
    openPanel(`<h2>How much does ${esc(name || 'your friend')} ?</h2><p class="small">${esc(dep.label)} · ${esc(dep.place)} · total ${euro(dep.total)}</p>
      <div class="seg wide" id="msPart" role="radiogroup" aria-label="Share"><button type="button" role="radio" aria-checked="true" class="on" data-v="${half}">Half · ${euro(half)}</button><button type="button" role="radio" aria-checked="false" data-v="${dep.total}">All · ${euro(dep.total)}</button><button type="button" role="radio" aria-checked="false" data-v="">Other</button></div>
      <label class="fld" id="msOther" hidden><span>Amount in euros</span><input id="msAmt" type="number" inputmode="decimal" min="0.01" max="100000" step="0.01"></label>
      <p class="ms-sec">To pay you back <i class="opt">optional</i></p>
      <label class="fld"><span>Your Revolut Revtag (revolut.me/…)</span><input id="msRev" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="ex. sarahz" value="${esc(pay.rev || '')}"></label>
      <label class="fld"><span>Your PayPal.me name (paypal.me/…)</span><input id="msPp" maxlength="40" autocomplete="off" autocapitalize="off" placeholder="ex. sarahzahaf" value="${esc(pay.pp || '')}"></label>
      <p class="small">Kept on this phone for next time. Only ${esc(name || 'your friend')} sees them, in this expense.</p>
      <button class="btn full" id="msDepGo">Send to ${esc(name || 'your friend')}<i>${SV.arrow}</i></button>${CLOSE()}`, p => {
      let part = half; const seg = p.querySelector('#msPart'), oth = p.querySelector('#msOther');
      seg.querySelectorAll('button').forEach(b => b.onclick = () => { seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); oth.hidden = b.dataset.v !== ''; part = b.dataset.v === '' ? null : +b.dataset.v; });
      p.querySelector('#msDepGo').onclick = () => {
        if (part === null) { part = Math.round(Number(String(p.querySelector('#msAmt').value).replace(',', '.')) * 100) / 100; if (!(part > 0) || part > 100000) { part = null; toast('Enter an amount'); return; } }
        const rev = p.querySelector('#msRev').value.trim().replace(/^@/, ''), pp = p.querySelector('#msPp').value.trim().replace(/^@/, '');
        if (rev && !HANDLE.test(rev)) { toast('Invalid Revolut Revtag'); return; } if (pp && !HANDLE.test(pp)) { toast('Invalid PayPal.me name'); return; }
        setPay({ rev: rev || undefined, pp: pp || undefined });
        send(to, name, 'depense', { ...dep, part, rev: rev || null, pp: pp || null });
      };
    }, { nofocus: true });
  }
  async function send(to, name, kind, payload) {
    try { await rpc('share_send', { p_to: to, p_kind: kind, p_payload: payload }); }
    catch (e) { toast(e.code === 'P0429' ? e.message : /amis/.test(e.message || '') ? 'You can only share with your friends' : 'Couldn\'t send: ' + errMsg(e)); return; }
    closePanel();
    if (MV && MV.view === 'thread' && MV.other === to) { loadThread(true); toast(`Sent to ${name || 'your friend'}`); }
    else { toast(`Sent to ${name || 'your friend'}`); }
  }

  /* ---------- choisir un ami (depuis un post, une adresse, un carnet, ou « nouveau ») ---------- */
  async function pickFriend(then, title) {
    let fr = FRIENDS; if (!fr) { try { fr = (await rpc('my_friends')).filter(f => f.relation === 'friend'); FRIENDS = fr; } catch (e) { toast(isNetwork(e) ? 'No connection' : errMsg(e)); return; } }
    if (!fr.length) { toast('Add friends first'); ACT.findFriends(); return; }
    openPanel(`<h2>${esc(title || 'Send to…')}</h2><label class="ms-search sm">${IC.search}<input id="msF" placeholder="Search for a friend" aria-label="Search for a friend" autocomplete="off" maxlength="40"></label><div class="ms-plist" id="msFL"></div>${CLOSE()}`, p => {
      const fill = () => { const q = p.querySelector('#msF').value.trim().toLowerCase();
        const L = fr.filter(f => !q || String(f.display_name).toLowerCase().includes(q) || String(f.handle || '').toLowerCase().includes(q));
        p.querySelector('#msFL').innerHTML = L.map(f => `<button class="ms-pr" data-u="${f.id}">${avatar(f)}<span class="ms-rt"><b>${esc(f.display_name)}</b><span>@${esc(f.handle || '')}</span></span><span class="ms-go">Choose</span></button>`).join('') || '<p class="ms-none">No one by that name.</p>';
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
      openPanel(`<h2>Share this post</h2><div class="ms-menu"><button data-act="msgSendPost" data-p="${p.id}">${IC.plane}Send to a friend</button><button data-act="msgCopyPost" data-p="${p.id}">${SV.share || ''}Copy the text</button></div>${CLOSE('Close')}`, null, { nofocus: true }); };
    ACT.msgCopyPost = d => { closePanel(); old(d); };
    ACT.msgSendPost = d => { const p = POSTS.get(d.p); if (!p) return; closePanel();
      setTimeout(() => window.msgSendTo('post', { post: p.id, place: String(p.place || '').slice(0, 80), cc: p.country_code || null, photo: (p.photos || [])[0] || null, by: first(p.author && p.author.display_name) }, 'Send this post to…'), 260); }; }
  // une adresse de l'onglet Adresses
  ACT.msgSendReco = d => { const r = typeof RECOS !== 'undefined' && RECOS[d.id]; if (!r) return; const CN = { resto: 'Restaurant', activite: 'Activity', endroit: 'Nice spot', hotel: 'Accommodation', autre: 'Other' };
    window.msgSendTo('adresse', { id: r.id, name: String(r.name || '').slice(0, 80), cat: CN[r.category] || '', city: String(r.city || '').slice(0, 60), cc: r.country_code, note: String(r.note || '').slice(0, 200) }, 'Send this address to…'); };
  // un carnet : « Envoyer à un ami » dans la page du voyage
  ACT.msgSendTrip = d => { const t = trip(d.trip); if (!t) return;
    const payload = { trip: t.id, name: place(t).slice(0, 60), cc: t.pays, days: info(t).jours || null, cover: t.cover || null };
    window.msgSendTo('carnet', payload, 'Send this notebook to…', (t.vis || 'prive') === 'prive' ? { trip: t } : null); };
  if (typeof tripLinksHTML === 'function') { const tl = tripLinksHTML; tripLinksHTML = t => { const h = tl(t);
      const btn = `<button data-act="msgSendTrip" data-trip="${t.id}">${IC.plane}<span><b>Send to a friend</b><em>Your notebook ${esc(short(t))}, in your Messages</em></span>${SV.chev || ''}</button>`;
      return h ? h.replace(/<\/div>$/, btn + '</div>') : `<div class="tlinks">${btn}</div>`; }; }

  /* notifications : « X a partagé quelque chose avec toi » ouvre la conversation */
  if (typeof NK !== 'undefined') NK.share = 'shared something with you';
  { const on = ACT.openNotif; ACT.openNotif = d => { if (d.k !== 'share') return on(d); closePanel(); if (d.u) setTimeout(() => openThread(d.u), 280); else setTimeout(() => ACT.messages(), 280); }; }

  /* « Télécharger toutes mes données » : les Messages vont dans le fichier ZIP */
  window.msgExport = async () => { try { return await rpc('share_export'); } catch (_) { return null; } };

  // depuis le profil d'un ami : bouton « Partager »
  window.msgOpenWith = uid => { closePanel(); MV = null; openThread(uid); };
  ACT.msgWith = d => window.msgOpenWith(d.u);
})();
