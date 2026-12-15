/* Eskalys v2.18 : les cartes postales.
   Pendant (ou après) un voyage, on choisit une photo du voyage ou on en prend une, on écrit un mot, on choisit ses amis.
   Le recto montre la photo et « Bons baisers de … », le verso le message, le timbre, le cachet de la poste et les adresses.
   On touche la carte pour la retourner. Les cartes reçues arrivent dans la boîte aux lettres (onglet Posts) et en notification. */
'use strict';
(() => {
  const STYLES = [['creme', 'Crème'], ['kraft', 'Kraft'], ['azur', 'Par avion']];
  const MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>';
  const FLIP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/></svg>';
  const EN = () => typeof LANG !== 'undefined' && LANG === 'en';
  const first = n => String(n || '').trim().split(/\s+/)[0] || '';
  const msK = m => { const n = String(m || '').length; return n <= 110 ? 1 : n <= 170 ? .84 : n <= 230 ? .74 : .66; }; // le mot rétrécit pour tenir sur la carte
  const dateTxt = iso => new Date(iso || Date.now()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  /* cachet de la poste : deux cercles, le lieu et la date écrits en rond, et les ondes */
  let pmN = 0;
  function postmark(place, iso) { const id = 'pm' + (++pmN), txt = `${String(place || 'Eskalys').toUpperCase().slice(0, 22)} · ${dateTxt(iso).toUpperCase()}`;
    return `<svg class="pc-pm" viewBox="0 0 120 64" aria-hidden="true"><defs><path id="${id}" d="M32 32m-21 0a21 21 0 1 1 42 0a21 21 0 1 1-42 0"/></defs>
      <circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="32" cy="32" r="16" fill="none" stroke="currentColor" stroke-width=".9"/>
      <text font-size="6.4" letter-spacing=".6" fill="currentColor" font-family="'Josefin Sans', sans-serif" font-weight="600"><textPath href="#${id}" startOffset="1%">${esc(txt)}</textPath></text>
      <text x="32" y="35" text-anchor="middle" font-size="7" font-family="'Playfair Display', serif" font-weight="700" fill="currentColor">✈</text>
      ${[0, 1, 2, 3].map(i => `<path d="M62 ${18 + i * 9}c7-4 13 4 20 0s13 4 20 0 13 4 18 1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>`).join('')}</svg>`; }

  /* la carte, recto et verso ; c : { photo, message, place, cc, style, from, to, at } */
  function cardHTML(c, o = {}) {
    const st = STYLES.some(([k]) => k === c.style) ? c.style : 'creme', pl = c.place || (c.cc && COUNTRIES[c.cc] ? COUNTRIES[c.cc].n : '');
    return `<div class="pc pc-${st}${o.flip ? ' flip' : ''}"${o.still ? ' aria-hidden="true"' : ` role="button" tabindex="0" aria-label="Carte postale${pl ? ' de ' + esc(pl) : ''}, touche pour la retourner"`}>
      <div class="pc-in">
        <div class="pc-face pc-front">${c.photo ? IMG(c.photo, '') : `<span class="pc-nophoto">${SV.cam || ''}<em>Choisis une photo</em></span>`}
          ${pl ? `<span class="pc-greet"><i>Bons baisers de</i><b>${esc(pl)}</b></span>` : ''}</div>
        <div class="pc-face pc-back">
          <div class="pc-l"><small>Carte postale</small><b class="pc-title">${pl ? esc(pl) : 'Eskalys'}</b>
            <p class="pc-msg" style="--ms:${msK(c.message)}">${c.message ? esc(c.message) : '<span class="pc-ph">Ton petit mot…</span>'}</p></div>
          <div class="pc-r"><div class="pc-stamp">${c.photo ? IMG(c.photo, '') : ''}<span class="pc-stamp-cc">${c.cc ? flag(c.cc) : ''}</span></div>${postmark(pl, c.at)}
            <p class="pc-addr"><span>${EN() ? 'To' : 'À'}</span>${esc(c.to || '…')}</p><p class="pc-addr"><span>${EN() ? 'From' : 'De'}</span>${esc(c.from || '')}</p></div>
        </div>
      </div></div>`;
  }
  // retourner une carte (avec un petit envol)
  const flipCard = el => { if (!el) return; el.classList.toggle('flip'); el.classList.remove('lift'); void el.offsetWidth; el.classList.add('lift'); };
  window.postcardHTML = cardHTML;

  /* ---------- écrire une carte ---------- */
  const photosOf = t => t ? [...new Set([t.cover, ...(t.entrees || []).flatMap(e => [...(e.photos || []), ...(e.st || []).filter(s => s.k === 'f' && s.p).map(s => s.p)])].filter(Boolean))].slice(0, 40) : [];
  const curTrip = () => { const L = (S.trips || []).slice().sort((a, b) => String(b.du || '').localeCompare(String(a.du || ''))); return L.find(t => info(t).enCours) || L.find(t => !info(t).futur) || L[0] || null; };
  ACT.carteNew = async d => {
    const t = (d && d.trip && trip(d.trip)) || curTrip(), P = photosOf(t);
    const c = { photo: P[0] || '', file: null, message: '', place: t ? String(t.ville || '').split(',')[0].trim() || (COUNTRIES[t.pays] || {}).n || '' : '', cc: t ? t.pays : '', style: 'creme', from: first(PROFILE && PROFILE.display_name), to: '', at: new Date().toISOString() };
    const pick = new Set(d && d.to ? [d.to] : []); let friends = null;
    openPanel(`<h2>Une carte postale</h2><p class="small">Choisis une photo, écris un petit mot et envoie-la à tes amis. Touche la carte pour la retourner.</p>
      <div class="pc-stage" id="pcPrev"></div>
      <p class="setsec">La photo</p><div class="pc-photos" id="pcPh"></div>
      <label class="fld"><span>Bons baisers de</span><input id="pcPl" maxlength="40" value="${esc(c.place)}" placeholder="Ex. Lisbonne"></label>
      <label class="fld"><span>Ton message</span><textarea id="pcMsg" maxlength="300" rows="3" placeholder="Il fait beau, on mange trop bien, on pense à toi !"></textarea></label>
      <p class="setsec">Le style</p><div class="seg wide" id="pcSt">${STYLES.map(([k, n]) => `<button type="button" data-s="${k}" class="${k === c.style ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="setsec">À qui ?</p><div class="pc-friends" id="pcFr"><p class="small">Chargement de tes amis…</p></div>
      <button class="btn full" id="pcGo" disabled>Choisis au moins un ami<i>${SV.arrow}</i></button>${CLOSE()}`, p => {
      const prev = () => { const was = p.querySelector('#pcPrev .pc'), fl = was && was.classList.contains('flip');
        p.querySelector('#pcPrev').innerHTML = cardHTML({ ...c, photo: c.file ? '' : c.photo, to: pick.size ? [...pick].map(id => first((friends || []).find(f => f.id === id)?.display_name)).join(', ') : '' }, { flip: fl });
        if (c.file) { const f = p.querySelector('#pcPrev .pc-front'), s = p.querySelector('#pcPrev .pc-stamp'), u = URL.createObjectURL(c.file);
          f.querySelector('.pc-nophoto')?.remove(); f.insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`); s.insertAdjacentHTML('afterbegin', `<img src="${u}" alt="">`); } };
      const phRow = () => { p.querySelector('#pcPh').innerHTML = `<button type="button" class="pc-add" id="pcNew">${SV.cam || SV.plus}<em>Nouvelle</em></button>`
          + (c.file ? `<button type="button" class="on" data-f="1"><img src="${URL.createObjectURL(c.file)}" alt=""></button>` : '')
          + P.map(x => `<button type="button" class="${!c.file && x === c.photo ? 'on' : ''}" data-p="${esc(x)}">${IMG(x, '')}</button>`).join('');
        p.querySelectorAll('#pcPh [data-p]').forEach(b => b.onclick = () => { c.photo = b.dataset.p; c.file = null; phRow(); prev(); });
        p.querySelector('#pcNew').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
          i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; c.file = f; phRow(); prev(); }; i.click(); }; };
      const goBtn = () => { const b = p.querySelector('#pcGo'), n = pick.size; b.disabled = !n || (!c.photo && !c.file);
        b.firstChild.textContent = !c.photo && !c.file ? 'Choisis une photo' : !n ? 'Choisis au moins un ami' : n > 1 ? `Envoyer à ${n} amis` : `Envoyer à ${first((friends || []).find(f => pick.has(f.id))?.display_name)}`; };
      p.querySelector('#pcPrev').onclick = () => flipCard(p.querySelector('#pcPrev .pc'));
      p.querySelector('#pcPl').oninput = e => { c.place = e.target.value.trim(); prev(); };
      p.querySelector('#pcMsg').oninput = e => { c.message = e.target.value; const m = p.querySelector('#pcPrev .pc-msg'); if (m) { m.innerHTML = c.message ? esc(c.message) : '<span class="pc-ph">Ton petit mot…</span>'; m.style.setProperty('--ms', msK(c.message)); }
        const card = p.querySelector('#pcPrev .pc'); if (card && !card.classList.contains('flip')) flipCard(card); };
      p.querySelectorAll('#pcSt button').forEach(b => b.onclick = () => { c.style = b.dataset.s; p.querySelectorAll('#pcSt button').forEach(x => x.classList.toggle('on', x === b)); prev(); });
      phRow(); prev(); goBtn();
      rpc('my_friends').then(L => { friends = (L || []).filter(f => f.relation === 'friend'); const box = p.querySelector('#pcFr'); if (!box) return;
        box.innerHTML = friends.length ? friends.map(f => `<button type="button" class="pc-fr ${pick.has(f.id) ? 'on' : ''}" data-u="${f.id}">${avatar(f)}<b>${esc(first(f.display_name))}</b><i>${SV.check}</i></button>`).join('')
          : `<p class="small">Ajoute d’abord des amis pour leur envoyer des cartes.</p><button type="button" class="btn2" data-act="findFriends">Trouver des amis</button>`;
        box.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const id = b.dataset.u; pick.has(id) ? pick.delete(id) : pick.add(id); b.classList.toggle('on', pick.has(id)); prev(); goBtn(); });
        prev(); goBtn(); }).catch(() => { const box = p.querySelector('#pcFr'); if (box) box.innerHTML = `<p class="small">${navigator.onLine ? 'Impossible de charger tes amis, réessaie dans un instant.' : 'Pas de connexion : la carte partira quand tu seras en ligne.'}</p>`; });
      p.querySelector('#pcGo').onclick = async () => { const b = p.querySelector('#pcGo'); if (b.disabled) return; b.disabled = true; b.firstChild.textContent = 'La carte part à la poste…';
        try {
          let path;
          if (c.file) path = await uploadPhoto(c.file, 'cartes', { max: 1800 });
          else { path = `${ME.id}/cartes/${uid().replace(/-/g, '')}.jpg`; const { error } = await sb.storage.from('media').copy(c.photo, path);
            if (error) { if (isNetwork(error)) throw new Error('Pas de connexion, réessaie plus tard');
              // plan B : on recharge la photo du voyage et on l'envoie à nouveau, comme une nouvelle photo
              console.warn('copie de la photo', error);
              try { const { data: d1 } = await sb.storage.from('media').createSignedUrl(c.photo, 300); const r = d1 && await fetch(d1.signedUrl); if (!r || !r.ok) throw 0;
                path = await uploadPhoto(new File([await r.blob()], 'carte.jpg', { type: 'image/jpeg' }), 'cartes', { max: 1800 });
              } catch (_) { throw new Error('La photo n’a pas pu être préparée, choisis-en une autre'); } } }
          const n = await rpc('send_postcard', { p_to: [...pick], p_photo: path, p_message: c.message.trim().slice(0, 300), p_place: c.place || null, p_country: c.cc || null, p_style: c.style });
          closePanel(); toast(n > 1 ? `Carte postale envoyée à ${n} amis` : 'Carte postale envoyée ✉️');
        } catch (e) { b.disabled = false; goBtn(); toast(errMsg(e)); } };
    }, { nofocus: true });
  };

  /* ---------- la boîte aux lettres ---------- */
  const SEL = 'id,from_id,to_id,photo,message,place,country_code,style,created_at,read_at,archived_at,sender:profiles!postcards_from_id_fkey(id,display_name,avatar_path),receiver:profiles!postcards_to_id_fkey(id,display_name,avatar_path)';
  const norm_ = r => ({ id: r.id, photo: r.photo, message: r.message, place: r.place, cc: r.country_code, style: r.style, at: r.created_at, read: !!r.read_at, kept: !!r.archived_at, mine: r.from_id === ME.id,
    from: first(r.sender && r.sender.display_name), to: first(r.receiver && r.receiver.display_name), fromU: r.sender, toU: r.receiver, from_id: r.from_id });
  let BOX = { tab: 'in', L: [] };
  // Reçues (avec, en haut, le dossier des cartes rangées) et Envoyées
  async function loadBox() { const col = BOX.tab === 'out' ? 'from_id' : 'to_id';
    let { data, error } = await sb.from('postcards').select(SEL).eq(col, ME.id).order('created_at', { ascending: false }).limit(100);
    if (error && /archived_at/.test(error.message || '')) // serveur pas encore à jour : l'ancienne boîte, sans dossier
      ({ data, error } = await sb.from('postcards').select(SEL.replace('archived_at,', '')).eq(col, ME.id).order('created_at', { ascending: false }).limit(100));
    if (error) throw error; BOX.L = (data || []).map(norm_); return BOX.L; }
  const miniHTML = c => `<button class="pc-mini ${!c.mine && !c.read ? 'new' : ''}" data-act="carteOpen" data-id="${c.id}">${cardHTML(c, { still: 1 })}<span class="pc-cap"><b>${esc(c.mine ? 'À ' + c.to : c.from)}</b><em>${esc(c.place || '')}${c.place ? ', ' : ''}${ago(c.at)}</em></span>${!c.mine && !c.read ? '<i class="pc-seal">Nouvelle</i>' : ''}</button>`;
  /* le dossier des cartes rangées : en kraft, posé en haut des Reçues ; on le touche, il s'ouvre sur place */
  const CLIP = '<svg class="dos-clip" viewBox="0 0 12 30" aria-hidden="true"><path d="M4.5 22V6a1.8 1.8 0 0 1 3.6 0v18a3.2 3.2 0 0 1-6.4 0V8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  const dosHTML = K => { const n = K.length, top = K.slice(0, 3);
    return `<div class="pc-dos"><button type="button" class="pc-dos-f" data-act="carteDos" aria-expanded="false" aria-label="Cartes rangées, ${n} carte${n > 1 ? 's' : ''}">
      <span class="dos-back"></span><span class="dos-papier"></span>
      <span class="dos-cartes">${top.map((c, i) => `<i style="--i:${i}">${c.photo ? IMG(c.photo, '') : ''}</i>`).join('')}</span>
      <span class="dos-front"><svg viewBox="0 0 300 170" preserveAspectRatio="none" aria-hidden="true"><path d="M6 12Q6 4 14 4H104Q110 4 112 10L114 16Q116 22 123 22H177Q184 22 186 16L188 10Q190 4 196 4H286Q294 4 294 12V162Q294 168 288 168H12Q6 168 6 162Z"/></svg>
        <span class="dos-note">${CLIP}<b>Rangées</b><em>${n} carte${n > 1 ? 's' : ''}</em></span></span>
    </button><p class="dos-aide">${n > 1 ? 'Fais glisser tes cartes, touches-en une pour l’ouvrir' : 'Touche ta carte pour l’ouvrir'}</p>
    <div class="pc-dos-liste"><div>${K.map(miniHTML).join('')}</div></div></div>`; };
  // la version 3D du dossier (js/dossier3d.js) remplace le dessin CSS dès qu'elle est prête
  async function dos3d(dz, K, flash) {
    const imgs = [...dz.querySelectorAll('.pc-dos-liste .pc-mini')].map(b => b.querySelector('img[data-p]'));
    for (let k = 0; k < 15 && imgs.some(i => i && i.dataset.wait); k++) await new Promise(r => setTimeout(r, 100)); // photos signées en route
    const cards = await Promise.all(K.slice(0, 30).map((c, i) => new Promise(ok => { const src = imgs[i] && !imgs[i].dataset.wait ? imgs[i].src : '';
      if (!src || src.startsWith('data:')) return ok({ id: c.id, img: null, place: c.place }); const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => ok({ id: c.id, img: im, place: c.place }); im.onerror = () => ok({ id: c.id, img: null, place: c.place }); im.src = src; })));
    if (!dz.isConnected) return;
    // une carte touchée dans le dossier s'ouvre en grand ; toucher le dossier ailleurs le referme
    const api = await window.Dossier3D.mount(dz.querySelector('.pc-dos-f'), cards, K.length, id => ACT.carteOpen({ id }), () => ACT.carteDos(true));
    if (!api || !dz.isConnected) { if (api) api.dispose(); if (flash) { dz.classList.add('recoit'); setTimeout(() => dz.classList.remove('recoit'), 1300); } return; }
    dz.classList.add('d3'); dz._d3 = api; if (dz.classList.contains('open')) api.set(true); if (flash) api.recoit();
  }
  ACT.carteDos = force => { const z = document.querySelector('#pcList .pc-dos'); if (!z) return;
    const host = z.querySelector('.pc-dos-f'); if (force !== true && host && Date.now() - (host._skip || 0) < 500) return; // geste déjà traité par le dossier 3D
    const o = z.classList.toggle('open');
    const b = z.querySelector('.pc-dos-f'); if (b) b.setAttribute('aria-expanded', o ? 'true' : 'false'); if (z._d3) z._d3.set(o); };
  ACT.cartes = async d => { BOX.tab = d && d.tab === 'out' ? 'out' : 'in';
    openPanel(`<div class="pc-boxh"><h2>Cartes postales</h2><button class="btn2" data-act="carteNew">${SV.plus}Écrire</button></div>
      <div class="seg wide" id="pcTabs"><button type="button" data-t="in" class="${BOX.tab === 'in' ? 'on' : ''}">Reçues</button><button type="button" data-t="out" class="${BOX.tab === 'out' ? 'on' : ''}">Envoyées</button></div>
      <div class="pc-list" id="pcList"><p class="small">Ouverture de la boîte aux lettres…</p></div>${CLOSE('Fermer')}`, p => {
      const fill = async () => { const box = p.querySelector('#pcList'); try { const L = await loadBox();
          const kept = BOX.tab === 'in' ? L.filter(c => c.kept) : [], vis = BOX.tab === 'in' ? L.filter(c => !c.kept) : L;
          box.innerHTML = (kept.length ? dosHTML(kept) : '') + (vis.length ? vis.map(miniHTML).join('') : `<div class="pc-empty">${MAIL}<b>${BOX.tab === 'in' ? (kept.length ? 'Ta boîte est vide' : 'Pas encore de carte') : 'Aucune carte envoyée'}</b><span>${BOX.tab === 'in' ? (kept.length ? 'Tes cartes rangées t’attendent dans le dossier.' : 'Quand un ami t’enverra une carte de voyage, elle arrivera ici.') : 'Pendant ton voyage, envoie une carte avec ta plus belle photo.'}</span></div>`);
          const dz = box.querySelector('.pc-dos'), flash = BOX.flash; BOX.flash = 0;
          if (dz) { if (window.Dossier3D) dos3d(dz, kept, flash); else if (flash) { dz.classList.add('recoit'); setTimeout(() => dz.classList.remove('recoit'), 1300); } }
        } catch (_) { box.innerHTML = `<p class="small">${navigator.onLine ? 'La boîte aux lettres ne répond pas, réessaie dans un instant.' : 'Pas de connexion pour ouvrir la boîte aux lettres.'}</p>`; } };
      p.querySelectorAll('#pcTabs button').forEach(b => b.onclick = () => { BOX.tab = b.dataset.t; p.querySelectorAll('#pcTabs button').forEach(x => x.classList.toggle('on', x === b)); fill(); });
      fill(); }, { nofocus: true }); };

  /* ---------- une carte en grand : elle arrive, on la retourne ---------- */
  ACT.carteOpen = async d => { let c = BOX.L.find(x => x.id === d.id);
    if (!c) { try { const { data } = await sb.from('postcards').select(SEL).eq('id', d.id).maybeSingle(); if (data) c = norm_(data); } catch (_) { } }
    if (!c) { toast('Carte introuvable'); return; }
    closePanel(); let v = $('pcView'); if (!v) { v = document.createElement('div'); v.id = 'pcView'; $('phone').appendChild(v); }
    v.className = 'pc-view'; v.hidden = false;
    v.innerHTML = `<button class="pc-x" data-act="carteClose" aria-label="Fermer">${SV.x}</button>
      <p class="pc-who">${c.mine ? `Ta carte pour <b>${esc(c.to)}</b>` : `<b>${esc(c.from)}</b> t’a envoyé une carte`}<em>${esc(dateTxt(c.at))}</em></p>
      <div class="pc-big">${cardHTML(c)}</div>
      <p class="pc-hint">${FLIP}Touche la carte pour la retourner</p>
      <div class="pc-acts">${c.mine ? '' : `<button class="btn" data-act="carteNew" data-to="${esc(c.from_id)}">Répondre par une carte</button>`}${c.mine ? `<button class="btn2" data-act="carteDel" data-id="${c.id}" data-lbl="Retirer">Retirer</button>`
        : c.kept ? `<button class="btn2" data-act="carteKeep" data-id="${c.id}" data-on="0">Remettre dans la boîte</button><button class="btn2" data-act="carteDel" data-id="${c.id}" data-lbl="Supprimer">Supprimer</button>`
        : `<button class="btn2" data-act="carteKeep" data-id="${c.id}" data-on="1">Ranger</button>`}</div>`;
    const card = v.querySelector('.pc'); card.onclick = () => flipCard(card);
    card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipCard(card); } };
    requestAnimationFrame(() => v.classList.add('on'));
    if (!c.mine && !c.read) { c.read = true; rpc('postcard_read', { p_id: c.id }).then(() => { if (typeof updateBadges === 'function') updateBadges(true); mailBadge(); }).catch(() => { }); }
  };
  ACT.carteClose = () => { const v = $('pcView'); if (!v) return; v.classList.remove('on'); setTimeout(() => { if (!v.classList.contains('on')) { v.hidden = true; v.innerHTML = ''; } }, 320); };
  ACT.carteDel = async d => { const b = document.querySelector(`#pcView [data-act="carteDel"]`);
    if (b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Touche encore pour confirmer'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = b.dataset.lbl || 'Supprimer'; } }, 3000); return; }
    const { error } = await sb.from('postcards').delete().eq('id', d.id); if (error) { toast(errMsg(error)); return; }
    BOX.L = BOX.L.filter(x => x.id !== d.id); ACT.carteClose(); toast(b && b.dataset.lbl === 'Retirer' ? 'Carte retirée' : 'Carte supprimée'); };
  // ranger une carte reçue : elle quitte la boîte aux lettres et va dans « Rangées » (rien n'est supprimé)
  ACT.carteKeep = async d => { const on = d.on !== '0';
    try { await rpc('postcard_archive', { p_id: d.id, p_on: on }); } catch (e) { toast(errMsg(e)); return; }
    ACT.carteClose(); mailBadge(); BOX.flash = on ? 1 : 0;
    setTimeout(() => ACT.cartes({ tab: 'in' }), 330);
    toast(on ? 'Carte rangée dans le dossier' : 'Carte remise dans ta boîte aux lettres'); };
  // depuis l'aperçu en grand : « Répondre » ferme la carte avant d'ouvrir l'écriture
  { const n0 = ACT.carteNew; ACT.carteNew = d => { const v = $('pcView'); if (v && !v.hidden) { ACT.carteClose(); setTimeout(() => n0(d), 330); } else n0(d); }; }

  /* ---------- où on les trouve ---------- */
  // pastille de la boîte aux lettres dans l'onglet Posts
  async function mailBadge() { const b = $('mailBadge'); if (!b || !ME) return;
    try { const { count } = await sb.from('postcards').select('id', { count: 'exact', head: true }).eq('to_id', ME.id).is('read_at', null); mailN = count || 0; b.hidden = !count; b.textContent = count > 9 ? '9+' : count; } catch (_) { } }
  // le bouton est posé dans l'en-tête tout de suite (pas après le chargement du fil) et y reste quand on change d'onglet
  let mailN = 0;
  { const rf = renderFil; renderFil = function (more) { const pr = rf.apply(this, arguments);
      if (!more) { const h = document.querySelector('#s-fil .fhead .r'); if (h && !h.querySelector('[data-act="cartes"]')) h.insertAdjacentHTML('afterbegin', `<button class="iconbtn" data-act="cartes" aria-label="Cartes postales">${MAIL}<span class="bdg" id="mailBadge"${mailN ? '' : ' hidden'}>${mailN > 9 ? '9+' : mailN || ''}</span></button>`); mailBadge(); }
      return pr; }; }
  // dans un voyage en cours ou passé : « Envoyer une carte postale »
  { const tl = tripLinksHTML; tripLinksHTML = t => { const h = tl(t), f = info(t); if (f.futur) return h;
      const btn = `<button data-act="carteNew" data-trip="${t.id}">${MAIL}<span><b>Envoyer une carte postale</b><em>Ta plus belle photo de ${esc(place(t))}, pour tes amis</em></span>${SV.chev}</button>`;
      return h ? h.replace(/<\/div>$/, btn + '</div>') : `<div class="tlinks">${btn}</div>`; }; }
  // la notification ouvre la dernière carte de cet ami
  if (typeof NK !== 'undefined') NK.postcard = 't’a envoyé une carte postale';
  { const on = ACT.openNotif; ACT.openNotif = async d => { if (d.k !== 'postcard') return on(d); closePanel();
      try { const { data } = await sb.from('postcards').select('id').eq('to_id', ME.id).eq('from_id', d.u).order('created_at', { ascending: false }).limit(1);
        if (data && data[0]) { setTimeout(() => ACT.carteOpen({ id: data[0].id }), 380); return; } } catch (_) { }
      setTimeout(() => ACT.cartes(), 380); }; }
})();
