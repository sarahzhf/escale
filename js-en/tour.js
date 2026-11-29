/* Eskalys : visite guidée DANS l'appli. Met en lumière le vrai bouton, explique dans une bulle,
   et laisse toucher le bouton pour avancer (ou « Suivant »). Une visite par chapitre du guide, « Passer » partout. */
(() => {
  const TOURS = {
    'Bienvenue': [
      { go: 'home', sel: '.htext, .hhero', t: 'Your home screen', d: 'Your next trip or the one in progress, front and centre as soon as you open Eskalys.' },
      { go: 'home', sel: '.hfeat', t: 'Your map and your numbers', d: 'The countries you’ve visited on a globe, and your trips in numbers.' },
      { go: 'home', sel: '.hf-wide', t: 'Where to next?', d: 'Trip ideas based on your tastes and your budget.' },
      { go: 'home', sel: '#homeCal', t: 'Your calendar', d: 'Your past and upcoming trips, month by month.' },
      { go: 'home', sel: '.wishes', t: 'Your wish list', d: 'The countries you dream of, with a little note for each one.' },
      { go: 'home', sel: '#fab', t: 'The + button', d: 'Add an expense, a journal page or a photo, wherever you are.' },
    ],
    'Tes carnets': [
      { go: 'journal', sel: '.bookcase', t: 'Your bookshelf', d: 'Each trip is a leather journal standing on the shelf. Tap one to open it, then the pencil to write and decorate.' },
      { go: 'journal', sel: '.shelf-info', t: 'The selected journal', d: 'Its title, its dates, and the button to open it.' },
      { go: 'journal', sel: '.collab-shelf', t: 'Shared journals', d: 'The journals you fill in with the friends who were on the trip.' },
      { go: 'journal', sel: '.pinwall', t: 'Your memory wall', d: 'Your best pages, pinned up like on a board.' },
      { go: 'carnets', sel: '.vsearch', t: 'Find a trip', d: 'Search by country, city or year.' },
      { go: 'carnets', sel: '.vchips', t: 'Sort your trips', d: 'Ongoing, upcoming, past or favourites.' },
      { go: 'carnets', sel: '.vcard.new, [data-act="newTrip"]', t: 'Create a trip', d: 'Country, city, dates and budget: your new journal shows up on the bookshelf.' },
    ],
    'Ton budget': [
      { go: 'depenses', sel: '.tripchips', t: 'Choose your trip', d: 'Switch from one trip to another to see its budget.' },
      { go: 'depenses', sel: '#gauge', t: 'The gauge', d: 'What you’ve spent compared with your budget, and what you have left per day.' },
      { go: 'depenses', sel: '.titlebar [data-act="addExp"], [data-act="addExp"]', t: 'Log an expense', d: 'In euros or in the local currency: Eskalys converts it and sorts it by category.' },
      { go: 'depenses', sel: '.g-act, [data-act="budget"]', t: 'Your budget', d: 'Set a total budget or one per category, and get warned if you go over.' },
      { go: 'depenses', sel: '.sx-tiles, .st-head', t: 'Your statistics', d: 'Where your money goes: tap a category for its details, and compare your trips.' },
    ],
    'Avant de partir': [
      { go: 'carnets', sel: '.vlist .vcard:not(.new)', t: 'Open an upcoming trip', d: 'There you’ll find the countdown, the local time, the weather, the must-sees and your checklist.' },
      { go: 'home', sel: '.hf-wide', t: 'Ideas and tips', d: 'Practical info for every country: currency, sockets, emergency numbers, tipping and when to go.' },
    ],
    'Ton monde': [
      { go: 'monde', sel: '.mw-hero', t: 'Your visited countries', d: 'How many countries you’ve seen, and what share of the world.' },
      { go: 'monde', sel: '.mw-grid', t: 'Your trips in numbers', d: 'Days of travel, kilometres covered and your furthest trip.' },
      { go: 'monde', sel: '#flagbox', t: 'Your flag collection', d: 'A flag for every country visited. Flick them with your finger or tilt your phone.' },
      { go: 'monde', sel: '.mw-conts', t: 'The continents', d: 'Your progress on each continent.' },
    ],
    'Avec tes amis': [
      { go: 'fil', sel: '.stories', t: 'Your friends', d: 'Your friends’ latest memories, at a glance.' },
      { go: 'fil', sel: '.seg2', t: 'Friends, Discover, Challenges, Places', d: 'Photo challenges to complete, and favourite places from real people, by country.' },
      { go: 'fil', sel: '.fhead [data-act="compose"], [data-act="compose"]', t: 'Post a memory', d: 'A photo, some text, and you choose who sees it: you, your friends or everyone.' },
      { go: 'fil', sel: '.fhead [data-act="findFriends"], [data-act="findFriends"]', t: 'Find friends', d: 'Search for your friends by their username and add them.' },
    ],
    'Tout reste à toi': [
      { go: 'profil', sel: '.pmain, .prow', t: 'Your profile', d: 'Your photo, your name and your traveller’s passport.' },
      { go: 'profil', sel: '.pstats', t: 'Your numbers', d: 'Your countries, your posts and your friends.' },
      { go: 'profil', sel: '.tb2 [data-act="profile"]', t: 'Your settings', d: 'Everything is private by default. Here, you can download or delete all your data whenever you want.' },
    ],
  };
  const tourFor = name => TOURS[name] || TOURS[Object.keys(TOURS).find(k => name && name.toLowerCase().includes(k.toLowerCase().split(' ').pop()))] || null;
  let ov = null, steps = [], k = 0, dir = 1, clickOff = null;
  const visible = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight; };
  const find = sel => sel.split(',').map(s => [...document.querySelectorAll(s.trim())].find(visible)).find(Boolean);
  function end() { if (clickOff) clickOff(); clickOff = null; if (ov && typeof current !== 'undefined' && current !== 'home') { const sc = document.querySelector('#s-' + current); if (sc) sc.scrollTop = 0; } if (ov) { ov.classList.remove('on'); const o = ov; setTimeout(() => o.remove(), 250); ov = null; } }
  function show() {
    const s = steps[k]; if (!s) return end();
    try { if (typeof closePanel === 'function') closePanel(); } catch (_) { }
    if (s.go && typeof current !== 'undefined' && current !== s.go) { try { go(s.go); } catch (_) { } return setTimeout(show2, 500); }
    show2();
  }
  function show2() {
    if (!ov) return;
    const s = steps[k], el = find(s.sel) || [...document.querySelectorAll(s.sel)].find(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
    if (!el) { k += dir; return k >= 0 && k < steps.length ? show() : end(); }   // élément absent (ex. pas encore de voyage) : on passe
    el.scrollIntoView({ block: 'center' }); const ph = document.querySelector('.phone'); if (ph) ph.scrollTop = 0; scrollTo(0, 0);
    setTimeout(() => requestAnimationFrame(() => {
      if (!ov) return;
      const host = ov.getBoundingClientRect(), r0 = el.getBoundingClientRect(), H = host.height || innerHeight;
      const r = { left: r0.left - host.left, top: r0.top - host.top, width: r0.width, height: r0.height }; r.bottom = r.top + r.height;
      const pad = 6, last = k === steps.length - 1, top = Math.max(4, r.top - pad), bot = Math.min(H - 4, r.bottom + pad);
      ov.querySelector('.tr-hole').style.cssText = `left:${Math.max(4, r.left - pad)}px;top:${top}px;width:${Math.min(host.width - 8, r.width + pad * 2)}px;height:${bot - top}px`;
      const b = ov.querySelector('.tr-bub'); b.style.cssText = 'top:0;visibility:hidden';
      b.innerHTML = `<p class="tr-n">${k + 1} of ${steps.length}</p><h3 id="trT">${s.t}</h3><p>${s.d}</p>
        <div class="tr-a"><button class="tr-skip" data-t="skip">Skip</button>${k ? '<button class="btn2" data-t="prev">Back</button>' : ''}<button class="btn" data-t="next">${last ? 'Done' : 'Next'}</button></div>`;
      const bh = b.offsetHeight + 14;
      b.style.cssText = H - bot >= bh ? `top:${bot + 14}px` : top >= bh ? `top:${top - bh}px` : `bottom:12px`;
      b.querySelector('[data-t="next"]').focus({ preventScroll: true });
    }), 120);
  }
  window.startTour = (name, list) => {
    steps = list || tourFor(name) || []; if (!steps.length) return false; k = 0; dir = 1; end();
    ov = document.createElement('div'); ov.className = 'tour'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-labelledby', 'trT');
    ov.innerHTML = '<div class="tr-hole" aria-hidden="true"></div><div class="tr-bub" aria-live="polite"></div>';
    (document.getElementById('phone') || document.body).appendChild(ov); requestAnimationFrame(() => ov.classList.add('on'));
    ov.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = b.dataset.t;
      if (t === 'skip') end(); else { dir = t === 'next' ? 1 : -1; k += dir; if (k >= steps.length) end(); else show(); } });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') end(); });
    show(); return true;
  };
  window.TOURS = TOURS; window.tourFor = tourFor;
})();
/* garde-fou : sur iPhone, un focus ou un scrollIntoView pouvait faire glisser tout l'écran vers le haut
   et laisser voir un panneau fermé sous la barre d'onglets. On remet l'écran en place aussitôt. */
(() => {
  const fix = el => () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } };
  const hook = () => { const ph = document.querySelector('.phone'); if (ph) ph.addEventListener('scroll', fix(ph), { passive: true });
    addEventListener('scroll', () => { if (scrollY || scrollX) scrollTo(0, 0); }, { passive: true }); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', hook) : hook();
})();
