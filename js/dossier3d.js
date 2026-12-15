/* Eskalys : le dossier des cartes postales rangées, en 3D (three.js, chargé à la volée).
 * Un dossier en kraft posé sur la page : papier rose derrière, une feuille, les cartes rangées qui dépassent,
 * une étiquette trombonée « Rangées ». On le touche : le rabat bascule vers soi et les cartes sortent en éventail.
 * Le rendu ne tourne que pendant une animation. Sans WebGL ou en mouvement réduit, le dossier en CSS reste affiché. */
'use strict';
(() => {
  const COL = { kraft: 0xD6B88F, kraftDark: 0xC4A478, pink: 0xEAD4CB, paper: 0xFBF8F2, ink: '#3B3226', soft: '#7a6a55' };
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let loading = null;
  const loadThree = () => window.THREE ? Promise.resolve() : (loading = loading || new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = 'vendor/three/three.min.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c = 1.5; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  // dessin sur toile (étiquette, grain du kraft, cartes)
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const texOf = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const grain = () => texOf(canvas(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = 225 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1); } }));

  // forme du rabat : rectangle arrondi, avec l'encoche au milieu du bord haut
  function frontShape(W, H) { const s = new THREE.Shape(), r = .08, n = W * .2, d = .13, x0 = -W / 2, x1 = W / 2;
    s.moveTo(x0 + r, 0); s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r); s.lineTo(x1, H - r); s.quadraticCurveTo(x1, H, x1 - r, H);
    s.lineTo(n / 2 + .12, H); s.quadraticCurveTo(n / 2 + .04, H, n / 2 + .02, H - .05); s.lineTo(n / 2, H - d + .04); s.quadraticCurveTo(n / 2 - .02, H - d, n / 2 - .08, H - d);
    s.lineTo(-n / 2 + .08, H - d); s.quadraticCurveTo(-n / 2 + .02, H - d, -n / 2, H - d + .04); s.lineTo(-n / 2 - .02, H - .05); s.quadraticCurveTo(-n / 2 - .04, H, -n / 2 - .12, H);
    s.lineTo(x0 + r, H); s.quadraticCurveTo(x0, H, x0, H - r); s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0); return s; }
  // fond rose : rectangle arrondi avec un onglet en haut à droite
  function backShape(W, H) { const s = new THREE.Shape(), r = .08, tx = W * .18, tw = W * .3, th = .16, x0 = -W / 2, x1 = W / 2;
    s.moveTo(x0 + r, 0); s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r); s.lineTo(x1, H - r); s.quadraticCurveTo(x1, H, x1 - r, H);
    s.lineTo(tx + tw, H); s.quadraticCurveTo(tx + tw - .04, H + th, tx + tw - .14, H + th); s.lineTo(tx + .14, H + th); s.quadraticCurveTo(tx + .04, H + th, tx, H);
    s.lineTo(x0 + r, H); s.quadraticCurveTo(x0, H, x0, H - r); s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0); return s; }
  const slab = (shape, depth, mat) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2, curveSegments: 10 }); return new THREE.Mesh(g, mat); };

  function cardTex(img, label) { return canvas(600, 400, (g, w, h) => {
    g.fillStyle = '#F8F2E7'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,100,70,.35)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); const m = 22;
    if (img && img.naturalWidth) { const r = Math.max((w - 2 * m) / img.naturalWidth, (h - 2 * m) / img.naturalHeight), iw = img.naturalWidth * r, ih = img.naturalHeight * r;
      g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip(); g.drawImage(img, m + (w - 2 * m - iw) / 2, m + (h - 2 * m - ih) / 2, iw, ih); g.restore(); }
    else { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#F3E6D3'); gr.addColorStop(1, '#E7D3B8'); g.fillStyle = gr; g.fillRect(m, m, w - 2 * m, h - 2 * m); }
    if (label) { g.fillStyle = 'rgba(255,255,255,.95)'; g.font = 'italic 500 30px "Playfair Display", Georgia, serif'; g.fillText('Bons baisers de', m + 20, h - m - 58);
      g.font = '600 44px "Playfair Display", Georgia, serif'; g.fillText(String(label).toUpperCase().slice(0, 16), m + 20, h - m - 16); } }); }

  function noteTex(n, en) { return canvas(400, 360, (g, w, h) => { g.fillStyle = '#FBF8F2'; g.fillRect(0, 0, w, h);
    g.fillStyle = COL.ink; g.font = 'italic 600 70px "Playfair Display", Georgia, serif'; g.fillText(en ? 'Kept' : 'Rangées', 34, h - 92);
    g.fillStyle = COL.soft; g.font = '500 40px Inter, system-ui, sans-serif'; g.fillText(en ? `${n} card${n > 1 ? 's' : ''}` : `${n} carte${n > 1 ? 's' : ''}`, 36, h - 40); }); }

  // trombone : un fil de métal qui suit la forme du trombone
  function clip() { const p = [[0, -.02], [0, .3], [.035, .34], [.07, .3], [.07, -.06], [.035, -.1], [0, -.06], [0, .22]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    const c = new THREE.CatmullRomCurve3(p, false, 'catmullrom', .2);
    return new THREE.Mesh(new THREE.TubeGeometry(c, 80, .0075, 8, false), new THREE.MeshStandardMaterial({ color: 0xb9bfc5, metalness: .9, roughness: .28 })); }

  /** monte le dossier dans `host` ; cards : [{id, img (HTMLImageElement ou null), place}] ; n : nombre de cartes rangées ;
   *  onPick(id) : une carte touchée dans le dossier ouvert ; onClose() : le dossier touché ailleurs */
  async function mount(host, cards, n, onPick, onClose) {
    if (reduce()) return null;
    try { await loadThree(); } catch (_) { return null; }
    try { await Promise.all([document.fonts.load('italic 600 70px "Playfair Display"'), document.fonts.load('500 40px Inter')]); } catch (_) { }
    let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (_) { return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const cv = renderer.domElement; cv.className = 'dos-3d'; host.appendChild(cv);
    const en = typeof LANG !== 'undefined' && LANG === 'en';

    const W = 4, H = 2.5;                                   // le rabat : il occupe toute la largeur de la liste
    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 50);
    const CY = 1.72;                                          // centre du cadre : le dossier et les cartes sorties tiennent dedans
    cam.position.set(0, CY + 1.2, 10); cam.lookAt(0, CY, 0);
    scene.add(new THREE.HemisphereLight(0xfffaf2, 0xcdbfa8, 2.1));
    const top = new THREE.DirectionalLight(0xffffff, .9); top.position.set(1, 9, 3); scene.add(top);
    const fill = new THREE.DirectionalLight(0xfff4e6, .45); fill.position.set(0, -2, 9); scene.add(fill);  // éclaire l'intérieur du rabat quand il bascule
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.6); sun.position.set(-3, 6, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 20 }); sun.shadow.radius = 6; sun.shadow.bias = -.0005;
    scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: .14 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0; floor.receiveShadow = true; scene.add(floor);

    const root = new THREE.Group(); scene.add(root); root.rotation.x = -.12;   // le dossier est légèrement couché vers l'arrière
    const kraft = new THREE.MeshStandardMaterial({ color: COL.kraft, roughness: .9 });
    const pink = new THREE.MeshStandardMaterial({ color: COL.pink, roughness: .9 });
    const paperM = new THREE.MeshStandardMaterial({ color: COL.paper, roughness: .95 });

    const backM = slab(backShape(W * .97, H * .93), .02, pink); backM.position.set(0, .02, -.16); backM.castShadow = backM.receiveShadow = true; root.add(backM);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(W * .82, H * .9, .006), paperM); sheet.position.set(-.08, H * .5, -.12); sheet.rotation.z = -.02; sheet.castShadow = sheet.receiveShadow = true; root.add(sheet);
    // les trous de la feuille, une rangée de petits points
    const holes = new THREE.Mesh(new THREE.PlaneGeometry(W * .5, .05), new THREE.MeshBasicMaterial({ map: texOf(canvas(512, 32, (c, w, h) => { c.fillStyle = '#d9d2c4'; for (let x = 8; x < w; x += 22) { c.beginPath(); c.arc(x, 16, 5, 0, 7); c.fill(); } })), transparent: true }));
    holes.position.set(-.55, H * .9 - .12, .006); sheet.add(holes); holes.position.y = H * .45 - .14;

    // toutes les cartes rangées : les 3 premières dépassent du dossier, les autres attendent dedans
    const cardsG = [], MAXC = 30;
    cards.slice(0, MAXC).forEach((c, i) => { const t = texOf(cardTex(c.img, c.place));
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, .012), [paperM, paperM, paperM, paperM, new THREE.MeshStandardMaterial({ map: t, roughness: .7 }), paperM]);
      m.castShadow = false; const base = i < 3 ? { x: -.95 + i * 1.0, y: H * .78 + (i % 2) * .05, z: -.09 + i * .012, rz: (i - 1) * -.07 } : { x: 0, y: H * .42, z: -.1, rz: 0 };
      m.position.set(base.x, base.y, base.z); m.rotation.z = base.rz; m.userData = { base, i, id: c.id }; root.add(m); cardsG.push(m); });
    // le rabat, articulé en bas
    const hinge = new THREE.Group(); hinge.position.set(0, 0, 0); root.add(hinge);
    const front = slab(frontShape(W, H * .82), .025, kraft); front.castShadow = true; hinge.add(front);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .94), new THREE.MeshStandardMaterial({ map: texOf(noteTex(n, en)), roughness: .95 }));
    note.position.set(-W / 2 + .72, H * .82 - .72, .034); note.rotation.z = .02; note.castShadow = true; hinge.add(note);
    const cl = clip(); cl.position.set(-W / 2 + .45, H * .82 - .36, .05); cl.rotation.z = -.05; hinge.add(cl);

    // taille : la largeur du rabat = la largeur de la liste
    let frame = 0;
    const fit = () => { const w = host.clientWidth || 300, h = Math.round(w * .86); renderer.setSize(w, h, false); cv.style.width = w + 'px'; cv.style.height = h + 'px'; host.style.setProperty('--w', w + 'px');
      const halfW = W / 2 * 1.005, halfH = halfW * h / w; Object.assign(cam, { left: -halfW, right: halfW, top: halfH, bottom: -halfH }); cam.updateProjectionMatrix(); draw(); };
    const draw = () => renderer.render(scene, cam);
    const ro = new ResizeObserver(fit); ro.observe(host); fit();

    // animation : 0 = fermé, 1 = ouvert. Ouvert, les cartes sortent en une rangée qu'on fait glisser du doigt.
    let p = 0, from = 0, to = 0, t0 = 0, dur = 700, bounce = 0, raf = 0, S = 0, Sv = 0, drag = null;
    const SP = 1.78, YR = H * .78 + .82, N = cardsG.length, clampS = v => Math.max(0, Math.min(N - 1, v));
    const apply = () => { const e = ease(p);
      hinge.rotation.x = e * .92;
      sheet.position.y = H * .5 + e * .18; sheet.rotation.z = -.02 - e * .03;
      cardsG.forEach(m => { const b = m.userData.base, i = m.userData.i, off = i - S, a = Math.min(3, Math.abs(off));
        const k = back(Math.min(1, Math.max(0, p * 1.3 - Math.min(i, 6) * .05)));
        const tx = off * SP, ty = YR - a * .06, tz = .3 - a * .03, trz = -off * .05, sc = 1.1 - a * .06;
        m.position.set(b.x + (tx - b.x) * k, b.y + (ty - b.y) * k, b.z + (tz - b.z) * k); m.rotation.z = b.rz + (trz - b.rz) * k;
        const ss = 1 + (sc - 1) * k; m.scale.set(ss, ss, 1); m.visible = k > .02 || i < 3; });
      const s = 1 + Math.sin(Math.min(1, bounce) * Math.PI) * .035; root.scale.set(s, s, s); };
    const busy = () => from !== to || (bounce > 0 && bounce < 1) || drag || Math.abs(Sv) > .002 || Math.abs(S - Math.round(S)) > .002;
    const loop = now => { if (!cv.isConnected) { api.dispose(); return; }
      if (to !== from) { const k = Math.min(1, (now - t0) / dur); p = from + (to - from) * k; if (k >= 1) from = to; }
      if (bounce > 0) bounce = Math.min(1.01, bounce + 16 / 700);
      if (!drag) { S = clampS(S + Sv); Sv *= .86; if (Math.abs(Sv) < .02) { const tS = Math.round(S); S += (tS - S) * .22; if (Math.abs(tS - S) < .002) S = tS; } }
      apply(); draw();
      if (busy()) raf = requestAnimationFrame(loop); else { raf = 0; bounce = 0; apply(); draw(); } };
    const start = () => { if (!raf) raf = requestAnimationFrame(loop); };
    apply(); draw();

    // doigt sur le dossier ouvert : glisser fait défiler les cartes, toucher une carte l'ouvre, toucher le dossier le referme
    const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
    const unitsPerPx = () => (cam.right - cam.left) / (cv.clientWidth || 1);
    const pick = e => { const r = cv.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ptr, cam); const hit = ray.intersectObjects(cardsG.filter(m => m.visible), false)[0]; return hit ? hit.object : null; };
    cv.style.pointerEvents = 'auto'; cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', e => { if (p < .5) return; drag = { x: e.clientX, y: e.clientY, S, moved: 0, t: performance.now(), lx: e.clientX }; Sv = 0; start(); });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y));
      if (drag.moved > 6) { S = clampS(drag.S - dx * unitsPerPx() / SP); Sv = -(e.clientX - drag.lx) * unitsPerPx() / SP; drag.lx = e.clientX; } });
    // un geste sur le dossier ouvert se traite ici, au lever du doigt ; le clic qui suit est ignoré par la boîte (host._skip)
    const end = e => { if (!drag) return; const moved = drag.moved; drag = null; host._skip = Date.now(); start();
      if (moved > 6 || !e || e.type !== 'pointerup') return;
      const m = pick(e);
      if (m) { const off = m.userData.i - S; if (Math.abs(off) > .5) { S = clampS(Math.round(m.userData.i)); Sv = 0; start(); } else if (onPick) onPick(m.userData.id); }
      else if (onClose) onClose(true); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    const api = {
      set(open) { from = p; to = open ? 1 : 0; t0 = performance.now(); if (!open) { Sv = 0; } start(); },
      recoit() { if (cardsG[0]) { cardsG[0].position.y += 2; } bounce = .0001; let k0 = performance.now();
        const fall = now => { const k = Math.min(1, (now - k0) / 650), m = cardsG[0]; if (m) { const b = m.userData.base; m.position.y = b.y + 2 * (1 - back(k)); } draw(); if (k < 1) requestAnimationFrame(fall); };
        requestAnimationFrame(fall); start(); },
      dispose() { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
        renderer.dispose(); if (cv.parentNode) cv.remove(); } };
    return api;
  }
  window.Dossier3D = { mount };
})();
