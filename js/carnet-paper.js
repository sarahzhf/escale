/* Eskalys v2.18 : le carnet, habillage Eskalys.
   Fond lin clair, encre bleu nuit et or. En haut, le retour aux carnets et le menu ; dessous, le titre façon étiquette de bagage
   et l'onglet Livre / Planche (toutes les pages d'un coup). En bas, une sangle avec Écrire, Dessiner et Page.
   Le dessin : une trousse d'outils nommés (plume, crayon, feutre, surligneur, gomme) et les sept encres Eskalys.
   Un dessin est enregistré dans les éléments de la page (k « i ») : d = points du tracé, en millièmes de la double page. */
'use strict';
(() => {
  const S = (d, w = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    book: S('<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>'),
    grid: S('<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>'),
    more: S('<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>'),
    pen: S('<path d="M4 20l4.2-1 10.6-10.6a2.1 2.1 0 0 0-3-3L5.2 16 4 20z"/><path d="M14.5 6.5l3 3"/>'),
    plus: S('<path d="M12 5v14M5 12h14"/>', 2.2),
    prev: S('<path d="M15 5l-7 7 7 7"/>', 2.2), next: S('<path d="M9 5l7 7-7 7"/>', 2.2),
    draw: S('<path d="M3 17c3-1 4.5-6 7.5-6S13 15 15.5 15 19 9 21 8"/>', 2),
    undo: S('<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>'), redo: S('<path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5h-9a5 5 0 0 0 0 10h2"/>'),
    trash: S('<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/><path d="M10.5 11v6M13.5 11v6"/>'),
  };
  const INKS = [['#20243A', 'Nuit'], ['#B8452C', 'Brique'], ['#C99A2E', 'Safran'], ['#264D33', 'Sapin'], ['#3C6E8F', 'Méditerranée'], ['#C26B7A', 'Rose'], ['#7B6A9E', 'Lilas']];
  const INK_C = INKS.map(x => x[0]); // encres Eskalys
  const TOOL_IC = { // petites icônes au trait, une par outil
    plume: S('<path d="M12 3c3.5 3.5 5 7 5 11l-5 5-5-5c0-4 1.5-7.5 5-11z"/><path d="M12 9v5"/><circle cx="12" cy="15.5" r=".9" fill="currentColor"/>', 1.7),
    crayon: S('<path d="M5 19l1.2-4.2L15.5 5.5l3 3-9.3 9.3L5 19z"/><path d="M13.5 7.5l3 3"/>', 1.7),
    feutre: S('<path d="M7 17l-2 2 0 0M8 16l8.5-8.5a2.1 2.1 0 0 1 3 3L11 19l-4 1 1-4z"/>', 1.9),
    surligneur: S('<path d="M9 15l-3 3v2h5l2-3"/><path d="M9 15l7.5-9.5 3 3L12 17z"/><path d="M4 21h16" opacity=".5"/>', 1.7),
    gomme: S('<path d="M8.5 19.5L4 15l9.5-9.5 6 6-8 8H20"/><path d="M8 11l6 6"/>', 1.7),
  };
  const PENS = { // largeur à l'échelle de la page, opacité
    plume: { w: 2.3, o: 1, n: 'Plume' }, crayon: { w: 1.5, o: .72, n: 'Crayon' }, feutre: { w: 4.6, o: .94, n: 'Feutre' },
    surligneur: { w: 13, o: .34, n: 'Surligneur', cap: 'butt' }, gomme: { n: 'Gomme' },
  };
  const isPaper = () => { const el = $('book'); return !!(el && el.classList.contains('paper')); };
  const pagesN = b => (b.spreads || []).filter(x => x.kind === 'day').length;
  const pagesTxt = b => { const n = pagesN(b); return n ? `${n} page${n > 1 ? 's' : ''}` : 'Pas encore de page'; };

  /* ---------- tracés : points <-> chemin lissé ---------- */
  const ptsOf = d => { const n = String(d || '').match(/-?\d+(?:\.\d+)?/g) || [], out = []; for (let i = 0; i + 1 < n.length; i += 2) out.push([+n[i], +n[i + 1]]); return out; };
  const splitStrokes = d => String(d || '').split('M').map(x => x.trim()).filter(Boolean).map(x => ptsOf(x));
  const smooth = P => { if (!P.length) return ''; if (P.length < 3) return `M${P[0][0]} ${P[0][1]}` + P.slice(1).map(p => `L${p[0]} ${p[1]}`).join('') + (P.length === 1 ? `l.1 .1` : '');
    let s = `M${P[0][0]} ${P[0][1]}`; for (let i = 1; i < P.length - 1; i++) { const mx = (P[i][0] + P[i + 1][0]) / 2, my = (P[i][1] + P[i + 1][1]) / 2; s += `Q${P[i][0]} ${P[i][1]} ${mx.toFixed(1)} ${my.toFixed(1)}`; }
    const L = P[P.length - 1]; return s + `L${L[0]} ${L[1]}`; };
  const pathOf = strokes => strokes.map(smooth).join('');
  const serial = P => 'M' + P.map(p => `${Math.round(p[0])} ${Math.round(p[1])}`).join(' ');

  // rendu d'un dessin enregistré (dans la page, dans la grille, dans les albums partagés)
  function inkHTML(s, i) {
    const pn = PENS[s.pn] && s.pn !== 'gomme' ? s.pn : 'plume', P = PENS[pn], w = +s.lw || P.w, c = /^#[0-9a-fA-F]{6}$/.test(s.c || '') ? s.c : '#1F1F24';
    return `<div class="stk ink" data-si="${i}"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path d="${pathOf(splitStrokes(s.d))}" class="ink-${pn}" style="stroke:${c};stroke-width:calc(var(--k,1) * ${w}px);opacity:${P.o}" vector-effect="non-scaling-stroke"/></svg></div>`;
  }
  const sh0 = stickerHTML; stickerHTML = (s, i, edit) => s && s.k === 'i' ? inkHTML(s, i) : sh0(s, i, edit);

  /* ---------- habillage à l'ouverture ---------- */
  const ob = openBook; openBook = (book, start) => { ob(book, start); const el = $('book'); if (!el || !BK) return;
    el.classList.add('paper'); el.classList.remove('grid-on'); BK.view = 'book';
    const top = el.querySelector('.bk-top'), x = top && top.querySelector('[data-act="bkClose"]'); if (!x) return;
    x.classList.add('bk-back'); x.innerHTML = `${IC.prev}<span>Carnets</span>`;
    top.insertAdjacentHTML('beforeend', `<span class="bk-sp"></span>${book.own ? `<button class="bk-ic" data-act="bkMore" aria-label="Plus d'options">${IC.more}</button>` : ''}`);
    top.insertAdjacentHTML('afterend', `<div class="bk-head"><div class="bk-tag"><small>Carnet de voyage</small><b>${esc(book.title)}</b><em id="bkNp">${pagesTxt(book)}</em></div>
      <div class="bk-seg" role="tablist"><button class="vw on" role="tab" data-act="bkView" data-v="book" aria-selected="true">${IC.book}<span>Livre</span></button><button class="vw" role="tab" data-act="bkView" data-v="grid" aria-selected="false">${IC.grid}<span>Planche</span></button></div></div>`);
  };
  const br0 = bkRender; bkRender = () => { br0(); if (!BK) return; const np = $('bkNp'); if (np) np.textContent = pagesTxt(BK.book); if (BK.view === 'grid') renderGrid(); if (BK.draw) inkLayer(); };

  /* ---------- menu « Plus » : les réglages rangés hors de la barre ---------- */
  const MORE = [['bkModeles', 'Modèles de pages', 'Décorer une page ou tout le carnet'], ['bkColor', 'Couleur du carnet', 'Le cuir, sur l’étagère et pour tes amis'],
    ['collabManage', 'Carnet à plusieurs', 'Inviter les amis du voyage'], ['bkHistory', 'Historique', 'Qui a modifié quoi']];
  ACT.bkMore = () => { const top = document.querySelector('#book .bk-top'); if (!top) return;
    const L = MORE.filter(([a]) => top.querySelector(`[data-act="${a}"]`));
    openPanel(`<h2>Le carnet</h2><div class="bk-morelist">${L.map(([a, n, d]) => `<button data-more="${a}"><b>${n}</b><em>${d}</em>${SV.chev || ''}</button>`).join('')}</div>${CLOSE()}`, p => {
      p.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { const btn = top.querySelector(`[data-act="${b.dataset.more}"]`); closePanel(); if (btn) setTimeout(() => btn.click(), 330); });
    }, { nofocus: true }); };

  /* ---------- vue grille ---------- */
  ACT.bkView = d => { if (!BK) return; if (BK.draw) drawDone(); if (BK.edit) ACT.bkEdit(); BK.view = d.v === 'grid' ? 'grid' : 'book';
    const el = $('book'); el.classList.toggle('grid-on', BK.view === 'grid'); el.querySelectorAll('.vw').forEach(b => { const on = b.dataset.v === BK.view; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (BK.view === 'grid') renderGrid(); else { const g = $('bkGrid'); if (g) g.remove(); } bkBar(); };
  function renderGrid() {
    const st = $('bkStage'); if (!st || !BK) return; let g = $('bkGrid'); if (!g) { g = document.createElement('div'); g.id = 'bkGrid'; g.className = 'bk-grid'; st.appendChild(g); }
    const b = BK.book, W = Math.max(120, Math.min((st.clientWidth - 52) / 2, 300)), k = W / (2 * PG_W), H = PG_H * k;
    g.innerHTML = b.spreads.map((s, i) => {
      if (s.kind === 'add') return b.own ? `<button class="plc add" data-act="bkNewPage" style="width:${W}px;height:${H}px"><i>${IC.plus}</i><em>Nouvelle page</em></button>` : '';
      const lab = s.kind === 'intro' ? 'Couverture' : `Jour ${s.e.j}${s.e.t ? ', ' + s.e.t : ''}`;
      const stk = s.kind === 'day' ? (s.e.st || []).map((x, j) => stickerHTML(x, 1000 + j, false)).join('') : '';
      return `<div class="plc ${i === BK.i ? 'cur' : ''}" data-act="bkGridGo" data-i="${i}" role="button" tabindex="0" aria-label="${esc(lab)}"><div class="gsp" style="--k:${k};width:${W}px;height:${H}px"><div class="bk-spread"><div class="bk-pg l">${pageHTML(b, s, 'l')}</div><div class="bk-pg r">${pageHTML(b, s, 'r')}</div><div class="bk-gutter"></div><div class="bk-stk">${stk}</div></div></div><em>${esc(lab)}</em></div>`;
    }).join('');
    g.querySelectorAll('.gsp [data-act]').forEach(x => x.removeAttribute('data-act')); g.querySelectorAll('.gsp button,.gsp a').forEach(x => { x.tabIndex = -1; x.setAttribute('aria-hidden', 'true'); });
    g.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable')); g.querySelectorAll('input,textarea,select').forEach(x => { x.disabled = true; x.tabIndex = -1; });
  }
  ACT.bkGridGo = d => { if (!BK) return; BK.i = Math.max(0, Math.min(+d.i || 0, BK.book.spreads.length - 1)); BK.zoom = null; ACT.bkView({ v: 'book' }); bkRender(); };
  // en grille, glisser ou toucher ne tourne pas les pages cachées
  const step0 = step; step = dir => { if (BK && (BK.view === 'grid' || BK.draw)) return; step0(dir); };
  const tap0 = bookTap; bookTap = (x, y) => { if (BK && (BK.view === 'grid' || BK.draw)) return; tap0(x, y); };

  /* ---------- barre du bas ---------- */
  const bb0 = bkBar; bkBar = () => { bb0(); if (!BK || !isPaper()) return; const bot = $('bkBot'); if (!bot) return;
    if (BK.draw) { bot.innerHTML = drawBarHTML(); return; }
    if (BK.view === 'grid') { bot.innerHTML = `<p class="bk-hint">Touche une page pour l’ouvrir.</p>`; return; }
    if (BK.edit) { const tools = bot.querySelector('.bk-tools.wide'); if (tools && !tools.querySelector('[data-act="bkDraw"]')) { const sty = tools.querySelector('[data-act="bkStyle"]'); (sty || tools.lastElementChild).insertAdjacentHTML(sty ? 'beforebegin' : 'beforebegin', `<button data-act="bkDraw">${IC.draw}<span>Dessin</span></button>`); } return; }
    const n = BK.book.spreads.length, own = BK.book.own;
    bot.innerHTML = `<div class="bk-dots">${BK.book.spreads.map((_, k) => `<i class="${k === BK.i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="bk-strap"><button class="nav" data-act="bkPrev" aria-label="Page précédente" ${BK.i || BK.zoom === 'r' ? '' : 'disabled'}>${IC.prev}</button>${own ? `<button class="lab" data-act="bkEdit">${IC.pen}<span>Écrire</span></button><button class="lab" data-act="bkDrawGo">${IC.draw}<span>Dessiner</span></button><button class="lab" data-act="bkNewPage">${IC.plus}<span>Page</span></button>` : ''}<button class="nav" data-act="bkNext" aria-label="Page suivante" ${BK.i < n - 1 || BK.zoom === 'l' ? '' : 'disabled'}>${IC.next}</button></div>`;
  };

  /* ---------- dessin à main levée ---------- */
  function drawBarHTML() { const D = BK.draw, ink = INKS.find(x => x[0] === D.c) || INKS[0];
    const tool = k => `<button class="${D.pn === k ? 'on' : ''}" data-act="drPen" data-k="${k}" aria-pressed="${D.pn === k}">${TOOL_IC[k]}<span>${PENS[k].n}</span></button>`;
    return `<div class="bk-draw" style="--pc:${D.c}">
      <div class="dr-tools" role="toolbar" aria-label="Outils">${['plume', 'crayon', 'feutre', 'surligneur', 'gomme'].map(tool).join('')}</div>
      <div class="dr-inks"><span class="dr-ink-n">Encre <b>${ink[1]}</b></span>${INKS.map(([c, n]) => `<button class="${D.c === c ? 'on' : ''}" data-act="drColor" data-c="${c}" style="--c:${c}" aria-label="Encre ${n}" aria-pressed="${D.c === c}"></button>`).join('')}</div>
      <div class="dr-row"><button class="dr-ic" data-act="drUndo" aria-label="Annuler" ${D.hist.length ? '' : 'disabled'}>${IC.undo}</button><button class="dr-ic" data-act="drRedo" aria-label="Rétablir" ${D.redo.length ? '' : 'disabled'}>${IC.redo}</button><button class="dr-ic" data-act="drClear" aria-label="Tout effacer" ${D.s.length ? '' : 'disabled'}>${IC.trash}</button>${BK.zoom && !BK.wide ? `<button class="dr-ic" data-act="drSide" aria-label="Dessiner sur l'autre page">⇄</button>` : ''}<span class="bk-sp"></span><button class="dr-ok" data-act="drDone">Terminé</button></div></div>`; }
  ACT.bkDrawGo = () => { if (!BK || !BK.book.own) return; if (!curEntry()) { const k = BK.book.spreads.findIndex(x => x.kind === 'day'); if (k < 0) { ACT.bkNewPage(); return; } BK.i = k; bkRender(); } if (!BK.edit) { BK.edit = true; BK.sel = null; bkRender(); } ACT.bkDraw(); };
  ACT.bkDraw = () => { const e = curEntry(); if (!BK || !e) return;
    // les dessins déjà faits redeviennent des traits modifiables (gomme, annuler) le temps de la séance
    const s = []; (e.st || []).forEach(x => { if (x.k === 'i') splitStrokes(x.d).forEach(P => P.length && s.push({ pn: PENS[x.pn] ? x.pn : 'plume', c: x.c || '#1F1F24', P })); });
    e.st = (e.st || []).filter(x => x.k !== 'i');
    BK.draw = { pn: (BK.lastPen && BK.lastPen.pn) || 'plume', c: (BK.lastPen && BK.lastPen.c) || '#20243A', s, redo: [], hist: [] };
    BK.sel = null; $('book').classList.add('drawing'); bkRender(); bkBar(); };
  function inkLayer() { const sp = document.querySelector('#bkBook .bk-spread'); if (!sp || !BK || !BK.draw) return;
    let svg = $('bkInkEd'); if (!svg) { sp.insertAdjacentHTML('beforeend', '<svg class="bk-ink-ed" id="bkInkEd" viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg>'); svg = $('bkInkEd'); bindInk(svg); }
    svg.innerHTML = BK.draw.s.map((t, i) => strokeEl(t, i)).join(''); }
  const strokeEl = (t, i) => { const P = PENS[t.pn]; return `<path data-n="${i}" d="${smooth(t.P)}" class="ink-${t.pn}" style="stroke:${t.c};stroke-width:calc(var(--k,1) * ${P.w}px);opacity:${P.o}" vector-effect="non-scaling-stroke"/>`; };
  function bindInk(svg) {
    let cur = null, el = null;
    const at = ev => { const r = svg.getBoundingClientRect(); return [Math.max(0, Math.min(1000, (ev.clientX - r.left) / r.width * 1000)), Math.max(0, Math.min(1000, (ev.clientY - r.top) / r.height * 1000))]; };
    const erase = p => { const D = BK.draw, r = svg.getBoundingClientRect(), ax = 1000 / r.width, ay = 1000 / r.height, tol = 14;
      const hit = D.s.findIndex(t => t.P.some((q, k) => { const a = q, b = t.P[k + 1] || q, dx = (b[0] - a[0]) / ax, dy = (b[1] - a[1]) / ay, px = (p[0] - a[0]) / ax, py = (p[1] - a[1]) / ay, L = dx * dx + dy * dy, u = L ? Math.max(0, Math.min(1, (px * dx + py * dy) / L)) : 0; return Math.hypot(px - u * dx, py - u * dy) < tol; }));
      if (hit >= 0) { D.hist.push({ op: 'del', t: D.s[hit], at: hit }); D.s.splice(hit, 1); D.redo = []; inkLayer(); bkBar(); } };
    svg.addEventListener('pointerdown', ev => { if (!BK || !BK.draw) return; ev.preventDefault(); ev.stopPropagation(); try { svg.setPointerCapture(ev.pointerId); } catch (_) { }
      const D = BK.draw, p = at(ev); if (D.pn === 'gomme') { cur = { erase: true }; erase(p); return; }
      if (D.s.length >= 400) { toast('Page pleine de dessins, efface un peu pour continuer'); return; }
      cur = { pn: D.pn, c: D.c, P: [p] }; svg.insertAdjacentHTML('beforeend', strokeEl(cur, -1)); el = svg.lastElementChild; });
    svg.addEventListener('pointermove', ev => { if (!cur) return; ev.preventDefault(); ev.stopPropagation(); const p = at(ev);
      if (cur.erase) { erase(p); return; } const L = cur.P[cur.P.length - 1], r = svg.getBoundingClientRect();
      if (Math.hypot((p[0] - L[0]) * r.width / 1000, (p[1] - L[1]) * r.height / 1000) < 1.6) return;
      cur.P.push(p); if (el) el.setAttribute('d', smooth(cur.P)); });
    const up = ev => { if (!cur) return; ev.stopPropagation(); const D = BK && BK.draw;
      if (D && !cur.erase && cur.P.length) { if (cur.P.length === 1) cur.P.push([cur.P[0][0] + .5, cur.P[0][1] + .5]); D.s.push(cur); D.hist.push({ op: 'add' }); D.redo = []; bkBar(); }
      cur = null; el = null; };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }
  ACT.drPen = d => { if (!BK || !BK.draw) return; BK.draw.pn = d.k; BK.lastPen = { pn: d.k === 'gomme' ? BK.draw.pn : d.k, c: BK.draw.c }; bkBar(); };
  ACT.drColor = d => { if (!BK || !BK.draw) return; BK.draw.c = d.c; if (BK.draw.pn === 'gomme') BK.draw.pn = 'plume'; BK.lastPen = { pn: BK.draw.pn, c: d.c }; bkBar(); };
  ACT.drUndo = () => { const D = BK && BK.draw; if (!D || !D.hist.length) return; const h = D.hist.pop();
    if (h.op === 'add') { D.redo.push({ op: 'add', t: D.s.pop() }); } else if (h.op === 'del') { D.s.splice(h.at, 0, h.t); D.redo.push({ op: 'del', t: h.t, at: h.at }); } else if (h.op === 'clear') { D.s = h.s; D.redo.push({ op: 'clear' }); }
    inkLayer(); bkBar(); };
  ACT.drRedo = () => { const D = BK && BK.draw; if (!D || !D.redo.length) return; const h = D.redo.pop();
    if (h.op === 'add') { D.s.push(h.t); D.hist.push({ op: 'add' }); } else if (h.op === 'del') { const k = D.s.indexOf(h.t); if (k >= 0) D.s.splice(k, 1); D.hist.push({ op: 'del', t: h.t, at: k }); } else if (h.op === 'clear') { D.hist.push({ op: 'clear', s: D.s }); D.s = []; }
    inkLayer(); bkBar(); };
  ACT.drClear = () => { const D = BK && BK.draw; if (!D || !D.s.length) return; D.hist.push({ op: 'clear', s: D.s }); D.s = []; D.redo = []; inkLayer(); bkBar(); };
  ACT.drDone = () => drawDone(true);
  ACT.drSide = () => { if (!BK || !BK.zoom) return; bkZoom(BK.zoom === 'l' ? 'r' : 'l'); bkBar(); };
  // fin de séance : les traits sont regroupés par outil et par couleur, en morceaux de 8 500 caractères au plus
  function drawDone(msg) { const D = BK && BK.draw, e = curEntry(); if (!D) return;
    const groups = new Map(); D.s.forEach(t => { const k = t.pn + '|' + t.c; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); });
    const out = []; groups.forEach((L, k) => { const [pn, c] = k.split('|'); let d = '';
      L.forEach(t => { const one = serial(t.P); if (d && d.length + one.length > 8500) { out.push({ k: 'i', x: 0, y: 0, pn, c, d }); d = ''; } d += one; }); if (d) out.push({ k: 'i', x: 0, y: 0, pn, c, d: d.slice(0, 8900) }); });
    if (e) { const others = (e.st || []).filter(x => x.k !== 'i'), room = Math.max(0, 40 - others.length); if (out.length > room) toast('Trop d’éléments sur la page : une partie du dessin n’a pas été gardée'); e.st = others.concat(out.slice(0, room)); }
    BK.draw = null; const sv = $('bkInkEd'); if (sv) sv.remove(); $('book').classList.remove('drawing');
    save(); bkRender(); bkBar(); if (msg) toast(D.s.length ? 'Dessin enregistré' : 'Dessin effacé'); }
  // fermer le carnet ou quitter la modification en plein dessin garde le dessin
  const ed0 = ACT.bkEdit; ACT.bkEdit = d => { if (BK && BK.draw) drawDone(); ed0(d); };
  const cb0 = closeBook; closeBook = () => { if (BK && BK.draw) drawDone(); cb0(); };
})();
