/* Eskalys : le guide complet de l'appli, montré une fois aux nouveaux comptes (sans voyage) sur l'appareil,
 * relançable depuis l'aide. Organisé en chapitres : on peut passer d'un chapitre à l'autre, revenir, ou tout passer.
 * Chaque étape dit ce que fait la fonction et le geste pour s'en servir. */
(() => {
  const CH = [
    ['Welcome', '#264D33', [
      ['plane', 'Welcome to Eskalys', 'One journal per trip to keep your memories, your photos and what you spent in one place. This guide shows you everything in two minutes.', ['Swipe left or tap Next to continue', 'Tap a chapter at the top to jump straight to it']],
      ['menu', 'Finding your way', 'At the bottom, five tabs: Home, Trips, Posts, Budget and Profile. The round + button adds whatever you need, wherever you are.', ['+: an expense, a page, a photo, a trip', 'Swipe from the left edge to go back']],
    ]],
    ['Your journals', '#8B6B4A', [
      ['book', 'One journal per trip', 'Create a trip with +: country, city, dates and budget. It becomes a leather-bound journal, standing on your wooden bookshelf (Trips screen, then Journal).', ['Scroll the shelf with your finger to choose a journal', 'Tap a journal to open it', 'Tap an object on the shelf to change it']],
      ['book', 'Pages that turn', 'The journal opens on a double page: the day’s photos on the left, the title and your text on the right. Pages turn over the binding, like a real journal.', ['Swipe left: next page', 'Swipe right: previous page', 'Tap a page to zoom in, tap beside it to close'], 'book'],
      ['pencil', 'Write and decorate', 'Tap the pencil at the top of the journal. Tap the spot on the page where you want to write: a text box opens right there. Add your photos, then stickers: emojis, washi tape, labels, or stickers cut out of your own photos.', ['Drag a sticker to move it', 'Pinch with two fingers to resize or rotate it', 'Tap Done when your page is ready']],
      ['img', 'Your photos wherever you like', 'In edit mode, every photo sits freely on the page, like a sticker. Crop it, choose its format and its frame, or no frame at all: your journal, your layout.', ['Drag a photo to move it, pinch to resize or rotate it', 'Tap a photo then ✂ to crop it, ▢ to change its frame', 'Vintage frames: gold oval and round, engraved silver, burgundy, gold and pink hearts, the photo slides into the opening', 'Polaroid with caption, round, stamp, film, taped…']],
      ['star', 'A journal in your style', 'Choose the leather colour of each journal, the page layout, the font and the paper: plain, coloured, kraft, watercolour, graph paper, old paper, midnight blue…', ['In the journal, in edit mode: the Aa button', 'Paper: “Use this paper on every page” in one tap', '3D stickers: flowers, bows, wax seals, prints and kisses, lace, autumn leaves and pine cones', 'In the trip overview: change the cover with the camera button']],
      ['users', 'A shared journal', 'Invite the friends who were on the trip to fill in the journal with you: they write, add their photos and decorate the pages. They never see your budget, your expenses or your documents.', ['In the journal, tap the two-people icon', 'Journals shared with you are in Journal, under your shelf']],
    ]],
    ['Your budget', '#B8452C', [
      ['wallet', 'Your expenses in two seconds', 'Log an expense in euros or in the local currency: Eskalys converts it at today’s rate, spreads hotel nights over their days and tells you how much you have left per day.', ['+ then Expense, or the bottom button in a trip', 'Take a photo of a receipt: it’s read on your phone, nothing is sent']],
      ['target', 'Where your money goes', 'The Budget tab shows each trip’s gauge, the categories that might go over, your biggest expenses and how things change from one trip to the next.', ['Tap a category to see the details', 'Change the budget per category in Edit']],
      ['users', 'Between friends', 'In a trip’s Between friends tab, add your travel companions. For each expense, say who paid and for whom: Eskalys works out who owes how much to whom, with as few repayments as possible.', ['Invite with a link, even someone without an account', 'Tick a repayment once it’s done']],
    ]],
    ['Before you leave', '#3F4E8C', [
      ['clock', 'Plan your trip', 'In the overview of an upcoming trip: the countdown to departure, the local time, the weather for the days of the trip, the country’s must-sees and your checklist.', ['The weather shows up about two weeks before departure', 'Tick each checklist item when it’s ready']],
      ['lock', 'Your documents in one place', 'The trip’s Documents folder stores your plane or train tickets, and your files: bookings, insurance, visa. It always stays private, even if the album is shared.', ['Import a PDF or a photo of a ticket: Eskalys turns it into a boarding pass', 'Always keep your original documents with you']],
      ['wallet', 'Simulate your trip', 'Before you even decide: choose a country, your cities and your dates, tick the real activities you fancy with their prices, and how you like to eat. Eskalys estimates everything: transport, accommodation, meals, travel between cities and the unexpected, high or low season included.', ['Tips, a country’s page, then Simulate this trip', 'Save it in your wish list: it stays yours, never shared', 'The day you book, it becomes a journal in one tap', 'Indicative prices, to be checked']],
    ]],
    ['Your world', '#1E8C8E', [
      ['globe', 'Your world map', 'All your trips show up on a 3D globe or a flat map: the countries you’ve visited, the ones you dream of, and your trips in numbers (countries, days, kilometres).', ['Spin the globe with your finger', 'Add a country to your wish list with a little note']],
      ['page', 'Your Eskalys passport', 'With every new country, a stamp lands in your passport. You’ll find it on your profile, next to your first name.', ['Turn its pages with your finger', 'Choose its colour, your photo and who can see it']],
      ['spark', 'Assistant and trip ideas', 'The assistant answers your questions about your expenses and helps you pick your next destination. The Where to next? screen suggests countries based on your tastes and your budget.', ['Ask a question as you would a friend: “How much do I have left per day?”', 'The assistant never reads your notes, your photos or your friends']],
      ['star', 'Where to go, when and on what budget', 'In Tips, the My budget tab suggests countries and cities that fit your budget, flight included. The When? filter follows the right season for the month you pick. Near me suggests cities in your own country, which no longer shows up in the other suggestions.', ['Where you live is set in the settings', 'Tap a city for its detailed simulation']],
      ['pin', 'Your route in 3D', 'In Map, then Route: your trip on a real 3D relief map. Add each place you visited with a photo: the route draws itself bit by bit, with a pin and a polaroid at each place.', ['Search for the exact place: museum, café, beach', 'One photo per place, picked from your journal or added', 'Rotate, tilt and zoom with your fingers']],
    ]],
    ['With your friends', '#C9476A', [
      ['comment', 'Share your memories', 'In Posts, post photos and share your albums. Your friends react with emojis and leave comments, and their albums open in the same journal, read-only.', ['Add friends from your profile', 'Report content or block someone from the three dots']],
      ['target', 'Challenges and missions', 'Send a friend a photo challenge, with limited time to complete it. During a trip, a surprise mission arrives every day: two hours to complete it. Points fill up your jar.', ['Points, badges, streaks and a leaderboard among friends', 'Choose your notifications in Profile, Settings']],
      ['globe', 'Their routes on the map', 'In Map, the Between friends button opens your friends’ routes: choose a friend, then one of their trips, and follow their route in 3D with their photos.', ['Only the trips they share with you show up', 'Tap a place at the bottom to fly there']],
    ]],
    ['Everything stays yours', '#20243A', [
      ['lock', 'Private by default', 'Everything is private to begin with. For every album or post, you choose: only you, your friends or everyone. Your expenses and your documents are never shown.', ['Even offline, you can log everything: it’s sent once you’re back online', 'Profile, Settings: download or delete all your data whenever you want']],
      ['star', 'Your opinion matters', 'In the settings, rate the app or send an idea for an improvement, a bug or a comment: everything goes straight to the Eskalys team.', ['Settings, then Your feedback']],
    ]],
  ];
  const STEPS = CH.flatMap(([n, c, L], ci) => L.map(([ic, t, d, tips, ill]) => ({ ci, n, c, ic, t, d, tips, ill })));
  // nouveautés de la version 2.10 (carnet libre, papiers, carnet à plusieurs) : montrées une fois aux comptes qui ont déjà vu le guide
  const NEWS = new Set(['Your photos wherever you like', 'A journal in your style', 'A shared journal']), NEWS_V = 'v2.10';
  let LIST = STEPS, newsMode = false;
  const key = () => `escale:guide2:${(typeof ME !== 'undefined' && ME && ME.id) || 'x'}`;
  const seen = () => { try { return localStorage.getItem(key()) === '1' || localStorage.getItem('escale-guide-seen') === '1'; } catch (_) { return true; } };
  const nkey = () => `escale:guide-news:${NEWS_V}:${(typeof ME !== 'undefined' && ME && ME.id) || 'x'}`;
  const newsSeen = () => { try { return localStorage.getItem(nkey()) === '1'; } catch (_) { return true; } };
  const mark = () => { try { localStorage.setItem(nkey(), '1'); } catch (_) { } try { localStorage.setItem(key(), '1'); localStorage.setItem('escale-guide-seen', '1'); } catch (_) { } };
  const BOOK = `<div class="gd-book" aria-hidden="true"><i class="l"></i><i class="r"></i><i class="leaf"></i></div>`;
  let el = null, i = 0;
  function draw() {
    const s = LIST[i], last = i === LIST.length - 1, none = !S.trips || !S.trips.length;
    el.innerHTML = `<div class="gd-card" role="dialog" aria-modal="true" aria-labelledby="gdT">
      <button class="gd-skip" data-g="skip">Skip</button>
      <div class="gd-chs" role="tablist">${CH.map(([n], k) => `<button role="tab" data-g="ch" data-k="${k}" class="${k === s.ci ? 'on' : ''}" aria-selected="${k === s.ci}">${n}</button>`).join('')}</div>
      <div class="gd-ill" style="--c:${s.c}">${s.ill === 'book' ? BOOK : `<span>${SV[s.ic] || SV.star || ''}</span>`}</div>
      <p class="gd-n">${newsMode ? 'What’s new' : s.n}, ${i + 1} of ${LIST.length}</p>${NEWS.has(s.t) ? '<em class="gd-new">New</em>' : ''}<h2 id="gdT">${s.t}</h2><p class="gd-d">${s.d}</p>
      ${s.tips && s.tips.length ? `<ul class="gd-tips">${s.tips.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${typeof tourFor === 'function' && tourFor(CH[s.ci][0]) ? `<button class="gd-show" data-g="tour">👆 Show me in the app</button>` : ''}
      <div class="gd-bar"><i style="width:${Math.round((i + 1) / LIST.length * 100)}%"></i></div>
      <div class="gd-acts">${i ? '<button class="btn2" data-g="prev">Back</button>' : '<span></span>'}<button class="btn" data-g="${last ? 'end' : 'next'}">${last ? (none ? 'Create my first trip' : 'Let’s go') : 'Next'}<i>${SV.arrow}</i></button></div></div>`;
    const on = el.querySelector('.gd-chs .on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    el.querySelector('[data-g="' + (last ? 'end' : 'next') + '"]').focus({ preventScroll: true });
  }
  function close(go) { mark(); el.classList.remove('on'); setTimeout(() => { el.remove(); el = null; }, 250); if (go && (!S.trips || !S.trips.length)) setTimeout(() => ACT.newTrip({}), 300); }
  window.showGuide = (start, news) => {
    if (el) return; i = start || 0; newsMode = !!news; LIST = news ? STEPS.filter(x => NEWS.has(x.t)) : STEPS; el = document.createElement('div'); el.className = 'guide';
    (document.getElementById('phone') || document.body).appendChild(el); draw(); requestAnimationFrame(() => el.classList.add('on'));
    el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g;
      if (g === 'tour') { const nm = CH[LIST[i].ci][0]; mark(); el.classList.remove('on'); setTimeout(() => { if (el) { el.remove(); el = null; } startTour(nm); }, 250); }
      else if (g === 'skip') close(false); else if (g === 'end') close(true);
      else if (g === 'ch') { if (newsMode) { newsMode = false; LIST = STEPS; } i = Math.max(0, LIST.findIndex(x => x.ci === +b.dataset.k)); draw(); }
      else { i += g === 'next' ? 1 : -1; draw(); } });
    let x0 = null; el.addEventListener('touchstart', e => { x0 = e.target.closest('.gd-chs') ? null : e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) < 50) return; if (dx < 0 && i < LIST.length - 1) { i++; draw(); } else if (dx > 0 && i > 0) { i--; draw(); } });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') close(false); if (e.key === 'ArrowRight' && i < LIST.length - 1) { i++; draw(); } if (e.key === 'ArrowLeft' && i) { i--; draw(); } });
  };
  ACT.guide = () => { closePanel(); setTimeout(() => showGuide(0), 300); };
  // première arrivée sur l'accueil après la connexion
  const go0 = go;
  go = (s, mode) => { go0(s, mode); if (s === 'home' && typeof ME !== 'undefined' && ME && !document.body.classList.contains('gated') && !(S.trips && S.trips.length) && !seen()) setTimeout(() => { if (!seen() && current === 'home') showGuide(); }, 700);
    else if (s === 'home' && typeof ME !== 'undefined' && ME && !document.body.classList.contains('gated') && seen() && !newsSeen()) setTimeout(() => { if (!newsSeen() && current === 'home' && !$('panel').classList.contains('open')) showGuide(0, true); }, 900); };
})();
