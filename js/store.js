/* Eskalys : connexion à Supabase, données de l'utilisateur, synchronisation et photos.
 *
 * Fonctionnement :
 *  - S contient les voyages, dépenses, pages et envies de la personne connectée.
 *  - Toute modification de l'interface appelle save() : la différence avec le dernier
 *    état confirmé par le serveur (SNAP) est envoyée à Supabase (ajouts, modifications,
 *    suppressions). Hors connexion, les modifications attendent et repartent ensuite.
 *  - Une copie locale (cet appareil uniquement) permet d'ouvrir l'appli sans réseau.
 *    Elle est effacée à la déconnexion et à la suppression du compte.
 *  - Les photos sont stockées dans un espace privé : l'appli obtient des liens
 *    temporaires (1 h) uniquement pour les photos qu'on a le droit de voir.
 */
'use strict';
const CFG = window.ESCALE_CONFIG || {};
const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'escale-auth' },
});

let ME = null;            // utilisateur connecté (auth)
let PROFILE = null;       // profil public
let SETTINGS = null;      // réglages privés
let S = { user: '', trips: [], envies: [] };
let SNAP = null;          // dernier état confirmé par le serveur
const VIS_TO_DB = { public: 'public', amis: 'friends', prive: 'private' };
const VIS_FROM_DB = { public: 'public', friends: 'amis', private: 'prive' };

/* ---------- correspondance appli <-> base ---------- */
// colonnes one_way / open_end présentes dans la base (script SQL v2.10.13 lancé)
let DB_OW = false, NO_OW = false, DB_PX = false, NO_PX = false; // DB_PX : colonne countries (v2.17, plusieurs pays par voyage)
const ROW = {
  trips: t => ({ id: t.id, country_code: t.pays, city: t.ville || null, start_date: t.du, end_date: t.open ? openAu(t) : t.au, budget: Number(t.budget) || 0,
    ...(!NO_OW && (t.ow || t.open || DB_OW) ? { one_way: !!(t.ow || t.open), open_end: !!t.open } : {}),
    ...(!NO_PX && ((t.pays2 && t.pays2.length) || DB_PX) ? { countries: (t.pays2 || []).filter(k => k !== t.pays).slice(0, 10) } : {}),
    category_budgets: t.budgets || null, places: t.lieux || [], is_favorite: !!t.fav, album_visibility: VIS_TO_DB[t.vis || 'prive'], cover_path: t.cover || null,
    members: t.membres || [], settlements: t.reglements || [], book_color: t.bk || null, checklist: t.todo || [], tickets: t.tickets || [], ...(Array.isArray(t.itin) ? { itinerary: t.itin } : {}) }),
  expenses: ([t, d]) => ({ id: d.id, trip_id: t.id, day: d.j, label: d.l, category: d.c,
    amount_local: d.v == null ? null : Number(d.v), currency: d.v == null ? null : (d.cur || C(t).code || null), amount_eur: Math.round(Number(d.eur) * 100) / 100,
    paid_by: d.by || 'me', split: d.split || null, sub: d.s || null, end_day: d.j2 || null, merchant: d.m || null }),
  journal_entries: ([t, e]) => ({ id: e.id, trip_id: t.id, day: e.j, title: e.t, note: e.n || '', photo_paths: e.photos, description: e.d || '', stickers: e.st || [], layout: e.lay || {} }),
  wishes: w => ({ id: w.id, country_code: w.pays, note: w.note || '' }),
};
const LIST = {
  trips: () => S.trips,
  expenses: () => S.trips.flatMap(t => t.depenses.map(d => [t, d])),
  journal_entries: () => S.trips.flatMap(t => t.entrees.map(e => [t, e])),
  wishes: () => S.envies,
};
// colonnes modifiables (les autres sont figées par la base)
const UPDATABLE = {
  trips: ['country_code', 'countries', 'city', 'start_date', 'end_date', 'one_way', 'open_end', 'budget', 'category_budgets', 'places', 'is_favorite', 'album_visibility', 'cover_path', 'members', 'settlements', 'book_color', 'checklist', 'tickets', 'itinerary'],
  expenses: ['day', 'label', 'category', 'amount_local', 'currency', 'amount_eur', 'paid_by', 'split', 'sub', 'end_day', 'merchant'],
  journal_entries: ['day', 'title', 'note', 'photo_paths', 'description', 'stickers', 'layout'],
  wishes: ['note'],
};
const ORDER_INS = ['trips', 'expenses', 'journal_entries', 'wishes'];
const ORDER_DEL = ['expenses', 'journal_entries', 'wishes', 'trips'];

