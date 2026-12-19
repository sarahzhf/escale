/* Eskalys : réseau social (fil, publications, réactions, commentaires, amis, défis, notifications).
 * Toutes les règles de visibilité sont appliquées par la base de données : l'appli
 * n'affiche que ce que le serveur accepte de lui donner. Tout texte venant d'un autre
 * membre est échappé avant affichage. */
'use strict';
const VIS = { public: { n: 'Public', d: 'Everyone', ic: () => SV.globeS }, friends: { n: 'Friends', d: 'Your friends only', ic: () => SV.users }, private: { n: 'Private', d: 'Only you', ic: () => SV.lock } };
const visTag = v => `<span class="vis">${VIS[v].ic()}${VIS[v].n}</span>`;
const RX = ['❤️', '😍', '😭', '🙌', '🔥'];
const AVC = ['#264D33', '#B8452C', '#3C6E8F', '#8A6A3B', '#6B4E8A', '#2F7C78', '#9A4E64'];
const CC = { logement: 'var(--c-logement)', repas: 'var(--c-repas)', transport: 'var(--c-transport)', activites: 'var(--c-activites)', shopping: 'var(--c-shopping)' };
const POSTS = new Map();
function ago(iso) { const m = Math.round((Date.now() - new Date(iso)) / 6e4); if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`; const h = Math.round(m / 60); if (h < 24) return `${h} h ago`; const d = Math.round(h / 24); if (d < 7) return `${d} d ago`; return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
const hue = id => { let h = 0; for (const c of String(id || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return AVC[Math.abs(h) % AVC.length]; };
const initials = n => esc(String(n || '?').trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase());
function avatar(u, cls = '') { u = u || {}; return `<span class="av ${cls}" style="background:${hue(u.id || u.handle)}">${u.avatar_path ? IMG(u.avatar_path) : initials(u.display_name)}</span>`; }
const meUser = () => ({ id: ME.id, display_name: PROFILE.display_name, handle: PROFILE.handle, avatar_path: PROFILE.avatar_path });
const first = n => esc(String(n || '').split(' ')[0]);

/* ---------- carte de publication ---------- */
function postCard(p) {
  POSTS.set(p.id, p);
  const mine = p.author_id === ME.id, u = { id: p.author_id, ...p.author };
  const tot = Object.values(p.reactions || {}).reduce((a, b) => a + b, 0), top = Object.entries(p.reactions || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => esc(e)).join('');
  const n = p.photos.length;
  return `<article class="post" data-post="${p.id}">
   <div class="ph-head">${avatar(u)}<button class="who" data-act="openUser" data-u="${p.author_id}"><b>${esc(u.display_name)}</b><span>${p.country_code ? flag(p.country_code) : ''}${esc(p.place)}, ${ago(p.created_at)}, ${visTag(p.visibility)}</span></button><button class="more2" data-act="postMenu" data-p="${p.id}" aria-label="Options">${SV.dots}</button></div>
   <div class="car"><div class="track2" data-count="${n}">${p.photos.map(ph => isVid(ph) ? `<div class="slide vid">${VID(ph, 'pv')}<button type="button" class="vsnd" data-act="vidSound" aria-label="Turn sound on">${VOL(false)}</button></div>` : `<div class="slide">${IMG(ph, p.place)}</div>`).join('') || '<div class="slide"></div>'}</div>
     ${n > 1 ? `<span class="cnt">1 / ${n}</span>` : ''}${mine && p.trip_id && trip(p.trip_id) ? `<button class="place" data-open="${p.trip_id}">${SV.book}See the journal</button>` : `<span class="place">${SV.place}${esc(p.place)}</span>`}</div>
   <div class="pact"><button class="${p.my_reaction === '❤️' ? 'liked' : ''}" data-act="react" data-p="${p.id}" data-e="❤️" aria-label="Like">${p.my_reaction && p.my_reaction !== '❤️' ? `<span class="rx">${esc(p.my_reaction)}</span>` : (p.my_reaction === '❤️' ? SV.heartF : SV.heart)}</button>
     <button data-act="tray" data-p="${p.id}" aria-label="React">${SV.smile}</button>
     <button data-act="focusC" data-p="${p.id}" aria-label="Comment">${SV.comment}${p.comment_count || ''}</button>
     <button data-act="sharePost" data-p="${p.id}" aria-label="Share">${SV.send}</button><span class="sp"></span>
     <button data-act="savePost" data-p="${p.id}" aria-label="${p.saved ? 'Remove from saved' : 'Save'}">${p.saved ? SV.saveF : SV.save}</button></div>
   <div class="tray" hidden>${[...RX, ...(p.my_reaction && !RX.includes(p.my_reaction) ? [p.my_reaction] : [])].map(e => `<button class="${p.my_reaction === e ? 'on' : ''}" data-act="react" data-p="${p.id}" data-e="${esc(e)}" aria-label="React ${esc(e)}">${esc(e)}</button>`).join('')}<button class="plusE" data-act="emojiPick" data-p="${p.id}" aria-label="Choose another emoji">${SV.plus}</button></div>
   ${mine && p.visibility === 'private' ? `<div class="private-note">${SV.lock}Only visible to you. Change the visibility in the options.</div>` : ''}
   ${p.challenge ? `<div class="chalbadge">${SV.target}${p.challenge.from_id === ME.id ? 'Your challenge, completed' : `Challenge from ${first(p.challenge.from)}`} : ${esc(p.challenge.place)}</div>` : ''}
   ${p.budget_summary ? budHTML(p) : ''}
   <div class="pbody">${tot ? `<p class="rsum"><span class="em">${top}</span>${tot} reaction${tot !== 1 ? 's' : ''}${p.my_reaction ? ', including yours' : ''}</p>` : ''}
     ${p.caption ? `<p class="cap"><b>${first(u.display_name)}</b>${esc(p.caption)}</p>` : ''}
     ${(p.comments || []).map(c => cmtLine(c, p)).join('')}
     ${p.comment_count ? `<button class="allc" data-act="allComments" data-p="${p.id}">${p.comment_count > (p.comments || []).length ? `See the ${p.comment_count} comments and react` : `React ${p.comment_count > 1 ? 'to the comments' : 'to the comment'}`}</button>` : ''}
     <p class="time">${ago(p.created_at)}</p></div>
   <form class="cform" data-cform="${p.id}">${avatar(meUser(), 'sm')}<input aria-label="Comment" maxlength="1000" placeholder="Add a comment…" autocomplete="off"><button>Post</button></form>
  </article>`;
}
function budHTML(p) { const b = p.budget_summary, n = Math.max(1, +b.pers || 1), pp = b.total / n;
  return `<div class="pbud"><div class="t"><b class="num">${fmt(n > 1 ? pp : b.total)}</b><span>${n > 1 ? `per person · ${n} travellers, ${fmt(b.total)} in total` : 'in total'} · ${b.jours} day${b.jours !== 1 ? 's' : ''}</span></div>
   ${p.author_id !== ME.id ? `<button class="cmp" data-act="compareBud" data-p="${p.id}">${SV.scale}Compare with my trips</button>` : ''}</div>`; }
function rerenderPost(id) { const p = POSTS.get(id); if (!p) return; document.querySelectorAll(`[data-post="${id}"]`).forEach(el => { const tmp = document.createElement('div'); tmp.innerHTML = postCard(p); el.replaceWith(tmp.firstElementChild); }); }
async function reloadPost(id) { const r = await rpc('feed', { p_scope: 'one', p_user: id }); if (r && r[0]) { POSTS.set(id, r[0]); rerenderPost(id); } else { POSTS.delete(id); document.querySelectorAll(`[data-post="${id}"]`).forEach(el => el.remove()); } }
document.addEventListener('scroll', e => { const t = e.target; if (t.classList && t.classList.contains('track2')) { const c = t.parentNode.querySelector('.cnt'); if (c) c.textContent = (Math.round(t.scrollLeft / t.clientWidth) + 1) + ' / ' + t.dataset.count; } }, true);
document.addEventListener('submit', async e => { const f = e.target.closest('[data-cform]'); if (!f) return; e.preventDefault();
  const inp = f.querySelector('input'), t = inp.value.trim(); if (!t) { inp.focus(); toast("Write your comment first"); return; }
  const { error } = await sb.from('comments').insert({ post_id: f.dataset.cform, body: t.slice(0, 1000) });
  if (error) { toast(error.code === 'P0429' ? error.message : 'Can’t comment'); return; }
  inp.value = ''; await reloadPost(f.dataset.cform); toast('Comment posted'); });
const visEl = sel => [...document.querySelectorAll(sel)].find(e => e.closest('#panel.open') || (!$('panel').classList.contains('open') && e.closest('.screen:not([hidden])')));
ACT.react = async d => { const p = POSTS.get(d.p); const next = p.my_reaction === d.e ? null : d.e;
  const r = { ...(p.reactions || {}) }; if (p.my_reaction) { r[p.my_reaction] = (r[p.my_reaction] || 1) - 1; if (r[p.my_reaction] <= 0) delete r[p.my_reaction]; } if (next) r[next] = (r[next] || 0) + 1;
  POSTS.set(p.id, { ...p, reactions: r, my_reaction: next }); rerenderPost(p.id);
  try { await rpc('react', { p_post: p.id, p_emoji: next }); } catch (e) { POSTS.set(p.id, p); rerenderPost(p.id); toast(errMsg(e)); } };
ACT.tray = d => { const card = visEl(`[data-post="${d.p}"]`); const t = card && card.querySelector('.tray'); if (t) t.hidden = !t.hidden; };
ACT.focusC = d => { const card = visEl(`[data-post="${d.p}"]`); const i = card && card.querySelector('.cform input'); if (i) { i.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.focus({ preventScroll: true }); } };
ACT.savePost = async d => { const p = POSTS.get(d.p), on = !p.saved;
  const { error } = on ? await sb.from('saved_posts').insert({ post_id: p.id }) : await sb.from('saved_posts').delete().eq('post_id', p.id).eq('user_id', ME.id);
  if (error) { toast('Action not possible'); return; } POSTS.set(p.id, { ...p, saved: on }); rerenderPost(p.id); toast(on ? 'Saved to your profile' : 'Removed from saved'); };
ACT.sharePost = d => { const p = POSTS.get(d.p); if (p.author_id === ME.id && p.visibility === 'private') { toast('This post is private: make it public or visible to your friends to share it'); return; }
  copyText(`${p.author.display_name} on Eskalys: ${p.place}. ${p.caption}`.slice(0, 500), 'Post text copied'); };
let CMTS = [], cmtPost = null, lpT = null;
const CRX = ['❤️', '😂', '😍', '🙌', '🔥'];
const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
/** Réactions d'un commentaire : pastilles cliquables (ajoute ou retire la même réaction). */
const cmtChips = (c, p) => Object.entries(c.reactions || {}).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]).map(([e, n]) => `<button class="cchip ${c.my_reaction === e ? 'on' : ''}" data-act="cReact" data-c="${c.id}" data-p="${p.id}" data-e="${esc(e)}" aria-label="${esc(e)} ${n}">${esc(e)}<i class="num">${n}</i></button>`).join('');
/** Cœur rapide à droite : une touche pour aimer, une touche longue (ou le +) pour choisir un autre émoji. */
const cmtHeart = (c, p) => `<button class="cheart ${c.my_reaction ? 'on' : ''}" data-act="cQuick" data-c="${c.id}" data-p="${p.id}" aria-label="${c.my_reaction ? 'Remove your reaction' : 'Like this comment'}">${c.my_reaction && c.my_reaction !== '❤️' ? `<span class="em">${esc(c.my_reaction)}</span>` : HEART}</button>`;
const cmtTray = (c, p) => `<div class="ctray" hidden>${CRX.map(e => `<button data-act="cReact" data-c="${c.id}" data-p="${p.id}" data-e="${e}" class="${c.my_reaction === e ? 'on' : ''}" aria-label="React ${e}">${e}</button>`).join('')}</div>`;
function cmtLine(c, p) { // aperçu dans le fil
  return `<div class="cm2" data-cmt="${c.id}"><div class="t"><p>${c.author_id ? `<button class="cname" data-act="openUser" data-u="${c.author_id}">${first(c.display_name)}</button>` : `<b>${first(c.display_name)}</b>`}${esc(c.body)}</p><div class="crx">${cmtChips(c, p)}<button class="cadd" data-act="cTray" data-c="${c.id}" aria-label="Choose a reaction">${SV.smile || '+'}</button></div>${cmtTray(c, p)}</div>${cmtHeart(c, p)}</div>`; }
function cmtHTML(c, p) { // panneau de tous les commentaires
  return `<div class="frow cmt" data-cmt="${c.id}"><button class="cav" data-act="openUser" data-u="${c.author_id}" aria-label="Profile of ${esc(c.display_name)}">${avatar({ id: c.author_id, display_name: c.display_name, avatar_path: c.avatar_path }, 'sm')}</button><div class="m"><button class="cname full" data-act="openUser" data-u="${c.author_id}">${esc(c.display_name)}</button><span class="wrap">${esc(c.body)}</span>
    <div class="crx">${cmtChips(c, p)}<button class="cadd" data-act="cTray" data-c="${c.id}" aria-label="Choose a reaction">${SV.smile || '+'}</button>${c.author_id === ME.id || p.author_id === ME.id ? `<button class="cadd" data-act="delComment" data-c="${c.id}" data-p="${p.id}">Delete</button>` : ''}</div>${cmtTray(c, p)}</div>
    ${cmtHeart(c, p)}</div>`; }
function renderCmts() { const box = document.querySelector('#panel .flist.cmts'), p = POSTS.get(cmtPost); if (box && p) box.innerHTML = CMTS.map(c => cmtHTML(c, p)).join('') || '<p class="small">No comments.</p>'; }
ACT.allComments = async d => { CMTS = await rpc('post_comments', { p_post: d.p }); cmtPost = d.p;
  openPanel(`<h2>Comments</h2><div class="flist cmts"></div>${CLOSE('Close')}`, null, { nofocus: true }); renderCmts(); };
ACT.cTray = (d, el) => { const host = el.closest('[data-cmt]'), t = host && host.querySelector('.ctray'); document.querySelectorAll('.ctray').forEach(x => { if (x !== t) x.hidden = true; }); if (t) t.hidden = !t.hidden; };
ACT.cQuick = d => { if (lpT === 'done') { lpT = null; return; } const c = findC(d.c, d.p)[0]; if (!c) return; return ACT.cReact({ c: d.c, p: d.p, e: c.my_reaction || '❤️' }); };
function findC(id, pid) { const out = CMTS.filter(x => x.id === id); const p = POSTS.get(pid); if (p) (p.comments || []).forEach(x => { if (x.id === id) out.push(x); }); return out; }
ACT.cReact = async d => { const all = findC(d.c, d.p); if (!all.length) return; const c0 = all[0], before = all.map(c => ({ c, r: { ...(c.reactions || {}) }, m: c.my_reaction }));
  const next = c0.my_reaction === d.e ? null : d.e, r = { ...(c0.reactions || {}) };
  if (c0.my_reaction) { r[c0.my_reaction] = (r[c0.my_reaction] || 1) - 1; if (r[c0.my_reaction] <= 0) delete r[c0.my_reaction]; } if (next) r[next] = (r[next] || 0) + 1;
  all.forEach(c => Object.assign(c, { reactions: { ...r }, my_reaction: next })); renderCmts(); rerenderPost(d.p);
  document.querySelectorAll(`[data-cmt="${d.c}"] .cheart`).forEach(b => { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
  try { await rpc('react_comment', { p_comment: d.c, p_emoji: next }); } catch (e) { before.forEach(x => Object.assign(x.c, { reactions: x.r, my_reaction: x.m })); renderCmts(); rerenderPost(d.p); toast(errMsg(e)); } };
// touche longue sur le cœur : ouvre le choix d'émojis
document.addEventListener('pointerdown', e => { const h = e.target.closest('.cheart'); if (!h) return; lpT = setTimeout(() => { lpT = 'done'; const host = h.closest('[data-cmt]'), t = host && host.querySelector('.ctray'); if (t) t.hidden = false; }, 450); }, true);
document.addEventListener('pointerup', () => { if (lpT && lpT !== 'done') clearTimeout(lpT); }, true);
ACT.delComment = async d => { const { error } = await sb.from('comments').delete().eq('id', d.c); if (error) { toast('Couldn’t delete it'); return; } CMTS = CMTS.filter(x => x.id !== d.c); renderCmts(); await reloadPost(d.p); toast('Comment deleted'); };
ACT.postMenu = d => { const p = POSTS.get(d.p);
  if (p.author_id !== ME.id) return openPanel(`<h2>Post by ${first(p.author.display_name)}</h2><div class="menulist">
    <button data-act="openUser" data-u="${p.author_id}">${SV.users}See their profile</button>
    <button data-act="report" data-kind="post" data-id="${p.id}">${SV.warn}Report this post</button>
    <button data-act="blockUser" data-u="${p.author_id}" class="red">${SV.lock}Block ${first(p.author.display_name)}</button></div>${CLOSE('Close')}`, null, { nofocus: true });
  openPanel(`<h2>Your post</h2><p class="small">Who can see it?</p><div class="visopts">${Object.entries(VIS).map(([k, v]) => `<button class="${p.visibility === k ? 'on' : ''}" data-act="setPostVis" data-p="${p.id}" data-v="${k}">${v.ic()}${v.n}<span>${v.d}</span></button>`).join('')}</div>
   <label class="fld"><span>Caption</span><textarea id="pm-cap" maxlength="2200">${esc(p.caption)}</textarea></label><button class="btn full" id="pm-ok">Save<i>${SV.right}</i></button><button class="danger" id="pm-del">Delete the post</button>${CLOSE('Close')}`, pp => {
    pp.querySelector('#pm-ok').onclick = async () => { const { error } = await sb.from('posts').update({ caption: pp.querySelector('#pm-cap').value.trim().slice(0, 2200) }).eq('id', p.id); if (error) { toast('Can’t edit it'); return; } closePanel(); await reloadPost(p.id); toast('Post updated'); };
    pp.querySelector('#pm-del').onclick = () => confirmIn(pp, 'Delete this post?', async () => { const { error } = await sb.from('posts').delete().eq('id', p.id); if (error) { toast('Couldn’t delete it'); return; }
      p.photos.filter(x => x.split('/')[1] === 'post').forEach(releaseMedia); flushMediaDeletes(); POSTS.delete(p.id); closePanel(); document.querySelectorAll(`[data-post="${p.id}"]`).forEach(el => el.remove()); toast('Post deleted'); });
  }, { nofocus: true }); };
ACT.setPostVis = async d => { const { error } = await sb.from('posts').update({ visibility: d.v }).eq('id', d.p); if (error) { toast('Can’t edit it'); return; }
  document.querySelectorAll('#panel .visopts button').forEach(b => b.classList.toggle('on', b.dataset.v === d.v)); await reloadPost(d.p); toast(`Visibility: ${VIS[d.v].n}`); };

/* émojis */
const EMO = { 'Voyage': ['✈️', '🌍', '🗺️', '🏝️', '🏔️', '🌅', '🚆', '🧳', '📸', '🗼', '⛩️', '🏛️', '🌊', '☀️', '🌸', '🍃'], 'Émotions': ['😂', '🥹', '🤩', '😮', '🥰', '😎', '🤯', '😅', '🙏', '👏', '💯', '✨', '💚', '💙', '🤍', '😢'], 'Nourriture': ['🍜', '🍣', '🍕', '🥐', '🍷', '🍹', '☕', '🍦', '🌮', '🥘', '🍓', '🧁', '🥂', '🍵', '🍤', '🥗'] };
const isEmoji = s => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) && !/[\p{L}\p{N}<>"'&]/u.test(s);
function firstGrapheme(s) { try { return [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s.trim())][0]?.segment || ''; } catch (e) { return [...s.trim()][0] || ''; } }
const recentEmo = () => { try { return JSON.parse(localStorage.getItem('escale:emo') || '[]'); } catch (e) { return []; } };
ACT.emojiPick = d => { const p = POSTS.get(d.p), rec = recentEmo().filter(e => !RX.includes(e));
  const grid = list => `<div class="emo-grid">${list.map(e => `<button class="${p.my_reaction === e ? 'on' : ''}" data-act="pickEmoji" data-p="${p.id}" data-e="${esc(e)}" aria-label="React ${esc(e)}">${esc(e)}</button>`).join('')}</div>`;
  openPanel(`<h2>React</h2>${rec.length ? `<p class="emo-sec">Recent</p>${grid(rec.slice(0, 8))}` : ''}${Object.entries(EMO).map(([k, v]) => `<p class="emo-sec">${k}</p>${grid(v)}`).join('')}
    <p class="emo-sec">Any emoji</p><form class="emo-free" id="emoF"><input id="emoI" maxlength="16" placeholder="Type or paste an emoji" autocomplete="off" aria-label="Emoji"><button>OK</button></form>${CLOSE('Close')}`, pp => {
    pp.querySelector('#emoF').onsubmit = e => { e.preventDefault(); const g = firstGrapheme(pp.querySelector('#emoI').value); if (!g || !isEmoji(g)) { toast("That’s not an emoji"); return; } ACT.pickEmoji({ p: p.id, e: g }); };
  }, { nofocus: true }); };
ACT.pickEmoji = d => { try { localStorage.setItem('escale:emo', JSON.stringify([d.e, ...recentEmo().filter(x => x !== d.e)].slice(0, 8))); } catch (e) { } closePanel(); const p = POSTS.get(d.p); if (p.my_reaction !== d.e) ACT.react(d); };

/* comparaison de budget */
function bilanOf(t) { const c = catsOf(t), f = info(t), j = f.enCours ? Math.max(1, f.jour) : f.jours; return { total: Math.round(Object.values(c).reduce((a, b) => a + b, 0)), jours: j, pers: 1 + ((t.membres || []).length), cats: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v)])) }; }
ACT.compareBud = d => { const p = POSTS.get(d.p), b = p.budget_summary, u = first(p.author.display_name);
  const past = S.trips.filter(t => !info(t).futur && spentOf(t) > 0), same = past.filter(t => t.pays === p.country_code), ref = same.length ? same : past;
  if (!ref.length) { toast('Add expenses to a trip to compare'); return; }
  const myDays = ref.reduce((a, t) => a + bilanOf(t).jours, 0), myPD = ref.reduce((a, t) => a + spentOf(t), 0) / Math.max(1, myDays), herPD = b.total / Math.max(1, b.jours);
  const myC = {}; ref.forEach(t => Object.entries(catsOf(t)).forEach(([k, v]) => myC[k] = (myC[k] || 0) + v / Math.max(1, myDays)));
  const herC = Object.fromEntries(Object.entries(b.cats || {}).map(([k, v]) => [k, v / Math.max(1, b.jours)]));
  const mx = Math.max(...Object.keys(CATS).map(k => Math.max(myC[k] || 0, herC[k] || 0)), 1), diff = myPD ? Math.round((herPD - myPD) / myPD * 100) : 0;
  openPanel(`<h2>You and ${u}</h2><p class="small">${same.length ? `Compared with ${same.length > 1 ? 'your trips' : 'your trip'} in ${esc(C(ref[0]).n)}` : 'Compared with the average of your trips'}, per day.</p>
   <div class="cmpgrid num"><div><span>${u}, ${esc(p.place)}</span><b>${fmt(herPD)}</b><span>per day</span></div><div><span>You</span><b>${fmt(myPD)}</b><span>per day</span></div></div>
   <p class="small" style="margin-top:12px">${Math.abs(diff) < 5 ? 'You spend about the same.' : diff > 0 ? `${u} spent ${diff}% more than you per day.` : `${u} spent ${-diff}% less than you per day.`}</p>
   ${Object.keys(CATS).map(k => `<div class="cmprow"><span>${CATS[k].n}</span><div class="cbars"><i class="b" style="width:${(herC[k] || 0) / mx * 100}%"></i><i class="a" style="width:${(myC[k] || 0) / mx * 100}%"></i></div></div>`).join('')}
   <div class="cmpleg"><span><i style="background:#9DBFA6"></i>${u}</span><span><i style="background:var(--green)"></i>You</span></div>${CLOSE('Close')}`, null, { nofocus: true }); };

/* ---------- fil ---------- */
let fView = 'amis', FEED = [], feedMore = false, fQ = '', fsTimer = null;
const normQ = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Codes des pays dont le nom commence par la recherche (ex. « ital » → IT). */
const countryCodes = q => { const n = normQ(q); return n.length < 2 ? null : Object.entries(COUNTRIES).filter(([, c]) => normQ(c.n).startsWith(n) || normQ(c.n).split(/[\s-]/).some(w => w.startsWith(n) && n.length >= 3)).map(([k]) => k).slice(0, 20); };
ACT.fsClear = () => { fQ = ''; renderFil(); };
async function renderFil(more) {
  const sc = $('s-fil');
  // l'en-tête (Posts et ses boutons) reste en place quand on change de vue : seuls les onglets et le fil sont redessinés
  if (!more) { const head = `<div class="fhead"><h1>Posts</h1><div class="r"><button class="iconbtn" data-act="openChals" aria-label="Challenges">${SV.target}<span class="bdg" id="chalBadge" hidden></span></button><button class="iconbtn" data-act="findFriends" aria-label="Find friends">${SV.userPlus}</button><button class="iconbtn" data-act="compose" aria-label="Post">${SV.plus}</button></div></div>`, body = `
   <div class="stories" id="stories"></div>
   <div class="seg2"><button class="${fView === 'amis' ? 'on' : ''}" data-act="fview" data-v="amis">My friends</button><button class="${fView === 'decouvrir' ? 'on' : ''}" data-act="fview" data-v="decouvrir">Discover</button><button class="${fView === 'defis' ? 'on' : ''}" data-act="fview" data-v="defis">Challenges</button><button class="${fView === 'recos' ? 'on' : ''}" data-act="fview" data-v="recos">Places</button></div>
   ${fView !== 'defis' ? `<label class="fsearch">${SV.search}<input id="fsq" placeholder="${fView === 'recos' ? 'Where are you going? City or country' : 'Search for a city, a country'}" autocomplete="off" maxlength="60" value="${esc(fQ)}">${fQ ? `<button type="button" data-act="fsClear" aria-label="Clear the search">${SV.x}</button>` : ''}</label>` : ''}
   <div id="feedbox"><div class="skel" aria-label="Loading" role="status">${'<div class="skc"><i class="a"></i><i class="l1"></i><i class="l2"></i><i class="ph"></i></div>'.repeat(2)}</div></div>`;
    const h0 = sc.querySelector(':scope > .fhead');
    if (h0) { while (h0.nextSibling) h0.nextSibling.remove(); h0.insertAdjacentHTML('afterend', body); } else sc.innerHTML = head + body; }
  if (!more) { const q = $('fsq'); if (q) q.oninput = e => { fQ = e.target.value; clearTimeout(fsTimer); fsTimer = setTimeout(() => renderFil().then(() => { const n = $('fsq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }), 400); }; }
  updateBadges(); renderStories();
  if (fView === 'defis') return renderDefis();
  if (fView === 'recos') return renderRecos();
  try {
    const before = more && FEED.length ? FEED[FEED.length - 1].created_at : null;
    const q = fQ.trim(), args = { p_scope: fView === 'amis' ? 'friends' : 'discover', p_before: before, p_limit: 20 }; if (q.length >= 2) { args.p_query = q; args.p_codes = countryCodes(q); }
    const list = await rpc('feed', args);
    FEED = more ? FEED.concat(list) : list; feedMore = list.length === 20;
    if (current !== 'fil') return;
    $('feedbox').innerHTML = `<div class="feed">${FEED.map(postCard).join('') || `<div class="emptyfeed">${q.length >= 2 ? `No posts for “ ${esc(q)} ».` : fView === 'amis' ? 'Nothing yet. Add friends or post your first memory.<br><button class="btn2 g" data-act="findFriends" style="margin-top:12px">' + SV.userPlus + 'Find friends</button>' : 'No public posts at the moment.'}</div>`}</div>${feedMore ? '<button class="btn2 wide" data-act="feedMore" style="margin-top:14px">See more</button>' : ''}`;
  } catch (e) { $('feedbox').innerHTML = `<div class="emptyfeed">${isNetwork(e) ? 'No connection. The feed comes back as soon as you’re online.' : 'The feed can’t be loaded right now.'}</div>`; }
}
async function renderStories() { try { const fr = (await rpc('my_friends')).filter(f => f.relation === 'friend'); const el = $('stories'); if (!el) return;
  el.innerHTML = `<button class="story" data-act="compose"><span class="addme">${SV.plus}</span><span>Post</span></button>` + fr.map(f => `<button class="story" data-act="openUser" data-u="${f.id}"><span class="ring">${avatar(f)}</span><span>${first(f.display_name)}</span></button>`).join(''); } catch (e) { } }
ACT.fview = d => { fView = d.v; renderFil(); };
let feedBusy = false;
ACT.feedMore = async () => { if (feedBusy) return; feedBusy = true; try { await renderFil(true); } finally { feedBusy = false; } };
// v2.21.1 : la suite du fil (20 publications à la fois) se charge toute seule en arrivant en bas, sans toucher « Voir plus »
const feedIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && current === 'fil' && feedMore) ACT.feedMore(); }, { rootMargin: '600px 0px' }) : null;
{ const _rf = renderFil; renderFil = async (...a) => { const r = await _rf(...a); const m = document.querySelector('#feedbox [data-act="feedMore"]'); if (feedIO && m) feedIO.observe(m); return r; }; }
ACT.openChals = () => { fView = 'defis'; if (current === 'fil') renderFil(); else go('fil'); };
ACT.findFriends = () => { pTab = 'amis'; if (current === 'profil') renderProfil(); else go('profil'); };

/* ---------- publier ---------- */
let comp = null;
ACT.compose = fromPanel(d => {
  if (noTrip()) return;
  const t = trip(d.trip) || currentTrip() || sorted()[0];
  comp = { trip: t.id, sel: [], extra: [], vis: (SETTINGS && SETTINGS.default_visibility) || 'friends', bud: false, chal: d.chal || null };
  const ch = d.chal ? CHALS.find(c => c.id === d.chal) : null;
  openPanel(`<h2>${ch ? 'Complete the challenge' : 'Post a memory'}</h2>${ch ? `<p class="small">${SV.target} ${esc(ch.place)}, sent by ${first(ch.other.display_name)}</p>` : ''}
   <label class="fld"><span>Trip</span><select id="cp-trip">${sorted().map(x => `<option value="${x.id}" ${x.id === t.id ? 'selected' : ''}>${esc(place(x))}</option>`).join('')}</select></label>
   <div class="fld"><span>Photos and video (6 maximum)</span><div class="pick-grid" id="cp-grid"></div><button type="button" class="btn2 g cp-vid" data-act="compVideo">${PLAY}Add a video (30 s maximum)</button></div>
   <label class="fld"><span>Caption</span><textarea id="cp-cap" maxlength="2200" placeholder="Tell us about this moment">${ch ? esc(`Challenge from ${String(ch.other.display_name).split(' ')[0]} completed: ${ch.place}.`) : ''}</textarea></label>
   <button type="button" class="togrow" id="cp-bud" aria-pressed="false"><div><b>Attach the expense summary</b><span>The total per person, without the details of your expenses</span></div><i class="sw"></i></button>
   <div class="fld"><span>Who can see it?</span><div class="visopts" id="cp-vis"></div></div>
   <button class="btn full" id="cp-ok">Post<i>${SV.right}</i></button>${CLOSE()}`, p => {
    p.querySelector('#cp-trip').onchange = e => { comp.trip = e.target.value; comp.sel = []; renderCompGrid(); };
    const b = p.querySelector('#cp-bud'); b.onclick = () => { comp.bud = !comp.bud; b.classList.toggle('on', comp.bud); b.setAttribute('aria-pressed', comp.bud); };
    renderCompGrid(); renderCompVis();
    p.querySelector('#cp-ok').onclick = async () => {
      if (!comp.sel.length) { toast('Choose at least one photo or video'); return; }
      if (comp.busy) { toast("The video is still uploading"); return; }
      const btn = p.querySelector('#cp-ok'); btn.disabled = true;
      try {
        const tt = trip(comp.trip);
        const { data: post, error } = await sb.from('posts').insert({ trip_id: tt.id, country_code: ch && ch.country_code ? ch.country_code : tt.pays, place: (ch ? ch.place : short(tt)).slice(0, 80), caption: p.querySelector('#cp-cap').value.trim().slice(0, 2200), visibility: comp.vis, budget_summary: comp.bud ? bilanOf(tt) : null, challenge_id: comp.chal }).select('id').single();
        if (error) throw error;
        const ph = await sb.from('post_photos').insert(comp.sel.map((path, i) => ({ post_id: post.id, position: i, path })));
        if (ph.error) { await sb.from('posts').delete().eq('id', post.id); throw ph.error; }
        if (comp.chal) { await rpc('challenge_action', { p_id: comp.chal, p_action: 'complete', p_post: post.id }); celebrate('Challenge completed!', `${first(ch.other.display_name)} will see your photo`); }
        closePanel(); fView = comp.chal ? 'defis' : 'amis'; if (current === 'fil') renderFil(); else go('fil'); toast(`Posted, visibility: ${VIS[comp.vis].n}`);
      } catch (e) { btn.disabled = false; toast(e.code === 'P0429' ? e.message : 'Couldn’t post: ' + errMsg(e)); }
    };
  });
});
function compPool(t) { return [t.cover, ...t.entrees.flatMap(e => e.photos)].filter(Boolean); }
function renderCompGrid() { const g = $('cp-grid'); if (!g) return; const pool = [...new Set([...comp.extra, ...compPool(trip(comp.trip))])];
  g.innerHTML = pool.map(src => { const i = comp.sel.indexOf(src); return `<button type="button" class="${i >= 0 ? 'on' : ''}" data-act="compSel" data-src="${esc(src)}">${MEDIA(src)}${isVid(src) ? `<span class="vtag">${PLAY}</span>` : ''}<span class="n">${i >= 0 ? i + 1 : ''}</span></button>`; }).join('') + `<button type="button" class="imp" data-photo="compose|new" aria-label="Import a photo">${SV.cam}Import</button>`; }
function renderCompVis() { const v = $('cp-vis'); if (!v) return; v.innerHTML = Object.entries(VIS).map(([k, x]) => `<button type="button" class="${comp.vis === k ? 'on' : ''}" data-act="compVis" data-v="${k}">${x.ic()}${x.n}<span>${x.d}</span></button>`).join(''); }
/* ---------- v2.20.2 : vidéos courtes dans les publications ---------- */
const PLAY = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
const VOL = on => on ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
  : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
const VID_MAX_S = 30.5, VID_MAX_MB = 50;
ACT.compVideo = () => {
  if (!comp) return; if (comp.sel.some(isVid)) { toast('One video per post'); return; }
  if (comp.sel.length >= 6) { toast('6 maximum'); return; }
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/mp4,video/quicktime,video/*';
  inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return;
    const ext = /quicktime|\.mov$/i.test(f.type + ' ' + f.name) ? 'mov' : 'mp4';
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v)$/i.test(f.name)) { toast("This file isn't a video"); return; }
    if (f.size > VID_MAX_MB * 1e6) { toast('Video too large (50 MB maximum). Trim it in Photos.'); return; }
    const dur = await new Promise(res => { const v = document.createElement('video'), u = URL.createObjectURL(f); v.preload = 'metadata'; v.muted = true;
      v.onloadedmetadata = () => { URL.revokeObjectURL(u); res(v.duration); }; v.onerror = () => { URL.revokeObjectURL(u); res(NaN); }; v.src = u; });
    if (!isFinite(dur)) { toast('This video can\'t be played'); return; }
    if (dur > VID_MAX_S) { toast('Video too long: 30 seconds maximum. Trim it in Photos.'); return; }
    const path = `${ME.id}/post/${uid()}.${ext}`;
    comp.busy = true; const b = document.querySelector('.cp-vid'); if (b) { b.disabled = true; b.textContent = 'Uploading video…'; }
    try {
      const { error } = await sb.storage.from('media').upload(path, f, { contentType: ext === 'mov' ? 'video/quicktime' : 'video/mp4', upsert: false });
      if (error) throw error;
      URLS.set(path, { url: URL.createObjectURL(f), exp: Date.now() + 3300e3 });
      comp.extra.unshift(path); if (comp.sel.length < 6) comp.sel.push(path); renderCompGrid(); toast('Video added');
    } catch (e) { toast('Couldn\'t upload the video: ' + errMsg(e)); }
    finally { comp.busy = false; const b2 = document.querySelector('.cp-vid'); if (b2) { b2.disabled = false; b2.innerHTML = `${PLAY}Add a video (30 s maximum)`; } }
  };
  inp.click();
};
/** Son de la vidéo d'une publication (coupé par défaut). */
ACT.vidSound = (d, el) => { const v = el.parentNode.querySelector('video'); if (!v) return; v.muted = !v.muted; el.innerHTML = VOL(!v.muted); el.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Mute'); if (v.paused) v.play().catch(() => {}); };
/* Lecture automatique, sans le son, quand la vidéo est bien visible ; pause sinon. Toucher la vidéo : pause ou lecture. */
const vidIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { const v = e.target;
  if (e.isIntersecting && e.intersectionRatio >= .6) { if (!v.dataset.user) v.play().catch(() => {}); } else if (!v.paused) v.pause(); }), { threshold: [0, .6] }) : null;
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) (n.matches?.('video.pv') ? [n] : n.querySelectorAll ? n.querySelectorAll('video.pv') : []).forEach(v => {
  if (v.dataset.io) return; v.dataset.io = 1; if (vidIO) vidIO.observe(v);
  v.addEventListener('click', () => { if (v.paused) { delete v.dataset.user; v.play().catch(() => {}); } else { v.dataset.user = 1; v.pause(); } }); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
ACT.compSel = d => { const i = comp.sel.indexOf(d.src); if (i >= 0) comp.sel.splice(i, 1); else if (comp.sel.length < 6) comp.sel.push(d.src); else toast('6 photos maximum'); renderCompGrid(); };
ACT.compVis = d => { comp.vis = d.v; renderCompVis(); };
function celebrate(title, sub) { const el = document.createElement('div'); el.className = 'celebrate'; el.innerHTML = `<div><i>🎉</i><b>${esc(title)}</b><span>${esc(sub)}</span></div>`; document.body.appendChild(el); setTimeout(() => el.remove(), 2000); }

// photos du profil et du composeur
const _onPhoto = onPhoto;
onPhoto = async (target, path) => {
  const [id, kind] = target.split('|');
  if (id === 'compose') { if (comp) { comp.extra.unshift(path); if (comp.sel.length < 6) comp.sel.push(path); renderCompGrid(); } toast('Photo added'); return; }
  if (id === 'me') { const col = kind === 'avatar' ? 'avatar_path' : 'cover_path', old = PROFILE[col];
    const { error } = await sb.from('profiles').update({ [col]: path }).eq('id', ME.id); if (error) { toast('Couldn’t update'); return; }
    PROFILE[col] = path; if (old) { releaseMedia(old); flushMediaDeletes(); } writeCache(); refreshSocial(); if (current === 'home') renderHome(); toast(kind === 'avatar' ? 'Profile photo updated' : 'Cover updated'); return; }
  return _onPhoto(target, path);
};

/* ---------- profils ---------- */
let pTab = 'posts', amiId = null, aTab = 'posts', PROF = null;
async function profileHTML(id) {
  const me = id === ME.id, tab = me ? pTab : aTab;
  // v2.21.1 : nombre total de voyages et de pays, même si les albums sont privés (seulement les deux nombres)
  const [pr, tot] = await Promise.all([rpc('get_profile', { p_user: id }), me ? null : rpc('profile_totals', { p_user: id }).catch(() => null)]);
  if (!pr) return `<div class="navrow"><button class="iconbtn" data-act="back" aria-label="Back">${SV.back}</button></div><div class="emptyfeed" style="margin-top:40px">This profile isn’t available.</div>`;
  PROF = pr;
  let body = '';
  if (tab === 'posts') { const list = await rpc('feed', { p_scope: 'user', p_user: id, p_limit: 50 }); list.forEach(p => POSTS.set(p.id, p));
    body = list.length ? `<div class="pgrid">${list.map(p => `<button data-act="openPost" data-p="${p.id}" aria-label="${esc(p.place)}">${p.photos[0] ? MEDIA(p.photos[0]) : ''}${p.photos.some(isVid) ? `<span class="mul">${PLAY}</span>` : p.photos.length > 1 ? `<span class="mul">${SV.multi}</span>` : ''}${me ? `<span class="vi">${VIS[p.visibility].ic()}</span>` : ''}<span class="lk">❤️ ${Object.values(p.reactions || {}).reduce((a, b) => a + b, 0)}</span></button>`).join('')}</div>` : `<div class="emptyj">${me ? "You haven’t posted anything yet." : 'No visible posts.'}</div>`; }
  else if (tab === 'albums') {
    if (me) body = S.trips.length ? `<div class="albums">${sorted().map(t => `<div class="album">${phHTML(t.cover, `${t.id}|cover`)}<button class="open" data-open="${t.id}"><b>${esc(short(t))}</b><span>${photosCount(t)} photos, ${D(t.du).getFullYear()}</span></button><button class="vis pill" data-act="albumVis" data-trip="${t.id}" aria-label="Change the visibility">${VIS[VIS_TO_DB[t.vis || 'prive']].ic()}${VISN[t.vis || 'prive']}</button></div>`).join('')}</div><p class="demo-note">Tap an album’s badge to choose who can see it. Your expenses always stay private.</p>` : `<div class="emptyj">Create a trip to get your first album.</div>`;
    else { const al = await rpc('get_albums', { p_user: id }); body = al.length ? `<div class="albums">${al.map(a => `<div class="album"><div class="ph ${a.cover_path ? 'has' : ''}">${a.cover_path ? IMG(a.cover_path) : ''}</div><button class="open" data-act="openAlbum" data-trip="${a.id}"><b>${esc(a.city)}</b><span>${a.photo_count} photos, ${new Date(a.start_date).getFullYear()}</span></button></div>`).join('')}</div>` : `<div class="emptyj">No albums shared with you.</div>`; }
  }
  else if (tab === 'amis') body = await friendsTab();
  else { const list = await rpc('feed', { p_scope: 'saved', p_limit: 50 }); body = `<div class="feed">${list.map(postCard).join('') || '<div class="emptyfeed">Save posts with the bookmark to find them here.</div>'}</div>`; }
  const rel = pr.relation;
  const actions = me ? `<button class="btn2" data-act="editProfile">${SV.edit}Edit</button><button class="btn2 g" data-act="compose">${SV.plus}Post</button>`
    : rel === 'friend' ? `<button class="btn2" data-act="unfriend" data-u="${id}">${SV.check}Friends</button><button class="btn2 g" data-act="newChal" data-u="${id}">${SV.target}Challenge</button><button class="btn2" data-act="msgWith" data-u="${id}" aria-label="Messages">${SV.send}</button>`
    : rel === 'sent' ? `<button class="btn2" data-act="cancelReq" data-u="${id}">Request sent</button>`
    : rel === 'received' ? `<button class="btn2 g" data-act="acceptReq" data-u="${id}">${SV.check}Accept</button><button class="btn2" data-act="declineReq" data-u="${id}">Decline</button>`
    : `<button class="btn2 g" data-act="addFriend" data-u="${id}">${SV.userPlus}Add</button>`;
  return `<div class="pcover">${me ? phHTML(PROFILE.cover_path, 'me|cover', 'Cover') : `<div class="ph ${pr.cover_path ? 'has' : ''}">${pr.cover_path ? IMG(pr.cover_path) : ''}</div>`}
     <div class="tb2">${me ? '<span></span>' : `<button data-act="back" aria-label="Back">${SV.back}</button>`}${me ? `<button data-act="profile" aria-label="Settings">${SV.menu}</button>` : `<button data-act="userMenu" data-u="${id}" aria-label="Options">${SV.dots}</button>`}</div></div>
   <div class="pmain"><div class="prow"><div class="avw">${avatar(pr, 'lg')}${me ? `<button class="camb" data-photo="me|avatar" aria-label="Change the profile photo">${SV.cam}</button>` : ''}</div><div class="btns">${actions}</div></div>
     <h1 class="pname">${esc(pr.display_name)}</h1><p class="phandle">@${esc(pr.handle)}</p>${pr.bio ? `<p class="pbio">${esc(pr.bio)}</p>` : ''}
     <div class="pstats num"><button data-act="${me ? 'ptab' : 'atab'}" data-v="albums" data-scroll="1"><b>${me ? S.trips.length : tot && tot.voyages != null ? tot.voyages : pr.albums}</b><span>${me || (tot && tot.voyages != null) ? 'Trips' : 'Albums'}</span></button><button data-act="paysList" data-u="${id}"><b>${me ? new Set(S.trips.flatMap(paysOf)).size : tot && tot.pays != null ? tot.pays : pr.countries}</b><span>Country</span></button>${me ? `<button data-act="ptab" data-v="amis" data-scroll="1"><b>${pr.friends}</b><span>Friends</span></button>` : `<div class="stat"><b>${pr.friends}</b><span>Friends</span></div>`}<button data-act="${me ? 'ptab' : 'atab'}" data-v="posts" data-scroll="1"><b>${pr.posts}</b><span>Posts</span></button></div>
     <div class="ptabs">${(me ? [['posts', 'Posts'], ['albums', 'Albums'], ['amis', 'Friends'], ['saved', 'Saved']] : [['posts', 'Posts'], ['albums', 'Albums']]).map(([k, l]) => `<button data-act="${me ? 'ptab' : 'atab'}" data-v="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
     ${body}
     ${!me && rel !== 'friend' ? `<p class="demo-note">You only see what ${first(pr.display_name)} shares publicly. Once you’re friends, you’ll also see what they keep for their friends.</p>` : ''}</div>`;
}
async function friendsTab() {
  const all = await rpc('my_friends'), fr = all.filter(f => f.relation === 'friend'), rec = all.filter(f => f.relation === 'received'), sent = all.filter(f => f.relation === 'sent');
  const q = (window._fq || '').trim(); let found = [];
  if (q.length >= 2) found = await rpc('search_profiles', { q });
  return `<label class="fsearch" for="fq">${SV.search}<input id="fq" maxlength="40" placeholder="Search by name or @username" value="${esc(q)}" autocomplete="off"></label>
   ${q.length >= 2 ? `<div class="sec"><h2>Results</h2></div><div class="flist">${found.map(friendRow).join('') || '<p class="small">Nobody found. Check the username, or the person chose not to show up in search.</p>'}</div>` : ''}
   ${rec.length ? `<div class="sec"><h2>Requests received (${rec.length})</h2></div><div class="flist">${rec.map(friendRow).join('')}</div>` : ''}
   <div class="sec"><h2>My friends (${fr.length})</h2></div><div class="flist">${fr.map(friendRow).join('') || '<p class="small">Search for your friends by their name or their @username.</p>'}</div>
   ${sent.length ? `<div class="sec"><h2>Requests sent</h2></div><div class="flist">${sent.map(friendRow).join('')}</div>` : ''}
   <button class="btn2 wide" data-act="inviteFriend" style="margin-top:16px">${SV.send}${typeof PRO !== 'undefined' && PRO.lock ? 'Invite a friend, get a free month of PRO' : 'Invite a friend'}</button>`;
}
function friendRow(x) {
  const btn = x.relation === 'friend' ? `<button class="btn2" data-act="unfriend" data-u="${x.id}">Remove</button>`
    : x.relation === 'sent' ? `<button class="btn2" data-act="cancelReq" data-u="${x.id}">Cancel</button>`
    : x.relation === 'received' ? `<button class="btn2 g" data-act="acceptReq" data-u="${x.id}">Accept</button><button class="btn2" data-act="declineReq" data-u="${x.id}" aria-label="Decline">${SV.x}</button>`
    : `<button class="btn2 g" data-act="addFriend" data-u="${x.id}">${SV.userPlus}Add</button>`;
  return `<div class="frow">${avatar(x)}<button class="m" data-act="openUser" data-u="${x.id}"><b>${esc(x.display_name)}</b><span>@${esc(x.handle)}</span></button>${btn}</div>`;
}
let profBusy = 0;
async function renderProfil() { const n = ++profBusy; const html = await profileHTML(ME.id).catch(e => `<div class="emptyfeed" style="margin-top:60px">${isNetwork(e) ? 'No connection.' : 'Profile unavailable.'}</div>`); if (n !== profBusy || current !== 'profil') return; $('s-profil').innerHTML = html; bindSearch(); }
async function renderAmi() { const n = ++profBusy; const html = await profileHTML(amiId).catch(() => '<div class="emptyfeed" style="margin-top:60px">Profile unavailable.</div>'); if (n !== profBusy || current !== 'ami') return; $('s-ami').innerHTML = html; }
let fqTimer = null;
function bindSearch() { const q = $('fq'); if (!q) return; q.oninput = e => { window._fq = e.target.value; clearTimeout(fqTimer); fqTimer = setTimeout(async () => { await renderProfil(); const n = $('fq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 350); }; }
function refreshSocial() { if (current === 'fil') renderFil(); else if (current === 'profil') renderProfil(); else if (current === 'ami') renderAmi(); }
ACT.ptab = async d => { pTab = d.v; await renderProfil(); if (d.scroll) { const t = $('s-profil').querySelector('.ptabs'); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
ACT.atab = async d => { aTab = d.v; await renderAmi(); if (d.scroll) { const t = $('s-ami').querySelector('.ptabs'); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
ACT.noop = () => { };
ACT.openUser = d => { if ($('panel').classList.contains('open')) closePanel(); if (d.u === ME.id) { if (current === 'profil') $('s-profil').scrollTo({ top: 0, behavior: 'smooth' }); else go('profil'); return; } if (current === 'ami' && amiId === d.u) { $('s-ami').scrollTo({ top: 0, behavior: 'smooth' }); return; } amiId = d.u; aTab = 'posts'; go('ami'); };
ACT.openPost = async d => { let p = POSTS.get(d.p); if (!p) { const r = await rpc('feed', { p_scope: 'one', p_user: d.p }); p = r && r[0]; } if (!p) { toast("This post is no longer available"); return; } openPanel(`<div class="inpanel">${postCard(p)}</div>${CLOSE('Close')}`, null, { nofocus: true }); };
ACT.openAlbum = async d => { const a = await rpc('get_album', { p_trip: d.trip }); if (!a) { toast('Album unavailable'); return; }
  openPanel(`<h2>${esc(a.city)}</h2><p class="small">${flag(a.country_code)} ${esc((COUNTRIES[a.country_code] || {}).n || a.country_code)}, ${a.open_end ? `since ${fd(a.start_date)}, one way` : `${fd(a.start_date)} to ${fd(a.end_date)}`}</p>
   ${a.cover_path ? `<div class="alb-cover">${IMG(a.cover_path)}</div>` : ''}${(a.places || []).length ? `<div class="tags">${a.places.map(l => `<span class="pill">${esc(l)}</span>`).join('')}</div>` : ''}
   ${a.entries.map(e => `<div class="alb-entry"><p class="caps">Day ${e.day}</p><h3>${esc(e.title)}</h3>${e.note ? `<p class="small wrap">${esc(e.note)}</p>` : ''}<div class="alb-ph">${(e.photos || []).filter(Boolean).map(ph => IMG(ph)).join('')}</div></div>`).join('') || '<p class="small">No pages yet.</p>'}${CLOSE('Close')}`, null, { nofocus: true }); };
async function relAct(fn, msg) { try { await fn(); toast(msg); refreshSocial(); updateBadges(); } catch (e) { toast(errMsg(e)); } }
ACT.addFriend = d => relAct(async () => { const r = await rpc('request_friend', { p_target: d.u }); if (r === 'accepted') toast('You’re now friends'); }, 'Request sent');
ACT.acceptReq = d => relAct(() => rpc('respond_friend', { p_requester: d.u, p_accept: true }), 'You’re now friends');
ACT.declineReq = d => relAct(() => rpc('respond_friend', { p_requester: d.u, p_accept: false }), 'Request declined');
ACT.cancelReq = d => relAct(() => rpc('remove_friend', { p_other: d.u }), 'Request cancelled');
ACT.unfriend = d => openPanel(`<h2>Remove from your friends?</h2><p class="small" style="line-height:1.5">This person will no longer see your friends-only posts, and you won’t see theirs. Ongoing challenges between you will be cancelled.</p><button class="danger" data-act="unfriendOk" data-u="${d.u}" style="margin-top:16px">Remove from my friends</button>${CLOSE()}`, null, { nofocus: true });
ACT.unfriendOk = d => { closePanel(); relAct(() => rpc('remove_friend', { p_other: d.u }), 'Removed from your friends'); };
ACT.inviteFriend = () => { const url = `${CFG.siteUrl || location.origin}/?ami=${encodeURIComponent(PROFILE.handle || '')}`, pro = typeof PRO !== 'undefined' && PRO.lock, // le mois de PRO offert n'est annoncé que quand le plan PRO est en vente
    txt = pro ? `I keep my travel journals on Eskalys. Sign up with my link and we each get a free month of PRO: ${url}` : `I keep my travel journals on Eskalys. Join me with my link: ${url}`;
  openPanel(`<h2>Invite a friend</h2>${pro ? '<p class="small">Send your link. When your friend creates their account with it, you each get <b>a free month of PRO</b>.</p>' : '<p class="small">Send your link to your friends so they can join you on Eskalys.</p>'}
    <div class="inv-link"><input readonly value="${esc(url)}" aria-label="Your invitation link"><button class="btn2" id="invCopy">Copy</button></div>
    <button class="btn full" id="invShare">${SV.send}Share my link</button>${CLOSE('Close')}`, p => {
    p.querySelector('#invCopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (_) { p.querySelector('input').select(); } };
    p.querySelector('#invShare').onclick = () => { if (navigator.share) navigator.share({ title: 'Eskalys', text: txt }).catch(() => { }); else { navigator.clipboard && navigator.clipboard.writeText(txt); toast('Message copied'); } }; }); };
ACT.userMenu = d => openPanel(`<h2>Options</h2><div class="menulist"><button data-act="report" data-kind="user" data-id="${d.u}">${SV.warn}Report this profile</button><button data-act="blockUser" data-u="${d.u}" class="red">${SV.lock}Block</button></div>${CLOSE('Close')}`, null, { nofocus: true });
ACT.blockUser = d => openPanel(`<h2>Block this member?</h2><p class="small" style="line-height:1.5">You will no longer see each other’s profiles, posts and comments, and this person won’t be able to contact you. Your friendship and your challenges will be deleted. You can unblock them from your settings.</p><button class="danger" data-act="blockOk" data-u="${d.u}" style="margin-top:16px">Block</button>${CLOSE()}`, null, { nofocus: true });
ACT.blockOk = async d => { closePanel(); try { await rpc('block_user', { p_target: d.u }); toast('Member blocked'); if (current === 'ami') go('fil'); else refreshSocial(); } catch (e) { toast(errMsg(e)); } };
const REASONS = [['spam', 'Spam or advertising'], ['harcelement', 'Harassment or bullying'], ['contenu_choquant', 'Shocking or inappropriate content'], ['usurpation', "Impersonation"], ['donnees_personnelles', 'Publishing my personal data'], ['autre', 'Other reason']];
ACT.report = d => { let reason = null; openPanel(`<h2>Report</h2><p class="small">Your report is anonymous for the person concerned. We review it quickly.</p><div class="menulist" id="rp">${REASONS.map(([k, l]) => `<button type="button" data-r="${k}">${l}</button>`).join('')}</div><label class="fld"><span>Details (optional)</span><textarea id="rp-d" maxlength="500"></textarea></label><button class="btn full" id="rp-ok">Send the report<i>${SV.right}</i></button>${CLOSE()}`, p => {
  p.querySelectorAll('#rp button').forEach(b => b.onclick = () => { reason = b.dataset.r; p.querySelectorAll('#rp button').forEach(x => x.classList.toggle('on', x === b)); });
  p.querySelector('#rp-ok').onclick = async () => { if (!reason) { toast('Choose a reason'); return; } const { error } = await sb.from('reports').insert({ target_kind: d.kind, target_id: d.id, reason, details: p.querySelector('#rp-d').value.trim().slice(0, 500) }); if (error) { toast(error.code === 'P0429' ? error.message : 'Couldn’t report'); return; } closePanel(); toast('Thanks, your report has been sent'); };
}, { nofocus: true }); };
ACT.paysList = async d => { const me = d.u === ME.id;
  const list = me ? [...new Set(S.trips.flatMap(paysOf))].map(k => ({ k, sub: S.trips.filter(t => paysOf(t).includes(k)).map(short).join(', ') })) : [...new Set([...(await rpc('get_albums', { p_user: d.u })).map(a => a.country_code), ...[...POSTS.values()].filter(p => p.author_id === d.u && p.country_code).map(p => p.country_code)])].map(k => ({ k, sub: '' }));
  openPanel(`<h2>${me ? 'My countries' : 'Their countries'}</h2><p class="small">${list.length} countries</p><div class="flist" style="margin-top:12px">${list.map(x => `<div class="frow"><span class="av flagav">${flag(x.k)}</span><div class="m"><b>${esc((COUNTRIES[x.k] || {}).n || x.k)}</b><span>${esc(x.sub)}</span></div></div>`).join('') || '<p class="small">No countries yet.</p>'}</div>${me && list.length ? `<button class="btn2 g wide" data-act="go" data-to="carte" style="margin-top:12px">${SV.globe}See on the globe</button>` : ''}${CLOSE('Close')}`, null, { nofocus: true }); };
ACT.editProfile = () => { const m = PROFILE;
  openPanel(`<h2>Edit the profile</h2>
   <label class="fld"><span>Display name</span><input id="ep-n" maxlength="40" value="${esc(m.display_name)}"></label>
   <label class="fld"><span>Username</span><div class="handle"><b>@</b><input id="ep-h" maxlength="24" value="${esc(m.handle)}" autocapitalize="none" spellcheck="false"></div><ul class="pwrules" id="ep-hr" aria-live="polite"></ul></label>
   <label class="fld"><span>Bio</span><textarea id="ep-b" maxlength="200">${esc(m.bio)}</textarea></label>
   <div class="fld"><span>Default visibility of your posts</span><div class="visopts" id="ep-v">${Object.entries(VIS).map(([k, v]) => `<button class="${SETTINGS.default_visibility === k ? 'on' : ''}" data-v="${k}" type="button">${v.ic()}${v.n}<span>${v.d}</span></button>`).join('')}</div></div>
   <button class="btn full" id="ep-ok">Save<i>${SV.right}</i></button>${CLOSE()}`, p => {
    const hi = p.querySelector('#ep-h'), hr = () => { p.querySelector('#ep-hr').innerHTML = hRules(hi.value).map(([ok, l]) => `<li class="${ok ? 'ok' : ''}">${ok ? SV.check : ''}${l}</li>`).join(''); };
    hi.oninput = () => { hi.value = hi.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); hr(); }; hr();
    let dv = SETTINGS.default_visibility; p.querySelectorAll('#ep-v button').forEach(b => b.onclick = () => { dv = b.dataset.v; p.querySelectorAll('#ep-v button').forEach(x => x.classList.toggle('on', x === b)); });
    p.querySelector('#ep-ok').onclick = async () => {
      const name = p.querySelector('#ep-n').value.trim(), h = p.querySelector('#ep-h').value.trim().replace(/^@/, '').toLowerCase(), bio = p.querySelector('#ep-b').value.trim();
      if (!name) { toast('Enter a name'); return; }
      if (!/^[a-z0-9._]{3,24}$/.test(h)) { hi.focus(); toast('Your username must be at least 3 characters long'); return; }
      try {
        if (h !== m.handle) await rpc('set_handle', { p_handle: h });
        const a = await sb.from('profiles').update({ display_name: name.slice(0, 40), bio: bio.slice(0, 200) }).eq('id', ME.id); if (a.error) throw a.error;
        const b = await sb.from('account_settings').update({ default_visibility: dv }).eq('user_id', ME.id); if (b.error) throw b.error;
        await loadProfile(); writeCache(); closePanel(); refreshSocial(); toast('Profile updated');
      } catch (e) { toast(errMsg(e)); }
    };
  }); };

/* ---------- défis ---------- */
let CHALS = [];
function dueTag(c) { if (c.status === 'done') return `<span class="due ok">Completed</span>`; if (c.status === 'declined') return `<span class="due">Declined</span>`;
  const h = (new Date(c.due_at) - Date.now()) / 36e5; if (h < 0) return `<span class="due">Expired</span>`; return `<span class="due ${h < 36 ? 'hot' : ''}">${h < 24 ? `Still ${Math.max(1, Math.round(h))} h` : `Still ${Math.ceil(h / 24)} j`}</span>`; }
function chalCard(c) { const inc = c.to_id === ME.id, o = c.other || {}, n = first(o.display_name), expired = c.status === 'open' && new Date(c.due_at) < Date.now();
  let acts = '';
  if (c.status === 'open' && !expired) acts = inc ? `<div class="acts"><button class="btn2 g" data-act="chalDo" data-c="${c.id}">${SV.cam}Complete the challenge</button><button class="btn2" data-act="chalDecline" data-c="${c.id}">Decline</button></div>` : `<div class="acts"><button class="btn2" data-act="chalExtend" data-c="${c.id}" ${c.extensions_used >= 3 ? 'disabled' : ''}>Extend by 3 days</button><button class="btn2" data-act="chalCancel" data-c="${c.id}">Cancel</button></div>`;
  if (expired) acts = `<div class="acts"><button class="btn2" data-act="chalExtend" data-c="${c.id}" ${c.extensions_used >= 3 ? 'disabled' : ''}>${inc ? 'Extend by 3 days' : 'Extend by 3 days'}</button>${inc ? '' : `<button class="btn2" data-act="chalCancel" data-c="${c.id}">Remove</button>`}</div>`;
  const proof = c.status === 'done' ? `<div class="proof">${c.photo ? IMG(c.photo) : ''}<div><b>${inc ? 'You completed this challenge' : `${n} completed your challenge`}</b>${ago(c.completed_at || c.created_at)}</div>${c.post_id ? `<button class="btn2" data-act="openPost" data-p="${c.post_id}">See</button>` : ''}</div>` : '';
  return `<div class="chal ${c.status}" data-chal="${c.id}"><div class="h">${avatar(o)}<button class="m" data-act="openUser" data-u="${o.id}"><b>${inc ? `${n} challenges you` : `Challenge sent to ${n}`}</b><span>${ago(c.created_at)}</span></button>${dueTag(c)}</div>
   <h3>${SV.target}${esc(c.place)}</h3>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}${c.country_code ? `<p class="ctx">${flag(c.country_code)} ${esc((COUNTRIES[c.country_code] || {}).n || '')}</p>` : ''}${acts}${c.group ? groupHTML(c) : proof}</div>`; }
/** Défi de groupe : qui l'a relevé, les photos et le vote pour la plus belle. */
function groupHTML(c) {
  const g = c.group, M = g.members || [], done = M.filter(m => m.status === 'done'), member = c.to_id === ME.id || c.from_id === ME.id;
  const who = m => m.who ? (m.who.id === ME.id ? 'You' : first(m.who.display_name)) : 'A member';
  return `<div class="grp"><p class="grp-h">${SV.users}Group challenge · ${done.length}/${M.length} completed${g.closed ? ' · voting over' : done.length > 1 ? ' · vote for the best photo' : ''}</p>
    <div class="grp-m">${M.map(m => `<span class="${m.status}" title="${who(m)}">${avatar(m.who || {})}<i>${m.status === 'done' ? '✓' : m.status === 'declined' ? '×' : ''}</i></span>`).join('')}</div>
    ${done.length ? `<div class="grp-ph">${done.map(m => `<div class="gp ${m.won ? 'won' : ''} ${m.mine ? 'mine' : ''}">
        ${m.photo ? `<button class="gp-img" data-act="openPost" data-p="${m.post_id || ''}" ${m.post_id ? '' : 'disabled'} aria-label="See the photo by ${who(m)}">${IMG(m.photo)}</button>` : `<span class="gp-img lock">${SV.lock}<em>Photo for their friends only</em></span>`}
        ${m.won ? '<span class="crown" aria-label="Winning photo">👑</span>' : ''}
        <div class="gp-f"><b>${who(m)}</b>${member && m.photo && m.who && m.who.id !== ME.id && !g.closed ? `<button class="vote ${m.mine ? 'on' : ''}" data-act="chalVote" data-c="${m.id}" aria-pressed="${m.mine}">♥ <span class="num">${m.votes}</span></button>` : `<span class="vcount">♥ <span class="num">${m.votes}</span></span>`}</div></div>`).join('')}</div>` : ''}</div>`;
}
ACT.chalVote = async d => { try { await rpc('challenge_vote', { p_challenge: d.c }); toast('Vote saved'); } catch (e) { toast(errMsg(e)); } renderDefis(); };
async function loadChals() { CHALS = await rpc('my_challenges'); return CHALS; }
const BADGES = [
  ['premier', '🎯', 'First challenge', 'Complete your first challenge', s => [s.done, 1]],
  ['eclair', '⚡', 'Lightning', 'Complete a challenge in under 24 h', s => [s.fast, 1]],
  ['serie', '🔥', 'On a roll', 'Complete 3 challenges in a row', s => [s.streak, 3]],
  ['explorateur', '🧭', 'Explorer', 'Complete challenges in 5 countries', s => [s.countries, 5]],
  ['globe', '🌍', 'Globetrotter', 'Complete 10 challenges', s => [s.done, 10]],
  ['jury', '👑', 'Crowd favourite', 'Have the winning photo of a group challenge', s => [s.wins, 1]],
  ['lanceur', '🚀', 'Starter', '5 of your challenges completed by your friends', s => [s.sent_done, 5]]
];
let BOARD = [], TRAVEL = [];
const myStats = () => BOARD.find(b => b.me) || { done: 0, fast: 0, streak: 0, countries: 0, wins: 0, sent_done: 0, points: 0 };
/* bocal de points : une bille par 2 points, un bocal plein tous les 100 points */
const JAR_CAP = 100, JAR_COLS = ['#E3A585', '#A9C2A3', '#F3C979', '#A9BFD6', '#F1C6CF', '#C9B4E0'];
function jarSVG(pts, animate) {
  const inJar = pts % JAR_CAP === 0 && pts ? JAR_CAP : pts % JAR_CAP, n = Math.round(inJar / 2), r = 6.2, L = [], CL = typeof coinCountries === 'function' ? coinCountries() : ['FR'];
  // billes rangées du fond vers le haut, rangs décalés, à l'intérieur du bocal (x 22 à 118)
  for (let i = 0, row = 0; i < n; row++) { const off = row % 2 ? r : 0, cols = row % 2 ? 7 : 8;
    for (let c = 0; c < cols && i < n; c++, i++) { const x = 26 + off + c * r * 2 + ((i * 37) % 5) * .4, y = 168 - row * r * 1.75 - ((i * 13) % 3) * .5;
      const co = typeof coinAt === 'function' ? coinAt(i, CL) : { s: '', o: JAR_COLS[i % 6], i: JAR_COLS[i % 6] }, rot = ((i * 47) % 50) - 25, ry = r * (.62 + ((i * 11) % 4) * .08);
      L.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot})" ${animate ? `style="animation-delay:${(i * 18) % 900}ms"` : ''}><ellipse rx="${r}" ry="${ry.toFixed(2)}" cy="1.1" fill="${coinShade(co.o, .62)}"/><ellipse rx="${r}" ry="${ry.toFixed(2)}" fill="${co.o}" stroke="${coinShade(co.o, .7)}" stroke-width=".6"/><ellipse rx="${(r * .62).toFixed(2)}" ry="${(ry * .62).toFixed(2)}" fill="${co.i}" stroke="${coinShade(co.i, .78)}" stroke-width=".4"/><text y="${(ry * .28).toFixed(2)}" text-anchor="middle" font-size="${co.s.length > 1 ? 3.4 : 5}" font-family="Georgia,serif" fill="${coinShade(co.i, .5)}">${co.s}</text></g>`); } }
  return `<svg class="jar ${animate ? 'drop' : ''}" viewBox="0 0 140 190" aria-hidden="true"><defs><linearGradient id="jg" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".25" stop-color="#fff" stop-opacity=".08"/><stop offset=".8" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient><clipPath id="jc"><path d="M24 46c-8 6-12 14-12 26v92c0 10 6 16 16 16h84c10 0 16-6 16-16V72c0-12-4-20-12-26z"/></clipPath></defs>
    <rect x="34" y="14" width="72" height="20" rx="5" fill="#C9A55A"/><rect x="34" y="20" width="72" height="3" fill="#B98F3C"/><rect x="34" y="27" width="72" height="3" fill="#B98F3C"/>
    <path d="M30 34h80v12H30z" fill="#E9E2D6" opacity=".9"/>
    <path d="M24 46c-8 6-12 14-12 26v92c0 10 6 16 16 16h84c10 0 16-6 16-16V72c0-12-4-20-12-26z" fill="rgba(240,248,250,.22)" stroke="rgba(150,175,185,.5)" stroke-width="2"/>
    <g clip-path="url(#jc)">${L.join('')}</g>
    <path d="M24 46c-8 6-12 14-12 26v92c0 10 6 16 16 16h84c10 0 16-6 16-16V72c0-12-4-20-12-26z" fill="url(#jg)"/><path d="M22 80v70" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".75"/><path d="M118 90v40" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55"/><path d="M26 49c-4 3-7 7-8 12" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>
    <rect x="40" y="56" width="60" height="34" rx="4" fill="#FBF7F0" stroke="#D9CEBC"/><text x="70" y="73" text-anchor="middle" font-family="Georgia,serif" font-size="15" fill="#3A3226">${pts}</text><text x="70" y="85" text-anchor="middle" font-family="Inter,sans-serif" font-size="7.5" letter-spacing="1" fill="#8A7A62">POINTS</text></svg>`;
}
let jarSeen = (() => { try { return +localStorage.getItem('escale:jar') || 0; } catch (e) { return 0; } })();
function scoreHTML() {
  const m = typeof withMissions === 'function' ? withMissions(myStats()) : myStats(), got = BADGES.filter(b => { const [v, n] = b[4](m); return v >= n; }), rank = BOARD.findIndex(b => b.me) + 1;
  const full = Math.floor(m.points / JAR_CAP) - (m.points && m.points % JAR_CAP === 0 ? 1 : 0), left = JAR_CAP - (m.points % JAR_CAP || (m.points ? JAR_CAP : 0)), grew = m.points > jarSeen;
  if (grew) { jarSeen = m.points; try { localStorage.setItem('escale:jar', String(m.points)); } catch (e) { } }
  return `<div class="score jarbox"><button class="jar-w" data-act="jar3d" aria-label="See your jar full size">${jarSVG(m.points, grew && !REDUCED)}${full > 0 ? `<div class="jars-full" aria-label="${full} full jar${full !== 1 ? 's' : ''}">${Array.from({ length: Math.min(full, 5) }, () => '<i></i>').join('')}${full > 5 ? `<b class="num">+${full - 5}</b>` : ''}</div>` : ''}<span class="jar-zoom">Tap to enlarge</span></button>
    <div class="jar-side"><p class="jar-t">${m.points ? (left === JAR_CAP ? 'Jar full, well done!' : `Still <b class="num">${left}</b> points to fill your jar`) : 'Complete your first challenge to drop your first coins in'}</p>
      <div class="jar-st"><div><b class="num">${m.streak}${m.streak ? ' 🔥' : ''}</b><span>streak</span></div><div><b class="num">${m.countries || 0}</b><span>countries</span></div><div><b class="num">${m.done}</b><span>completed</span></div></div>
      <div class="jar-bar"><i style="width:${m.points ? 100 - left : 0}%"></i></div></div>
    <button class="sc-badges" data-act="badges" aria-label="See all the badges">${BADGES.map(b => `<i class="${got.includes(b) ? 'on' : ''}" title="${b[2]}">${b[1]}</i>`).join('')}<span>${got.length}/${BADGES.length} badges</span></button></div>`;
}
function travelHTML() {
  const L = TRAVEL.filter(x => !x.challenged); if (!L.length) return '';
  return `<div class="sec"><h2>Your friends travelling</h2></div>${L.map(x => `<div class="trav">${avatar(x.user)}<div><b>${first(x.user.display_name)} is in ${esc(x.city)} ${flag(x.country_code)}</b><span>${x.open_end ? 'one way, no return date' : `until ${fd(x.end_date)}`} · a challenge while there?</span></div><button class="btn2 g" data-act="newChal" data-u="${x.user.id}" data-pays="${x.country_code}" data-place="${esc(x.city)}">${SV.target}Challenge</button></div>`).join('')}`;
}
function boardHTML() {
  if (BOARD.length < 2) return '';
  return `<div class="sec"><h2>Leaderboard among friends</h2></div><div class="board">${BOARD.slice(0, 10).map((b, i) => `<div class="br ${b.me ? 'me' : ''}"><span class="pos num">${i + 1}</span>${avatar(b)}<b>${b.me ? 'You' : first(b.display_name)}</b><span class="st">${b.streak ? `${b.streak} 🔥` : ''}</span><span class="pts num">${b.points} pts</span></div>`).join('')}</div>`;
}
ACT.badges = () => { const m = myStats();
  openPanel(`<h2>Badges and points</h2><p class="small" style="line-height:1.5">Every completed challenge drops marbles into your jar (one marble per 2 points), and a jar is full at 100 points. 10 points per challenge completed, 5 more if completed within 24 h, 15 for the winning photo of a group challenge, and 2 when a friend completes a challenge you sent them.</p>
    <div class="badgelist">${BADGES.map(b => { const [v, n] = b[4](m), ok = v >= n; return `<div class="bd ${ok ? 'on' : ''}"><i>${b[1]}</i><div><b>${b[2]}</b><span>${b[3]}</span>${ok ? '<em>Earned</em>' : `<span class="bar"><span style="width:${Math.min(100, v / n * 100)}%"></span></span><em class="num">${Math.min(v, n)} / ${n}</em>`}</div></div>`; }).join('')}</div>${typeof placeBadgesHTML === 'function' ? placeBadgesHTML() : ''}${CLOSE('Close')}`, null, { nofocus: true }); };
async function renderDefis() {
  try { await Promise.all([loadChals(), rpc('challenge_board').then(b => { BOARD = b || []; }).catch(() => { BOARD = []; }), rpc('friends_traveling').then(t => { TRAVEL = t || []; }).catch(() => { TRAVEL = []; })]); }
  catch (e) { $('feedbox').innerHTML = '<div class="emptyfeed">Challenges can’t be loaded right now.</div>'; return; }
  if (current !== 'fil' || fView !== 'defis') return;
  const inc = CHALS.filter(c => c.to_id === ME.id), open = inc.filter(c => c.status === 'open');
  const seen = new Set(), out = CHALS.filter(c => c.from_id === ME.id && (!c.group_id || (!seen.has(c.group_id) && seen.add(c.group_id))));
  $('feedbox').innerHTML = `${typeof notifCardHTML === 'function' ? notifCardHTML() : ''}${scoreHTML()}
   ${dailyHTML()}
   <button class="btn2 g newchal" data-act="newChal">${SV.target}Challenge one or more friends</button>
   ${ideasHTML()}
   ${travelHTML()}
   <div class="sec"><h2>To complete${open.length ? ` <i class="cnt">${open.length}</i>` : ''}</h2></div>${open.sort((a, b) => String(a.deadline || a.expires_at || '').localeCompare(String(b.deadline || b.expires_at || ''))).map(chalCard).join('') || `<div class="emptyfeed">No ongoing challenges. Your friends can send you some from your profile.</div>`}
   ${boardHTML()}
   <div class="sec"><h2>Sent${out.length ? ` <i class="cnt">${out.length}</i>` : ''}</h2></div>${out.map(c => c.group_id ? sentGroupCard(c) : chalCard(c)).join('') || `<div class="emptyfeed">Send a friend a challenge: a place, a photo, a deadline.</div>`}
   ${inc.filter(c => c.status !== 'open').length ? `<div class="sec"><h2>History</h2></div>${inc.filter(c => c.status !== 'open').map(chalCard).join('')}` : ''}`;
}
/* idées de défis prêtes à lancer, et un défi du jour */
const CH_IDEAS = [['A sunset', 'The most beautiful sunset of your trip'], ['A local dish', 'The dish you had never tasted before'], ['A colourful door', 'The prettiest door in town'],
  ['A market', 'The colours of a morning market'], ['A selfie with a monument', 'You in front of the most famous monument'], ['A street at night', 'A lit-up street, no flash'],
  ['A sign in the local language', 'The funniest sign you come across'], ['A coffee', 'Your coffee or tea with a view'], ['An animal', 'The first animal you see that day'],
  ['A reflection', 'A reflection in water or in a window'], ['The view from above', 'The highest viewpoint you climb to'], ['A souvenir', 'The thing you’re bringing home, before you pack it']];
let IDEA_OFF = Math.floor(Math.random() * CH_IDEAS.length);
function ideasHTML() { const L = [0, 1, 2, 3].map(i => CH_IDEAS[(IDEA_OFF + i * 3) % CH_IDEAS.length]);
  return `<div class="ch-ideas"><div class="ch-ih"><b>Challenge ideas</b><button data-act="chIdeasMore" aria-label="More ideas">${SV.refresh || '↻'}</button></div>
    <div class="ch-il">${L.map(([t, n]) => `<button data-act="newChal" data-place="${esc(t)}" data-note="${esc(n)}"><b>${esc(t)}</b><span>${esc(n)}</span></button>`).join('')}</div></div>`; }
ACT.chIdeasMore = () => { IDEA_OFF = (IDEA_OFF + 4) % CH_IDEAS.length; const el = document.querySelector('.ch-ideas'); if (el) el.outerHTML = ideasHTML(); };
function dailyHTML() { const d = new Date(), k = (d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % CH_IDEAS.length, [t, n] = CH_IDEAS[k];
  return `<div class="ch-day"><span class="ch-dl">Challenge of the day</span><b>${esc(t)}</b><span>${esc(n)}</span><button class="btn2" data-act="newChal" data-place="${esc(t)}" data-note="${esc(n)}">Send it to a friend</button></div>`; }
/** Défi de groupe envoyé : un seul cadre pour tout le groupe. */
function sentGroupCard(c) { const M = (c.group && c.group.members) || [], open = M.some(m => m.status === 'open');
  return `<div class="chal ${open ? 'open' : 'done'}"><div class="h"><span class="av grp-av">${SV.users}</span><div class="m"><b>Challenge sent to ${M.length} friends</b><span>${ago(c.created_at)}</span></div>${dueTag(c)}</div>
   <h3>${SV.target}${esc(c.place)}</h3>${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}${c.country_code ? `<p class="ctx">${flag(c.country_code)} ${esc((COUNTRIES[c.country_code] || {}).n || '')}</p>` : ''}${groupHTML(c)}</div>`; }
ACT.chalDo = d => ACT.compose({ chal: d.c });
ACT.chalDecline = d => inlineConfirm(d.c, 'Yes, decline', () => rpc('challenge_action', { p_id: d.c, p_action: 'decline' }), 'Challenge declined');
ACT.chalCancel = d => inlineConfirm(d.c, 'Yes, cancel the challenge', () => rpc('challenge_action', { p_id: d.c, p_action: 'cancel' }), 'Challenge cancelled');
ACT.chalExtend = async d => { try { await rpc('challenge_action', { p_id: d.c, p_action: 'extend' }); toast('Deadline extended by 3 days'); renderDefis(); } catch (e) { toast(errMsg(e)); } };
function inlineConfirm(id, label, fn, msg) { const card = document.querySelector(`.screen:not([hidden]) [data-chal="${id}"]`), a = card && card.querySelector('.acts'); if (!a) return;
  const box = document.createElement('div'); box.className = 'acts'; box.innerHTML = `<button class="btn2">Keep</button><button class="btn2 g">${esc(label)}</button>`; a.replaceWith(box);
  box.children[0].onclick = () => renderDefis(); box.children[1].onclick = async () => { try { await fn(); toast(msg); } catch (e) { toast(errMsg(e)); } renderDefis(); updateBadges(); }; }
ACT.newChal = fromPanel(async d => {
  const fr = (await rpc('my_friends')).filter(f => f.relation === 'friend');
  if (!fr.length) { toast("Add friends first to challenge them"); return; }
  const to = new Set([d.u && fr.some(f => f.id === d.u) ? d.u : fr[0].id]); let dl = 7;
  const head = () => to.size > 1 ? `Group challenge with ${to.size} friends` : 'Send a challenge';
  openPanel(`<h2 id="nc-h">${head()}</h2><p class="small">Choose one or more friends. In a group, everyone takes their photo then the group votes for the best one.</p>
   <div class="fld"><span>Who do you want to challenge?</span><div class="frchips" id="nc-to">${fr.map(f => `<button type="button" data-u="${f.id}" class="${to.has(f.id) ? 'on' : ''}" aria-pressed="${to.has(f.id)}">${avatar(f)}${first(f.display_name)}</button>`).join('')}</div></div>
   <label class="fld"><span>The place to photograph</span><input id="nc-place" maxlength="120" placeholder="E.g. the Galata Bridge in Istanbul" autocomplete="off" value="${esc(d.place || '')}"></label>
   <label class="fld"><span>Country (optional)</span><input id="nc-pays" maxlength="40" autocomplete="off" placeholder="Type a country" value="${esc(d.pays && COUNTRIES[d.pays] ? COUNTRIES[d.pays].n : '')}">${paysList()}</label>
   <label class="fld"><span>The instructions</span><textarea id="nc-note" maxlength="300" placeholder="E.g. at sunrise, with nobody in the frame">${esc(d.note || '')}</textarea></label>
   <div class="fld"><span>Deadline</span><div class="dlseg" id="nc-dl">${[[3, '3 days'], [7, '1 week'], [30, '1 month']].map(([v, l]) => `<button type="button" data-v="${v}" class="${v === dl ? 'on' : ''}">${l}</button>`).join('')}</div></div>
   <button class="btn full" id="nc-ok">Send the challenge<i>${SV.right}</i></button>${CLOSE()}`, p => {
    combo(p.querySelector('#nc-pays'), countryItems);
    p.querySelectorAll('#nc-to button').forEach(b => b.onclick = () => { const u = b.dataset.u;
      if (to.has(u)) { if (to.size > 1) to.delete(u); } else { if (to.size >= 8) { toast('8 friends maximum'); return; } to.add(u); }
      b.classList.toggle('on', to.has(u)); b.setAttribute('aria-pressed', to.has(u)); p.querySelector('#nc-h').textContent = head(); });
    p.querySelectorAll('#nc-dl button').forEach(b => b.onclick = () => { dl = +b.dataset.v; p.querySelectorAll('#nc-dl button').forEach(x => x.classList.toggle('on', x === b)); });
    p.querySelector('#nc-ok').onclick = async () => { const place = p.querySelector('#nc-place').value.trim(); if (!place) { toast('Enter the place to photograph'); return; }
      const pv = p.querySelector('#nc-pays').value.trim(), pays = pv ? paysCode(pv) : null; if (pv && !pays) { toast('Country not recognised, pick it from the suggestions'); return; }
      const ids = [...to], gid = ids.length > 1 ? (crypto.randomUUID ? crypto.randomUUID() : null) : null; if (ids.length > 1 && !gid) { toast('Group challenges aren’t possible on this device'); return; }
      const base = { place: place.slice(0, 120), country_code: pays, note: p.querySelector('#nc-note').value.trim().slice(0, 300), due_at: new Date(Date.now() + dl * 864e5).toISOString() };
      const { error } = await sb.from('challenges').insert(ids.map(u => ({ ...base, to_id: u, ...(gid ? { group_id: gid } : {}) })));
      if (error) { toast(error.code === 'P0429' ? error.message : 'Couldn’t send the challenge: ' + errMsg(error)); return; }
      closePanel(); fView = 'defis'; if (current === 'fil') renderFil(); else go('fil'); toast(ids.length > 1 ? `Group challenge sent to ${ids.length} friends` : `Challenge sent to ${fr.find(f => f.id === ids[0]).display_name.split(' ')[0]}`); };
  });
});

/* ---------- notifications ---------- */
const NK = { story_reaction: 'reacted to your story', friend_request: 'wants to be your friend', friend_accept: 'accepted your request', reaction: 'reacted to your post', comment: 'commented on your post', challenge: "sent you a challenge", challenge_done: 'completed your challenge', carnet_invite: 'invites you to fill in their travel journal with them', reco_ask: 'is asking for your favourite places for their next trip', reco_new: 'shared a place for your next trip', reco_thanks: 'says thanks for your place', get referral() { return typeof PRO !== 'undefined' && PRO.lock ? 'joined Eskalys thanks to you: a free month of PRO for you both' : 'joined Eskalys thanks to you'; } };
let lastBadge = 0;
async function updateBadges(force) {
  if (!ME || (!force && Date.now() - lastBadge < 20000)) return; lastBadge = Date.now();
  try { const [n, c] = await Promise.all([sb.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null), sb.from('challenges').select('id', { count: 'exact', head: true }).eq('to_id', ME.id).eq('status', 'open').gt('due_at', new Date().toISOString())]);
    const nb = $('notifBadge'); if (nb) { nb.hidden = !n.count; nb.textContent = n.count > 9 ? '9+' : n.count; }
    if (n.count && typeof loadNotifs === 'function' && Date.now() - nCacheAt > 120000) loadNotifs(true).catch(() => {});
    const cb = $('chalBadge'); if (cb) { cb.hidden = !c.count; cb.textContent = c.count; }
    document.querySelector('nav [data-go=fil]')?.classList.toggle('dot', !!(n.count || c.count));
  } catch (e) { }
}
/* v2.21.1 : notifications rangées par catégorie, ouverture immédiate.
   La fenêtre s'ouvre tout de suite (avec la dernière liste connue, ou des lignes d'attente), puis se met à jour.
   Les notifications identiques (même personne, même type, même publication) sont regroupées. */
// v2.21.1 : deux onglets seulement. « Demandes » : ce qui attend une réponse ; « Général » : tout le reste.
const NCAT = [['gen', 'General'], ['dem', 'Requests', ['friend_request', 'carnet_invite', 'reco_ask']]];
const nCatOf = k => NCAT[1][2].includes(k) ? 'dem' : 'gen';
let nCache = null, nCacheAt = 0, nLoading = null, nCat = 'gen';
function loadNotifs(force) {
  if (!force && nCache && Date.now() - nCacheAt < 30000) return Promise.resolve(nCache);
  if (nLoading) return nLoading;
  nLoading = rpc('my_notifications', { p_limit: 60 }).then(l => { nCache = l || []; nCacheAt = Date.now(); return nCache; }).finally(() => { nLoading = null; });
  return nLoading;
}
function groupNotifs(list) {
  const out = [], seen = new Map();
  for (const n of list) {
    const key = n.kind + '|' + (n.actor ? n.actor.id : '') + '|' + (n.post_id || '');
    const g = seen.get(key);
    if (g) { g.nb++; if (!n.read) g.read = false; continue; }
    const x = Object.assign({}, n, { nb: 1 }); seen.set(key, x); out.push(x);
  }
  return out;
}
function notifsHTML(list) {
  const items = groupNotifs(list);
  const unread = c => items.filter(n => !n.read && nCatOf(n.kind) === c).length;
  const chips = items.length ? `<div class="ncats" role="tablist">${NCAT.map(c => { const u = unread(c[0]);
    return `<button type="button" role="tab" class="ncat ${nCat === c[0] ? 'on' : ''}" data-act="nCat" data-ncat="${c[0]}" aria-selected="${nCat === c[0]}">${c[1]}${u ? `<i>${u}</i>` : ''}</button>`; }).join('')}</div>` : '';
  const shown = items.filter(n => nCatOf(n.kind) === nCat);
  const day = 864e5, now = Date.now();
  const when = iso => { const t = now - new Date(iso); return t < day ? 'Today' : t < 7 * day ? 'This week' : 'Earlier'; };
  let last = '', rows = '';
  for (const n of shown) {
    const h = when(n.created_at); if (h !== last) { rows += `<h3 class="nday">${h}</h3>`; last = h; }
    rows += `<button class="frow nrow ${n.read ? '' : 'unread'}" data-act="openNotif" data-k="${n.kind}" data-u="${n.actor ? n.actor.id : ''}" data-p="${n.post_id || ''}">${avatar(n.actor || {})}<span class="m"><b>${esc(n.actor ? n.actor.display_name : 'A member')}</b><span>${NK[n.kind] || 'has news for you'}${n.nb > 1 ? ` <em class="nnb">×${n.nb}</em>` : ''}, ${ago(n.created_at)}</span></span></button>`;
  }
  return chips + `<div class="flist">${rows || `<p class="small">${nCat === 'dem' ? 'No pending requests.' : 'Nothing new right now.'}</p>`}</div>`;
}
ACT.nCat = d => { nCat = d.ncat || 'gen'; const b = document.querySelector('#panel #nbox'); if (b && nCache) b.innerHTML = notifsHTML(nCache); };
ACT.notifs = async () => {
  const skel = '<div class="flist">' + '<div class="frow nskel"><span></span><i></i></div>'.repeat(5) + '</div>';
  openPanel(`<h2>Notifications</h2><div id="nbox">${nCache ? notifsHTML(nCache) : skel}</div>${CLOSE('Close')}`, null, { nofocus: true });
  let list; try { list = await loadNotifs(true); } catch (e) { list = nCache || []; }
  const box = document.querySelector('#panel.open #nbox') || document.querySelector('#panel #nbox'); if (box) box.innerHTML = notifsHTML(list);
  if (list.some(n => !n.read)) {
    // marquées comme lues sans faire attendre l'affichage
    sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).then(() => { list.forEach(n => { n.read = true; }); lastBadge = 0; updateBadges(true); });
  }
};
ACT.openNotif = d => { closePanel(); setTimeout(() => { if (d.p) ACT.openPost({ p: d.p }); else if (d.k === 'challenge' || d.k === 'challenge_done') ACT.openChals(); else if (d.k === 'carnet_invite') go('journal'); else if (d.k === 'reco_ask' && d.u) openRecoAsk(d.u); else if ((d.k === 'reco_new' || d.k === 'reco_thanks') && d.u) openRecoFrom(d.u, d.k); else if (d.u) ACT.openUser({ u: d.u }); }, 380); };
setInterval(() => { if (document.visibilityState === 'visible') updateBadges(true); }, 60000);
// v2.21.1 : en revenant dans l'appli, les pastilles se mettent à jour tout de suite (les notifications du téléphone, elles, arrivent toujours)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { updateBadges(true); if (typeof msgBadge === 'function') msgBadge(true); } });

SCREENS.fil = () => renderFil(); SCREENS.profil = () => renderProfil(); SCREENS.ami = () => renderAmi();
const _refreshUi = refresh;
refresh = function () { if (['fil', 'profil', 'ami'].includes(current)) refreshSocial(); else _refreshUi(); };
