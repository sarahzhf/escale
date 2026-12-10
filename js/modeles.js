/* Eskalys : modèles de pages pour le carnet.
   Un modèle pose sur la double page un papier, une typographie, des emplacements photo vides,
   du masking tape, des stickers et des textes à remplir. On touche un emplacement pour y mettre sa photo.
   Tout reste déplaçable, agrandissable et supprimable comme le reste du carnet.
   Coordonnées : chaque page fait 300 x 417 ; les éléments sont posés par leur centre (les textes par leur coin). */
'use strict';
(() => {
  const W = { jaune: '#F3C979', rose: '#E8A9B8', sauge: '#A9C4AF', bleu: '#9EC3E6', lilas: '#C9B6E4', peche: '#F2A68B' };
  const r1 = n => Math.round(n * 10) / 10;
  const X = (sd, x) => r1(((sd === 'r' ? 300 : 0) + x) / 600 * 100), Y = y => r1(y / 417 * 100);
  const STW = n => { const f = n.split('-')[0]; return { cire: 92, empreinte: 100, baiser: 100, erable: 120, pomme: 84, dentelle: 230, nd2: 104 }[f] || 118; };
  const ph = (sd, x, y, w, ar = 'carre', fr = 'blanc', r = 0) => ({ k: 'f', p: '', x: X(sd, x), y: Y(y), s: r1(w / (FP_ORN && FP_ORN[fr] ? 150 : 118)), r, fr, ar, cx: 50, cy: 50, cz: 1, tpl: 1 });
  const st = (sd, x, y, v, w, r = 0) => ({ k: 'd', v, x: X(sd, x), y: Y(y), s: r1(w / STW(v)), r, tpl: 1 });
  const dd = (sd, x, y, v, size, c, r = 0) => ({ k: 'd', v, c, x: X(sd, x), y: Y(y), s: r1(size / 58), r, tpl: 1 });
  const tp = (sd, x, y, c, w = 60, r = 0) => ({ k: 'w', c, x: X(sd, x), y: Y(y), s: r1(w / 100), r, tpl: 1 });
  const lt = (sd, x, y, v, f, c, r = 0, s = 1) => ({ k: 't', v, f, c, x: X(sd, x), y: Y(y), s, r, tpl: 1 });
  const tx = (sd, x, y, v, ph_, f, c, size = 17, w = 30, r = 0) => ({ k: 'x', v, ph: ph_, f, c, x: X(sd, x), y: Y(y), s: r1(size / 17), r, w, tpl: 1 });


  // mur de photos plein page (page de droite) : 4 colonnes de hauteurs variées, comme un mood board
  const wall = (title, tf, tc, cols, frame = 'arrondi', top = 64) => { const out = [], w = 62, xs = [42, 112, 182, 252];
    cols.forEach((col, ci) => { let y = top; col.forEach(a => { const h = a === 'portrait' ? w * 4 / 3 : a === 'story' ? w * 1.62 : a === 'paysage' ? w * 3 / 4 : w; out.push(ph('r', xs[ci], y + h / 2, w, a, frame)); y += h + 8; }); });
    if (title) out.unshift(tx('r', 58, 26, title, 'Ton titre', tf, tc, 20, 32));
    return out; };
  const C1 = [['portrait', 'carre', 'portrait', 'carre'], ['carre', 'portrait', 'carre', 'portrait'], ['portrait', 'portrait', 'carre', 'carre'], ['carre', 'carre', 'portrait', 'portrait']];
  const C2 = [['carre', 'portrait', 'carre', 'portrait'], ['portrait', 'carre', 'portrait', 'carre'], ['carre', 'carre', 'portrait', 'portrait'], ['portrait', 'portrait', 'carre', 'carre']];
  const liste = (n, y0, gap, frames, col, numC, ph_ = 'ta raison…', fw = 74, sd = 'l') => Array.from({ length: n }).flatMap((_, i) => { const y = y0 + i * gap, R = i % 2;
    return [tx(sd, 16, y - 24, String(i + 1), '', 'oldmoney', numC, 30, 3), tx(sd, R ? 150 : 52, y - 14, '', ph_, 'carnet', col, 14, 17),
      ph(sd, R ? 86 : 236, y, fw, 'o', frames[i % frames.length], R ? -4 : 4)]; });


  // autres murs de photos : une grande et des petites, 3 colonnes, des ronds, des polaroïds scotchés, et le mur côté gauche
  const hero = fr => [ph('r', 76, 130, 132, 'carre', fr), ...[[184, 95], [252, 95], [184, 165], [252, 165]].map(([x, y]) => ph('r', x, y, 62, 'carre', fr)),
    ...[235, 305, 375].flatMap(y => [42, 112, 182, 252].map(x => ph('r', x, y, 62, 'carre', fr)))];
  const grid3 = (fr, top = 66) => { const out = []; [52, 150, 248].forEach((x, ci) => { let y = top + (ci === 1 ? 14 : 0);
    (ci === 1 ? ['carre', 'portrait', 'carre'] : ['portrait', 'carre', 'portrait']).forEach(a => { const h = a === 'portrait' ? 112 : 84; out.push(ph('r', x, y + h / 2, 84, a, fr)); y += h + 8; }); }); return out; };
  const ronds = () => [95, 165, 235, 305, 375].flatMap(y => [42, 112, 182, 252].map(x => ph('r', x, y, 62, 'carre', 'rond')));
  const polas = tapes => [116, 222, 328].flatMap((y, ri) => [54, 150, 246].flatMap((x, ci) => { const r = ((ri + ci) % 2 ? 5 : -5); return [ph('r', x, y, 76, 'carre', 'polaroid', r), tp('r', x, y - 50, tapes[(ri + ci) % tapes.length], 40, -r)]; }));
  const wallL = (cols, fr = 'arrondi', top = 84) => { const out = [], w = 62, xs = [42, 112, 182, 252];
    cols.forEach((col, ci) => { let y = top; col.forEach(a => { const h = a === 'portrait' ? w * 4 / 3 : w; out.push(ph('l', xs[ci], y + h / 2, w, a, fr)); y += h + 8; }); }); return out; };
  const MODELES = [
    { k: 'moodboard', n: 'Mood board', pro: 0, paper: 'blanc', font: 'carnet', pal: ['#E8A9B8', '#20243A', '#FBF6EA'], el: () => [
      tx('l', 52, 40, 'Mood board', 'Ton titre', 'carnet', '#20243A', 32, 18), dd('l', 34, 58, 'sparkles', 22, '#C26B7A'), dd('l', 268, 58, 'sparkles', 22, '#C26B7A'),
      ...[[55, 128], [150, 128], [245, 128], [55, 222], [150, 222], [245, 222], [55, 316], [150, 316], [245, 316]].map(([x, y]) => ph('l', x, y, 84, 'carre', 'arrondi')),
      dd('l', 150, 394, 'hearts', 28, '#C26B7A'), tp('l', 245, 84, W.rose, 46, 8),
      ph('r', 58, 290, 82, 'portrait', 'arrondi'), ph('r', 150, 276, 82, 'carre', 'arrondi'), ph('r', 242, 290, 82, 'portrait', 'arrondi'),
      ph('r', 150, 368, 82, 'carre', 'arrondi'), dd('r', 50, 388, 'heartf', 24, '#E8A9B8', -10), dd('r', 252, 390, 'stars', 26, '#20243A')] },
    { k: 'sauge', n: 'Sauge et crème', pro: 0, paper: 'quadrille', font: 'carnet', pal: ['#AFC3AC', '#3f5240', '#F3EBDD'], el: () => [
      tx('l', 26, 46, 'Escapade', 'Ton titre', 'carnet', '#3f5240', 36, 16),
      tp('l', 80, 112, W.sauge, 56, -4), ph('l', 80, 186, 108, 'portrait', 'arche'),
      tp('l', 214, 106, W.jaune, 46, 6), ph('l', 214, 152, 78, 'carre', 'polaroid', 5),
      ph('l', 222, 262, 72, 'carre', 'polaroid', -4), ph('l', 88, 312, 80, 'carre', 'blanc', -3),
      lt('l', 210, 340, 'souvenirs', 'label', '#2E5E3E', -3),
      dd('l', 36, 392, 'leaf', 32, '#6f8a6c', -12), dd('l', 160, 394, 'heart', 24, '#B8452C', 8), dd('l', 268, 390, 'sparkles', 26, '#B07A2A'),
      tp('r', 62, 250, W.sauge, 46, -6), ph('r', 62, 304, 82, 'carre', 'polaroid', -5),
      ph('r', 150, 296, 76, 'portrait', 'blanc'), tp('r', 238, 250, W.jaune, 46, 6), ph('r', 238, 304, 82, 'carre', 'polaroid', 5),
      dd('r', 150, 398, 'stars', 26, '#6f8a6c'), dd('r', 40, 396, 'hearts', 22, '#E8A9B8')] },
    { k: 'bleu', n: 'Bleu Méditerranée', pro: 0, paper: 'blanc', font: 'machine', pal: ['#A9C2DA', '#3C6E8F', '#FBF6EA'], el: () => [
      lt('l', 150, 62, 'VOYAGE', 'tile', '#20243A'),
      tp('l', 150, 98, W.bleu, 64, -2), ph('l', 150, 160, 196, 'paysage', 'blanc', 1),
      ph('l', 58, 288, 76, 'carre', 'blanc', -4), ph('l', 150, 296, 76, 'carre', 'blanc', 2), ph('l', 242, 288, 76, 'carre', 'blanc', 4),
      lt('l', 150, 372, 'été', 'label', '#3C6E8F', -2), dd('l', 40, 392, 'stars', 26, '#3C6E8F'), dd('l', 262, 392, 'sparkles', 26, '#E3A51A'),
      ph('r', 64, 300, 86, 'carre', 'rond'), tp('r', 160, 240, W.sauge, 46, 5), ph('r', 160, 290, 80, 'portrait', 'polaroid', 4),
      ph('r', 248, 322, 66, 'carre', 'blanc', -4), dd('r', 268, 396, 'star', 24, '#3C6E8F'), dd('r', 40, 396, 'heart', 22, '#3C6E8F')] },
    { k: 'ete', n: 'Été pastel', pro: 0, paper: 'blanc', font: 'carnet', pal: ['#A9C2DA', '#F3C979', '#A9C4AF'], el: () => [
      tx('l', 74, 44, 'Summer', 'Ton titre', 'carnet', '#2f4a66', 38, 16),
      tp('l', 150, 116, W.jaune, 62, -3), ph('l', 150, 190, 190, 'paysage', 'blanc', -1),
      ph('l', 64, 330, 78, 'carre', 'rond'), ph('l', 158, 334, 74, 'carre', 'polaroid', -4), ph('l', 246, 326, 74, 'carre', 'polaroid', 5),
      dd('l', 40, 96, 'sparkles', 26, '#E3A51A'), dd('l', 262, 92, 'heartf', 22, '#E8A9B8', 10),
      tp('r', 62, 246, W.sauge, 46, -5), ph('r', 62, 304, 80, 'portrait', 'polaroid', -5),
      tp('r', 150, 236, W.bleu, 46, 3), ph('r', 150, 292, 80, 'portrait', 'polaroid', 2),
      tp('r', 238, 246, W.jaune, 46, 5), ph('r', 238, 304, 80, 'portrait', 'polaroid', 5), dd('r', 150, 402, 'stars', 24, '#9EC3E6')] },
    { k: 'polaroids', n: 'Mur de polaroïds', pro: 0, paper: 'quadrille', font: 'carnet', pal: ['#F3C979', '#E8A9B8', '#9EC3E6'], el: () => [
      tx('l', 30, 44, 'Nos photos', 'Ton titre', 'carnet', '#20243A', 34, 18), dd('l', 262, 60, 'heartf', 24, '#E8A9B8', 10),
      ...[[66, 158, -6, W.jaune], [176, 150, 5, W.rose], [256, 204, -4, W.bleu], [88, 266, 4, W.sauge], [196, 276, -6, W.lilas], [66, 360, -3, W.peche], [178, 364, 6, W.jaune]].flatMap(([x, y, r, c]) => [ph('l', x, y, 68, 'carre', 'polaroid', r), tp('l', x, y - 50, c, 38, r * 2)]),
      dd('l', 268, 300, 'star', 26, '#B07A2A'), dd('l', 266, 380, 'sparkles', 26, '#C26B7A'),
      ...[[56, 300, -5, W.rose], [150, 292, 3, W.bleu], [244, 302, 6, W.jaune]].flatMap(([x, y, r, c]) => [ph('r', x, y, 76, 'carre', 'polaroid', r), tp('r', x, y - 52, c, 40, -r)]),
      dd('r', 150, 400, 'hearts', 26, '#C26B7A')] },
    { k: 'journal', n: 'Cher journal', pro: 0, paper: 'ligne', font: 'carnet', pal: ['#F2A68B', '#3B3A55', '#FBF6EA'], el: () => [
      tx('l', 28, 44, 'Cher journal,', 'Ton titre', 'carnet', '#3B3A55', 30, 20),
      tx('l', 30, 92, '', 'aujourd’hui, j’ai…', 'carnet', '#3B3A55', 17, 42),
      tp('l', 88, 196, W.peche, 50, -6), ph('l', 88, 252, 100, 'portrait', 'polaroid', -4),
      tp('l', 222, 232, W.jaune, 46, 6), ph('l', 222, 286, 84, 'carre', 'polaroid', 5),
      dd('l', 40, 390, 'envelope', 28, '#B8452C', -8), dd('l', 150, 392, 'heart', 24, '#B8452C'), lt('l', 236, 384, 'à suivre…', 'label', '#3C6E8F', -3),
      ph('r', 70, 300, 92, 'carre', 'blanc', -3), ph('r', 196, 290, 70, 'portrait', 'blanc', 4), ph('r', 256, 352, 56, 'carre', 'blanc', -6),
      tp('r', 70, 246, W.peche, 46, -4), dd('r', 150, 398, 'stars', 24, '#3B3A55')] },
    { k: 'pellicule', n: 'Pellicule', pro: 1, paper: 'blanc', font: 'magazine', pal: ['#1d1c1a', '#efe9dc', '#B07A2A'], el: () => [
      tx('l', 30, 44, 'Pellicule', 'Ton titre', 'magazine', '#1d1c1a', 34, 18), dd('l', 266, 60, 'camera', 30, '#1d1c1a', 8),
      ph('l', 96, 150, 128, 'paysage', 'film', -4), ph('l', 210, 238, 128, 'paysage', 'film', 3), ph('l', 96, 330, 128, 'paysage', 'film', -2),
      lt('l', 236, 352, '36 POSES', 'label', '#1d1c1a', 4),
      ph('r', 80, 300, 120, 'paysage', 'film', -3), ph('r', 222, 300, 100, 'portrait', 'film', 4), dd('r', 150, 398, 'sparkles', 24, '#B07A2A')] },
    { k: 'carte', n: 'Carte postale', pro: 1, paper: 'kraft', font: 'calligraphie', pal: ['#CDAF86', '#6E1F2A', '#FBF6EA'], el: () => [
      tx('l', 40, 42, 'Bons baisers de', 'Ton titre', 'romantique', '#6E1F2A', 28, 26), tx('l', 60, 82, '', 'ta destination', 'oldmoney', '#3a2c1c', 26, 30),
      tp('l', 150, 152, W.jaune, 60, -2), ph('l', 150, 228, 196, 'paysage', 'blanc', 1),
      ph('l', 62, 356, 64, 'portrait', 'timbre', -6), ph('l', 238, 358, 64, 'portrait', 'timbre', 5), st('l', 150, 372, 'cire-bordeaux-rose', 46),
      ph('r', 64, 296, 74, 'portrait', 'timbre', -4), ph('r', 150, 290, 74, 'portrait', 'timbre', 3), ph('r', 236, 298, 74, 'portrait', 'timbre', -3),
      st('r', 70, 392, 'empreinte-cramoisi', 40, -10), dd('r', 236, 394, 'envelope', 26, '#6E1F2A', 6)] },
    { k: 'top5', n: 'Nos favoris', pro: 1, paper: 'blanc', font: 'oldmoney', pal: ['#6E1F2A', '#F5EEDF', '#C9A15A'], el: () => [
      tx('l', 30, 42, 'Nos favoris', 'Ton titre', 'oldmoney', '#6E1F2A', 34, 20),
      ...[0, 1, 2, 3, 4].flatMap(i => { const y = 124 + i * 58; return [tx('l', 20, y - 24, String(i + 1), '', 'oldmoney', '#6E1F2A', 34, 3), ph('l', 82, y, 52, 'carre', 'rond'), tx('l', 122, y - 18, '', 'le nom du lieu', 'oldmoney', '#2a2320', 16, 25)]; }),
      st('l', 262, 64, 'nd-ruban-rouge', 52, 8),
      ph('r', 70, 300, 86, 'carre', 'polaroid', -5), ph('r', 196, 288, 86, 'carre', 'polaroid', 5), st('r', 260, 380, 'baiser-bordeaux', 44, -12), st('r', 120, 394, 'cire-bordeaux-rose', 42)] },
    { k: 'gourmand', n: 'Les bonnes tables', pro: 1, paper: 'kraft', font: 'carnet', pal: ['#CDAF86', '#B8452C', '#2E5E3E'], el: () => [
      tx('l', 30, 44, 'Bonnes tables', 'Ton titre', 'carnet', '#3a2c1c', 34, 20), dd('l', 266, 60, 'coffee', 30, '#6b3a1c'),
      ph('l', 80, 158, 104, 'carre', 'rond'), lt('l', 80, 224, 'Entrée', 'label', '#2E5E3E', -2),
      ph('l', 220, 196, 104, 'carre', 'rond'), lt('l', 220, 262, 'Plat', 'label', '#B8452C', 2),
      ph('l', 86, 316, 104, 'carre', 'rond'), lt('l', 86, 382, 'Dessert', 'label', '#B07A2A', -2), dd('l', 230, 360, 'hearts', 30, '#B8452C'),
      ph('r', 60, 300, 80, 'portrait', 'polaroid', -4), ph('r', 152, 292, 80, 'carre', 'polaroid', 3), ph('r', 242, 302, 80, 'portrait', 'polaroid', 5),
      st('r', 150, 396, 'nd2-vichy-terracotta', 50)] },
    { k: 'aventure', n: 'Grand air', pro: 1, paper: 'points', font: 'moderne', pal: ['#2E5E3E', '#A9C4AF', '#3C6E8F'], el: () => [
      tx('l', 30, 44, 'GRAND AIR', 'Ton titre', 'moderne', '#2E5E3E', 30, 22), dd('l', 260, 58, 'sun', 32, '#E3A51A'),
      ph('l', 96, 188, 124, 'portrait', 'arche'), ph('l', 226, 150, 78, 'portrait', 'timbre', 4), ph('l', 226, 270, 78, 'carre', 'timbre', -4),
      lt('l', 90, 300, 'rando', 'label', '#2E5E3E', -3), lt('l', 200, 344, 'baignade', 'label', '#3C6E8F', 3),
      dd('l', 40, 386, 'leaf', 30, '#2E5E3E', -12), dd('l', 150, 392, 'wave', 34, '#3C6E8F'), dd('l', 262, 388, 'palm', 32, '#2E5E3E'),
      ph('r', 60, 300, 82, 'carre', 'arrondi'), ph('r', 152, 292, 82, 'portrait', 'arrondi'), ph('r', 244, 300, 82, 'carre', 'arrondi'),
      st('r', 150, 400, 'nd2-foret', 48), dd('r', 40, 396, 'pin', 24, '#B8452C')] },
    { k: 'love', n: 'Nous deux', pro: 1, paper: 'rose', font: 'romantique', pal: ['#C8414F', '#F8E7E5', '#C9A15A'], el: () => [
      tx('l', 70, 42, 'Nous deux', 'Ton titre', 'romantique', '#9B2C3A', 38, 18),
      st('l', 150, 130, 'nd-ruban-rouge', 52), ph('l', 150, 224, 132, 'o', 'coeur-or'),
      ph('l', 54, 342, 66, 'carre', 'polaroid', -8), ph('l', 246, 342, 66, 'carre', 'polaroid', 8),
      st('l', 150, 368, 'baiser-framboise', 42), dd('l', 150, 406, 'hearts', 22, '#C8414F'),
      ph('r', 58, 300, 78, 'portrait', 'arrondi', -3), ph('r', 150, 290, 78, 'portrait', 'arrondi'), ph('r', 242, 300, 78, 'portrait', 'arrondi', 3),
      st('r', 70, 396, 'fl-hibiscus-rouge', 44, -8), st('r', 230, 396, 'cire-bordeaux-rose', 42), dd('r', 150, 400, 'heartf', 22, '#C8414F')] },
    { k: 'anniv', n: 'Joyeux anniversaire', pro: 1, paper: 'blanc', font: 'carnet', pal: ['#F3C979', '#E8A9B8', '#9EC3E6'], el: () => [
      lt('l', 150, 64, 'HAPPY', 'bead', '#20243A', -2), dd('l', 36, 60, 'burst', 30, '#F3C979'), dd('l', 266, 60, 'crown', 30, '#B07A2A', 10),
      tp('l', 150, 112, W.rose, 60, -3), ph('l', 150, 190, 150, 'carre', 'polaroid', 2),
      ph('l', 62, 330, 74, 'carre', 'polaroid', -7), ph('l', 238, 330, 74, 'carre', 'polaroid', 7), tp('l', 62, 280, W.jaune, 40, -8), tp('l', 238, 280, W.bleu, 40, 8),
      dd('l', 150, 330, 'hearts', 34, '#E8A9B8'), dd('l', 150, 394, 'stars', 28, '#F3C979'),
      ph('r', 60, 300, 80, 'carre', 'rond'), ph('r', 152, 292, 80, 'portrait', 'polaroid', 3), ph('r', 244, 300, 80, 'carre', 'rond'),
      dd('r', 40, 396, 'sparkles', 26, '#F3C979'), dd('r', 150, 400, 'burst', 26, '#E8A9B8'), dd('r', 262, 396, 'heartf', 22, '#9EC3E6')] },
    { k: 'mariage', n: 'Le grand jour', pro: 1, paper: 'blanc', font: 'calligraphie', pal: ['#FBF8F1', '#C9A15A', '#E9DCC6'], el: () => [
      tx('l', 46, 42, 'Le grand jour', 'Ton titre', 'calligraphie', '#8a6d3b', 34, 24),
      st('l', 150, 122, 'nd-ruban-creme', 56), ph('l', 150, 214, 140, 'o', 'or-ovale'),
      ph('l', 58, 336, 70, 'portrait', 'polaroid', -6), ph('l', 242, 336, 70, 'portrait', 'polaroid', 6),
      st('l', 150, 352, 'fl-pivoine-blanche', 54), st('l', 150, 398, 'dentelle-ivoire-fleurs', 150),
      ph('r', 60, 300, 80, 'portrait', 'arche'), ph('r', 152, 292, 80, 'portrait', 'arche'), ph('r', 244, 300, 80, 'portrait', 'arche'),
      st('r', 46, 396, 'cire-creme-noeud', 40), st('r', 150, 400, 'fl-gypsophile', 44), st('r', 256, 396, 'fl-fleur-blanche', 40)] },
    { k: 'roadtrip', n: 'Road trip', pro: 1, paper: 'quadrille', font: 'machine', pal: ['#3C6E8F', '#E3A51A', '#B8452C'], el: () => [
      lt('l', 150, 62, 'ROAD TRIP', 'tile', '#20243A'),
      ph('l', 86, 158, 112, 'paysage', 'blanc', -3), dd('l', 172, 206, 'arrow', 40, '#3C6E8F', 30), ph('l', 222, 250, 112, 'paysage', 'blanc', 3),
      dd('l', 120, 304, 'arrow', 40, '#3C6E8F', 150), ph('l', 86, 344, 112, 'paysage', 'blanc', -2),
      lt('l', 56, 110, 'étape 1', 'label', '#3C6E8F', -4), lt('l', 250, 196, 'étape 2', 'label', '#B8452C', 4), lt('l', 214, 372, 'étape 3', 'label', '#B07A2A', 3),
      dd('l', 262, 110, 'pin', 30, '#B8452C'), dd('l', 266, 330, 'suitcase', 30, '#20243A'),
      ph('r', 64, 300, 88, 'carre', 'polaroid', -4), ph('r', 168, 292, 74, 'portrait', 'polaroid', 4), ph('r', 252, 336, 58, 'carre', 'blanc', -6),
      dd('r', 60, 396, 'sun', 28, '#E3A51A'), dd('r', 160, 400, 'plane', 28, '#3C6E8F', -10)] },
    { k: 'plage', n: 'Sea, sun', pro: 1, paper: 'blanc', font: 'romantique', pal: ['#9EC3E6', '#F3C979', '#F2A68B'], el: () => [
      tx('l', 60, 42, 'Sea, sun', 'Ton titre', 'romantique', '#2f4a66', 38, 18), dd('l', 262, 58, 'sun', 34, '#E3A51A'),
      ph('l', 150, 214, 146, 'portrait', 'arche'), st('l', 244, 300, 'nd-vichy-bleu', 50, 10),
      ph('l', 60, 340, 72, 'carre', 'polaroid', -6), dd('l', 150, 386, 'wave', 44, '#3C6E8F'), dd('l', 246, 372, 'palm', 36, '#2E5E3E'),
      ph('r', 60, 300, 82, 'carre', 'rond'), ph('r', 152, 292, 82, 'portrait', 'arrondi'), ph('r', 244, 300, 82, 'carre', 'rond'),
      st('r', 54, 396, 'fl-hibiscus-creme', 44, -10), dd('r', 150, 402, 'wave', 34, '#9EC3E6'), st('r', 250, 398, 'fl-hibiscus-rouge', 40, 10)] },
    { k: 'montagne', n: 'Sommets', pro: 1, paper: 'points', font: 'moderne', pal: ['#20243A', '#A9C2DA', '#FFFFFF'], el: () => [
      tx('l', 30, 44, 'SOMMETS', 'Ton titre', 'moderne', '#20243A', 32, 22), dd('l', 262, 60, 'cloud', 32, '#9EC3E6'),
      ph('l', 150, 180, 200, 'paysage', 'blanc', -1), st('l', 40, 110, 'pomme-pin-givree', 44, -14),
      ph('l', 78, 318, 96, 'portrait', 'timbre', -4), ph('l', 216, 324, 96, 'carre', 'timbre', 4), st('l', 150, 396, 'nd2-marine', 48),
      ph('r', 60, 300, 80, 'portrait', 'blanc', -3), ph('r', 152, 292, 80, 'portrait', 'blanc'), ph('r', 244, 300, 80, 'portrait', 'blanc', 3),
      tp('r', 60, 244, W.bleu, 42, -5), tp('r', 244, 244, W.bleu, 42, 5), dd('r', 150, 400, 'stars', 26, '#20243A'), st('r', 262, 394, 'pomme-pin-givree', 40, 12)] },
    { k: 'hiver', n: 'Doux hiver', pro: 1, paper: 'quadrille', font: 'oldmoney', pal: ['#6E1F2A', '#2E5E3E', '#C9A15A'], el: () => [
      tx('l', 30, 44, 'Hiver', 'Ton titre', 'oldmoney', '#6E1F2A', 38, 14), dd('l', 150, 60, 'stars', 28, '#C9A15A'), st('l', 258, 62, 'nd2-bourgogne', 52, 10),
      ph('l', 90, 196, 128, 'portrait', 'festonne', -2), ph('l', 228, 156, 76, 'carre', 'polaroid', 5), ph('l', 228, 272, 76, 'carre', 'polaroid', -4),
      st('l', 40, 380, 'pomme-pin-givree', 44, -12), st('l', 140, 392, 'pomme-pin-chataigne', 40, 8), dd('l', 238, 388, 'moon', 28, '#C9A15A'),
      ph('r', 60, 300, 80, 'carre', 'or-rond'), ph('r', 152, 296, 80, 'portrait', 'blanc', 2), ph('r', 244, 300, 80, 'o', 'or-rond'),
      st('r', 150, 396, 'cire-bordeaux-rose', 42), dd('r', 50, 398, 'sparkles', 22, '#C9A15A'), dd('r', 254, 398, 'star', 22, '#2E5E3E')] },
    { k: 'zen', n: 'Zen', pro: 1, paper: 'blanc', font: 'moderne', pal: ['#F8E7E5', '#2a2320', '#C8414F'], el: () => [
      lt('l', 76, 62, 'ZEN', 'tile', '#2a2320', -2), st('l', 236, 70, 'fl-cerisier', 70, 10),
      ph('l', 96, 200, 120, 'story', 'blanc'), ph('l', 228, 170, 76, 'carre', 'blanc', 3), ph('l', 228, 280, 76, 'carre', 'rond'),
      tx('l', 30, 344, '', 'un mot, une pensée…', 'moderne', '#6a5a52', 15, 40), st('l', 250, 392, 'cire-vieux-rose-blason', 40),
      ph('r', 60, 300, 80, 'carre', 'blanc'), ph('r', 152, 300, 80, 'carre', 'blanc'), ph('r', 244, 300, 80, 'carre', 'blanc'),
      st('r', 46, 394, 'fl-cerisier', 46, -12), dd('r', 150, 400, 'leaf', 24, '#6f8a6c'), st('r', 256, 394, 'fl-fleur-rose', 40)] },
    { k: 'festival', n: 'Festival', pro: 1, paper: 'kraft', font: 'magazine', pal: ['#C8414F', '#F3C979', '#20243A'], el: () => [
      lt('l', 150, 62, 'LIVE', 'bead', '#20243A', -3), dd('l', 40, 62, 'burst', 32, '#C8414F'), dd('l', 262, 62, 'burst', 32, '#F3C979', 20),
      ph('l', 96, 168, 124, 'carre', 'film', -4), ph('l', 222, 230, 100, 'portrait', 'polaroid', 5), tp('l', 222, 164, W.jaune, 44, 8),
      ph('l', 90, 320, 112, 'paysage', 'film', 3), lt('l', 226, 352, 'meilleur concert', 'label', '#C8414F', -3),
      dd('l', 150, 400, 'stars', 26, '#F3C979'), dd('l', 264, 398, 'smile', 26, '#20243A'),
      ph('r', 64, 300, 88, 'carre', 'polaroid', -5), ph('r', 168, 290, 78, 'portrait', 'polaroid', 4), ph('r', 252, 340, 56, 'carre', 'blanc', -6),
      dd('r', 60, 398, 'burst', 26, '#C8414F'), dd('r', 160, 400, 'heartf', 22, '#C8414F')] },
    { k: 'quatre', n: 'Quatre raisons', pro: 1, full: 1, paper: 'blanc', font: 'oldmoney', pal: ['#F8E7E5', '#C26B7A', '#C9A15A'], el: () => [
      tx('l', 22, 46, 'Quatre raisons', 'Ton titre', 'oldmoney', '#2a2320', 26, 22), tx('l', 96, 80, '… de repartir', '', 'romantique', '#C26B7A', 20, 24),
      st('l', 264, 64, 'nd2-vichy-rose', 46, 14), ...liste(4, 146, 70, ['or-ovale', 'coeur-rose', 'or-rond', 'or-cadre'], '#5a4a52', '#E8A9B8'),
      st('l', 134, 190, 'nd2-vieux-rose', 28, -12), st('l', 150, 402, 'dentelle-rose-eventail', 110),
      ...wall('Mon mood board', 'carnet', '#2a2320', C1), st('r', 22, 30, 'nd2-vichy-rose', 40, -14), st('r', 280, 30, 'nd2-vichy-rose', 40, 14),
      st('r', 270, 400, 'cire-rose-cygne', 34)] },
    { k: 'coups', n: 'Coups de cœur', pro: 1, full: 1, paper: 'quadrille', font: 'oldmoney', pal: ['#DCE6D8', '#5f7a5c', '#C9A15A'], el: () => [
      tx('l', 22, 46, 'Mes coups de cœur', 'Ton titre', 'oldmoney', '#3f5240', 24, 26), dd('l', 270, 50, 'heartf', 22, '#A9C4AF', 10),
      ...liste(3, 152, 96, ['coeur-or', 'or-ovale', 'argent'], '#3f5240', '#A9C4AF', 'pourquoi j’ai adoré…', 84),
      st('l', 186, 196, 'nd2-vichy-sauge', 44, -10), st('l', 40, 400, 'fl-achillee', 40, -12), st('l', 150, 404, 'dentelle-sauge-picot', 130),
      ...wall('Mood board', 'carnet', '#3f5240', C2), st('r', 22, 30, 'nd2-vichy-sauge', 40, -14), st('r', 280, 30, 'nd2-vichy-sauge', 40, 14),
      st('r', 272, 400, 'cire-sauge-olivier', 34)] },
    { k: 'arefaire', n: 'À refaire', pro: 1, full: 1, paper: 'blanc', font: 'oldmoney', pal: ['#6E1F2A', '#C9A15A', '#F3EBDD'], el: () => [
      tx('l', 22, 46, 'À refaire', 'Ton titre', 'oldmoney', '#6E1F2A', 30, 18), tx('l', 96, 84, 'absolument', '', 'romantique', '#9a7a3a', 20, 26),
      st('l', 264, 64, 'nd2-bourgogne', 46, 14), ...liste(4, 148, 70, ['bordeaux', 'or-cadre', 'coeur-or', 'or-rond'], '#4a2a2e', '#C9A15A', 'à refaire…'),
      st('l', 150, 404, 'dentelle-bordeaux-ornement', 110),
      ...wall('Nos moments', 'oldmoney', '#6E1F2A', C1, 'blanc'), st('r', 22, 30, 'nd2-bourgogne', 40, -14), st('r', 280, 30, 'nd2-bourgogne', 40, 14),
      st('r', 272, 400, 'cire-bordeaux-rose', 34)] },
    { k: 'bonheurs', n: 'Petits bonheurs', pro: 1, full: 1, paper: 'points', font: 'romantique', pal: ['#EDE4F6', '#8a6fb0', '#C9A15A'], el: () => [
      tx('l', 22, 44, 'Petits bonheurs', 'Ton titre', 'romantique', '#6b4f8f', 28, 30), st('l', 272, 66, 'nd2-vichy-lilas', 42, 14),
      ...liste(5, 128, 60, ['argent', 'or-ovale', 'coeur-rose', 'or-rond', 'argent'], '#5a4a6a', '#C9B6E4', 'un petit bonheur…', 62),
      st('l', 150, 404, 'fl-gypsophile', 36),
      ...wall('Mon mood board', 'romantique', '#6b4f8f', C2), st('r', 22, 30, 'nd2-vichy-lilas', 40, -14), st('r', 280, 30, 'nd2-vichy-lilas', 40, 14),
      dd('r', 272, 402, 'sparkles', 22, '#8a6fb0')] },
    { k: 'aime', n: 'Ce que j’ai aimé', pro: 1, full: 1, paper: 'quadrille', font: 'oldmoney', pal: ['#DCE8F5', '#3C6E8F', '#C0C4CC'], el: () => [
      tx('l', 22, 46, 'Ce que j’ai aimé', 'Ton titre', 'oldmoney', '#2f4a66', 24, 26), st('l', 266, 62, 'nd-vichy-bleu', 46, 14),
      ...liste(4, 146, 70, ['argent', 'or-ovale', 'or-rond', 'argent'], '#2f4a66', '#9EC3E6', 'ce que j’ai aimé…'),
      st('l', 40, 402, 'fl-fleur-bleue', 34, -12), st('l', 160, 404, 'dentelle-marine-fleurs', 120),
      ...wall('Mood board', 'carnet', '#2f4a66', C1), st('r', 22, 30, 'nd2-vichy-bleu-ciel', 40, -14), st('r', 280, 30, 'nd2-vichy-bleu-ciel', 40, 14),
      st('r', 272, 400, 'fl-fleur-bleue', 30, 10)] },
    { k: 'galerie', n: 'Galerie dorée', pro: 1, full: 1, paper: 'blanc', font: 'oldmoney', pal: ['#FBF8F1', '#C9A15A', '#2a2320'], el: () => [
      tx('l', 22, 46, 'Galerie', 'Ton titre', 'oldmoney', '#2a2320', 30, 18), tx('l', 92, 82, 'de souvenirs', '', 'romantique', '#9a7a3a', 20, 24),
      ph('l', 150, 214, 130, 'o', 'or-cadre'), st('l', 150, 138, 'nd-ruban-creme', 44),
      ph('l', 50, 150, 62, 'o', 'or-ovale', -5), ph('l', 252, 150, 62, 'o', 'or-rond', 5), ph('l', 50, 300, 62, 'o', 'coeur-or', -4), ph('l', 252, 300, 62, 'o', 'argent', 4),
      st('l', 150, 400, 'dentelle-ivoire-fleurs', 150), st('l', 40, 392, 'cire-creme-noeud', 34),
      ...wall('Mon mood board', 'oldmoney', '#2a2320', C2, 'blanc'), st('r', 22, 30, 'nd-ruban-creme', 40, -14), st('r', 280, 30, 'nd-ruban-creme', 40, 14),
      st('r', 272, 400, 'cire-or-lune', 34)] },
    { k: 'baisers', n: 'Bons baisers', pro: 1, full: 1, paper: 'blanc', font: 'romantique', pal: ['#F6E0D6', '#B8452C', '#C9A15A'], el: () => [
      tx('l', 22, 44, 'Bons baisers', 'Ton titre', 'romantique', '#B8452C', 30, 26), tx('l', 128, 86, 'de voyage', '', 'oldmoney', '#9a7a3a', 17, 20),
      ph('l', 112, 196, 156, 'paysage', 'timbre', -3), ph('l', 250, 150, 66, 'o', 'or-rond', 6), st('l', 206, 262, 'empreinte-terracotta', 40, 8),
      tx('l', 24, 290, '', 'Chère toi, ici tout est…', 'carnet', '#5a4a42', 15, 44),
      st('l', 40, 398, 'erable-terracotta', 34, -12), dd('l', 150, 400, 'plane', 26, '#B8452C', -10), dd('l', 262, 398, 'heartf', 22, '#E8A9B8'),
      tx('r', 70, 26, 'Mes cartes postales', 'Ton titre', 'carnet', '#B8452C', 18, 30), ...hero('arrondi'),
      st('r', 22, 30, 'nd2-vichy-terracotta', 40, -14), st('r', 280, 30, 'nd2-vichy-terracotta', 40, 14)] },
    { k: 'podium', n: 'Mon top 3', pro: 1, full: 1, paper: 'blanc', font: 'oldmoney', pal: ['#FBF3DF', '#C9A15A', '#2a2320'], el: () => [
      tx('l', 22, 44, 'Mon top 3', 'Ton titre', 'oldmoney', '#2a2320', 30, 18), tx('l', 150, 76, 'du voyage', '', 'romantique', '#C9A15A', 20, 20),
      st('l', 150, 128, 'nd-ruban-creme', 36), ph('l', 150, 178, 104, 'o', 'coeur-or'), ph('l', 62, 254, 74, 'o', 'or-ovale', -4), ph('l', 238, 254, 74, 'o', 'or-rond', 4),
      lt('l', 150, 238, '1', 'bead', '#2a2320'), lt('l', 62, 310, '2', 'bead', '#2a2320'), lt('l', 238, 310, '3', 'bead', '#2a2320'),
      tx('l', 106, 256, '', 'mon n°1…', 'carnet', '#5a4a3a', 14, 15), tx('l', 14, 328, '', 'n°2…', 'carnet', '#5a4a3a', 14, 16), tx('l', 186, 328, '', 'n°3…', 'carnet', '#5a4a3a', 14, 16),
      dd('l', 40, 398, 'stars', 24, '#C9A15A'), st('l', 150, 400, 'cire-or-lune', 34), dd('l', 262, 398, 'sparkles', 24, '#C9A15A'),
      tx('r', 82, 26, 'Le meilleur', 'Ton titre', 'oldmoney', '#2a2320', 20, 24), ...grid3('blanc'),
      st('r', 22, 30, 'nd2-moutarde', 40, -14), st('r', 280, 30, 'nd2-moutarde', 40, 14)] },
    { k: 'vrac', n: 'En vrac', pro: 1, full: 1, paper: 'quadrille', font: 'carnet', pal: ['#FBE3D6', '#D9826A', '#C9A15A'], el: () => [
      tx('l', 22, 44, 'Souvenirs en vrac', 'Ton titre', 'carnet', '#7a3f30', 24, 30), st('l', 272, 52, 'nd2-vichy-terracotta', 40, 14), ...wallL(C2),
      tx('r', 22, 26, 'Ce que je retiens', 'Ton titre', 'oldmoney', '#7a3f30', 22, 30),
      ...liste(4, 112, 74, ['coeur-rose', 'or-ovale', 'or-rond', 'coeur-or'], '#5a4a42', '#E8A98F', 'ce que je retiens…', 74, 'r'),
      st('r', 150, 404, 'fl-pivoine-poudre', 34), st('r', 270, 400, 'empreinte-terracotta', 32)] },
    { k: 'coins', n: 'Mes coins préférés', pro: 1, full: 1, paper: 'points', font: 'carnet', pal: ['#E3EBDD', '#3f5240', '#F3C979'], el: () => [
      tx('l', 22, 44, 'Mes coins préférés', 'Ton titre', 'carnet', '#3f5240', 24, 30), dd('l', 272, 52, 'pin', 24, '#B8452C'),
      ...[[82, 140, 'or-cadre'], [218, 140, 'argent'], [82, 290, 'or-ovale'], [218, 290, 'or-rond']].flatMap(([x, y, f], i) => [ph('l', x, y, 74, 'o', f, i % 2 ? 3 : -3), tx('l', x - 54, y + 50, '', 'le lieu…', 'carnet', '#3f5240', 13, 18)]),
      st('l', 150, 400, 'fl-achillee', 30), st('l', 266, 398, 'cire-sauge-olivier', 32),
      tx('r', 82, 26, 'Mes adresses', 'Ton titre', 'carnet', '#3f5240', 20, 24), ...polas([W.sauge, W.jaune, W.peche]),
      st('r', 22, 30, 'nd2-foret', 40, -14), st('r', 280, 30, 'nd2-foret', 40, 14), dd('r', 150, 400, 'leaf', 24, '#6f8a6c')] },
    { k: 'duo', n: 'Rien que nous', pro: 1, full: 1, paper: 'rose', font: 'romantique', pal: ['#F8E7E5', '#b05a6a', '#C9A15A'], el: () => [
      tx('l', 22, 44, 'Nous deux', 'Ton titre', 'romantique', '#b05a6a', 34, 20), st('l', 266, 60, 'baiser-framboise', 40, -10),
      ph('l', 90, 176, 112, 'o', 'coeur-rose', -5), ph('l', 214, 196, 104, 'o', 'coeur-or', 5), st('l', 152, 126, 'nd-satin-rose', 44),
      tx('l', 24, 274, '', 'notre plus beau souvenir…', 'carnet', '#5a3a42', 15, 44),
      st('l', 46, 390, 'fl-pivoine-rose', 44, -10), st('l', 190, 400, 'dentelle-rose-eventail', 90), st('l', 270, 392, 'cire-rose-cygne', 32),
      tx('r', 82, 26, 'Rien que nous', 'Ton titre', 'romantique', '#b05a6a', 22, 26), ...ronds(),
      st('r', 22, 30, 'nd-satin-rose', 40, -14), st('r', 280, 30, 'nd-satin-rose', 40, 14)] },
    { k: 'raisons', n: 'Raisons de repartir', pro: 1, paper: 'blanc', font: 'oldmoney', pal: ['#E8A9B8', '#C26B7A', '#ffffff'], el: () => [
      tx('l', 24, 40, 'Quatre raisons', 'Ton titre', 'oldmoney', '#2a2320', 28, 20), tx('l', 60, 78, '… de repartir', '', 'romantique', '#C26B7A', 22, 26),
      ...[0, 1, 2, 3].flatMap(i => { const y = 140 + i * 62; return [tx('l', 20, y - 26, String(i + 1), '', 'oldmoney', '#E8A9B8', 38, 3), tx('l', 62, y - 16, '', 'ta raison…', 'carnet', '#5a4a52', 15, 20), ph('l', i % 2 ? 216 : 248, y, 60, 'carre', 'polaroid', i % 2 ? -6 : 6)]; }),
      st('l', 40, 394, 'fl-fleur-rose', 36, -10), st('l', 150, 396, 'fl-pivoine-rose', 38), st('l', 262, 396, 'fl-cerisier', 38, 14),
      ph('r', 58, 232, 76, 'carre', 'arrondi'), ph('r', 150, 232, 76, 'portrait', 'arrondi'), ph('r', 242, 232, 76, 'carre', 'arrondi'), st('r', 270, 196, 'nd2-vichy-rose', 46, 12),
      ph('r', 100, 338, 124, 'paysage', 'arrondi'), ph('r', 232, 338, 76, 'carre', 'arrondi'), st('r', 268, 398, 'fl-hibiscus-rouge', 40, -8)] },
    { k: 'rose', n: 'Rose poudré', pro: 1, paper: 'rose', font: 'romantique', pal: ['#E9BCC3', '#b05a6a', '#F8E7E5'], el: () => [
      tx('l', 62, 42, 'Douceur', 'Ton titre', 'romantique', '#b05a6a', 38, 16),
      st('l', 92, 118, 'nd-satin-rose', 58), ph('l', 92, 204, 128, 'o', 'coeur-rose'),
      ph('l', 232, 150, 70, 'carre', 'polaroid', 6), ph('l', 228, 268, 70, 'carre', 'polaroid', -5),
      st('l', 46, 352, 'fl-cerisier', 66, -10), st('l', 150, 372, 'fl-pivoine-poudre', 58, 6), st('l', 258, 370, 'baiser-framboise', 44, -12),
      tp('r', 58, 246, W.rose, 44, -6), ph('r', 58, 296, 76, 'carre', 'arrondi', -3), tp('r', 150, 240, W.lilas, 44, 3), ph('r', 150, 290, 76, 'carre', 'arrondi'),
      tp('r', 242, 246, W.rose, 44, 6), ph('r', 242, 296, 76, 'carre', 'arrondi', 3), st('r', 150, 388, 'cire-rose-cygne', 48), st('r', 50, 392, 'fl-gypsophile', 44), st('r', 254, 392, 'dentelle-rose-eventail', 80)] },
    { k: 'bordeaux', n: 'Bordeaux et or', pro: 1, paper: 'blanc', font: 'oldmoney', pal: ['#6E1F2A', '#C9A15A', '#ffffff'], el: () => [
      ph('l', 104, 168, 168, 'o', 'bordeaux'), ph('l', 246, 128, 72, 'o', 'or-ovale', 4), ph('l', 246, 236, 72, 'o', 'or-rond', -4),
      tx('l', 30, 296, 'Souvenirs', 'Ton titre', 'oldmoney', '#6E1F2A', 36, 18),
      tx('l', 36, 344, '', 'ton sous-titre ici', 'oldmoney', '#9a7a3a', 16, 30),
      st('l', 262, 384, 'cire-bordeaux-rose', 44), st('l', 40, 392, 'nd2-bourgogne', 44, -10),
      ph('r', 62, 300, 86, 'o', 'or-cadre', -3), ph('r', 152, 296, 82, 'o', 'argent', 2), ph('r', 242, 300, 84, 'o', 'coeur-or', 3),
      st('r', 150, 396, 'dentelle-bordeaux-ornement', 120), st('r', 266, 390, 'fl-lys-bordeaux', 42, 10)] },
    { k: 'terracotta', n: 'Terracotta', pro: 1, paper: 'kraft', font: 'carnet', pal: ['#CDAF86', '#B8452C', '#7a3a1f'], el: () => [
      tx('l', 26, 46, 'Évasion', 'Ton titre', 'carnet', '#7a3a1f', 36, 16),
      ph('l', 72, 180, 108, 'portrait', 'arche'), tp('l', 206, 104, W.peche, 46, 6), ph('l', 206, 150, 78, 'carre', 'polaroid', 5),
      ph('l', 208, 262, 76, 'carre', 'festonne', -3), st('l', 96, 296, 'nd2-vichy-terracotta', 54, -6),
      dd('l', 40, 384, 'sun', 30, '#B8452C'), st('l', 150, 388, 'empreinte-terracotta', 44, -10), dd('l', 258, 386, 'palm', 32, '#2E5E3E'),
      ph('r', 58, 296, 78, 'carre', 'festonne', -3), ph('r', 150, 290, 78, 'carre', 'festonne', 2), ph('r', 242, 296, 78, 'carre', 'festonne', 3),
      lt('r', 58, 370, 'À voir', 'label', '#B8452C', -2), lt('r', 150, 370, 'À goûter', 'label', '#B07A2A', 1), lt('r', 242, 370, 'À refaire', 'label', '#2E5E3E', 2)] },
    { k: 'lilas', n: 'Lilas', pro: 1, paper: 'quadrille', font: 'calligraphie', pal: ['#CDBDE3', '#4e3f68', '#C9B6E4'], el: () => [
      lt('l', 76, 66, 'CITY', 'bead', '#4e3f68', -3), tx('l', 140, 46, 'break', 'Ton titre', 'romantique', '#6a5590', 32, 14),
      tp('l', 86, 112, W.lilas, 52, -4), ph('l', 86, 196, 116, 'portrait', 'blanc', -2),
      ph('l', 226, 160, 72, 'carre', 'polaroid', 6), ph('l', 226, 276, 72, 'carre', 'polaroid', -4),
      st('l', 90, 312, 'nd2-vichy-lilas', 56, -8), dd('l', 40, 392, 'butterfly', 30, '#8a73b8'), st('l', 150, 396, 'fl-gypsophile', 44), st('l', 262, 390, 'fl-lys-rose', 46, 10),
      ph('r', 58, 300, 78, 'carre', 'rond'), ph('r', 150, 296, 76, 'portrait', 'arche'), ph('r', 242, 300, 78, 'carre', 'rond'),
      dd('r', 150, 400, 'sparkles', 24, '#b8a6d3'), dd('r', 40, 398, 'heart', 22, '#C26B7A')] },
    { k: 'nuit', n: 'Noir et or', pro: 1, paper: 'blanc', font: 'magazine', pal: ['#2C2B2E', '#C9A15A', '#ffffff'], el: () => [
      tx('l', 26, 46, 'La nuit', 'Ton titre', 'magazine', '#20243A', 36, 16), dd('l', 268, 62, 'stars', 26, '#B07A2A'),
      ph('l', 150, 180, 206, 'paysage', 'blanc'), ph('l', 82, 318, 112, 'paysage', 'film'), ph('l', 218, 318, 112, 'paysage', 'film'),
      dd('l', 150, 398, 'moon', 24, '#B07A2A'),
      ph('r', 72, 304, 96, 'o', 'or-cadre'), ph('r', 182, 280, 70, 'carre', 'blanc', 4), ph('r', 252, 336, 62, 'carre', 'blanc', -4),
      st('r', 170, 372, 'cire-or-lune', 46), dd('r', 262, 400, 'sparkles', 22, '#B07A2A')] },
    { k: 'vintage', n: 'Vintage', pro: 1, paper: 'kraft', font: 'machine', pal: ['#CDAF86', '#3a2c1c', '#EFE4D0'], el: () => [
      lt('l', 150, 62, 'CARNET DE ROUTE', 'label', '#20243A'),
      ph('l', 80, 152, 94, 'portrait', 'timbre', -4), ph('l', 220, 156, 94, 'portrait', 'timbre', 3),
      st('l', 150, 232, 'cire-creme-noeud', 46), tp('l', 150, 262, W.jaune, 60, -2), ph('l', 150, 326, 200, 'paysage', 'blanc', 1),
      tp('r', 62, 246, W.peche, 46, -5), ph('r', 62, 304, 84, 'portrait', 'polaroid', -3),
      ph('r', 160, 292, 72, 'carre', 'timbre', 4), ph('r', 246, 314, 72, 'carre', 'timbre', -4),
      st('r', 176, 384, 'empreinte-prune', 44, -10), st('r', 64, 396, 'dentelle-creme-guipure', 100), dd('r', 266, 400, 'envelope', 24, '#6b5638', -6)] },
    { k: 'automne', n: 'Automne', pro: 1, paper: 'ligne', font: 'carnet', pal: ['#6E1F2A', '#B07A2A', '#F3C979'], el: () => [
      tx('l', 26, 46, 'Saison', 'Ton titre', 'carnet', '#6b3a1c', 36, 14), st('l', 258, 64, 'erable-rousse', 60, 18),
      ph('l', 84, 196, 112, 'portrait', 'festonne', -2), tp('l', 222, 112, W.jaune, 44, 6), ph('l', 222, 158, 72, 'carre', 'polaroid', 5),
      ph('l', 224, 272, 72, 'carre', 'polaroid', -4), st('l', 140, 318, 'pomme-pin-espresso', 36, -10),
      st('l', 36, 380, 'erable-ambre', 44, -20), st('l', 140, 392, 'nd-satin-chocolat', 58), st('l', 256, 384, 'erable-terracotta', 44, 20),
      tp('r', 58, 246, W.peche, 44, -4), ph('r', 58, 304, 78, 'portrait', 'blanc', -3), tp('r', 150, 240, W.jaune, 44, 2), ph('r', 150, 298, 78, 'portrait', 'blanc'),
      tp('r', 242, 246, W.peche, 44, 4), ph('r', 242, 304, 78, 'portrait', 'blanc', 3), st('r', 150, 404, 'nd2-moutarde', 50)] },
  ];
  window.MODELES = MODELES;
  if (window.FP_FRAMES) { FP_FRAMES.arche = 'Arche'; FP_FRAMES.festonne = 'Festonné'; }

  /* ---------- emplacements photo vides ---------- */
  const CAM = '<svg viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1" y="4" width="22" height="15" rx="3"/><circle cx="12" cy="11.5" r="4.3"/><path d="M8 4l1.6-3h4.8L16 4"/></svg>';
  const AR = { carre: '1 / 1', portrait: '3 / 4', paysage: '4 / 3', large: '16 / 9', story: '9 / 16' };
  { const f0 = window.freePhotoHTML; window.freePhotoHTML = s => {
    if (s.p) return f0(s);
    if (window.FP_ORN && FP_ORN[s.fr]) { const [, [Wd, Hd], [l, t, w, h]] = FP_ORN[s.fr], u = `icons/cadres/${s.fr}`;
      return `<figure class="fp fr-orn fp-slot" style="aspect-ratio:${Wd} / ${Hd}"><span class="fpc" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;-webkit-mask-image:url(${u}-m.png);mask-image:url(${u}-m.png)"><i class="fps">${CAM}<em>Ta photo</em></i></span><img class="orn" src="${u}.webp" alt="" draggable="false" decoding="async"></figure>`; }
    const fr = (window.FP_FRAMES && FP_FRAMES[s.fr]) ? s.fr : 'blanc', ar = fr === 'rond' ? '1 / 1' : AR[s.ar] || '1 / 1';
    return `<figure class="fp fr-${fr} fp-slot"><span class="fpc" style="aspect-ratio:${ar}"><i class="fps">${CAM}<em>Ta photo</em></i></span></figure>`; }; }
  // hors modification, un emplacement vide ne s'affiche pas (le carnet fini ne montre jamais de trou)
  { const s0 = stickerHTML; stickerHTML = (s, i, edit) => (s && s.k === 'f' && !s.p && !edit) ? '' : s0(s, i, edit); }

  // toucher un emplacement vide (sans le déplacer) ouvre le choix de la photo
  let down = null;
  document.addEventListener('pointerdown', e => { const st_ = e.target.closest && e.target.closest('#bkStk .stk'); down = st_ && st_.querySelector('.fp-slot') && BK && BK.edit ? { x: e.clientX, y: e.clientY, t: Date.now(), i: +st_.dataset.si } : null; }, true);
  document.addEventListener('pointerup', e => { const d = down; down = null; if (!d || !BK || !BK.edit) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 600) return;
    const t = bookTrip(), en = curEntry(), s = en && en.st[d.i]; if (!t || !s || s.k !== 'f' || s.p) return;
    if (en.photos.filter(Boolean).length >= 12) { toast('12 photos maximum par page'); return; }
    pickPhoto(`fs|${t.id}|${en.id}|${d.i}`); }, true);
  { const on0 = onPhoto; onPhoto = async (target, path) => {
    if (!String(target).startsWith('fs|')) return on0(target, path);
    const [, tid, eid, i] = target.split('|'), t = trip(tid), en = t && t.entrees.find(x => x.id === eid), s = en && en.st[+i]; if (!s) return;
    s.p = path; en.photos = en.photos.filter(Boolean); if (!en.photos.includes(path)) en.photos.push(path);
    save(); if (BK) bkRender(); toast('Photo posée'); }; }

  /* ---------- le bouton « Modèles » et le choix ---------- */
  { const b0 = bkBar; bkBar = () => { b0(); const bar = document.querySelector('#bkBot .bk-tools.wide'); if (!bar || bar.querySelector('[data-act="bkModeles"]')) return;
    const ok = bar.querySelector('[data-act="bkEdit"]'); ok.insertAdjacentHTML('beforebegin', `<button data-act="bkModeles"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/></svg><span>Modèles</span></button>`); }; }
  // aussi en haut du carnet, à côté du crayon : on choisit un modèle sans passer d'abord en modification
  { const ob = openBook; openBook = (book, start) => { ob(book, start); if (!book.own) return; const top = document.querySelector('#book .bk-top'), ed = top && top.querySelector('[data-act="bkEdit"]');
    if (ed && !top.querySelector('[data-act="bkModeles"]')) ed.insertAdjacentHTML('beforebegin', `<button class="bk-ic" data-act="bkModeles" aria-label="Modèles de pages"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="8" height="16" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5"/></svg></button>`); }; }
  // après un modèle, on passe en modification pour que les emplacements photo vides se voient
  const enterEdit = () => { if (!BK || BK.edit) return; if (!curEntry()) { const k = BK.book.spreads.findIndex(x => x.kind === 'day'); if (k < 0) return; BK.i = k; }
    BK.edit = true; BK.sel = null; bkRender(); if (!BK.wide && !BK.zoom) bkZoom('l'); };
  const proLock = () => typeof PRO !== 'undefined' && PRO.lock && !PRO.has();
  const proSale = () => typeof PRO !== 'undefined' && PRO.lock; // pastilles PRO visibles seulement quand le plan PRO est en vente
  // mode lancement (v2.19.4) : 2 thèmes et 5 mises en page, puis une case « + » pour dire que d'autres arrivent
  const SOON_TH = ['classique', 'sauge'], SOON_MD = ['moodboard', 'polaroids', 'journal', 'sauge', 'bleu'];
  const soon = () => typeof proSoon === 'function' && proSoon();
  const thOk = th => soon() ? SOON_TH.includes(th.k) : !(th.pro && proLock());
  const mdOk = m => soon() ? SOON_MD.includes(m.k) : !(m.pro && proLock());
  const moreTile = cls => soon() ? `<button type="button" class="${cls} mdl-more" data-act="mdlMore"><span class="mdl-plus" aria-hidden="true">+</span><b>Nouveaux modèles</b><em>Bientôt disponibles</em></button>` : '';
  ACT.mdlMore = () => toast('De nouveaux modèles seront bientôt disponibles');
  ACT.bkModeles = () => { const en = curEntry(), t = bookTrip(); if (!t) return;
    openPanel(`<h2>Modèles</h2><p class="small">La page arrive décorée. Touche ensuite chaque emplacement pour y mettre ta photo. Tes photos déjà posées prennent place toutes seules, et ton texte est gardé.</p>
      <h3 class="mdl-h">Tout le carnet</h3><p class="small">Un thème décore toutes les pages, chacune avec sa mise en page, dans les mêmes couleurs. Les pages que tu ajoutes ensuite le suivent aussi.</p>
      <div class="th-row">${THEMES.filter(th => !soon() || thOk(th)).map(th => `<button class="th" data-th="${th.k}"><span class="th-pp">${th.mods.slice(0, 3).map(m => `<img src="icons/modeles/${m.k}.webp" alt="" loading="lazy" onerror="this.remove()">`).join('')}</span><b>${esc(th.n)}</b><em>${th.mods.length} mises en page</em>${th.pro && proSale() ? '<span class="pro-tag">PRO</span>' : ''}</button>`).join('')}${moreTile('th')}</div>
      <h3 class="mdl-h">Juste cette page</h3>${en ? '' : `<p class="small">${t.entrees.length ? 'Va sur une page de journée pour lui choisir un modèle rien qu’à elle.' : 'Ajoute d’abord une page à ton carnet.'}</p>`}
      <div class="mdl-grid"${en ? '' : ' hidden'}>${MODELES.filter(m => !soon() || mdOk(m)).map(m => `<button class="mdl" data-mdl="${m.k}"><img src="icons/modeles/${m.k}.webp" alt="" loading="lazy" onerror="this.remove()"><span class="mdl-pal">${m.pal.map(c => `<i style="background:${c}"></i>`).join('')}</span><b>${esc(m.n)}</b>${m.pro && proSale() ? '<span class="pro-tag">PRO</span>' : ''}</button>`).join('')}${moreTile('mdl')}</div>${CLOSE('Fermer')}`, p => {
      p.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { const th = THEMES.find(x => x.k === b.dataset.th); if (!th) return;
        if (!thOk(th)) { ACT.carnetPaywall(); return; } closePanel(); setTimeout(() => applyTheme(th), 300); });
      p.querySelectorAll('[data-mdl]').forEach(b => b.onclick = () => { const m = MODELES.find(x => x.k === b.dataset.mdl); if (!m) return;
        if (!mdOk(m)) { ACT.carnetPaywall(); return; }
        if (!en) return;
        // plusieurs pages : juste celle-ci, ou tout le carnet dans ce style
        const home = THEMES.find(x => x.k !== 'classique' && x.mods.includes(m) && thOk(x)), n = t.entrees.length;
        openPanel(`<h2>${esc(m.n)}</h2><p class="small">Tu le mets où ?</p><div class="flist">
          <button type="button" class="togrow" id="md-one"><div><b>Juste cette page</b><span>Les autres pages ne changent pas</span></div></button>
          <button type="button" class="togrow" id="md-all"><div><b>Tout le carnet${n > 1 ? ` (${n} pages)` : ''}</b><span>${home ? `Chaque page reçoit une mise en page du thème « ${esc(home.n)} », dans les mêmes couleurs` : 'Toutes les pages prennent ce modèle'}. La couverture et le sommaire aussi, et les pages que tu ajouteras ensuite.</span></div></button></div>${CLOSE('Annuler')}`, q => {
          q.querySelector('#md-one').onclick = () => { closePanel(); setTimeout(() => apply(m), 300); };
          q.querySelector('#md-all').onclick = () => { closePanel(); const th = home ? Object.assign({}, home, { mods: [m, ...home.mods.filter(x => x !== m)] }) : themeOf('m-' + m.k);
            setTimeout(() => applyTheme(th), 300); }; }, { nofocus: true }); }); }, { nofocus: true });
  };
  // pose un modèle sur une page (sans redessiner) ; th : le thème de carnet, qui impose le même papier et la même écriture partout
  function applyTo(en, m, th) {
    en.st = en.st || [];
    const keepTx = en.st.filter(s => s.k === 'x' && String(s.v || '').trim() && !s.tpl);
    const photos = [...new Set([...en.st.filter(s => s.k === 'f' && s.p).map(s => s.p), ...(en.photos || []).filter(Boolean)])];
    const el = m.el(); let k = 0;
    el.forEach(s => { if (s.k === 'f' && k < photos.length) s.p = photos[k++]; });
    // les photos en trop restent sur la page, en polaroïd dans un coin
    const extra = photos.slice(k).map((p, i) => ({ k: 'f', p, x: r1(8 + i * 6), y: r1(90 - i * 4), s: .5, r: i % 2 ? 6 : -6, fr: 'polaroid', ar: 'carre', cx: 50, cy: 50, cz: 1 }));
    en.st = [...el, ...extra.slice(0, Math.max(0, 60 - el.length - keepTx.length)), ...keepTx].slice(0, 60); en.photos = photos.slice(0, 12); // limites de la base : 60 éléments, 12 photos
    en.lay = Object.assign({}, en.lay, { paper: (th && th.paper) || m.paper, font: (th && th.font) || m.font, free: 1, mdl: m.k }); delete en.lay.fr;
    if (m.full) en.lay.full = 1; else delete en.lay.full;
    if (th) en.lay.th = th.k; else delete en.lay.th;
  }
  /* ---------- géométrie : la page est posée hors écran à sa vraie taille (600 x 417), chaque élément est mesuré, puis
     1) chaque masking tape se cale à cheval sur le bord haut de la photo qu'il tient (le tiers sur la photo, le reste au-dessus),
     2) plus rien ne dépasse de sa page ni ne passe par-dessus la reliure. */
  async function fitPage(en) {
    const st = en.st || []; if (!st.length || typeof stickerHTML !== 'function') return;
    const PW = 2 * PG_W, PH = PG_H, box = document.createElement('div');
    box.className = 'gsp'; box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `--k:1;width:${PW}px;height:${PH}px;position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;contain:layout`;
    box.innerHTML = `<div class="bk-spread" style="position:absolute;inset:0"><div class="bk-stk">${st.map((x, i) => x.k === 'i' ? '' : stickerHTML(x, i, true)).join('')}</div></div>`;
    document.body.appendChild(box);
    try {
      // les stickers en image n'ont leur hauteur qu'une fois chargés
      const imgs = [...box.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; }));
      await Promise.race([Promise.all(imgs), new Promise(ok => setTimeout(ok, 2500))]);
      if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise(ok => setTimeout(ok, 800))]);
      const R = box.getBoundingClientRect();
      const m = i => { const el = box.querySelector(`.stk[data-si="${i}"]`), c = el && (el.querySelector('.sx,.fp,figure,.stape,.sd,.se,.sb,.st,.sl,span') || el); if (!c) return null;
        const r = c.getBoundingClientRect(); return r.width ? { l: r.left - R.left, t: r.top - R.top, r: r.right - R.left, b: r.bottom - R.top, w: r.width, h: r.height, el: c } : null; };
      const move = (x, dx, dy) => { x.x = r1(x.x + dx / PW * 100); x.y = r1(x.y + dy / PH * 100); };
      // 1) les tapes
      const photos = st.map((x, i) => x.k === 'f' ? { i, x, R: m(i) } : null).filter(o => o && o.R);
      st.forEach((x, i) => { if (x.k !== 'w') return; const T = m(i); if (!T) return; const cx = (T.l + T.r) / 2, cy = (T.t + T.b) / 2;
        let best = null;
        photos.forEach(P => { const p = P.R, pcx = (p.l + p.r) / 2; if (Math.abs(cx - pcx) > p.w * .42) return;
          // le bord haut au droit du tape, photo inclinée comprise
          const a = (+P.x.r || 0) * Math.PI / 180, H = p.el.offsetHeight * (+P.x.s || 1), top = (p.t + p.b) / 2 - H / 2 * Math.cos(a) + (cx - pcx) * Math.sin(a);
          const gap = cy - top; if (gap < -60 || gap > p.h * .4) return;
          if (!best || Math.abs(gap) < Math.abs(best.gap)) best = { gap, top, P: P.x }; });
        if (best) { move(x, 0, best.top + T.h * .1 - cy); x._on = best.P; } });
      // 2) chacun dans sa page, avec une petite marge ; la reliure reste libre
      st.forEach((x, i) => { if (x.k === 'i') return; const B = m(i); if (!B) return; const cx = (B.l + B.r) / 2, right = cx >= PW / 2;
        const L = right ? PW / 2 + 7 : 5, Rr = right ? PW - 5 : PW / 2 - 7, Tp = 4, Bt = PH - 6; let dx = 0, dy = 0;
        if (B.w > Rr - L) dx = (L + Rr) / 2 - cx; else if (B.l < L) dx = L - B.l; else if (B.r > Rr) dx = Rr - B.r;
        if (B.h > Bt - Tp) dy = (Tp + Bt) / 2 - (B.t + B.b) / 2; else if (B.t < Tp) dy = Tp - B.t; else if (B.b > Bt) dy = Bt - B.b;
        if (dx || dy) move(x, dx, dy); });
      // le tape passe par-dessus la photo qu'il tient
      const tapes = st.filter(x => x._on); if (tapes.length) { const rest = st.filter(x => !x._on);
        tapes.forEach(t => { const k = rest.indexOf(t._on); rest.splice(k < 0 ? rest.length : k + 1, 0, t); }); en.st = rest; }
    } catch (e) { console.warn('fitPage', e); } finally { box.remove(); (en.st || []).forEach(x => { delete x._on; }); }
  }
  window.fitPage = fitPage;
  const hasDeco = en => (en.st || []).some(s => !(s.k === 'f' && s.p) && !(s.k === 'x' && String(s.v || '').trim() && !s.tpl));
  function apply(m) {
    const en = curEntry(); if (!en) return;
    if (hasDeco(en) && !confirm('Ce modèle remplace la décoration de cette page. Tes photos et ton texte sont gardés. Continuer ?')) return;
    applyTo(en, m); BK.sel = null; save(); bkRender(); enterEdit(); toast(`Modèle « ${m.n} » posé : touche un emplacement pour ta photo`);
    fitPage(en).then(() => { save(); if (BK) bkRender(); });
  }

  /* ---------- thèmes : tout le carnet d'un coup, chaque page avec sa propre mise en page ---------- */
  const THEMES = [
    { k: 'classique', n: 'Classique', paper: '', font: '', m: ['moodboard', 'polaroids', 'sauge', 'journal', 'ete', 'bleu'] },
    { k: 'rose', n: 'Rose poudré', paper: 'blanc', font: 'romantique', m: ['quatre', 'rose', 'duo', 'raisons', 'moodboard'] },
    { k: 'oldmoney', n: 'Bordeaux et or', paper: 'blanc', font: 'oldmoney', m: ['arefaire', 'bordeaux', 'galerie', 'hiver', 'podium'] },
    { k: 'sauge', n: 'Jardin sauge', paper: 'quadrille', font: 'carnet', m: ['coups', 'sauge', 'coins', 'polaroids'] },
    { k: 'bleu', n: 'Bleu Méditerranée', paper: 'blanc', font: 'carnet', m: ['aime', 'bleu', 'plage', 'ete'] },
    { k: 'lilas', n: 'Lilas', paper: 'points', font: 'romantique', m: ['bonheurs', 'lilas', 'moodboard'] },
    { k: 'terracotta', n: 'Terracotta', paper: 'blanc', font: 'carnet', m: ['baisers', 'terracotta', 'vrac', 'automne'] },
    { k: 'vintage', n: 'Vintage', paper: 'kraft', font: 'carnet', m: ['carte', 'vintage', 'top5', 'journal'] },
  ].map(t => Object.assign(t, { mods: t.m.map(k => MODELES.find(x => x.k === k)).filter(Boolean) }))
   .map(t => Object.assign(t, { pro: t.mods.some(x => x.pro) }));
  // la mise en page de la page n° i du thème ; une page qui a déjà un texte écrit garde de la place pour lui
  const pick = (th, i, en) => { const ok = String(en.n || '').trim() ? th.mods.filter(x => !x.full) : th.mods; const L = ok.length ? ok : th.mods; return L[i % L.length]; };
  function applyTheme(th) {
    const t = bookTrip(); if (!t) return; const ents = [...t.entrees].sort((a, b) => a.j - b.j);
    if (!ents.length) { toast('Ajoute d’abord une page à ton carnet'); return; }
    if (ents.some(hasDeco) && !confirm(`Le thème « ${th.n} » va décorer les ${ents.length} pages du carnet, chacune avec sa mise en page. Tes photos et ton texte sont gardés. Continuer ?`)) return;
    // on fait tourner les mises en page du thème ; une page qui a déjà du texte prend la prochaine qui lui laisse de la place, sans faire sauter les autres
    const file = [...th.mods];
    ents.forEach(en => { const txt = String(en.n || '').trim(), k = txt ? file.findIndex(x => !x.full) : 0;
      const m = k < 0 ? pick(th, 0, en) : file.splice(k, 1)[0]; if (k >= 0) file.push(m); applyTo(en, m, th); });
    BK.sel = null; save(); bkRender(); enterEdit();
    ents.reduce((p, en) => p.then(() => fitPage(en)), Promise.resolve()).then(() => { save(); if (BK) bkRender(); }); toast(`Thème « ${th.n} » posé sur ${ents.length} page${ents.length > 1 ? 's' : ''}`);
  }
  window.CARNET_THEMES = THEMES;
  // un thème par sa clé ; « m-xxx » = un seul modèle répété sur toutes les pages
  const themeOf = k => THEMES.find(x => x.k === k) || (/^m-/.test(k || '') && (m => m && { k, n: m.n, paper: m.paper, font: m.font, mods: [m], pro: m.pro })(MODELES.find(x => x.k === k.slice(2)))) || null;
  // le thème d'un carnet ouvert (celui posé sur ses pages)
  const bookTheme = b => { const d = (b.spreads || []).find(x => x.kind === 'day' && x.e.lay && x.e.lay.th); return d ? themeOf(d.e.lay.th) : null; };
  // décor de la couverture, du sommaire et de la page « nouvelle journée » : le papier, l'écriture et les stickers du thème
  const decoOf = th => { if (th.deco) return th.deco; const all = th.mods.flatMap(m => m.el()).filter(x => x.k === 'd' && window.STKI && STKI[x.v]).map(x => x.v);
    const one = re => all.find(v => re.test(v)); th.deco = { bow: one(/^nd/), lace: one(/^dentelle/), wax: one(/^(cire|empreinte)/), fl: one(/^(fl|erable|pomme)/) }; return th.deco; };
  const img = (v, l, t, w, r) => v ? `<img class="thd" src="icons/stickers/${v}.webp" alt="" style="left:${l}px;top:${t}px;width:${w}px;--r:${r}deg">` : '';
  { const p0 = pageHTML; pageHTML = function (b, sp, side) { const h = p0.apply(this, arguments);
      if (!sp || (sp.kind !== 'intro' && sp.kind !== 'add')) return h; const th = bookTheme(b); if (!th) return h;
      const d = decoOf(th), cls = `${th.font ? ' ft-' + th.font : ''}${th.paper ? ' pp-' + th.paper : ''}`;
      const deco = side === 'l' ? img(d.bow, 236, 8, 54, 14) + img(d.fl, 10, 340, 56, -12) + img(d.lace, 90, 380, 130, 0)
        : img(d.bow, 236, 8, 54, 14) + img(d.wax, 236, 352, 46, 8) + img(d.lace, 70, 380, 130, 0);
      return h.replace(/^<div class="pg( center)?">/, (_, c) => `<div class="pg${c || ''}${cls}">${deco}`); }; }
  // une nouvelle page dans un carnet qui a un thème le reçoit toute seule, avec la mise en page suivante
  { const r0 = bkRender; bkRender = function () { try { const t = bookTrip();
      if (t && t.entrees.length > 1) { const ents = [...t.entrees].sort((a, b) => a.j - b.j), thk = (ents.find(e => e.lay && e.lay.th) || {}).lay;
        const th = thk && themeOf(thk.th);
        if (th) { let ch = 0; ents.forEach((en, i) => { if (en.lay && en.lay.mdl) return;
          const prev = i ? th.mods.findIndex(x => x.k === (ents[i - 1].lay || {}).mdl) : -1; // la mise en page qui suit celle de la page d'avant
          let m = th.mods[(prev + 1) % th.mods.length]; if (m.full && String(en.n || '').trim()) m = pick(th, prev + 1, en);
          applyTo(en, m, th); ch = 1; fitPage(en).then(() => { save(); if (BK) r0(); }); }); if (ch) save(); } } } catch (e) { console.warn(e); }
    return r0.apply(this, arguments); }; }
})();