function fromDb(trips, exps, entries, wishes) {
  if (trips.some(r => 'one_way' in r)) DB_OW = true;
  if (trips.some(r => 'countries' in r)) DB_PX = true;
  const T = trips.map(r => ({ id: r.id, pays: r.country_code, ville: r.city || '', membres: r.members || [], reglements: r.settlements || [], bk: r.book_color || null, du: r.start_date, au: r.end_date, ow: !!(r.one_way || r.open_end), open: !!r.open_end, budget: Number(r.budget), pays2: Array.isArray(r.countries) ? r.countries.filter(k => k && k !== r.country_code) : [],
    budgets: r.category_budgets || null, lieux: r.places || [], todo: r.checklist || [], tickets: r.tickets || [], fav: r.is_favorite, vis: VIS_FROM_DB[r.album_visibility] || 'prive',
    cover: r.cover_path, entrees: [], depenses: [], ...(Array.isArray(r.itinerary) ? { itin: r.itinerary } : {}) }));
  const byId = Object.fromEntries(T.map(t => [t.id, t]));
  exps.forEach(r => { const t = byId[r.trip_id]; if (t) t.depenses.push({ id: r.id, j: r.day, l: r.label, c: r.category, v: r.amount_local == null ? null : Number(r.amount_local), cur: r.amount_local == null || r.currency === C(t).code ? null : r.currency, eur: Number(r.amount_eur), by: r.paid_by || 'me', split: r.split || null, s: r.sub || null, j2: r.end_day || null, m: r.merchant || null, at: r.created_at }); });
  entries.forEach(r => { const t = byId[r.trip_id]; if (t) t.entrees.push({ id: r.id, j: r.day, t: r.title, n: r.note, d: r.description || '', st: r.stickers || [], lay: r.layout || {}, photos: r.photo_paths || [] }); });
  T.forEach(t => { t.entrees.sort((a, b) => a.j - b.j); t.depenses.sort((a, b) => (a.at || '').localeCompare(b.at || '')); });
  return { trips: T, envies: wishes.map(r => ({ id: r.id, pays: r.country_code, note: r.note })) };
}
function snapshotOf(state) {
  const old = S; S = state;
  const snap = Object.fromEntries(ORDER_INS.map(n => [n, Object.fromEntries(LIST[n]().map(x => { const r = ROW[n](x); return [r.id, JSON.stringify(r)]; }))]));
  S = old; return snap;
}

