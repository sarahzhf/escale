/* Eskalys : limites de la version gratuite (PRO.lock dans export.js).
   0. Lancement sans PRO (verrou éteint, décision de Sarah du 10 déc. 2026) : assistant limité à 10 questions par semaine pour tout le monde,
      sans aucune mention de PRO. La vraie limite est vérifiée par le serveur (fonction assistant, ASSISTANT_WEEKLY_LIMIT).
   1. Assistant IA : 5 questions par semaine en gratuit, 20 par jour avec PRO (usage raisonnable). Le compteur est affiché sous la question.
      Ce compteur est tenu sur le téléphone ; le jour du paiement, la fonction « assistant » de Supabase devra aussi le vérifier côté serveur.
   2. Carnet : une sélection gratuite de typographies, papiers, cadres, lettres, couleurs de cuir et stickers ; le reste porte un petit cadenas PRO. */
'use strict';
const AIQ = { free: 5, freeDays: 7, pro: 20, launch: 10 }; // launch : limite de la semaine tant que le plan PRO n'est pas en vente
const aiqKey = () => 'escale:aiq:' + (ME ? ME.id : 'x');
const aiqList = () => { try { return JSON.parse(localStorage.getItem(aiqKey()) || '[]').filter(x => typeof x === 'number'); } catch (_) { return []; } };
function aiQuota() { const now = Date.now(), L = aiqList(), launch = !PRO.lock, pro = !launch && PRO.has();
  const win = pro ? 864e5 : AIQ.freeDays * 864e5, used = L.filter(x => now - x < win), max = launch ? AIQ.launch : pro ? AIQ.pro : AIQ.free;
  const next = used.length ? Math.min(...used) + win : now; return { pro, launch, max, used: used.length, left: Math.max(0, max - used.length), next }; }
function aiCount() { const now = Date.now(), L = aiqList().filter(x => now - x < AIQ.freeDays * 864e5); L.push(now); try { localStorage.setItem(aiqKey(), JSON.stringify(L.slice(-60))); } catch (_) { } aiQuotaShow(); }
function aiQuotaShow() { const el = $('aiQuota'); if (!el) return; const q = aiQuota(); if (!q || !(SETTINGS && SETTINGS.ai_enabled)) { el.hidden = true; return; } el.hidden = false;
  const when = new Date(q.next).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  el.innerHTML = q.launch ? (q.left ? `You have <b>${q.left} question${q.left !== 1 ? 's' : ''}</b> of ${q.max} this week.` : `You’ve used your ${q.max} questions for the week, they come back ${when}.`)
    : q.pro ? `${q.left} question${q.left !== 1 ? 's' : ''} of ${q.max} today with PRO`
    : q.left ? `You have <b>${q.left} question${q.left !== 1 ? 's' : ''}</b> of ${q.max} this week. <button class="link" data-act="aiPaywall">20 a day with PRO</button>`
      : `You’ve used your ${q.max} questions for the week, they come back ${when}. <button class="link" data-act="aiPaywall">Go PRO</button>`; }
/** Renvoie false si la question ne doit pas partir vers l'IA (quota atteint). */
function aiAllowed() { const q = aiQuota(); return !q || q.left > 0; }
ACT.aiPaywall = () => openPanel(`<div class="exp-pay"><span class="pro-tag big">PRO</span><h2>Your travel advisor, without limits</h2>
  <p class="small">On the free plan, the assistant answers ${AIQ.free} questions a week. With Eskalys PRO, ask up to ${AIQ.pro} questions a day: compare destinations, estimate a budget, analyse your expenses, plan your next trip.</p>
  <button class="btn full" disabled>Go PRO (coming soon)</button>${CLOSE()}</div>`, () => { }, { nofocus: true });

