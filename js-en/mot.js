/* Eskalys : « Le petit mot d'Eskalys ».
   À chaque voyage créé, et quelques jours avant le départ, un mot avec un peu d'humour
   pour rappeler ce qu'il ne faut pas oublier, selon le pays, la saison et la durée. */
(() => {
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
  const seedOf = s => [...String(s || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

  // ce qui rend le mot unique : chaque règle donne une ligne (avec l'objet à ajouter à la valise)
  function motFor(t) {
    if (!t || !t.pays) return [];
    const cc = t.pays, sd = seedOf(t.id || cc), p = typeof pratOf === 'function' ? pratOf(cc) : null;
    const d0 = new Date(t.du || Date.now()), m = d0.getMonth() + 1;
    const days = t.du && t.au ? Math.max(1, Math.round((new Date(t.au) - d0) / 864e5) + 1) : 0;
    const trop = typeof TROP !== 'undefined' && TROP.has(cc), sud = typeof SUD !== 'undefined' && SUD.has(cc);
    const summer = trop || (sud ? (m <= 3 || m >= 11) : (m >= 5 && m <= 9)), winter = !trop && (sud ? (m >= 6 && m <= 8) : (m <= 2 || m >= 11));
    const MILD = new Set('MA TN DZ EG IL JO CY MT AE QA OM SA LB'.split(' ')), cold = winter && !MILD.has(cc);
    const L = [];
    if (trop) L.push({ m: 1, i: 'Mosquito repellent', t: pick([
      'The local mosquitoes can\'t wait to meet you. Don\'t give them the pleasure: pack the repellent.',
      'Mosquito repellent is a must. Unless your dream is to be an all-you-can-eat buffet.',
      'Friendly tip: repellent is like your passport. You don\'t leave without it.'], sd) });
    if (summer) L.push({ w: 1, i: 'Sun cream', t: pick([
      'It\'s going to be hot, really hot. Sunscreen, hat and sunglasses: future you says thanks already.',
      'The sun is strong there. Swimsuit tan lines are cute for two days, not ten.',
      'Sunscreen goes in the suitcase first. Lobster belongs on the plate, not on the beach.'], sd + 1) });
    if (cold) L.push({ w: 1, i: 'Hat, gloves and scarf', t: pick([
      'It\'s going to be freezing. Hat, gloves, and that big jumper hiding at the back of your wardrobe: its time has come.',
      'Plan layers, lots of layers. You\'ll look like an onion, but a warm one.'], sd + 2) });
    if (!summer && !cold) L.push({ w: 1, i: 'A light jacket', t: winter ? 'Days are mild but evenings are cool. A jumper in your bag and you can enjoy the terraces until late.' : 'The seasonal weather is moody. A light jacket in your bag and it can\'t touch you.' });
    if (typeof needAdapter === 'function' && needAdapter(cc) && p) L.push({ i: `Plug adapter, type ${p[0].split(',')[0].trim()}`, t: pick([
      `Over there, plugs are type ${p[0]}. Without an adapter, your phone goes on strike the very first night.`,
      `Prises de type ${p[0]} there. An adapter is €5 here and a two-hour hassle there.`], sd + 3) });
    if (p && !p[5]) L.push({ i: 'Gourde filtrante', t: pick([
      'Tap water isn\'t drinkable there. Filter bottle or bottled water, and be a bit wary of ice cubes.',
      'Tap water: admire it, don\'t drink it. A filter bottle will save you some surprises.'], sd + 4) });
    if (p && p[4] === 'g') L.push({ i: '', t: 'They drive on the left. Look twice before crossing, and three times if you rent a car.' });
    if (p && p[3] === 2) L.push({ i: '', t: 'Over there, tipping is almost part of the bill. Keep a few notes so paying doesn\'t spoil your mood.' });
    if (p && p[3] === 3) L.push({ i: '', t: 'Over there, tipping isn\'t done and can even be awkward. For once, keep your change.' });
    if (days > 10) L.push({ i: 'Lessive de voyage', t: `${days} days is quite an adventure. Plan a little laundry rather than three suitcases.` });
    else if (days && days <= 3) L.push({ i: '', t: 'Short trip, small bag. Six pairs of shoes for a weekend isn\'t a plan, it\'s a house move.' });
    // les indispensables qui servent partout, pour finir
    const gen = [
      { i: 'Batterie externe', t: 'Charged power bank, or say goodbye to GPS and photos at the best moment.' },
      { i: 'Zip-lock bags', t: 'Slip in two or three zip-lock bags: wet swimsuit, papers in the rain, mini bin, they\'re good for everything.' },
      { i: 'Eye mask', t: 'An eye mask, because blackout curtains are never guaranteed.' },
      { i: 'Sarong or large scarf', t: 'A sarong is a towel, a blanket, a shawl and a sunshade. The Swiss army knife of fabrics.' },
      { i: 'Photo of your documents', t: 'A photo of your passport on your phone. You probably won\'t need it, and that\'s for the best.' }];
    const g2 = cold ? gen.filter(x => !/paréo/i.test(x.i)) : gen;
    L.push(g2[Math.abs(sd) % g2.length], g2[Math.abs(sd + 2) % g2.length]);
    const seen = new Set(); return L.filter(x => !seen.has(x.t) && seen.add(x.t)).slice(0, 5);
  }

  const card = (t, title) => { const L = motFor(t); if (!L.length) return '';
    return `<div class="mot"><div class="mot-h"><span class="mot-st">${SV.plane || ''}</span><div><b>${title || 'A little note from Eskalys'}</b><em>for ${esc(place(t))}</em></div></div>
      <ul>${L.map(x => `<li${x.w ? ' data-w' : ''}${x.m ? ' data-moust' : ''}>${esc(x.t)}</li>`).join('')}</ul><div class="ip-slot" data-mode="mot" data-c="${t.pays}" data-trip="${t.id}"></div><div class="mot-wx" data-trip="${t.id}"></div><p class="mot-sig">Have a great trip, and don't forget to write it all in your journal.</p></div>`; };
  window.motCard = card;
  const iso = d => d.toISOString().slice(0, 10);
  async function climat(t) {
    const ll = typeof coordsOf === 'function' ? coordsOf(t) : null; if (!ll || !t.du || !navigator.onLine) return null;
    const k = 'escale:climat:' + t.id + t.du + (t.au || ''); try { const c = JSON.parse(localStorage.getItem(k) || 'null'); if (c && Date.now() - c.at < 6 * 3600e3) return c; } catch (_) { }
    const now = new Date(); now.setHours(0, 0, 0, 0); let a = new Date(t.du), b = new Date(t.au || t.du); if (b - a > 13 * 864e5) b = new Date(a.getTime() + 13 * 864e5);
    const gap = Math.round((a - now) / 864e5); if (b < now) return null;
    let u, prev = false;
    if (gap <= 14) { if (a < now) a = now; if (b - now > 15 * 864e5) b = new Date(now.getTime() + 15 * 864e5);
      u = `https://api.open-meteo.com/v1/forecast?latitude=${ll[1]}&longitude=${ll[0]}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${iso(a)}&end_date=${iso(b)}`; }
    else { prev = true; let yrs = a.getFullYear() - now.getFullYear() + 1;
      const sh = (d, n) => { const x = new Date(d); x.setFullYear(x.getFullYear() - n); return x; };
      if (sh(b, yrs) > new Date(now.getTime() - 5 * 864e5)) yrs++;
      const A = sh(a, yrs), B = sh(b, yrs);
      u = `https://archive-api.open-meteo.com/v1/archive?latitude=${ll[1]}&longitude=${ll[0]}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${iso(A)}&end_date=${iso(B)}`; }
    try { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) return null; const j = await r.json(), D = j.daily || {};
      const mx = (D.temperature_2m_max || []).filter(x => x != null), mn = (D.temperature_2m_min || []).filter(x => x != null), pr = (D.precipitation_sum || []).filter(x => x != null);
      if (!mx.length) return null; const avg = v => v.reduce((x, y) => x + y, 0) / v.length;
      const c = { at: Date.now(), prev, max: Math.round(avg(mx)), min: Math.round(avg(mn)), lo: Math.round(Math.min(...mn)), rain: pr.filter(x => x >= 2).length, n: pr.length };
      try { localStorage.setItem(k, JSON.stringify(c)); } catch (_) { } return c; } catch (_) { return null; }
  }
  function wxLine(c, sd) {
    const src = c.prev ? 'Based on last year\'s weather on the same dates' : 'Based on the forecast';
    let t;
    if (c.max >= 30) t = pick([`${src}, il fera autour de ${c.max}°C. Sunscreen, a hat, and always carry water: heat gives no warning.`, `${src} : ${c.max}°C during the day. Your handheld fan will finally be useful.`], sd);
    else if (c.max >= 24) t = pick([`${src}, autour de ${c.max}°C during the day: shorts, sunglasses and sunscreen, the winning combo.`, `${src} : autour de ${c.max}°C. Perfect terrace weather, but don't forget sunscreen.`], sd);
    else if (c.max >= 15) t = `${src}, entre ${c.min} and ${c.max}°C. A jumper for the evening, a light jacket, and you're set.`;
    else if (c.lo > 0) t = pick([`${src} : no more than ${c.max}°C. Coat, scarf, and the right to grumble a little about the cold.`, `${src}, ${c.max}°C at best. The big jumper finally gets its moment of glory.`], sd);
    else t = `${src}, it drops to ${c.lo}°C. Hat, gloves, warm socks: you'll look like an onion, but a warm one.`;
    const L = [t];
    if (c.n && c.rain / c.n >= .4) L.push(`Il ${c.prev ? 'a plu' : 'devrait pleuvoir'} ${c.rain} day${c.rain !== 1 ? 's' : ''} of ${c.n}${c.prev ? ' last year at this time' : ''}. Umbrella or rain jacket, or it's a free shower.`);
    return L;
  }
  async function fillWx(el) { el.classList.add('done'); const t = typeof trip === 'function' ? trip(el.dataset.trip) : null; if (!t) return;
    const c = await climat(t); if (!c || !el.isConnected) return; const L = wxLine(c, seedOf(t.id)), ul = el.closest('.mot').querySelector('ul'), w = ul.querySelector('[data-w]');
    if (w) { w.textContent = L[0]; w.classList.add('mot-new'); } else ul.insertAdjacentHTML('afterbegin', `<li class="mot-new">${esc(L[0])}</li>`);
    if (L[1]) (w || ul.firstElementChild).insertAdjacentHTML('afterend', `<li class="mot-new">${esc(L[1])}</li>`); }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.querySelectorAll) n.querySelectorAll('.mot-wx:not(.done)').forEach(fillWx); }))).observe(document.documentElement, { childList: true, subtree: true });
  window.motItems = t => motFor(t).filter(x => x.i).map(x => ({ k: 'val', l: x.i, d: '' }));

  // quelques jours avant le départ : le mot revient, une seule fois par voyage
  const KEY = id => 'escale:mot:' + id;
  function check() {
    if (typeof S === 'undefined' || !S.trips || typeof current === 'undefined' || current !== 'home') return false;
    const gt = document.querySelector('.gate'); if ((gt && !gt.hidden) || document.querySelector('.panel.open, .tour, .guide')) return false;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const t = S.trips.find(x => { if (!x.du) return false; const d = Math.round((new Date(x.du) - now) / 864e5); try { return d >= 0 && d <= 5 && !localStorage.getItem(KEY(x.id)); } catch (_) { return false; } });
    if (!t) return false;
    try { localStorage.setItem(KEY(t.id), '1'); } catch (_) { }
    const d = Math.round((new Date(t.du) - now) / 864e5), when = d === 0 ? 'It\'s the big day' : d === 1 ? 'Leaving tomorrow' : `Leaving in ${d} days`;
    openPanel(`<h2>${when} !</h2>${card(t, 'Before you zip up your suitcase')}
      <button class="btn full" data-act="prep" data-trip="${t.id}">See my packing list and checklist<i>${SV.arrow}</i></button>${CLOSE('Merci Eskalys')}`);
    return true;
  }
  let tries = 0; const tm = setInterval(() => { tries++; if (check() || tries > 40) clearInterval(tm); }, 3000);   // essaie pendant 2 minutes, le temps que les voyages soient chargés
})();