/* ---------- cache local (cet appareil) ---------- */
const cacheKey = () => ME ? 'escale:cache:' + ME.id : null;
function writeCache() { try { if (ME && SNAP) localStorage.setItem(cacheKey(), JSON.stringify({ S, SNAP, PROFILE, SETTINGS, at: Date.now() })); } catch (e) { /* quota : sans gravité */ } }
function readCache() { try { const r = localStorage.getItem(cacheKey()); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function wipeLocal() { try { Object.keys(localStorage).filter(k => k.startsWith('escale:') || k === 'escale-auth' || k.startsWith('escale-auth') || k.startsWith('sb-')).forEach(k => localStorage.removeItem(k)); sessionStorage.clear(); } catch (e) { } }

/* ---------- chargement ---------- */
async function loadProfile() {
  const [p, s] = await Promise.all([
    sb.from('profiles').select('*').eq('id', ME.id).single(),
    sb.from('account_settings').select('*').eq('user_id', ME.id).single(),
  ]);
  if (p.error) throw p.error; if (s.error) throw s.error;
  PROFILE = p.data; SETTINGS = s.data; S.user = (PROFILE.display_name || '').split(' ')[0];
}
async function loadData() {
  const q = (t, o) => sb.from(t).select('*').order(o || 'created_at').limit(5000);
  const [t, e, j, w] = await Promise.all([q('trips', 'start_date'), q('expenses'), q('journal_entries'), q('wishes')]);
  for (const r of [t, e, j, w]) if (r.error) throw r.error;
  const fresh = fromDb(t.data, e.data, j.data, w.data);
  S = { user: S.user, ...fresh }; SNAP = snapshotOf(S); writeCache();
}
/** Identifiants des éléments modifiés sur l'appareil et pas encore confirmés par le serveur. */
function pendingIds() { const out = new Set(); if (!SNAP) return out; const cur = snapshotOf(S);
  ORDER_INS.forEach(n => { Object.entries(cur[n]).forEach(([id, j]) => { if (SNAP[n][id] !== j) out.add(id); }); Object.keys(SNAP[n]).forEach(id => { if (!(id in cur[n])) out.add(id); }); }); return out; }
const hasPending = () => { if (!SNAP) return false; const cur = snapshotOf(S); return ORDER_INS.some(n => JSON.stringify(cur[n]) !== JSON.stringify(SNAP[n])); };

/* ---------- synchronisation ---------- */
let syncTimer = null, syncing = false, again = false, backoff = 0;
function save() { writeCache(); updatePending(); clearTimeout(syncTimer); syncTimer = setTimeout(sync, 350); }
/* indicateur hors connexion : nombre de modifications en attente d'envoi */
let PENDING = new Set(), wasOffline = false;
function updatePending() {
  PENDING = pendingIds(); const n = PENDING.size, bar = document.querySelector('.offline-bar'); if (!bar) return;
  bar.textContent = n ? `Hors connexion : ${n} modification${n > 1 ? 's' : ''} enregistrée${n > 1 ? 's' : ''} sur ton téléphone, envoyée${n > 1 ? 's' : ''} au retour du réseau.` : 'Hors connexion : tu peux continuer à noter tes dépenses, elles seront envoyées au retour du réseau.';
}
async function sync() {
  if (!ME || !SNAP) return;
  if (syncing) { again = true; return; }
  syncing = true; again = false;
  try {
    const cur = snapshotOf(S);
    for (const n of ORDER_INS) {
      const ins = Object.entries(cur[n]).filter(([id]) => !(id in SNAP[n])).map(([, j]) => JSON.parse(j));
      if (ins.length) { const r = await sb.from(n).insert(ins); if (r.error) throw r.error; ins.forEach(x => SNAP[n][x.id] = JSON.stringify(x)); }
      for (const [id, j] of Object.entries(cur[n])) {
        if (!(id in SNAP[n]) || SNAP[n][id] === j) continue;
        const row = JSON.parse(j), patch = Object.fromEntries(UPDATABLE[n].filter(k => k in row).map(k => [k, row[k]]));
        const r = await sb.from(n).update(patch).eq('id', id); if (r.error) throw r.error; SNAP[n][id] = j;
      }
    }
    for (const n of ORDER_DEL) {
      const del = Object.keys(SNAP[n]).filter(id => !(id in cur[n]));
      if (del.length) { const r = await sb.from(n).delete().in('id', del); if (r.error) throw r.error; del.forEach(id => delete SNAP[n][id]); }
    }
    backoff = 0; setOnline(true); writeCache(); flushMediaDeletes();
    const had = PENDING.size; updatePending(); if (had && wasOffline) { wasOffline = false; toast('Connexion retrouvée : tout est synchronisé'); if (typeof refresh === 'function') refresh(); }
  } catch (e) {
    if (isNetwork(e)) { console.warn('sync hors connexion', e); setOnline(false); backoff = Math.min(60000, (backoff || 2500) * 2); setTimeout(sync, backoff); }
    else if (!NO_PX && /countries/.test(e.message || '')) { NO_PX = true; again = true; } // script SQL v2.17 pas encore lancé : les pays en plus restent sur cet appareil
    else if (!NO_OW && /one_way|open_end/.test(e.message || '')) { NO_OW = true; again = true; } // script SQL pas encore lancé : on envoie sans ces colonnes
    else {
      console.warn('sync', e);
      toast(e.code === 'P0429' ? e.message : `Une modification n'a pas pu être enregistrée${e.message ? ` (${String(e.message).slice(0, 80)})` : ''}, on recharge tes carnets.`);
      try { await loadData(); refresh(); } catch (_) { }
    }
  } finally { syncing = false; if (again) sync(); }
}
const isNetwork = e => !e || e.name === 'TypeError' || /fetch|network|Failed to fetch|Load failed/i.test(e.message || '') || e.status === 0;
// v2.19.7 : le bandeau « hors connexion » s'affiche 3 secondes quand la connexion se perd, puis se range (l'état reste dans body.offline)
let offT = null;
function setOnline(on) { const was = document.body.classList.contains('offline');
  if (!on) { wasOffline = true; updatePending(); if (!was) { document.body.classList.add('offline-show'); clearTimeout(offT); offT = setTimeout(() => document.body.classList.remove('offline-show'), 3000); } }
  else { clearTimeout(offT); document.body.classList.remove('offline-show'); }
  document.body.classList.toggle('offline', !on); }
// nouvelle tentative régulière tant que quelque chose attend (réseau capricieux en voyage)
setInterval(() => { if (ME && SNAP && !syncing && PENDING.size && navigator.onLine) sync(); }, 30000);
addEventListener('online', () => { setOnline(true); sync(); });
addEventListener('offline', () => setOnline(false));

/* ---------- photos ---------- */
const URLS = new Map();     // chemin -> {url, exp}
const WAIT = new Set();
const SIGN_TRY = new Map(); // chemin -> nombre d'essais ratés
let signTimer = null;
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function M(path) { if (!path) return ''; if (/^(data:|blob:)/.test(path)) return path; const c = URLS.get(path); if (c && c.exp > Date.now()) return c.url; WAIT.add(path); clearTimeout(signTimer); signTimer = setTimeout(signWaiting, 30); return ''; }
/** Balise image pour un chemin du stockage privé : le lien temporaire est ajouté dès qu'il est obtenu. */
function IMG(path, alt = '', cls = '') { if (!path) return ''; const u = M(path); return `<img ${cls ? `class="${cls}" ` : ''}data-p="${esc(path)}" src="${u || BLANK}" alt="${esc(alt)}" loading="lazy" decoding="async"${u ? '' : ' data-wait="1"'}>`; }
/* v2.20.2 : vidéos courtes dans les publications. Même mécanisme de lien temporaire que les photos.
   « #t=0.1 » fait afficher la première image sur iPhone sans lancer la vidéo. */
const isVid = p => /\.(mp4|mov)$/i.test(String(p || ''));
function VID(path, cls = '') { if (!path) return ''; const u = M(path); return `<video ${cls ? `class="${cls}" ` : ''}data-p="${esc(path)}"${u ? ` src="${u}#t=0.1"` : ' data-wait="1"'} playsinline muted loop preload="metadata" disablepictureinpicture></video>`; }
/** Photo ou vidéo selon le fichier. */
function MEDIA(path, alt = '', cls = '') { return isVid(path) ? VID(path, cls) : IMG(path, alt, cls); }
const setMediaSrc = (el, url) => { el.src = el.tagName === 'VIDEO' ? url + '#t=0.1' : url; };
async function signWaiting() {
  const list = [...WAIT].filter(p => !URLS.has(p) || URLS.get(p).exp <= Date.now()); WAIT.clear(); if (!list.length) return;
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const { data, error } = await sb.storage.from('media').createSignedUrls(part, 3600);
    // v2.20.2 : au tout premier affichage, la session peut être en train de se renouveler (jeton expiré) : les photos restaient grises.
    // On réessaie aussi pour les autres erreurs, 3 fois au plus, après avoir rafraîchi la session.
    if (error) { const n = (SIGN_TRY.get(part[0]) || 0) + 1; part.forEach(p => SIGN_TRY.set(p, n));
      if (isNetwork(error)) setTimeout(() => { part.forEach(p => WAIT.add(p)); signWaiting(); }, 5000);
      else if (n <= 3) setTimeout(async () => { try { await sb.auth.getSession(); } catch (_) {} part.forEach(p => WAIT.add(p)); signWaiting(); }, 800 * n);
      continue; }
    part.forEach(p => SIGN_TRY.delete(p));
    data.forEach(x => { if (x.signedUrl) URLS.set(x.path, { url: x.signedUrl, exp: Date.now() + 3300e3 }); else URLS.set(x.path, { url: '', exp: Date.now() + 600e3 }); });
  }
  document.querySelectorAll('img[data-wait],video[data-wait]').forEach(im => { const c = URLS.get(im.dataset.p); if (c) { im.removeAttribute('data-wait'); if (c.url) setMediaSrc(im, c.url); else { const ph = im.closest('.ph'); if (ph) ph.classList.remove('has'); im.remove(); } } });
}
const WSEL = 'img[data-wait],video[data-wait]';
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.(WSEL) || n.querySelector?.(WSEL))) { (n.matches(WSEL) ? [n] : n.querySelectorAll(WSEL)).forEach(im => { const u = M(im.dataset.p); if (u) { setMediaSrc(im, u); im.removeAttribute('data-wait'); } }); } })
  .observe(document.documentElement, { childList: true, subtree: true });

