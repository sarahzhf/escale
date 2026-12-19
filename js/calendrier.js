/* Eskalys v2.21.3 : dates du voyage.
 * Chaque date peut s'écrire au clavier (JJ/MM/AAAA) ou se choisir dans le calendrier (bouton à droite du champ).
 * Le calendrier montre un mois à la fois, avec des flèches et des listes mois et année pour aller vite
 * (de 1950 à dans 5 ans). Départ puis retour dans le même calendrier, qui se ferme tout seul.
 * eskCalendrier({ du, au, single, focus }) renvoie une promesse { du, au } ou null si on ferme.
 *  - single : aller simple (la fin se choisit à part et reste facultative)
 *  - focus : 'du' ou 'au', le champ touché pour ouvrir */
'use strict';
(() => {
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const lang = document.documentElement.lang || 'fr';
  const Y0 = 1950, Y1 = () => new Date().getFullYear() + 5;
  // formats de date créés au premier calendrier ouvert seulement (rien de fait au démarrage de l'appli)
  let F = null;
  const fmt = () => F || (F = { mois: Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2026, i, 1))),
    day: new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
    // initiales des jours, du lundi au dimanche (5 janvier 2026 = un lundi)
    days: (w => Array.from({ length: 7 }, (_, i) => w.format(new Date(2026, 0, 5 + i)).toUpperCase()))(new Intl.DateTimeFormat(lang, { weekday: 'narrow' })) });
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  window.eskCalendrier = ({ du = '', au = '', single = false, focus = 'du' } = {}) => new Promise(done => {
    let a = du, b = au;
    let step = focus === 'au' && a ? 'au' : 'du';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const ref = parse(step === 'au' ? (b || a) : a) || today;
    let vy = ref.getFullYear(), vm = ref.getMonth();   // mois affiché
    const ov = document.createElement('div'); ov.className = 'cal-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    const years = []; for (let y = Y1(); y >= Y0; y--) years.push(y);
    ov.innerHTML = `<div class="cal-sh">
      <div class="cal-top"><b class="cal-t">Choisis tes dates</b><button type="button" class="cal-x" aria-label="Fermer">×</button></div>
      <div class="cal-pills"><button type="button" class="cal-p" data-p="du"><small>Date de départ</small><span class="cal-v" id="cal-vdu"></span></button>${single && step === 'du' ? '' : `<button type="button" class="cal-p" data-p="au"><small>${single ? 'Date de fin' : 'Date de retour'}</small><span class="cal-v" id="cal-vau"></span></button>`}</div>
      <p class="cal-hint" id="cal-hint"></p>
      <div class="cal-nav"><button type="button" class="cal-ar" data-mv="-1" aria-label="Mois précédent">‹</button>
        <select class="cal-sel" id="cal-m" aria-label="Mois">${fmt().mois.map((m, i) => `<option value="${i}">${cap(m)}</option>`).join('')}</select>
        <select class="cal-sel" id="cal-y" aria-label="Année">${years.map(y => `<option>${y}</option>`).join('')}</select>
        <button type="button" class="cal-ar" data-mv="1" aria-label="Mois suivant">›</button></div>
      <div class="cal-w">${fmt().days.map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal-g" id="cal-g"></div>
      ${single && step === 'au' ? '<button type="button" class="cal-none">Pas encore de date de fin</button>' : ''}
    </div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s);
    const show = s => s ? cap(fmt().day.format(parse(s))) : '…';
    const paint = () => {
      ov.querySelectorAll('.cal-d').forEach(el => { const d = el.dataset.d;
        el.classList.toggle('a', d === a); el.classList.toggle('b', !!b && d === b);
        el.classList.toggle('in', !!a && !!b && d > a && d < b); el.classList.toggle('t', d === isoOf(today)); });
      const vdu = $('#cal-vdu'), vau = $('#cal-vau'); if (vdu) vdu.textContent = show(a); if (vau) vau.textContent = show(b);
      ov.querySelectorAll('.cal-p').forEach(p => p.classList.toggle('on', p.dataset.p === step));
      $('#cal-hint').textContent = step === 'du' ? 'Touche le jour du départ' : single ? 'Touche le jour de fin' : 'Touche le jour du retour';
    };
    const grid = () => {
      if (vy < Y0) { vy = Y0; vm = 0; } if (vy > Y1()) { vy = Y1(); vm = 11; }
      const lead = (new Date(vy, vm, 1).getDay() + 6) % 7, n = new Date(vy, vm + 1, 0).getDate();
      let cells = '<span></span>'.repeat(lead);
      for (let d = 1; d <= n; d++) cells += `<button type="button" class="cal-d" data-d="${vy}-${pad(vm + 1)}-${pad(d)}">${d}</button>`;
      $('#cal-g').innerHTML = cells; $('#cal-m').value = vm; $('#cal-y').value = vy; paint();
    };
    const move = k => { vm += k; if (vm < 0) { vm = 11; vy--; } if (vm > 11) { vm = 0; vy++; } grid(); };
    let closed = false;
    const close = res => { if (closed) return; closed = true; ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); done(res); };
    $('#cal-m').onchange = e => { vm = +e.target.value; grid(); };
    $('#cal-y').onchange = e => { vy = +e.target.value; grid(); };
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.cal-x')) return close(null);
      if (e.target.closest('.cal-none')) return close({ du: a, au: '' });
      const mv = e.target.closest('[data-mv]'); if (mv) return move(+mv.dataset.mv);
      const p = e.target.closest('.cal-p'); if (p) { if (p.dataset.p === 'au' && !a) return; step = p.dataset.p;
        const r = parse(step === 'au' ? (b || a) : a); if (r) { vy = r.getFullYear(); vm = r.getMonth(); } return grid(); }
      const c = e.target.closest('.cal-d'); if (!c) return;
      const d = c.dataset.d;
      if (step === 'du') {
        a = d;
        if (single) { paint(); return setTimeout(() => close({ du: a, au: b && b >= a ? b : '' }), 200); }
        b = ''; step = 'au'; return paint();
      }
      if (d < a) { a = d; b = ''; return paint(); } // un jour avant le départ devient le nouveau départ
      b = d; paint(); setTimeout(() => close({ du: a, au: b }), 260);
    });
    // glisser vers la gauche ou la droite sur le mois pour changer de mois
    let sx = null; const g = $('#cal-g');
    g.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
    g.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); });
    grid();
    requestAnimationFrame(() => ov.classList.add('on'));
  });

  // Champ date : on écrit la date (JJ/MM/AAAA, les / se mettent tout seuls) ou on ouvre le calendrier avec le bouton.
  // Le champ date d'origine reste caché et garde la valeur AAAA-MM-JJ, comme avant.
  const toTxt = v => { const d = parse(v); return d ? pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() : ''; };
  const fromTxt = t => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t.trim()); if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]); if (d.getDate() !== +m[1] || d.getMonth() !== +m[2] - 1 || +m[3] < Y0 || +m[3] > Y1()) return null; return isoOf(d); };
  const fire = el => { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  window.eskDates = (duI, auI, isSingle) => {
    const set = (f, v) => { if (f.value !== v) { f.value = v; fire(f); } if (f._txt) f._txt.value = toTxt(v); };
    [duI, auI].forEach((el, i) => {
      if (el._txt) return;
      const box = document.createElement('span'); box.className = 'cal-box';
      const txt = document.createElement('input'); txt.type = 'text'; txt.inputMode = 'numeric'; txt.autocomplete = 'off'; txt.maxLength = 10;
      txt.placeholder = 'JJ/MM/AAAA'; txt.className = 'cal-txt'; txt.value = toTxt(el.value); txt.setAttribute('aria-label', i ? 'Date de retour' : 'Date de départ');
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'cal-btn'; btn.setAttribute('aria-label', 'Ouvrir le calendrier');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      el.classList.add('cal-hidden'); el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
      el.parentNode.insertBefore(box, el); box.append(txt, btn, el); el._txt = txt;
      // les / s'ajoutent en écrivant ; une date complète et valide remplit le champ, sinon il reste vide
      txt.addEventListener('input', () => {
        let v = txt.value.replace(/[^\d/]/g, '');
        // on remet les / à partir des chiffres, sauf si on a écrit soi-même un jour ou un mois d'un seul chiffre (1/7/2024)
        const parts = v.split('/');
        if (!parts.slice(0, -1).some(x => x.length === 1)) { const d = v.replace(/\D/g, '').slice(0, 8); v = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; }
        if (v !== txt.value) txt.value = v;
        const iso = fromTxt(v) || '';
        if (iso !== el.value) { el.value = iso; fire(el); }
      });
      btn.addEventListener('click', e => { e.preventDefault(); if (box.dataset.open) return; box.dataset.open = '1'; txt.blur();
        window.eskCalendrier({ du: duI.value, au: auI.value, single: isSingle(), focus: i ? 'au' : 'du' }).then(r => {
          delete box.dataset.open; if (!r) return; set(duI, r.du); set(auI, r.au); }); });
    });
  };
})();
