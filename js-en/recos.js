/* Recommandations : les bonnes adresses de vraies personnes (amis ou public), par pays et ville. */
const RC_SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const RC_IC = { save: RC_SVG('<path d="M6 4h12v17l-6-4-6 4z"/>'), ask: RC_SVG('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8"/>') };
const RC_CAT = { resto: [() => ico('repas'), 'Restaurant'], activite: [() => ico('activites'), 'Activity'], endroit: [() => SV.pin, 'Nice spot'], hotel: [() => ico('logement'), 'Accommodation'], autre: [() => SV.star || SV.spark, 'Other'] };
let RC_CATF = '';
async function renderRecos() {
  const box = $('feedbox'); if (!box) return;
  if (box.querySelector('.rc-list')) box.classList.add('rc-busy'); else box.innerHTML = '<div class="skel" role="status" aria-label="Loading"></div>';
  const keepY = window.scrollY;
  try {
    let q = sb.from('recommendations').select('*').order('created_at', { ascending: false }).limit(60);
    const t = fQ.trim(), codes = t.length >= 2 ? countryCodes(t) : null;
    if (t.length >= 2) q = codes && codes.length ? q.or(`country_code.in.(${codes.join(',')}),city.ilike.%${t.replace(/[%,()]/g, '')}%`) : q.ilike('city', `%${t.replace(/[%,()]/g, '')}%`);
    let SAVED = new Set((((await sb.from('reco_saves').select('reco_id')).data) || []).map(x => x.reco_id));
    if (RC_CATF === 'saved') q = q.in('id', SAVED.size ? [...SAVED] : ['00000000-0000-0000-0000-000000000000']);
    else if (RC_CATF) q = q.eq('category', RC_CATF);
    const { data, error } = await q; if (error) throw error;
    const ids = [...new Set(data.map(r => r.owner_id))];
    const ppl = ids.length ? (await sb.from('profiles').select('id,display_name,handle,avatar_path').in('id', ids)).data || [] : [];
    const P = Object.fromEntries(ppl.map(p => [p.id, p])); RECOS = Object.fromEntries(data.map(r => [r.id, { ...r, by: ((P[r.owner_id] || {}).display_name || '').split(' ')[0] }]));
    const TH = data.length ? (await sb.from('reco_thanks').select('reco_id,user_id').in('reco_id', data.map(r => r.id))).data || [] : [];
    const thN = id => TH.filter(x => x.reco_id === id).length, thMe = id => TH.some(x => x.reco_id === id && x.user_id === ME.id);
    if (current !== 'fil' || fView !== 'recos') return;
    box.classList.remove('rc-busy');
    box.innerHTML = `<div class="rc-top"><button class="btn2 g" data-act="recoNew">${SV.plus}Share a place</button><button class="btn2" data-act="recoAsk">${RC_IC.ask}Ask for tips</button></div>
      <div class="rc-cats">${[['', 'All'], ['saved', RC_IC.save + 'Saved'], ...Object.entries(RC_CAT).map(([k, [e, n]]) => [k, e() + n])].map(([k, n]) => `<button class="${RC_CATF === k ? 'on' : ''}" data-act="recoCat" data-k="${k}" aria-pressed="${RC_CATF === k}">${n}</button>`).join('')}</div>
      <div class="rc-list" aria-live="polite">${data.map(r => { const u = P[r.owner_id] || {}, c = RC_CAT[r.category] || RC_CAT.autre, mine = r.owner_id === ME.id;
        return `<article class="rc"><div class="rc-h"><span class="rc-ic">${c[0]()}</span><div><b>${esc(r.name)}</b><span>${c[1]} · ${esc(r.city ? r.city + ', ' : '')}${esc((COUNTRIES[r.country_code] || {}).n || r.country_code)}</span></div></div>
          ${r.note ? `<p>${esc(r.note)}</p>` : ''}${r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener nofollow">See the place</a>` : ''}
          <div class="rc-f">${avatar(u, 'sm')}<span>${mine ? 'Your recommendation' : 'Recommended by ' + esc((u.display_name || 'a traveller').split(' ')[0])}</span>
          ${tripsFor(r.country_code).length ? `<button class="rc-trip ${inTrip(r) ? 'on' : ''}" data-act="recoTrip" data-id="${r.id}">${inTrip(r) ? SV.check + 'In your trip' : SV.plus + 'Add to my trip'}</button>` : ''}${!mine ? `<span class="rc-act"><button class="${SAVED.has(r.id) ? 'on' : ''}" data-act="recoSave" data-id="${r.id}">${RC_IC.save}${SAVED.has(r.id) ? 'Saved' : 'Save'}</button><button class="${thMe(r.id) ? 'on' : ''}" data-act="recoThanks" data-id="${r.id}">${thMe(r.id) ? SV.heartF : SV.heart}Thanks${thN(r.id) ? ' · ' + thN(r.id) : ''}</button></span>` : thN(r.id) ? `<span class="rc-th">${SV.heartF}${thN(r.id)} thanks</span>` : ''}
          <button class="rc-send" data-act="msgSendReco" data-id="${r.id}" aria-label="Send to a friend">${SV.send}</button>${mine ? `<i>${VIS[r.visibility].n}</i><button data-act="recoDel" data-id="${r.id}" aria-label="Delete">${SV.trash || '✕'}</button>` : ''}</div></article>`; }).join('')
        || `<div class="emptyfeed">${t.length >= 2 ? `No places yet for “ ${esc(t)} ”. Ask your friends who have been there!` : 'No places yet. Share your favourites: a restaurant, a walk, a café…'}</div>`}</div>`;
  } catch (e) { box.innerHTML = `<div class="emptyfeed">${isNetwork(e) ? 'No connection.' : 'Recommendations can’t be loaded right now.'}</div>`; }
}
ACT.recoCat = d => { if (RC_CATF === d.k) return; RC_CATF = d.k; document.querySelectorAll('.rc-cats button').forEach(b => { const on = b.dataset.k === d.k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); renderRecos(); };
ACT.recoNew = () => {
  const opts = Object.entries(COUNTRIES).sort((a, b) => a[1].n.localeCompare(b[1].n, 'en')).map(([k, c]) => `<option value="${k}">${esc(c.n)}</option>`).join('');
  openPanel(`<h2>Share a place</h2><form id="rcF" class="rc-form">
    <label class="fld"><span>Name of the place</span><input name="name" required maxlength="80" placeholder="E.g. Café de la Paix"></label>
    <label class="fld"><span>Category</span><select name="category">${Object.entries(RC_CAT).map(([k, [e, n]]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <label class="fld"><span>Country</span><input name="country_code" id="rcPays" autocomplete="off" maxlength="40" placeholder="Type a country, e.g. Portugal" required></label>
    <label class="fld"><span>City or neighbourhood <i class="opt">optional</i></span><input name="city" maxlength="80" placeholder="E.g. Lisbon, Alfama"></label>
    <label class="fld"><span>Your feedback</span><textarea name="note" maxlength="500" rows="3" placeholder="What you loved, what to order, when to go…"></textarea></label>
    <label class="fld"><span>Link <i class="opt">optional</i></span><input name="link" type="url" maxlength="300" placeholder="https://"></label>
    <label class="fld"><span>Who can see it?</span><select name="visibility">${Object.entries(VIS).map(([k, v]) => `<option value="${k}"${k === 'friends' ? ' selected' : ''}>${v.n} : ${v.d}</option>`).join('')}</select></label>
    <button class="btn wide" type="submit">Share</button></form>`);
  if (typeof combo === 'function' && typeof countryItems !== 'undefined') combo($('rcPays'), countryItems);
  $('rcF').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    const cc = paysCode(f.country_code); if (!cc) { toast('Choose a country from the list'); return; } f.country_code = cc;
    Object.keys(f).forEach(k => { f[k] = String(f[k]).trim(); if (!f[k]) delete f[k]; });
    if (f.link && !/^https:\/\//.test(f.link)) { toast('The link must start with https://'); return; }
    const { error } = await sb.from('recommendations').insert(f);
    if (error) { toast('The place couldn’t be shared' + (error.message ? ` (${error.message.slice(0, 80)})` : '')); return; }
    closePanel(); toast(`Place shared, visibility: ${VIS[f.visibility].n}`); renderRecos(); };
};
ACT.recoDel = async d => { if (!confirm('Delete this recommendation?')) return; const { error } = await sb.from('recommendations').delete().eq('id', d.id); if (error) toast('Couldn’t delete it'); else renderRecos(); };

const rcCountries = sel => Object.entries(COUNTRIES).sort((a, b) => a[1].n.localeCompare(b[1].n, 'en')).map(([k, c]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(c.n)}</option>`).join('');
ACT.recoAsk = () => {
  const t = fQ.trim(), cc = t.length >= 2 ? countryCodes(t) : null, pre = cc && cc.length === 1 ? cc[0] : '';
  openPanel(`<h2>Ask for tips</h2><p class="small">Your friends who have already been to this country will get your request and can share their favourite places with you.</p>
    <form id="raF" class="rc-form"><label class="fld"><span>Country</span><input name="c" id="raPays" autocomplete="off" maxlength="40" placeholder="Type a country, e.g. Portugal" value="${pre ? esc(COUNTRIES[pre].n) : ''}" required></label>
    <label class="fld"><span>City or neighbourhood <i class="opt">optional</i></span><input name="v" maxlength="80" value="${pre ? '' : esc(t)}" placeholder="E.g. Lisbon"></label>
    <button class="btn wide" type="submit">Send the request</button></form>`);
  if (typeof combo === 'function' && typeof countryItems !== 'undefined') combo($('raPays'), countryItems);
  $('raF').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); f.c = paysCode(f.c); if (!f.c) { toast('Choose a country from the list'); return; }
    try { const n = await rpc('reco_ask', { p_country: f.c, p_city: f.v || null }); closePanel();
      toast(n ? `Request sent to ${n} friend${n !== 1 ? 's' : ''} who have been${n !== 1 ? 's' : ''} there` : 'None of your friends has a trip to this country yet');
    } catch (err) { toast(String(err.message || 'The request couldn’t be sent').slice(0, 120)); } };
};
/* notification reçue : on ouvre les adresses de ce pays et on propose d'en partager une */
async function openRecoAsk(u) {
  const { data } = await sb.from('reco_asks').select('country_code,city').eq('from_id', u).eq('to_id', ME.id).order('created_at', { ascending: false }).limit(1);
  const a = data && data[0]; fView = 'recos'; fQ = a ? (COUNTRIES[a.country_code] || {}).n || '' : '';
  if (current === 'fil') await renderFil(); else go('fil');
  if (a) setTimeout(() => { ACT.recoNew(); const f = $('rcF'); if (f) { f.country_code.value = (COUNTRIES[a.country_code] || {}).n || ''; if (a.city) f.city.value = a.city; } }, 600);
}

ACT.recoSave = async d => { const b = document.querySelector(`[data-act="recoSave"][data-id="${d.id}"]`), on = b && b.classList.contains('on');
  const { error } = on ? await sb.from('reco_saves').delete().eq('reco_id', d.id).eq('user_id', ME.id) : await sb.from('reco_saves').insert({ reco_id: d.id });
  if (error) return toast('Not possible right now'); toast(on ? 'Removed from your saved places' : 'Saved, find it in “Saved”'); renderRecos(); };
ACT.recoThanks = async d => { const b = document.querySelector(`[data-act="recoThanks"][data-id="${d.id}"]`), on = b && b.classList.contains('on');
  const { error } = on ? await sb.from('reco_thanks').delete().eq('reco_id', d.id).eq('user_id', ME.id) : await sb.from('reco_thanks').insert({ reco_id: d.id });
  if (error) return toast('Not possible right now'); if (!on) toast('Thanks sent'); renderRecos(); };
/* notifications : nouvelle adresse d'un ami pour un voyage à venir, ou merci reçu */
async function openRecoFrom(u, kind) {
  let name = '';
  if (kind === 'reco_new') { const { data } = await sb.from('recommendations').select('country_code').eq('owner_id', u).order('created_at', { ascending: false }).limit(1); name = data && data[0] ? (COUNTRIES[data[0].country_code] || {}).n || '' : ''; }
  fView = 'recos'; fQ = name; RC_CATF = ''; if (current === 'fil') renderFil(); else go('fil');
}

/* ---------- mettre une adresse dans un voyage prévu ---------- */
let RECOS = {};
/** Voyages à venir ou en cours dans ce pays. */
function tripsFor(cc) { return (S.trips || []).filter(t => t.pays === cc && (info(t).futur || info(t).enCours)).sort((a, b) => String(a.du).localeCompare(String(b.du))); }
const inTrip = r => tripsFor(r.country_code).some(t => todoOf(t).some(x => x.rid === r.id));
function putInTrip(t, r) { const L = todoOf(t); if (L.some(x => x.rid === r.id)) return false;
  L.push({ id: uid(), k: 'reco', rid: r.id, l: r.name, d: [(RC_CAT[r.category] || RC_CAT.autre)[1], r.city, r.by ? 'recommended by ' + r.by : ''].filter(Boolean).join(' · '), link: r.link || '', r: false, ok: false });
  save(); return true; }
ACT.recoTrip = d => { const r = RECOS[d.id]; if (!r) return; const L = tripsFor(r.country_code);
  const done = t => { const b = document.querySelector(`[data-act="recoTrip"][data-id="${r.id}"]`); if (b) { b.classList.add('on'); b.innerHTML = SV.check + 'In your trip'; } toast(`Added to your trip: ${place(t)}`); };
  if (L.length === 1) { if (putInTrip(L[0], r)) done(L[0]); else toast('Already in your trip'); return; }
  openPanel(`<h2>Which trip?</h2><p class="small">${esc(r.name)} will be added to your trip prep, with the must-sees.</p>
    <div class="menulist">${L.map(t => `<button data-t="${t.id}">${flag(t.pays)}<span>${esc(place(t))}<span class="small"> ${esc(tripDates(t))}</span></span></button>`).join('')}</div>${CLOSE('Cancel')}`, p => {
    p.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const t = trip(b.dataset.t); closePanel(); if (t && putInTrip(t, r)) done(t); else toast('Already in this trip'); }); });
};