/** Redimensionne, retire les métadonnées (position GPS, appareil) et envoie une photo. */
async function uploadPhoto(file, kind, opt = {}) {
  if (!ME) throw new Error('non connecté');
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) throw new Error("Ce fichier n'est pas une image");
  if (file.size > 40e6) throw new Error('Image trop lourde (40 Mo maximum)');
  const bmp = await new Promise((res, rej) => { const img = new Image(), u = URL.createObjectURL(file); img.onload = () => { URL.revokeObjectURL(u); res(img); }; img.onerror = () => { URL.revokeObjectURL(u); rej(new Error("Ce fichier n'est pas une image lisible")); }; img.src = u; });
  // v2.17 : meilleure qualité (carnet, modèles) : 2200 px, réduction par étapes lissées, JPEG 0,88
  const max = opt.max || 2200, c = document.createElement('canvas');
  const draw = (src, sx, sy, sw, sh, w, h) => { let cur = src, cw = sw, ch = sh, x = sx, y = sy;
    while (cw / 2 > w * 1.05) { const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2); const g = t.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, x, y, cw, ch, 0, 0, t.width, t.height); cur = t; x = 0; y = 0; cw = t.width; ch = t.height; }
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, x, y, cw, ch, 0, 0, w, h); };
  if (opt.square) { // carré centré (stickers)
    const side = Math.min(bmp.width, bmp.height), out = Math.min(max, side);
    c.width = c.height = out; draw(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, out, out);
  } else {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    draw(bmp, 0, 0, bmp.width, bmp.height, c.width, c.height);
  }
  let q = 0.88, blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
  while (blob && blob.size > 2.9e6 && q > 0.4) { q -= 0.1; blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); }
  if (!blob) throw new Error('Conversion impossible');
  const path = `${ME.id}/${kind}/${uid().replace(/-/g, '')}.jpg`;
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' });
  if (error) throw new Error(isNetwork(error) ? 'Pas de connexion, réessaie plus tard' : "L'envoi de la photo a échoué");
  URLS.set(path, { url: URL.createObjectURL(blob), exp: Date.now() + 3300e3 });
  return path;
}
// photos retirées : supprimées du stockage après confirmation, si plus rien ne les utilise
const DROP = new Set();
function releaseMedia(path) { if (path && !/^(data:|blob:)/.test(path)) DROP.add(path); }
async function flushMediaDeletes() {
  if (!DROP.size) return;
  const list = [...DROP]; DROP.clear();
  const used = new Set([...S.trips.flatMap(t => [t.cover, ...t.entrees.flatMap(e => [...e.photos, ...(e.st || []).map(x => x.p)])]), PROFILE && PROFILE.avatar_path, PROFILE && PROFILE.cover_path].filter(Boolean));
  const r = await sb.from('post_photos').select('path').in('path', list);
  (r.data || []).forEach(x => used.add(x.path));
  const gone = list.filter(p => !used.has(p) && p.startsWith(ME.id + '/'));
  if (gone.length) await sb.storage.from('media').remove(gone);
}

/* ---------- appels serveur ---------- */
async function rpc(name, args) { const { data, error } = await sb.rpc(name, args || {}); if (error) throw error; return data; }
const errMsg = e => (e && (e.message || e.error_description)) || 'Erreur inattendue';