/* ---------- carnet : ce qui reste gratuit ---------- */
const FREE = {
  // v2.19.7 (retours de Sarah) : plus d'éléments gratuits, et au moins un par catégorie
  font: ['carnet', 'moderne', 'machine', 'romantique', 'magazine'],
  paper: ['ligne', 'blanc', 'quadrille', 'points', 'kraft', 'rose', 'ivoire', 'ciel', 'sauge', 'millimetre', 'aquarelle'],
  fr: ['polaroid', 'simple', 'cercle', 'aucun', 'blanc', 'arrondi', 'arche', 'ovale', 'rond', 'timbre', 'film', 'scotch', 'ombre', 'kraft', 'festonne', 'or-ovale', 'coeur-rose'],
  lt: ['label', 'tile', 'bead', 'serif'],
  bk: ['eskalys', 'creme', 'rose', 'bleu', 'sauge'], // v2.19.4 : Eskalys, Crème, Rose poudré, Bleu ciel et Vert
  emoji: 40, doodle: 16, deco: 7, stk3d: 3 // stk3d : les 3 premiers stickers en relief de chaque collection
};
function proItem(b) { // le bouton correspond-il à un élément réservé à PRO ?
  if (!b || !b.dataset) return false; const d = b.dataset;
  if (d.font) return !FREE.font.includes(d.font);
  if (d.paper) return !FREE.paper.includes(d.paper);
  if (d.fr) return !FREE.fr.includes(d.fr);
  if (d.lt) return !FREE.lt.includes(d.lt);
  if (d.act === 'bkSetColor' && d.k) return !FREE.bk.includes(d.k);
  if (d.add === 'e' && d.v) return typeof STK !== 'undefined' && STK.e.indexOf(d.v) >= FREE.emoji;
  if (d.add === 'd' && d.v && window.STKI && STKI[d.v]) return !(window.STK_SETS || []).some(([, , items]) => Object.keys(items).indexOf(d.v) > -1 && Object.keys(items).indexOf(d.v) < FREE.stk3d); // stickers en relief : les premiers de chaque collection sont gratuits
  if (d.add === 'd' && d.v) { if (typeof DOODLES !== 'undefined' && DOODLES[d.v]) return Object.keys(DOODLES).indexOf(d.v) >= FREE.doodle; if (typeof DECOS !== 'undefined' && DECOS[d.v]) return Object.keys(DECOS).indexOf(d.v) >= FREE.deco; }
  return false; }
const PRO_SEL = '[data-font],[data-paper],[data-fr],[data-lt],[data-act="bkSetColor"],[data-add]';
// un toucher sur un élément PRO ouvre l'écran PRO (ou « bientôt » en mode lancement) au lieu de l'appliquer
document.addEventListener('click', e => { if (!proLocked()) return; const b = e.target.closest && e.target.closest(PRO_SEL); if (!b || !proItem(b)) return;
  e.preventDefault(); e.stopImmediatePropagation(); ACT.carnetPaywall(); }, true);
// petit cadenas sur les éléments PRO (« Bientôt » en mode lancement), posé dès qu'un sélecteur apparaît
const SOON_W = 'Soon';
let proMarkT = null; const proMark = () => { proMarkT = null; if (!proLocked()) return; const soon = proSoon(), cls = soon ? 'soon-lk' : 'pro-lk';
  document.querySelectorAll(PRO_SEL).forEach(b => { if (!b.classList.contains(cls) && proItem(b)) { b.classList.add(cls); if (soon) b.dataset.soon = SOON_W; } }); };
new MutationObserver(() => { if (!proMarkT && proLocked()) proMarkT = setTimeout(proMark, 60); }).observe(document.body, { childList: true, subtree: true });
ACT.carnetPaywall = () => { try { closePanel(); } catch (_) { } if (proSoon()) { setTimeout(() => soonPanel('Coming soon to your journal', 'New leather colours, fonts, papers, frames and stickers are coming soon. In the meantime, you already have everything you need for a beautiful journal.'), 320); return; } setTimeout(() => openPanel(`<div class="exp-pay"><span class="pro-tag big">PRO</span><h2>The whole journal collection</h2>
  <p class="small">On the free plan, you already have plenty to make a beautiful journal. With Eskalys PRO, unlock the whole collection:</p>
  <ul class="exp-list"><li><b>Fonts</b> : Romantic, Calligraphy, Old money, Magazine.</li><li><b>Documents</b> : dotted, watercolour, pastel colours, midnight blue and all the others.</li><li><b>Photo frames</b> : medallion, arch, scalloped, lace, stamp, film…</li><li><b>Leather colours</b> : powder pink, burgundy, lilac.</li><li><b>Stickers</b> : all the stickers, drawings and decorations.</li></ul>
  <button class="btn full" disabled>Go PRO (coming soon)</button>${CLOSE()}</div>`, () => { }, { nofocus: true }), 320); };
{ const r = SCREENS.ia; if (r) SCREENS.ia = (...a) => { const o = r(...a); setTimeout(aiQuotaShow, 0); return o; }; }
