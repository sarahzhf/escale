/* Eskalys : taux de change à jour, statistiques par catégorie et comptes entre amis.
 *
 * Taux de change : récupérés une fois toutes les 12 h (source open.er-api.com, données publiques,
 * aucune donnée personnelle envoyée) et gardés sur l'appareil pour fonctionner hors connexion.
 * Sans réseau et sans taux enregistrés, on garde les taux indicatifs intégrés à l'appli.
 *
 * Comptes entre amis (façon Tricount) : chaque voyage peut avoir des participants (t.membres).
 * Une dépense indique qui a payé (d.by, 'me' pour toi) et pour qui (d.split, liste d'identifiants).
 * Les remboursements effectués sont notés dans t.reglements.
 */
'use strict';
SV.cloudOff = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 18h10a4 4 0 0 0 .7-7.9A6 6 0 0 0 6.2 9 4.5 4.5 0 0 0 7 18zM3 3l18 18"/></svg>';
SV.swapArr = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

/* ---------- taux de change ---------- */
const RATES_KEY = 'escale:rates', RATES_TTL = 12 * 3600e3;
let RATES = null; // { at, rates: { USD: 1.08, ... } } pour 1 €
const BASE_RATES = Object.fromEntries(Object.values(COUNTRIES).filter(c => c.code).map(c => [c.code, c.rate]));
function applyRates(r) {
  if (!r || !r.rates) return; RATES = r;
  Object.values(COUNTRIES).forEach(c => { if (c.code && c.code !== 'EUR' && r.rates[c.code]) c.rate = r.rates[c.code]; });
}
async function loadRates(force) {
  try { const c = JSON.parse(localStorage.getItem(RATES_KEY) || 'null'); if (c && !RATES) applyRates(c); if (c && !force && Date.now() - c.at < RATES_TTL) return; } catch (_) { }
  if (!navigator.onLine) return;
  try {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
    const res = await fetch('https://open.er-api.com/v6/latest/EUR', { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); clearTimeout(to);
    const j = await res.json(); if (j.result !== 'success' || !j.rates) return;
    const r = { at: Date.now(), rates: j.rates }; applyRates(r);
    try { localStorage.setItem(RATES_KEY, JSON.stringify(r)); } catch (_) { }
    if (typeof started !== 'undefined' && started) refresh();
  } catch (_) { /* hors connexion ou service indisponible : on garde les taux connus */ }
}
const rateFor = code => code === 'EUR' ? 1 : (RATES && RATES.rates[code]) || BASE_RATES[code] || 1;
const fmtRate = r => r >= 100 ? Math.round(r).toLocaleString('en-GB') : r.toLocaleString('en-GB', { maximumFractionDigits: r < 1 ? 4 : 2 });
function rateNote() {
  if (!RATES) return 'taux indicatif';
  const d = new Date(RATES.at), today = new Date().toDateString() === d.toDateString();
  return `rate from ${today ? "today" : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
}
/** Devises proposées dans « Autre » : les plus utiles en voyage, puis celles des pays connus. */
function curList() {
  const top = ['USD', 'GBP', 'CHF', 'JPY', 'CAD', 'AUD', 'MAD', 'TND', 'DZD', 'THB', 'TRY'];
  const all = [...new Set([...top, ...Object.values(COUNTRIES).map(c => c.code).filter(Boolean)])].filter(c => c !== 'EUR');
  return all;
}
loadRates();
addEventListener('online', () => loadRates());


/* ---------- comptes entre amis ---------- */
const memberName = (t, id) => id === 'me' ? 'Me' : ((t.membres || []).find(m => m.id === id) || { n: 'Former member' }).n;
function balances(t) {
  const ids = ['me', ...(t.membres || []).map(m => m.id)], bal = Object.fromEntries(ids.map(i => [i, 0])); let group = 0;
  t.depenses.forEach(d => { const by = d.by || 'me', sp = d.split && d.split.length ? d.split : (by !== 'me' ? ['me'] : null); if (!sp) return;
    group += d.eur; if (by in bal) bal[by] += d.eur; sp.forEach(i => { if (i in bal) bal[i] -= d.eur / sp.length; }); });
  (t.reglements || []).forEach(r => { if (r.from in bal) bal[r.from] += r.eur; if (r.to in bal) bal[r.to] -= r.eur; });
  return { bal, group };
}
/** Le moins de remboursements possible pour que tout le monde soit quitte. */
function transfers(bal) {
  const deb = Object.entries(bal).filter(([, v]) => v < -0.005).map(([i, v]) => [i, -v]).sort((a, b) => b[1] - a[1]);
  const cre = Object.entries(bal).filter(([, v]) => v > 0.005).map(([i, v]) => [i, v]).sort((a, b) => b[1] - a[1]);
  const out = []; let a = 0, b = 0;
  while (a < deb.length && b < cre.length) { const m = Math.min(deb[a][1], cre[b][1]); if (m >= 0.01) out.push({ from: deb[a][0], to: cre[b][0], eur: Math.round(m * 100) / 100 });
    deb[a][1] -= m; cre[b][1] -= m; if (deb[a][1] < 0.005) a++; if (cre[b][1] < 0.005) b++; }
  return out;
}
function comptesHTML(t) {
  const M = t.membres || [];
  if (!M.length) return `<div class="emptycard ec"><b>Travelling with friends?</b><p>Add the people travelling with you. You’ll note who paid what and for whom, and Eskalys works out who owes how much to whom.</p><button class="btn2 g wide" data-act="members" data-trip="${t.id}">${SV.userPlus}Add friends</button></div>`;
  const { bal, group } = balances(t), tr = transfers(bal), shared = t.depenses.filter(d => d.split || (d.by && d.by !== 'me')).slice().sort((a, b) => b.j - a.j);
  return `<div class="sec"><h2>Participants</h2><button class="more" data-act="members" data-trip="${t.id}">Manage</button></div>
   <div class="tc-who">${['me', ...M.map(m => m.id)].map(id => { const v = bal[id] || 0; return `<div class="tc-wb"><span class="av">${esc(memberName(t, id).slice(0, 1).toUpperCase())}</span><b>${esc(memberName(t, id))}</b><em class="num ${v > 0.005 ? 'pos' : v < -0.005 ? 'neg' : ''}">${v > 0.005 ? '+ ' : v < -0.005 ? '− ' : ''}${fmt(Math.abs(v))}</em></div>`; }).join('')}</div>
   <p class="small">Shared expenses: <b class="num">${fmt(group)}</b>. In green, what’s owed to the person, in red what they owe.</p>
   <div class="sec"><h2>To settle up</h2></div>
   ${tr.length ? `<div class="group">${tr.map(x => `<div class="tc-row"><span>${x.from === 'me' ? `You owe <b class="num">${fmt(x.eur)}</b> à <b>${esc(memberName(t, x.to))}</b>` : x.to === 'me' ? `<b>${esc(memberName(t, x.from))}</b> te doit <b class="num">${fmt(x.eur)}</b>` : `<b>${esc(memberName(t, x.from))}</b> owes <b class="num">${fmt(x.eur)}</b> à <b>${esc(memberName(t, x.to))}</b>`}</span><span class="tc-acts">${x.from === 'me' || x.to === 'me' ? `<button class="pill pp" data-act="paypal" data-trip="${t.id}" data-from="${x.from}" data-to="${x.to}" data-eur="${x.eur}" aria-label="${x.from === 'me' ? 'Pay' : 'Request'} with PayPal">PayPal</button>` : ''}<button class="pill" data-act="settle" data-trip="${t.id}" data-from="${x.from}" data-to="${x.to}" data-eur="${x.eur}">Paid back</button></span></div>`).join('')}</div>`
     : `<div class="emptyj">Everyone is settled up.</div>`}
   <div class="sec"><h2>Shared expenses</h2><button class="pill dark" data-act="addExp" data-trip="${t.id}">${SV.plus}Expense</button></div>
   <div class="group dexp">${shared.map(d => `<button class="exp" data-act="editExp" data-trip="${t.id}" data-id="${d.id}"><span class="ic">${ico(d.c)}</span><span class="m"><b>${esc(d.l)}</b><span>${esc(memberName(t, d.by || 'me'))} paid for ${d.split ? (d.split.length === M.length + 1 ? 'everyone' : d.split.map(i => esc(memberName(t, i))).join(', ')) : 'you'}</span></span><span class="p num">${fmt(d.eur)}<span>your share ${fmt(myPart(d))}</span></span></button>`).join('') || `<p class="small" style="padding:14px">No shared expenses. When you add an expense, choose who paid and for whom.</p>`}</div>
   ${(t.reglements || []).length ? `<div class="sec"><h2>Repayments</h2></div><div class="group">${t.reglements.slice().reverse().map(r => `<div class="tc-row done"><span>${esc(memberName(t, r.from))} paid back <b class="num">${fmt(r.eur)}</b> à ${esc(memberName(t, r.to))}</span><button class="link" data-act="unsettle" data-trip="${t.id}" data-id="${r.id}">Cancel</button></div>`).join('')}</div>` : ''}`;
}
function membersSheet(tid) {
  const t = trip(tid); t.membres = t.membres || [];
  const draw = p => { p.querySelector('#m-list').innerHTML = t.membres.map(m => { const used = t.depenses.some(d => d.by === m.id || (d.split || []).includes(m.id));
      return `<div class="mrow"><span class="av">${esc(m.n.slice(0, 1).toUpperCase())}</span><input value="${esc(m.n)}" maxlength="30" data-id="${m.id}" aria-label="First name"><button type="button" class="x" data-rm="${m.id}" ${used ? 'disabled title="Used in expenses"' : ''} aria-label="Remove">${SV.x}</button></div>`; }).join('') || '<p class="small">Nobody yet.</p>';
    p.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { t.membres = t.membres.filter(m => m.id !== b.dataset.rm); draw(p); });
    p.querySelectorAll('#m-list input').forEach(i => i.oninput = () => { const m = t.membres.find(x => x.id === i.dataset.id); if (m) m.n = i.value.trim().slice(0, 30) || m.n; }); };
  openPanel(`<h2>Who’s going with you?</h2><p class="small">${esc(place(t))}. Just add a first name: your friends don’t need Eskalys. Their names stay in your private journal.</p>
   <div id="m-list" class="mlist"></div>
   <form class="madd" id="m-form"><input id="m-new" maxlength="30" placeholder="First name, e.g. Léa" autocomplete="off"><button class="pill dark" type="submit">${SV.plus}Add</button></form>
   <button type="button" class="link small" data-act="inviteLink" data-trip="${t.id}" style="margin:10px 0">${SV.userPlus}Invite with a link, no account needed</button>
   <button type="button" class="link small" data-act="crewSet" data-trip="${t.id}" style="margin:0 0 10px">${SV.users}Your Eskalys friends on this trip (missions, journal)</button>
   <button class="btn full" id="m-ok">Save<i>${SV.arrow}</i></button>${CLOSE()}`, p => {
    draw(p);
    p.querySelector('#m-form').onsubmit = e => { e.preventDefault(); const i = p.querySelector('#m-new'), n = i.value.trim().slice(0, 30); if (!n) return;
      if (t.membres.length >= 20) { toast('20 people maximum'); return; }
      if (n.toLowerCase() === 'moi' || t.membres.some(m => m.n.toLowerCase() === n.toLowerCase())) { toast('This first name is already on the list'); return; }
      t.membres.push({ id: uid().slice(0, 8), n }); i.value = ''; draw(p); i.focus(); };
    p.querySelector('#m-ok').onclick = () => { const i = p.querySelector('#m-new'); if (i.value.trim()) p.querySelector('#m-form').requestSubmit(); save(); closePanel(); dTab = 'comptes'; if (current === 'carnet' && openId === t.id) openTrip(t.id, true); else openTrip(t.id); toast('Participants saved'); };
  });
}
ACT.members = d => membersSheet(d.trip);
ACT.settle = d => { const t = trip(d.trip); t.reglements = t.reglements || []; t.reglements.push({ id: uid().slice(0, 8), from: d.from, to: d.to, eur: +d.eur, at: new Date().toISOString().slice(0, 10) }); save(); refresh(); toast(`${memberName(t, d.from)} paid back ${fmt(+d.eur)}`); };
ACT.unsettle = d => { const t = trip(d.trip); t.reglements = (t.reglements || []).filter(r => r.id !== d.id); save(); refresh(); toast('Repayment cancelled'); };
['members'].forEach(k => { const f = ACT[k]; ACT[k] = fromPanel(f); });

/* PayPal.me : payer quelqu'un ou lui envoyer une demande, sans partenariat (simple lien PayPal) */
const ppClean = v => String(v || '').trim().replace(/^https?:\/\/(www\.)?paypal\.(me|com\/paypalme)\//i, '').replace(/^@/, '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
const ppUrl = (h, eur) => `https://www.paypal.com/paypalme/${encodeURIComponent(h)}/${(Math.round(eur * 100) / 100).toFixed(2)}EUR`;
ACT.paypal = d => { const t = trip(d.trip); if (!t) return; const eur = +d.eur, pay = d.from === 'me', other = pay ? d.to : d.from, m = (t.membres || []).find(x => x.id === other) || {};
  let mine = ''; try { mine = localStorage.getItem('escale:paypal') || ''; } catch (_) { }
  const known = pay ? m.pp : mine, who = esc(memberName(t, other));
  const go = h => { if (pay) { m.pp = h; save(); open(ppUrl(h, eur), '_blank', 'noopener'); closePanel(); toast('Once paid, tap “Paid back”'); }
    else { try { localStorage.setItem('escale:paypal', h); } catch (_) { } const txt = `To pay me back ${fmt(eur)} (${place(t)}) : ${ppUrl(h, eur)}`;
      closePanel(); if (navigator.share) navigator.share({ title: 'Repayment', text: txt }).catch(() => { }); else { navigator.clipboard && navigator.clipboard.writeText(txt); toast('Link copied, send it to ' + memberName(t, other)); } } };
  if (known) return go(known);
  openPanel(`<h2>${pay ? `Pay ${who} with PayPal` : `Request ${fmt(eur)} à ${who}`}</h2>
    <p class="small">${pay ? `Enter the PayPal.me username of ${who} : it’s what comes after paypal.me/ in their link. Eskalys remembers it for next time.` : 'Enter your PayPal.me username (what comes after paypal.me/ in your link). Your friend will get a link with the amount already filled in.'}</p>
    <label class="fld"><span>PayPal.me username</span><input id="ppH" maxlength="60" autocomplete="off" placeholder="E.g. sarahtravels"></label>
    <button class="btn full" id="ppOk">${pay ? `Pay ${fmt(eur)}` : 'Send the request'}</button>
    <p class="small cf-note">Payment happens on PayPal. Eskalys never sees or keeps any bank details.</p>${CLOSE('Cancel')}`, p => {
    p.querySelector('#ppOk').onclick = () => { const h = ppClean(p.querySelector('#ppH').value); if (h.length < 2) { toast('Enter a PayPal.me username'); return; } go(h); }; });
};
