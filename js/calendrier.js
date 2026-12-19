/* Eskalys v2.21.1 : calendrier des dates du voyage.
 * Un seul calendrier pour l'aller et le retour : on touche le jour du départ, puis le jour du retour,
 * et il se ferme tout seul (plus besoin de « OK » puis d'ouvrir le retour).
 * eskCalendrier({ du, au, single, focus }) renvoie une promesse { du, au } ou null si on ferme.
 *  - single : aller simple (un seul jour, la fin se choisit à part et reste facultative)
 *  - focus : 'du' ou 'au', le champ touché pour ouvrir */
'use strict';
(() => {
  const pad = n => String(n).padStart(2, '0');
  const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const lang = document.documentElement.lang || 'fr';
  // formats de date créés au premier calendrier ouvert seulement (rien de fait au démarrage de l'appli)
  let F = null;
  const fmt = () => F || (F = { month: new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }),
    day: new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short' }),
    // initiales des jours, du lundi au dimanche (5 janvier 2026 = un lundi)
    days: (w => Array.from({ length: 7 }, (_, i) => w.format(new Date(2026, 0, 5 + i)).toUpperCase()))(new Intl.DateTimeFormat(lang, { weekday: 'narrow' })) });
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  window.eskCalendrier = ({ du = '', au = '', single = false, focus = 'du' } = {}) => new Promise(done => {
    let a = du, b = au;
    // étape en cours : 'du' (on attend le départ) ou 'au' (on attend le retour ou la fin)
    let step = focus === 'au' && a ? 'au' : 'du';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const ref = parse(step === 'au' ? (b || a) : a) || today;
    // 12 mois avant le plus ancien entre aujourd'hui et la date choisie (voyages passés), puis 3 ans en tout
    const base = ref < today ? ref : today;
    const first = new Date(base.getFullYear() - 1, base.getMonth(), 1);
    const months = 36;
    const ov = document.createElement('div'); ov.className = 'cal-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    let grid = '';
    for (let i = 0; i < months; i++) {
      const m = new Date(first.getFullYear(), first.getMonth() + i, 1), y = m.getFullYear(), mo = m.getMonth();
      const lead = (m.getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate();
      let cells = '<span></span>'.repeat(lead);
      for (let d = 1; d <= n; d++) { const iso = y + '-' + pad(mo + 1) + '-' + pad(d); cells += `<button type="button" class="cal-d" data-d="${iso}">${d}</button>`; }
      grid += `<section class="cal-m" data-m="${y}-${pad(mo + 1)}"><h3>${cap(fmt().month.format(m))}</h3><div class="cal-g">${cells}</div></section>`;
    }
    ov.innerHTML = `<div class="cal-sh">
      <div class="cal-top"><b class="cal-t">Choisis tes dates</b><button type="button" class="cal-x" aria-label="Fermer">×</button></div>
      <div class="cal-pills"><button type="button" class="cal-p" data-p="du"><small>Date de départ</small><span class="cal-v" id="cal-vdu"></span></button>${single && step === 'du' ? '' : `<button type="button" class="cal-p" data-p="au"><small>${single ? 'Date de fin' : 'Date de retour'}</small><span class="cal-v" id="cal-vau"></span></button>`}</div>
      <p class="cal-hint" id="cal-hint"></p>
      <div class="cal-w">${fmt().days.map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal-sc">${grid}</div>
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
    let closed = false;
    const close = res => { if (closed) return; closed = true; ov.classList.remove('on'); setTimeout(() => ov.remove(), 220); done(res); };
    ov.addEventListener('click', e => {
      if (e.target === ov || e.target.closest('.cal-x')) return close(null);
      if (e.target.closest('.cal-none')) return close({ du: a, au: '' });
      const p = e.target.closest('.cal-p'); if (p) { if (p.dataset.p === 'au' && !a) return; step = p.dataset.p; return paint(); }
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
    paint();
    requestAnimationFrame(() => {
      ov.classList.add('on');
      const target = parse(step === 'au' ? (b || a) : a) || today;
      const sec = $(`.cal-m[data-m="${target.getFullYear()}-${pad(target.getMonth() + 1)}"]`);
      if (sec) $('.cal-sc').scrollTop = sec.offsetTop - $('.cal-sc').offsetTop;
    });
  });

  // Branche le calendrier sur deux champs date (départ et retour) : les champs restent des champs date
  // (mêmes valeurs AAAA-MM-JJ), seul le sélecteur du téléphone est remplacé.
  window.eskDates = (duI, auI, isSingle) => {
    [duI, auI].forEach((el, i) => {
      el.readOnly = true; el.classList.add('cal-field');
      const open = e => { e.preventDefault(); if (el.dataset.calOpen) return; el.dataset.calOpen = '1'; el.blur();
        window.eskCalendrier({ du: duI.value, au: auI.value, single: isSingle(), focus: i ? 'au' : 'du' }).then(r => {
          delete el.dataset.calOpen; if (!r) return;
          [[duI, r.du], [auI, r.au]].forEach(([f, v]) => { if (f.value !== v) { f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); } });
        }); };
      el.addEventListener('click', open); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    });
  };
})();
