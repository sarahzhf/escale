/* Eskalys : « Combien ça coûte vraiment ».
   Sur un voyage à venir ou en cours : ce que le même pays a coûté à tes amis (total, nombre de personnes, durée).
   Jamais le détail des dépenses, et seulement pour les amis qui ont choisi de partager leurs totaux. */
'use strict';
const COSTS = new Map();
async function costsFor(cc) { if (COSTS.has(cc)) return COSTS.get(cc); let r = []; try { r = (await rpc('friends_trip_costs', { p_country: cc })) || []; } catch (_) { } COSTS.set(cc, r); return r; }

function coutHTML(t) {
  const f = info(t); if (!f.futur && !f.enCours) return '';
  const id = 'cout-' + t.id;
  setTimeout(async () => { const L = await costsFor(t.pays), el = document.getElementById(id); if (!el) return;
    if (!L.length) { el.remove(); return; }
    const perDay = L.map(x => x.total / Math.max(1, x.people) / Math.max(1, x.days)), avg = Math.round(perDay.reduce((a, b) => a + b, 0) / perDay.length);
    el.innerHTML = `<div class="sec"><h2>What it really costs</h2><button class="more" data-act="coutSet">My totals</button></div>
      <p class="small cout-k">Your friends who have been ${typeof enPays === 'function' ? enPays(t.pays) : 'to this country'} : about <b class="num">${fmt(avg)}</b> per person per day.</p>
      <div class="cout">${L.slice(0, 6).map(x => `<div class="cout-r"><b>${esc(x.name)}</b><span>${esc(x.city || C(t).n)} · ${new Date(x.start).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</span><span class="num">${x.people} people · ${x.days} j</span><b class="num">${fmt(x.total)}</b></div>`).join('')}</div>`;
    el.hidden = false; }, 0);
  return `<section class="cout-box" id="${id}" hidden></section>`;
}
{ const mh0 = missionHTML; missionHTML = t => mh0(t) + (t ? coutHTML(t) : ''); }

ACT.coutSet = () => { const on = !!(SETTINGS && SETTINGS.share_costs);
  openPanel(`<h2>Share my totals</h2><p class="small">Your friends planning a trip to a country you’ve been to will see your trip’s total, the number of people and the length. Never the details of your expenses.</p>
    <div class="seg wide" id="ct-on"><button type="button" data-v="1" class="${on ? 'on' : ''}">Share</button><button type="button" data-v="0" class="${on ? '' : 'on'}">Don’t share</button></div>${CLOSE()}`, p => {
    p.querySelectorAll('#ct-on button').forEach(b => b.onclick = async () => { const v = b.dataset.v === '1'; p.querySelectorAll('#ct-on button').forEach(x => x.classList.toggle('on', x === b));
      const { error } = await sb.from('account_settings').update({ share_costs: v }).eq('user_id', ME.id); if (error) { toast('Setting not saved'); return; } if (SETTINGS) SETTINGS.share_costs = v; toast(v ? 'Your totals are shared with your friends' : 'Your totals are no longer shared'); });
  }, { nofocus: true }); };
