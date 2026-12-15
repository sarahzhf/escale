/* Eskalys v2.20 : les stories.
 * Une photo ou une vidéo de 15 secondes au plus, avec le texte et les stickers que la personne y pose, visible 24 heures.
 * Les amis les voient ; si le compte est public, aussi ceux qui ont ajouté la personne pour la suivre (règle côté serveur).
 * En haut de Posts : « Ta story », puis les amis qui ont une story (pas encore vue d'abord), puis les autres amis. */
'use strict';
(() => {
  const PHOTO_MS = 5000, MAXV = 15.5, MAXMB = 25;
  const FONTS = [['Playfair Display', 'italic 600'], ['Inter', '700'], ['Caveat', '600'], ['Great Vibes', '400'], ['Josefin Sans', '600'], ['Special Elite', '400']];
  const COLORS = ['#FFFFFF', '#171717', '#F7F2E7', '#2F4A3A', '#B8452C', '#D9A441', '#F28DA5', '#A9D5E8'];
  const EMO = ['❤️', '😍', '😂', '😮', '👏', '🔥'];
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const stickerKeys = () => (typeof DOODLES !== 'undefined' ? Object.keys(DOODLES) : []);
  const stickerSVG = (k, c) => typeof DOODLES !== 'undefined' && DOODLES[k] ? `<svg viewBox="0 0 48 48" style="color:${c}" aria-hidden="true">${DOODLES[k]}</svg>` : '';
  const signed = async p => { const c = URLS.get(p); if (c && c.exp > Date.now() && c.url) return c.url;
    const { data, error } = await sb.storage.from('media').createSignedUrl(p, 3600); if (error || !data) throw error || new Error('lien'); URLS.set(p, { url: data.signedUrl, exp: Date.now() + 3300e3 }); return data.signedUrl; };

  /* ---------- les stories à voir ---------- */
  let BY = new Map(), ORDER = [];
  async function loadStories() {
    const rows = await rpc('stories_feed'); BY = new Map();
    for (const r of rows || []) { if (!BY.has(r.user_id)) BY.set(r.user_id, { u: { id: r.user_id, display_name: r.display_name, avatar_path: r.avatar_path }, items: [] }); BY.get(r.user_id).items.push(r); }
    const others = [...BY.keys()].filter(k => k !== ME.id), last = k => BY.get(k).items[BY.get(k).items.length - 1].created_at;
    const unseen = k => BY.get(k).items.some(i => !i.seen);
    others.sort((a, b) => (unseen(b) - unseen(a)) || (new Date(last(b)) - new Date(last(a))));
    ORDER = (BY.has(ME.id) ? [ME.id] : []).concat(others);
  }
  // ménage : les fichiers de mes stories expirées sont effacés du stockage, puis les lignes
  async function tidy() { try { const old = await rpc('my_old_stories'); if (!old || !old.length) return;
      await sb.storage.from('media').remove(old.map(o => o.media)); await rpc('forget_stories', { p_ids: old.map(o => o.id) }); } catch (_) { } }

  /* ---------- la rangée de ronds en haut de Posts ---------- */
  const me0 = () => (typeof PROFILE !== 'undefined' && PROFILE) || ME;
  renderStories = async function () { const el = $('stories'); if (!el || !ME) return;
    let fr = []; try { fr = (await rpc('my_friends')).filter(f => f.relation === 'friend'); } catch (_) { }
    try { await loadStories(); } catch (_) { BY = new Map(); ORDER = []; }
    const mine = BY.get(ME.id), ring = k => { const g = BY.get(k); return g ? (g.items.some(i => !i.seen) || k === ME.id ? 'st' : 'st vu') : ''; };
    const own = `<button class="story" data-act="${mine ? 'storyOpen' : 'storyNew'}" data-u="${ME.id}"><span class="ring ${mine ? 'st' : ''}">${avatar(me0())}<i class="sy-plus" data-act="storyNew">${SV.plus}</i></span><span>Ta story</span></button>`;
    const withS = ORDER.filter(k => k !== ME.id).map(k => { const g = BY.get(k); return `<button class="story" data-act="storyOpen" data-u="${k}"><span class="ring ${ring(k)}">${avatar(g.u)}</span><span>${esc(first(g.u.display_name))}</span></button>`; });
    const rest = fr.filter(f => !BY.has(f.id)).map(f => `<button class="story" data-act="openUser" data-u="${f.id}"><span class="ring">${avatar(f)}</span><span>${esc(first(f.display_name))}</span></button>`);
    el.innerHTML = own + withS.join('') + rest.join('');
    tidy();
  };

  /* ---------- texte et stickers posés sur la story ---------- */
  function decoHTML(d, i, edit) {
    const pos = `left:${(d.x * 100).toFixed(2)}%;top:${(d.y * 100).toFixed(2)}%;--s:${d.s};transform:translate(-50%,-50%) rotate(${d.r || 0}deg)`;
    if (d.t === 'stk') return `<span class="sy-el sy-stk" data-i="${i}" style="${pos}">${stickerSVG(d.k, d.c)}</span>`;
    const f = FONTS[d.f || 0] || FONTS[0];
    return `<span class="sy-el sy-txt${d.b ? ' bg' : ''}" data-i="${i}" style="${pos};color:${d.b ? (d.c === '#FFFFFF' ? '#171717' : '#FFFFFF') : d.c};${d.b ? `background:${d.c};` : ''}font:${f[1]} calc(var(--s) * var(--fw)) '${f[0]}', serif">${esc(d.v).replace(/\n/g, '<br>')}</span>`;
  }
  const drawDeco = (layer, deco) => { layer.innerHTML = (deco || []).map((d, i) => decoHTML(d, i)).join(''); };
  // le cadre 9:16 prend toute la place libre entre le haut et le bas de l'écran ; --fw sert à la taille des textes et stickers
  const fitFrame = fr => { const box = fr.parentElement; if (!box) return; const cs = getComputedStyle(box);
    let used = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom); [...box.children].forEach(n => { if (n !== fr && !n.matches('.sy-write,.sy-pick,.sy-sheet')) { const m = getComputedStyle(n); used += n.offsetHeight + parseFloat(m.marginTop) + parseFloat(m.marginBottom); } });
    const H = Math.max(200, box.clientHeight - used - 8), W = Math.min(box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H * 9 / 16);
    fr.style.width = W + 'px'; fr.style.height = W * 16 / 9 + 'px'; fr.style.setProperty('--fw', W + 'px'); };

  /* ---------- créer une story ---------- */
  let ED = null;
  ACT.storyNew = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,video/mp4,video/quicktime';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) openEditor(f); }; inp.click(); };
  async function openEditor(file) {
    const video = /^video\//.test(file.type) || /\.(mp4|mov)$/i.test(file.name);
    if (video && file.size > MAXMB * 1e6) { toast(`Vidéo trop lourde (${MAXMB} Mo maximum)`); return; }
    const url = URL.createObjectURL(file); let dur = null;
    if (video) { dur = await new Promise(ok => { const v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => ok(v.duration); v.onerror = () => ok(null); v.src = url; });
      if (!dur) { URL.revokeObjectURL(url); toast('Cette vidéo ne peut pas être lue'); return; }
      if (dur > MAXV) { URL.revokeObjectURL(url); toast('15 secondes maximum pour une story'); return; } }
    ED = { file, url, video, dur, deco: [], sel: -1 };
    closePanel(); let v = $('stEd'); if (!v) { v = document.createElement('div'); v.id = 'stEd'; $('phone').appendChild(v); }
    v.className = 'sy-ed'; v.hidden = false;
    v.innerHTML = `<div class="sy-top"><button class="sy-ib" data-act="storyEdClose" aria-label="Fermer">${SV.x}</button>
        <span></span><button class="sy-ib sy-aa" data-act="storyText" aria-label="Ajouter du texte">Aa</button><button class="sy-ib" data-act="storyStk" aria-label="Ajouter un sticker">${stickerSVG('sparkles', '#fff') || '✦'}</button></div>
      <div class="sy-frame" id="stF">${video ? `<video src="${url}" playsinline muted autoplay loop></video>` : `<img src="${url}" alt="">`}<div class="sy-layer" id="stL"></div></div>
      <div class="sy-tools" id="stT"></div>
      <div class="sy-bot"><button class="btn" data-act="storyPost">Partager ma story</button></div>`;
    const fr = v.querySelector('#stF'); fitFrame(fr); new ResizeObserver(() => fitFrame(fr)).observe(v); requestAnimationFrame(() => fitFrame(fr));
    bindLayer(); requestAnimationFrame(() => v.classList.add('on'));
  }
  function redraw() { const L = $('stL'); if (!L) return; L.innerHTML = ED.deco.map((d, i) => decoHTML(d, i)).join('');
    L.querySelectorAll('.sy-el').forEach(n => n.classList.toggle('sel', +n.dataset.i === ED.sel)); tools(); }
  // le doigt déplace un élément ; un toucher sans bouger le sélectionne (et rouvre le texte s'il l'était déjà)
  function bindLayer() { const L = $('stL'), F = $('stF'); let drag = null;
    L.onpointerdown = e => { const n = e.target.closest('.sy-el'); if (!n) { ED.sel = -1; redraw(); return; }
      const i = +n.dataset.i, r = F.getBoundingClientRect(); drag = { i, x0: e.clientX, y0: e.clientY, dx: ED.deco[i].x, dy: ED.deco[i].y, w: r.width, h: r.height, moved: 0 };
      n.setPointerCapture(e.pointerId); e.preventDefault(); };
    L.onpointermove = e => { if (!drag) return; const d = ED.deco[drag.i]; drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0));
      d.x = clamp(drag.dx + (e.clientX - drag.x0) / drag.w, 0, 1); d.y = clamp(drag.dy + (e.clientY - drag.y0) / drag.h, 0, 1);
      const n = L.querySelector(`[data-i="${drag.i}"]`); if (n) { n.style.left = d.x * 100 + '%'; n.style.top = d.y * 100 + '%'; } };
    L.onpointerup = () => { if (!drag) return; const i = drag.i, tap = drag.moved < 6; drag = null;
      if (tap && ED.sel === i && ED.deco[i].t === 'txt') textSheet(i); else { ED.sel = i; redraw(); } }; }
  // barre d'outils de l'élément choisi : taille, couleur, police, fond, rotation, supprimer
  function tools() { const T = $('stT'); if (!T) return; const d = ED.deco[ED.sel]; if (!d) { T.innerHTML = ''; return; }
    T.innerHTML = `<div class="sy-sw">${COLORS.map(c => `<button style="background:${c}" class="${d.c === c ? 'on' : ''}" data-c="${c}" aria-label="Couleur"></button>`).join('')}</div>
      <div class="sy-row"><button class="sy-ib" data-k="-" aria-label="Plus petit">−</button><button class="sy-ib" data-k="+" aria-label="Plus grand">+</button><button class="sy-ib" data-k="r" aria-label="Tourner">⟳</button>
      ${d.t === 'txt' ? `<button class="sy-ib sy-ff" data-k="f" aria-label="Police" style="font:${(FONTS[d.f || 0])[1]} 17px '${(FONTS[d.f || 0])[0]}'">Aa</button><button class="sy-ib${d.b ? ' on' : ''}" data-k="b" aria-label="Fond">▣</button>` : ''}
      <button class="sy-ib sy-del" data-k="x" aria-label="Supprimer">${SV.trash || '✕'}</button></div>`;
    T.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { d.c = b.dataset.c; redraw(); });
    T.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k;
      if (k === '+') d.s = clamp(d.s * 1.15, .03, .9); else if (k === '-') d.s = clamp(d.s / 1.15, .03, .9); else if (k === 'r') d.r = ((d.r || 0) + 15) % 360;
      else if (k === 'f') d.f = ((d.f || 0) + 1) % FONTS.length; else if (k === 'b') d.b = d.b ? 0 : 1; else if (k === 'x') { ED.deco.splice(ED.sel, 1); ED.sel = -1; }
      redraw(); }); }
  // écrire ou modifier un texte : la personne écrit ce qu'elle veut
  function textSheet(i) { const d = i >= 0 ? ED.deco[i] : null, v = $('stEd'); let s = v.querySelector('.sy-write'); if (s) s.remove();
    v.insertAdjacentHTML('beforeend', `<div class="sy-write"><textarea maxlength="200" placeholder="Écris ce que tu veux…">${d ? esc(d.v) : ''}</textarea><button class="btn" data-k="ok">OK</button></div>`);
    s = v.querySelector('.sy-write'); const ta = s.querySelector('textarea'); setTimeout(() => ta.focus(), 50);
    s.querySelector('[data-k="ok"]').onclick = () => { const t = ta.value.trim(); s.remove();
      if (d) { if (t) d.v = t; else { ED.deco.splice(i, 1); ED.sel = -1; } }
      else if (t) { if (ED.deco.length >= 40) { toast('40 éléments au plus'); return; } ED.deco.push({ t: 'txt', v: t, x: .5, y: .42, s: .075, c: '#FFFFFF', f: 0, b: 0, r: 0 }); ED.sel = ED.deco.length - 1; }
      redraw(); }; }
  ACT.storyText = () => { if (ED) textSheet(-1); };
  ACT.storyStk = () => { if (!ED) return; const v = $('stEd'); let s = v.querySelector('.sy-pick'); if (s) { s.remove(); return; }
    v.insertAdjacentHTML('beforeend', `<div class="sy-pick">${stickerKeys().map(k => `<button data-k="${k}" aria-label="${k}">${stickerSVG(k, '#2F4A3A')}</button>`).join('')}</div>`);
    s = v.querySelector('.sy-pick'); s.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { if (ED.deco.length >= 40) { toast('40 éléments au plus'); return; }
      ED.deco.push({ t: 'stk', k: b.dataset.k, x: .5, y: .5, s: .26, c: '#FFFFFF', r: 0 }); ED.sel = ED.deco.length - 1; s.remove(); redraw(); }); };
  ACT.storyEdClose = () => { const v = $('stEd'); if (!v) return; v.classList.remove('on'); if (ED) URL.revokeObjectURL(ED.url); ED = null; setTimeout(() => { if (!v.classList.contains('on')) { v.hidden = true; v.innerHTML = ''; } }, 300); };
  ACT.storyPost = async (d, btn) => { if (!ED || (btn && btn.disabled)) return; if (btn) { btn.disabled = true; btn.textContent = 'Envoi…'; }
    try { let path;
      if (ED.video) { const ext = /quicktime|\.mov$/i.test(ED.file.type + ED.file.name) ? 'mov' : 'mp4';
        path = `${ME.id}/story/${uid().replace(/-/g, '')}.${ext}`;
        const { error } = await sb.storage.from('media').upload(path, ED.file, { contentType: ext === 'mov' ? 'video/quicktime' : 'video/mp4', upsert: false, cacheControl: '3600' });
        if (error) throw new Error(isNetwork(error) ? 'Pas de connexion, réessaie plus tard' : "L'envoi de la vidéo a échoué"); }
      else path = await uploadPhoto(ED.file, 'story', { max: 1600 });
      const deco = ED.deco.map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v])));
      await rpc('post_story', { p_media: path, p_kind: ED.video ? 'video' : 'photo', p_overlay: deco, p_duration: ED.video ? ED.dur : null });
      ACT.storyEdClose(); toast('Ta story est partagée pour 24 heures'); renderStories();
    } catch (e) { toast(errMsg(e)); if (btn) { btn.disabled = false; btn.textContent = 'Partager ma story'; } } };

  /* ---------- regarder les stories ---------- */
  let VW = null;
  ACT.storyOpen = async d => { if (!BY.has(d.u)) { try { await loadStories(); } catch (_) { } } if (!BY.has(d.u)) { if (d.u === ME.id) ACT.storyNew(); return; }
    const list = ORDER.slice(ORDER.indexOf(d.u));                       // on continue avec les amis suivants
    VW = { list, ui: 0, i: 0, t0: 0, left: 0, paused: false, raf: 0, timer: null };
    const g = BY.get(d.u); VW.i = Math.max(0, g.items.findIndex(x => !x.seen)); if (d.u === ME.id) VW.i = 0;
    let v = $('stView'); if (!v) { v = document.createElement('div'); v.id = 'stView'; $('phone').appendChild(v); }
    v.className = 'sy-view'; v.hidden = false; requestAnimationFrame(() => v.classList.add('on')); show(); };
  const cur = () => { const g = BY.get(VW.list[VW.ui]); return g && { g, s: g.items[VW.i] }; };
  async function show() { const v = $('stView'), c = cur(); if (!v || !c) return closeView();
    const mine = c.g.u.id === ME.id; clearTimeout(VW.timer); cancelAnimationFrame(VW.raf);
    v.innerHTML = `<div class="sy-bars">${c.g.items.map((x, k) => `<i><b style="width:${k < VW.i ? 100 : 0}%"></b></i>`).join('')}</div>
      <div class="sy-head">${avatar(c.g.u)}<b>${esc(mine ? 'Ta story' : first(c.g.u.display_name))}</b><em>${esc(ago(c.s.created_at))}</em><button class="sy-ib" data-act="storyClose" aria-label="Fermer">${SV.x}</button></div>
      <div class="sy-frame" id="stVF"><div class="sy-load"></div><div class="sy-layer"></div></div>
      <div class="sy-foot">${mine ? `<button class="sy-pill" data-act="storyViewers" data-id="${c.s.id}">Vue par…</button><button class="sy-pill" data-act="storyDel" data-id="${c.s.id}">Supprimer</button><button class="sy-pill" data-act="storyNew">${SV.plus}Ajouter</button>`
        : `<div class="sy-emo">${EMO.map(e => `<button data-act="storyReact" data-e="${e}" class="${c.s.my_emoji === e ? 'on' : ''}">${e}</button>`).join('')}</div><button class="sy-ib" data-act="storyMore" data-id="${c.s.id}" aria-label="Plus">⋯</button>`}</div>`;
    const F = v.querySelector('#stVF'); fitFrame(F); drawDeco(F.querySelector('.sy-layer'), c.s.deco);
    if (!v._ro) { v._ro = new ResizeObserver(() => { const f = v.querySelector('#stVF'); if (f) fitFrame(f); }); v._ro.observe(v); }
    bindView(F);
    let url; try { url = await signed(c.s.media); } catch (_) { F.querySelector('.sy-load').textContent = 'Story indisponible'; VW.left = 2500; return run(); }
    if (cur() !== null && cur().s.id !== c.s.id) return;                 // on a déjà changé de story
    const el = c.s.kind === 'video' ? Object.assign(document.createElement('video'), { playsInline: true, muted: false, autoplay: true, preload: 'auto' }) : new Image();
    el.className = 'sy-media'; F.insertBefore(el, F.querySelector('.sy-layer'));
    const ready = () => { const l = F.querySelector('.sy-load'); if (l) l.remove();
      VW.left = c.s.kind === 'video' ? Math.max(1, (el.duration || c.s.duration || 5)) * 1000 : PHOTO_MS; VW.total = VW.left; run();
      if (!mine && !c.s.seen) { c.s.seen = true; rpc('story_seen', { p_id: c.s.id }).catch(() => { }); } };
    if (c.s.kind === 'video') { el.setAttribute('playsinline', ''); el.onloadedmetadata = () => { el.play().catch(() => { el.muted = true; el.play().catch(() => { }); }); ready(); }; el.onended = next; }
    else el.onload = ready;
    el.onerror = () => { const l = F.querySelector('.sy-load'); if (l) l.textContent = 'Story indisponible'; VW.left = 2500; VW.total = 2500; run(); };
    el.src = url; }
  function run() { const v = $('stView'); if (!v) return; VW.t0 = performance.now(); const bar = v.querySelectorAll('.sy-bars b')[VW.i];
    const tick = now => { if (!VW || VW.paused) return; const left = VW.left - (now - VW.t0); if (bar) bar.style.width = clamp(100 - left / (VW.total || PHOTO_MS) * 100, 0, 100) + '%';
      if (left <= 0) return next(); VW.raf = requestAnimationFrame(tick); };
    VW.raf = requestAnimationFrame(tick); }
  function pause(on) { if (!VW) return; const m = document.querySelector('#stView .sy-media');
    if (on && !VW.paused) { VW.paused = true; VW.left -= performance.now() - VW.t0; cancelAnimationFrame(VW.raf); if (m && m.pause) m.pause(); }
    else if (!on && VW.paused) { VW.paused = false; if (m && m.play) m.play().catch(() => { }); run(); } }
  function next() { const g = BY.get(VW.list[VW.ui]); if (VW.i < g.items.length - 1) { VW.i++; return show(); }
    if (VW.ui < VW.list.length - 1) { VW.ui++; VW.i = 0; const n = BY.get(VW.list[VW.ui]); VW.i = Math.max(0, n.items.findIndex(x => !x.seen)); return show(); }
    closeView(); }
  function prev() { if (VW.i > 0) { VW.i--; return show(); } if (VW.ui > 0) { VW.ui--; VW.i = BY.get(VW.list[VW.ui]).items.length - 1; return show(); } show(); }
  // toucher à gauche : précédente ; à droite : suivante ; doigt appuyé : pause ; glisser vers le bas : fermer
  function bindView(F) { let st = null;
    F.onpointerdown = e => { st = { x: e.clientX, y: e.clientY, t: performance.now() }; setTimeout(() => { if (st && performance.now() - st.t >= 190) pause(true); }, 200); };
    F.onpointerup = e => { if (!st) return; const dy = e.clientY - st.y, dt = performance.now() - st.t, held = VW && VW.paused; const s0 = st; st = null;
      if (dy > 90) return closeView(); if (held) return pause(false);
      if (dt < 400 && Math.abs(e.clientX - s0.x) < 20) { const r = F.getBoundingClientRect(); (e.clientX - r.left < r.width * .32 ? prev : next)(); } };
    F.onpointercancel = () => { st = null; pause(false); }; }
  function closeView() { const v = $('stView'); if (VW) { clearTimeout(VW.timer); cancelAnimationFrame(VW.raf); } VW = null;
    if (v) { const m = v.querySelector('.sy-media'); if (m && m.pause) m.pause(); v.classList.remove('on'); setTimeout(() => { if (!v.classList.contains('on')) { v.hidden = true; v.innerHTML = ''; } }, 300); }
    renderStories(); }
  ACT.storyClose = closeView;
  ACT.storyReact = async (d, b) => { const c = cur(); if (!c) return; const e = c.s.my_emoji === d.e ? '' : d.e; c.s.my_emoji = e || null;
    document.querySelectorAll('#stView .sy-emo button').forEach(x => x.classList.toggle('on', x.dataset.e === e));
    if (e && b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    try { await rpc('story_react', { p_id: c.s.id, p_emoji: e }); } catch (err) { toast(errMsg(err)); } };
  ACT.storyDel = async (d, b) => { if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Toucher encore pour supprimer'; pause(true); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Supprimer'; pause(false); } }, 3000); return; }
    const c = cur(); if (!c) return; const { error } = await sb.from('stories').delete().eq('id', c.s.id); if (error) { toast(errMsg(error)); return; }
    sb.storage.from('media').remove([c.s.media]).catch(() => { });
    c.g.items.splice(VW.i, 1); toast('Story supprimée'); if (!c.g.items.length) { BY.delete(c.g.u.id); return closeView(); } VW.i = Math.min(VW.i, c.g.items.length - 1); show(); };
  ACT.storyViewers = async d => { pause(true); const v = $('stView'); let s = v.querySelector('.sy-sheet'); if (s) s.remove();
    v.insertAdjacentHTML('beforeend', `<div class="sy-sheet"><div class="sy-sh-h"><b>Vue par</b><button class="sy-ib" data-k="x" aria-label="Fermer">${SV.x}</button></div><div class="sy-sh-l"><p class="small">Chargement…</p></div></div>`);
    s = v.querySelector('.sy-sheet'); s.querySelector('[data-k="x"]').onclick = () => { s.remove(); pause(false); };
    try { const L = await rpc('story_viewers', { p_id: d.id });
      s.querySelector('.sy-sh-l').innerHTML = L.length ? L.map(x => `<div class="frow">${avatar({ id: x.user_id, display_name: x.display_name, avatar_path: x.avatar_path })}<div class="m"><b>${esc(x.display_name || '')}</b><span>${esc(ago(x.seen_at))}</span></div>${x.emoji ? `<span class="sy-r">${esc(x.emoji)}</span>` : ''}</div>`).join('') : '<p class="small">Personne ne l’a encore vue.</p>';
      s.querySelector('.sy-sh-h b').textContent = `Vue par ${L.length}`;
    } catch (e) { s.querySelector('.sy-sh-l').innerHTML = `<p class="small">${esc(errMsg(e))}</p>`; } };
  ACT.storyMore = d => { pause(true); const v = $('stView'); let s = v.querySelector('.sy-sheet'); if (s) s.remove();
    v.insertAdjacentHTML('beforeend', `<div class="sy-sheet"><div class="menulist"><button data-k="r">Signaler cette story</button><button data-k="x">Annuler</button></div></div>`);
    s = v.querySelector('.sy-sheet'); s.querySelector('[data-k="x"]').onclick = () => { s.remove(); pause(false); };
    s.querySelector('[data-k="r"]').onclick = () => { s.remove(); closeView(); setTimeout(() => ACT.report({ kind: 'story', id: d.id }), 320); }; };

  // une réaction à ma story : la notification ouvre ma story et la liste de ceux qui l'ont vue
  { const on = ACT.openNotif; ACT.openNotif = d => { if (d.k !== 'story_reaction') return on(d); closePanel();
      setTimeout(async () => { try { await loadStories(); } catch (_) { } if (BY.has(ME.id)) { await ACT.storyOpen({ u: ME.id }); setTimeout(() => { const c = cur(); if (c) ACT.storyViewers({ id: c.s.id }); }, 600); } else toast('Ta story a expiré'); }, 320); }; }
})();
