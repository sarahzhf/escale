/* Eskalys : entrée dans le pays (visa), situation et santé, à jour.
   Les infos viennent de la fonction « infos-pays », qui lit la fiche officielle « Conseils aux voyageurs »
   (diplomatie.gouv.fr) et la garde 7 jours. Ici, on les garde aussi 1 jour sur le téléphone.
   Tout élément .ip-slot[data-c] ajouté à la page est rempli tout seul. */
(() => {
  const PKEY = 'escale:passport', CKEY = 'escale:infos:', TTL = 864e5, PENDING = new Map();
  const passport = () => { try { return localStorage.getItem(PKEY) || 'FR'; } catch (_) { return 'FR'; } };
  window.myPassport = passport;
  const cget = k => { try { return JSON.parse(localStorage.getItem(CKEY + k) || 'null'); } catch (_) { return null; } };

  async function infosPays(cc) {
    const pp = passport(), lg = typeof LANG !== 'undefined' && LANG === 'en' ? 'en' : 'fr', k = pp + cc + (lg === 'en' ? ':en' : ''), c = cget(k);
    if (c && Date.now() - c.at < TTL) return c.d;
    if (!navigator.onLine || typeof sb === 'undefined' || !sb) return c ? c.d : null;
    if (PENDING.has(k)) return PENDING.get(k);
    const p = (async () => {
      try { const { data, error } = await sb.functions.invoke('infos-pays', { body: { country: cc, passport: pp, lang: lg } });
        if (error || !data || data.error) return c ? c.d : null;
        try { localStorage.setItem(CKEY + k, JSON.stringify({ at: Date.now(), d: data })); } catch (_) { }
        return data; } catch (_) { return c ? c.d : null; } finally { PENDING.delete(k); }
    })();
    PENDING.set(k, p); return p;
  }
  window.infosPays = infosPays;

  const VB = { aucun: ['ok', 'No visa'], autorisation: ['warn', 'Autorisation obligatoire'], evisa: ['warn', 'E-visa obligatoire'], visa_arrivee: ['warn', 'Visa on arrival'], visa: ['bad', 'Visa obligatoire'], inconnu: ['grey', 'To check'] };
  const SB = { normal: ['ok', 'Vigilance normale'], vigilance: ['warn', 'Increased vigilance'], deconseille_sauf: ['bad', 'Some areas advised against'], formellement_deconseille: ['bad', 'Travel strongly advised against'], inconnu: ['grey', 'Situation to check'] };
  const fdate = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
  const officiel = cc => `https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/`;
  /* v2.17 : règles d'entrée propres à une région. Sud-Sinaï : séjour seulement à Charm el-Cheikh, Dahab, Nuweiba, Taba ou Sainte-Catherine,
     arrivée par Charm el-Cheikh ou Taba : tampon « Sinai only » gratuit à l'arrivée, 15 jours au plus, sans visa. */
  const REGION = { EG: { keys: ['charm el cheikh', 'sharm el sheikh', 'sharm', 'dahab', 'nuweiba', 'taba', 'sainte catherine', 'saint catherine', 'mont sinai', 'sinai', 'sud sinai', 'naama bay'],
    titre: 'No visa for a stay in South Sinai', duree: '15 days at most',
    txt: 'In Sharm el-Sheikh, Dahab, Nuweiba, Taba or St Catherine, arriving through Sharm el-Sheikh airport or Taba, a free “Sinai only” stamp is enough. You need the visa to go to Cairo, Luxor, Hurghada, and even to Ras Mohammed.' } };
  const tripCities = t => t ? [...String(t.ville || '').split(/\s*(?:,|;|\/|\+|&|\bet\b|→|->)\s*/i), ...(t.lieux || [])].map(x => norm(String(x).trim())).filter(Boolean) : [];
  // 2 : tout le voyage est dans la région, 1 : une partie, 0 : non
  const regionOf = (cc, t) => { const R = REGION[cc]; if (!R) return 0; const L = tripCities(t); if (!L.length) return 0; const n = L.filter(c => R.keys.some(k => c === k || c.includes(k))).length; return n === L.length ? 2 : n ? 1 : 0; };
  window.regionEntry = regionOf;
  const regionRow = (cc, lvl) => { const R = REGION[cc]; if (!R) return ''; return `<div class="ip-row"><span class="ip-b ok">${lvl === 2 ? 'No visa' : 'Depends on the region'}</span><div><b>${esc(R.titre)}</b><em>${esc(R.duree)}</em><p>${esc(R.txt)}</p></div></div>`; };
  window.visaNeeded = d => d && d.visa && ['autorisation', 'evisa', 'visa_arrivee', 'visa'].includes(d.visa.statut);

  // bloc complet (page du pays dans Conseils, préparation du voyage)
  function fullHTML(cc, d, t) {
    const rg = REGION[cc] ? (t ? regionOf(cc, t) : -1) : 0;
    if (!d && rg) return `<div class="ip">${regionRow(cc, rg === 2 ? 2 : 1)}</div>`;
    if (!d) return `<div class="ip ip-off"><b>Entry rules and situation</b><p>Can't check right now. Before booking, look at the official page.</p><a href="${officiel(cc)}" target="_blank" rel="noopener">Open the official travel advice</a></div>`;
    const v = d.visa || {}, s = d.situation || {}, vb = VB[v.statut] || VB.inconnu, sb_ = SB[s.niveau] || SB.inconnu;
    const pp = passport(), who = pp === 'FR' ? 'French travellers' : `passeport ${typeof COUNTRIES !== 'undefined' && COUNTRIES[pp] ? COUNTRIES[pp].n : pp}`;
    return `<div class="ip">${rg === 2 ? regionRow(cc, 2) : ''}
      <div class="ip-row"${rg === 2 ? ' style="opacity:.75"' : ''}><span class="ip-b ${vb[0]}">${rg === 2 ? 'Elsewhere in the country' : vb[1]}</span><div><b>${esc(v.titre || vb[1])}</b><em>For ${esc(who)}${v.duree ? `, ${esc(v.duree)}` : ''}</em>
        ${v.demarche ? `<p>${esc(v.demarche)}${v.cout ? ` Cost: ${esc(v.cout)}.` : ''}</p>` : ''}${v.lien ? `<a href="${esc(v.lien)}" target="_blank" rel="noopener">Apply on the official website</a>` : ''}</div></div>
      ${rg === 1 || rg === -1 ? regionRow(cc, 1) : ''}
      ${d.papiers ? `<div class="ip-row"><span class="ip-b grey">Documents</span><div><b>${esc(d.papiers)}</b></div></div>` : ''}
      <div class="ip-row"><span class="ip-b ${sb_[0]}">${sb_[1]}</span><div>${s.resume && !/^vigilance normale\.?$/i.test(s.resume) ? `<p>${esc(s.resume)}</p>` : ''}${s.zones ? `<p class="ip-z">Avoid: ${esc(s.zones)}</p>` : ''}</div></div>
      ${d.sante && d.sante.resume ? `<div class="ip-row"><span class="ip-b grey">Health</span><div><p>${esc(d.sante.resume)}</p></div></div>` : ''}
      <p class="ip-src">Source : France Diplomatie${d.mise_a_jour ? `, page updated on ${fdate(d.mise_a_jour)}` : ''}. Checked by Eskalys on ${fdate(d.verifie_le)}. <a href="${esc(d.source || officiel(cc))}" target="_blank" rel="noopener">See the official page</a></p></div>`;
  }
  window.infosHTML = fullHTML;

  // version courte dans le petit mot : seulement ce qui compte vraiment
  function motLines(d, t) {
    if (!d) return [];
    const L = [], v = d.visa || {}, s = d.situation || {};
    const rg = t && t.pays && REGION[t.pays] ? regionOf(t.pays, t) : 0;
    if (rg === 2) L.push(`<li class="mot-imp"><b>Good news:</b> ${esc(REGION[t.pays].titre)}. Free stamp on arrival, 15 days at most.</li>`);
    else if (visaNeeded(d)) L.push(`<li class="mot-imp"><b>Most important:</b> ${esc(v.titre)}${v.demarche ? `. ${esc(v.demarche)}` : '.'}</li>`);
    if (s.niveau === 'vigilance') L.push(`<li class="mot-imp">A serious note: increased vigilance is in place right now. Have a look at the official page before you go.</li>`);
    if (s.niveau === 'deconseille_sauf') L.push(`<li class="mot-imp">A serious note: some areas are advised against right now${s.zones ? ` (${esc(s.zones)})` : ''}. Check that your route doesn't go through them.</li>`);
    if (s.niveau === 'formellement_deconseille') L.push(`<li class="mot-imp"><b>Attention :</b> the French Foreign Ministry strongly advises against travelling to this country right now. Check the official page before keeping your trip.</li>`);
    if (d.sante && d.sante.moustiques && !(t && t._moust)) L.push(`<li>The health page mentions mosquito-borne diseases. Repellent and long sleeves in the evening, no arguing.</li>`);
    return L;
  }

  async function fill(el) {
    el.classList.add('done'); const cc = el.dataset.c; if (!cc || cc === 'FR' && passport() === 'FR') { el.remove(); return; }
    if (el.dataset.mode !== 'mot') el.innerHTML = `<div class="ip ip-load"><span></span><p>Checking entry rules and the situation…</p></div>`;
    const d = await infosPays(cc);
    if (!el.isConnected) return;
    if (el.dataset.mode === 'mot') { const t = typeof trip === 'function' ? trip(el.dataset.trip) : null; const L = motLines(d, t && { pays: cc, ville: t.ville, lieux: t.lieux, _moust: !!el.closest('.mot')?.querySelector('[data-moust]') });
      if (!L.length) { el.remove(); return; } const ul = el.closest('.mot')?.querySelector('ul'); if (ul) { ul.insertAdjacentHTML('afterbegin', L.filter(x => x.includes('mot-imp')).join('')); ul.insertAdjacentHTML('beforeend', L.filter(x => !x.includes('mot-imp')).join('')); } el.remove(); return; }
    el.innerHTML = fullHTML(cc, d, el.dataset.trip && typeof trip === 'function' ? trip(el.dataset.trip) : null);
    if (d) { const pap = el.closest('.panel')?.querySelector('.cf-pap'); if (pap) pap.hidden = true; }   // l'info à jour remplace l'ancienne ligne « Papiers »
  }
  const scan = root => (root.querySelectorAll ? root.querySelectorAll('.ip-slot:not(.done)') : []).forEach(fill);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches && n.matches('.ip-slot:not(.done)')) fill(n); scan(n); } }))).observe(document.documentElement, { childList: true, subtree: true });

  // réglage : ma nationalité (le passeport décide du visa)
  ACT.passSet = () => { const cur = passport(), L = Object.entries(typeof COUNTRIES !== 'undefined' ? COUNTRIES : {}).sort((a, b) => a[1].n.localeCompare(b[1].n, 'en'));
    openPanel(`<h2>My passport</h2><p class="small">Visas depend on your passport nationality. Eskalys only uses it to show you the right entry rules, nothing is sent with your name.</p>
      <label class="fld"><span>Nationality</span><select id="pp-sel">${L.map(([k, c]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label>
      <button class="btn full" id="pp-ok">Save<i>${SV.arrow}</i></button>${CLOSE('Cancel')}`, p => {
      p.querySelector('#pp-ok').onclick = () => { try { localStorage.setItem(PKEY, p.querySelector('#pp-sel').value); } catch (_) { } closePanel(); toast('Nationality saved'); if (typeof render === 'function') try { render(); } catch (_) { } };
    });
  };
})();
