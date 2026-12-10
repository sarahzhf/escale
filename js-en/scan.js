/* Eskalys : lecture de documents sur le téléphone (gratuit, rien n'est envoyé).
   - Ticket de caisse : photo > lecture du texte (Tesseract, module de 5 Mo chargé au premier scan puis gardé)
     > montant, date, commerçant > le ticket sort d'une fente > on remplit la dépense.
   - Billet de voyage : PDF (texte lu par pdf.js) ou photo > aéroports, vol, heures, siège... > carte d'embarquement.
   La lecture par l'IA, plus fiable, sera réservée au plan PRO. */
'use strict';
const loadScript = src => new Promise((ok, ko) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('script')); document.head.appendChild(s); });
let OCRW = null;
async function ocrWorker(onp) {
  if (OCRW) return OCRW; await loadScript('vendor/ocr/tesseract.min.js');
  OCRW = await Tesseract.createWorker('fra', 1, { workerPath: 'vendor/ocr/worker.min.js', corePath: 'vendor/ocr/', langPath: 'vendor/ocr/lang', workerBlobURL: false, gzip: true,
    logger: m => { if (onp && m.status && typeof m.progress === 'number') onp(m.status, m.progress); } });
  return OCRW;
}
/** Image > canvas en niveaux de gris, contraste renforcé, 1600 px max : lecture plus fiable. */
function prepImage(file) { return new Promise((ok, ko) => { const url = URL.createObjectURL(file), im = new Image(); im.onload = () => {
  const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) { let g = .299 * p[i] + .587 * p[i + 1] + .114 * p[i + 2]; g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 140)); p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(d, 0, 0); URL.revokeObjectURL(url); ok(c); }; im.onerror = () => ko(new Error('image')); im.src = url; }); }
async function ocrText(file, onp) { const w = await ocrWorker(onp), c = await prepImage(file); const { data } = await w.recognize(c); return data.text || ''; }
async function pdfText(file) { await loadScript('vendor/pdf/pdf.min.js'); const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf/pdf.worker.min.js';
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise; let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 4); i++) { const pg = await doc.getPage(i), tc = await pg.getTextContent(); let lastY = null;
    tc.items.forEach(it => { const y = Math.round(it.transform[5]); out += (lastY !== null && Math.abs(y - lastY) > 3 ? '\n' : ' ') + it.str; lastY = y; }); out += '\n'; }
  return out; }

/* ---------- vrai code-barres du billet (zxing-wasm, sur le téléphone, rien n'est envoyé) ----------
   On lit le code (PDF417 des cartes d'embarquement, Aztec des billets de train, QR) dans le PDF ou la photo,
   on garde seulement son texte dans le billet (privé, comme le reste du voyage), et on le redessine pour l'embarquement. */
let ZX = null;
async function zx() { if (ZX) return ZX; await loadScript('vendor/zxing/zxing.js');
  ZXingWASM.prepareZXingModule({ overrides: { locateFile: (f, pre) => f.endsWith('.wasm') ? 'vendor/zxing/zxing_full.wasm' : pre + f }, fireImmediately: true });
  return (ZX = ZXingWASM); }
const BC_FORMATS = ['PDF417', 'Aztec', 'QRCode', 'DataMatrix'];
async function pdfCanvases(file) { await loadScript('vendor/pdf/pdf.min.js'); const lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = 'vendor/pdf/pdf.worker.min.js';
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise, out = [];
  for (let i = 1; i <= Math.min(doc.numPages, 3); i++) { const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 3 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; out.push(c); } return out; }
async function readCode(file) { try { const Z = await zx(), opts = { formats: BC_FORMATS, tryHarder: true, tryRotate: true, tryInvert: true, maxNumberOfSymbols: 1 };
    const pdf = /pdf/.test(file.type) || /\.pdf$/i.test(file.name), cvs = pdf ? await pdfCanvases(file) : [await fileCanvas(file)];
    const hit = async src => { const r = (await Z.readBarcodes(src, opts)).find(x => x.isValid && x.text); return r ? { f: r.format, t: String(r.text).slice(0, 2000) } : null; };
    for (const c of cvs) { const r = await hit(c.getContext('2d').getImageData(0, 0, c.width, c.height)); if (r) return r; }
    // v2.18 : billet pris en photo de travers (le PDF417 des cartes d'embarquement ne supporte pas l'inclinaison) :
    // on redresse l'image par pas de 8° jusqu'à 40°, en niveaux de gris bien contrastés
    for (const c of cvs) for (const deg of [-8, 8, -16, 16, -24, 24, -32, 32, -40, 40]) { const r = await hit(turned(c, deg)); if (r) return r; }
  } catch (_) { } return null; }
async function fileCanvas(file) { const u = URL.createObjectURL(file); try { const img = new Image(); img.src = u; await img.decode();
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(u); } }
function turned(src, deg) { const a = deg * Math.PI / 180, W = src.width, H = src.height, w = Math.ceil(Math.abs(W * Math.cos(a)) + Math.abs(H * Math.sin(a))), h = Math.ceil(Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a)));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.filter = 'grayscale(1) contrast(1.6)'; g.translate(w / 2, h / 2); g.rotate(a); g.drawImage(src, -W / 2, -H / 2); return g.getImageData(0, 0, w, h); }
/** Carte d'embarquement (norme IATA BCBP) : remplit les cases vides du billet avec ce que dit le code. */
function bcbpFill(k, txt) { if (!/^M[1-4]/.test(txt) || txt.length < 58) return k; const g = (a, b) => txt.slice(a, b).trim();
  const nm = g(2, 22).split('/'), set = (f, v) => { if (v && !k[f]) k[f] = v; };
  set('pax', nm.length > 1 ? (nm[1].replace(/\s+(MR|MRS|MS|MISS|MSTR)$/, '') + ' ' + nm[0]).trim() : nm[0]); set('ref', g(23, 30)); set('from', g(30, 33)); set('to', g(33, 36));
  set('num', (g(36, 39) + ' ' + String(+g(39, 44) || '')).trim()); set('seat', g(48, 52).replace(/^0+/, '')); return k; }
const bcCacheKey = k => 'escale:bc:' + k.id + ':' + (k.bc && k.bc.t.length);
async function bcHydrate(root) { const els = (root || document).querySelectorAll('.bp-code[data-bc]:not(.done)'); if (!els.length) return;
  for (const el of els) { el.classList.add('done'); const k = { id: el.dataset.id, bc: { f: el.dataset.f, t: el.dataset.bc } }; let svg = null;
    try { svg = localStorage.getItem(bcCacheKey(k)); } catch (_) { }
    if (!svg) try { const Z = await zx(), w = await Z.writeBarcode(k.bc.t, { format: k.bc.f, scale: k.bc.f === 'PDF417' ? 2 : 4, addQuietZones: true }); svg = w.svg || null;
      if (svg) try { localStorage.setItem(bcCacheKey(k), svg); } catch (_) { } } catch (_) { }
    const box = el.querySelector('.bp-real'); if (!box) continue; box.innerHTML = svg || '<em>Code unavailable offline, open your original ticket</em>';
    // le dessin du code s'adapte à la largeur (sans viewBox, il garderait sa petite taille d'origine)
    const g = box.querySelector('svg'); if (g && !g.getAttribute('viewBox')) { const w = parseFloat(g.getAttribute('width')), h = parseFloat(g.getAttribute('height'));
      if (w && h) { g.setAttribute('viewBox', `0 0 ${w} ${h}`); g.removeAttribute('width'); g.removeAttribute('height'); g.setAttribute('shape-rendering', 'crispEdges'); g.style.aspectRatio = `${w} / ${h}`; } } } }

/* ---------- analyse d'un ticket de caisse ---------- */
const MONTHS = { janv: 1, jan: 1, fevr: 2, fev: 2, feb: 2, mars: 3, mar: 3, avr: 4, apr: 4, mai: 5, may: 5, juin: 6, jun: 6, juil: 7, jul: 7, aout: 8, aug: 8, sept: 9, sep: 9, oct: 10, nov: 11, dec: 12 };
function findDate(txt) {
  let m = txt.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})\b/); if (m) { let [, d, mo, y] = m.map(Number); if (y < 100) y += 2000; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; if (d <= 31 && mo <= 12) return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  m = txt.match(/\b(20\d{2})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = norm(txt).match(/\b(\d{1,2}) (janv|jan|fevr|fev|feb|mars|mar|avr|apr|mai|may|juin|jun|juil|jul|aout|aug|sept|sep|oct|nov|dec)[a-z]* (20\d{2})?/); if (m) return `${m[3] || D(TODAY).getFullYear()}-${String(MONTHS[m[2]]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
const AMT = /(\d{1,3}(?:[ . ]\d{3})*|\d+)[,.](\d{2})(?!\d)/g;
const toNum = (a, b) => +(a.replace(/[ . ]/g, '') + '.' + b);
function parseReceipt(txt) {
  const lines = txt.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let total = null, best = 0; const items = [];
  lines.forEach((l, i) => { const n = norm(l), am = [...l.matchAll(AMT)].map(x => toNum(x[1], x[2]));
    if (!am.length) return; const v = am[am.length - 1];
    if (/\b(total|montant|a payer|net a payer|ttc|summe|totale|importe|amount|due|cb|carte|card)\b/.test(n) && !/\b(tva|vat|hors taxe|ht|rendu|change|monnaie|sous total|subtotal)\b/.test(n)) { const sc = (/total|a payer|ttc|amount due/.test(n) ? 3 : 1) + i / lines.length; if (sc >= best) { best = sc; total = v; } }
    else if (items.length < 8 && /[a-z]{3}/.test(n) && v < 10000 && !/\b(tva|vat|rendu|change|especes|cash|tel|siret|ticket|caisse)\b/.test(n)) items.push({ l: l.replace(AMT, '').replace(/[€$£]|eur\b/gi, '').replace(/\s+\d+\s*x?\s*$/, '').trim().slice(0, 28), v }); });
  if (total == null) { const all = lines.flatMap(l => [...l.matchAll(AMT)].map(x => toNum(x[1], x[2]))).filter(v => v < 100000); total = all.length ? Math.max(...all) : null; }
  const merchant = (lines.find(l => /[A-Za-zÀ-ÿ]{3}/.test(l) && !/^(ticket|facture|bienvenue|welcome|merci|date|tel|siret)/i.test(l)) || '').replace(/[^A-Za-zÀ-ÿ0-9&'’ .\-]/g, '').trim().slice(0, 40);
  const cur = /€|\beur\b/i.test(txt) ? 'EUR' : /\$|usd/i.test(txt) ? 'USD' : /£|gbp/i.test(txt) ? 'GBP' : /¥|jpy|円/i.test(txt) ? 'JPY' : /\bdh\b|mad/i.test(txt) ? 'MAD' : /chf/i.test(txt) ? 'CHF' : /฿|thb/i.test(txt) ? 'THB' : null;
  return { total, date: findDate(txt), merchant, items: items.filter(x => x.l && Math.abs(x.v - total) > .001).slice(0, 6), cur };
}
/** Le ticket sort d'une fente, avec ce qui a été lu. */
function receiptHTML(r, t) { const money = v => v == null ? '?' : v.toFixed(2);
  return `<div class="slot"><i></i></div><div class="receipt"><p class="rc-h">${esc(r.merchant || 'Receipt')}</p><p class="rc-d">${r.date ? fd(r.date) : 'Date not read'}</p><hr>
   ${r.items.map(x => `<p class="rc-l"><span>${esc(x.l)}</span><span class="num">${money(x.v)}</span></p>`).join('') || '<p class="rc-l muted"><span>Details not read</span><span></span></p>'}<hr>
   <p class="rc-t"><span>TOTAL</span><span class="num">${money(r.total)} ${r.cur && r.cur !== 'EUR' ? esc(r.cur) : '€'}</span></p><p class="rc-thx">Read on your phone</p><div class="rc-bar"></div></div>`; }
async function scanReceipt(tid, file) {
  const t = trip(tid); let pct = 0;
  openPanel(`<h2>Reading the receipt</h2><div id="sc-box"><p class="small" id="sc-st">Preparing…</p><div class="sc-prog"><i id="sc-bar"></i></div><p class="small sc-note">The first time, Eskalys downloads the reading module (about 5 MB). After that, everything happens on your phone, even offline.</p></div>${CLOSE('Cancel')}`, null, { nofocus: true });
  const st = (s, p) => { const b = $('sc-bar'), e = $('sc-st'); if (!b) return; pct = s === 'recognizing text' ? 50 + p * 50 : Math.max(pct, p * 45); b.style.width = pct + '%'; e.textContent = s === 'recognizing text' ? 'Reading the text…' : 'Loading the reading module…'; };
  try { const txt = await ocrText(file, st), r = parseReceipt(txt); const box = $('sc-box'); if (!box) return;
    let day = null; if (r.date && t) { const j = Math.round((D(r.date) - D(t.du)) / 864e5) + 1; if (j >= 1 && j <= info(t).jours) day = j; }
    box.innerHTML = `${receiptHTML(r, t)}<p class="small sc-hint">${r.total ? 'Check the amount before saving: the reading can make mistakes.' : 'The total couldn’t be read: you can type it in.'}</p><button class="btn full" id="sc-ok">Use this info<i>${SV.arrow}</i></button>`;
    $('sc-ok').onclick = () => { closePanel(); setTimeout(() => expSheet(tid, null, true, { amt: r.total, cur: r.cur, day, mer: r.merchant }), 360); };
  } catch (e) { const box = $('sc-box'); if (box) box.innerHTML = `<p class="small">The reading didn’t work${navigator.onLine ? '' : ' (the reading module has to be downloaded once with a connection)'}. You can enter the expense manually.</p><button class="btn full" data-act="addExp" data-trip="${tid}">Enter it manually</button>`; }
}
ACT.scanTicket = d => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment');
  i.onchange = () => { const f = i.files && i.files[0]; if (f) { closePanel(); setTimeout(() => scanReceipt(d.trip, f), 360); } }; i.click(); };

/* ---------- billets de voyage ---------- */
const AIRPORTS = { CDG: 'Paris', ORY: 'Paris', BVA: 'Beauvais', LYS: 'Lyon', MRS: 'Marseille', NCE: 'Nice', TLS: 'Toulouse', BOD: 'Bordeaux', NTE: 'Nantes', LIL: 'Lille', MPL: 'Montpellier', SXB: 'Strasbourg', BIQ: 'Biarritz', AJA: 'Ajaccio', BIA: 'Bastia', FCO: 'Rome', CIA: 'Rome', MXP: 'Milan', LIN: 'Milan', BGY: 'Bergamo', VCE: 'Venice', FLR: 'Florence', PSA: 'Pisa', NAP: 'Naples', BRI: 'Bari', BDS: 'Brindisi', PMO: 'Palermo', CTA: 'Catania', CAG: 'Cagliari', BLQ: 'Bologna', TRN: 'Turin', MAD: 'Madrid', BCN: 'Barcelona', SVQ: 'Seville', AGP: 'Málaga', VLC: 'Valencia', PMI: 'Palma', IBZ: 'Ibiza', TFS: 'Tenerife', LPA: 'Gran Canaria', ALC: 'Alicante', BIO: 'Bilbao', LIS: 'Lisbon', OPO: 'Porto', FAO: 'Faro', FNC: 'Funchal', PDL: 'Ponta Delgada', ATH: 'Athens', JTR: 'Santorini', JMK: 'Mykonos', HER: 'Heraklion', CHQ: 'Chania', RHO: 'Rhodes', CFU: 'Corfu', SKG: 'Thessaloniki', RAK: 'Marrakech', CMN: 'Casablanca', FEZ: 'Fez', AGA: 'Agadir', TNG: 'Tangier', ESU: 'Essaouira', RBA: 'Rabat', TUN: 'Tunis', DJE: 'Djerba', MIR: 'Monastir', NBE: 'Enfidha', ALG: 'Algiers', ORN: 'Oran', CZL: 'Constantine', DSS: 'Dakar', CAI: 'Cairo', HRG: 'Hurghada', SSH: 'Sharm el-Sheikh', LXR: 'Luxor', IST: 'Istanbul', SAW: 'Istanbul', AYT: 'Antalya', ASR: 'Kayseri', LHR: 'London', LGW: 'London', STN: 'London', LTN: 'London', EDI: 'Edinburgh', MAN: 'Manchester', DUB: 'Dublin', AMS: 'Amsterdam', BRU: 'Brussels', CRL: 'Charleroi', GVA: 'Geneva', ZRH: 'Zurich', BSL: 'Basel', BER: 'Berlin', MUC: 'Munich', FRA: 'Frankfurt', HAM: 'Hamburg', VIE: 'Vienna', PRG: 'Prague', BUD: 'Budapest', WAW: 'Warsaw', KRK: 'Kraków', CPH: 'Copenhagen', ARN: 'Stockholm', OSL: 'Oslo', HEL: 'Helsinki', KEF: 'Reykjavik', DBV: 'Dubrovnik', SPU: 'Split', ZAG: 'Zagreb', MLA: 'Malta', LCA: 'Larnaca', TIV: 'Tivat', TIA: 'Tirana', JFK: 'New York', EWR: 'New York', LGA: 'New York', LAX: 'Los Angeles', SFO: 'San Francisco', MIA: 'Miami', LAS: 'Las Vegas', ORD: 'Chicago', BOS: 'Boston', IAD: 'Washington', SEA: 'Seattle', MCO: 'Orlando', HNL: 'Honolulu', MSY: 'New Orleans', YUL: 'Montreal', YYZ: 'Toronto', YVR: 'Vancouver', YQB: 'Quebec City', MEX: 'Mexico City', CUN: 'Cancún', HAV: 'Havana', PUJ: 'Punta Cana', GRU: 'São Paulo', GIG: 'Rio de Janeiro', EZE: 'Buenos Aires', SCL: 'Santiago', LIM: 'Lima', BOG: 'Bogotá', SJO: 'San José', PTP: 'Pointe-à-Pitre', FDF: 'Fort-de-France', RUN: 'Réunion', MRU: 'Mauritius', PPT: 'Papeete', DXB: 'Dubai', AUH: 'Abu Dhabi', DOH: 'Doha', AMM: 'Amman', NRT: 'Tokyo', HND: 'Tokyo', KIX: 'Osaka', ICN: 'Seoul', PEK: 'Beijing', PVG: 'Shanghai', HKG: 'Hong Kong', BKK: 'Bangkok', HKT: 'Phuket', CNX: 'Chiang Mai', USM: 'Koh Samui', SGN: 'Ho Chi Minh City', HAN: 'Hanoi', DAD: 'Da Nang', DPS: 'Bali', CGK: 'Jakarta', SIN: 'Singapore', KUL: 'Kuala Lumpur', MNL: 'Manila', DEL: 'Delhi', BOM: 'Mumbai', CMB: 'Colombo', MLE: 'Malé', KTM: 'Kathmandu', SYD: 'Sydney', MEL: 'Melbourne', AKL: 'Auckland', JNB: 'Johannesburg', CPT: 'Cape Town', NBO: 'Nairobi', ZNZ: 'Zanzibar', JRO: 'Kilimanjaro', TNR: 'Antananarivo', NOS: 'Nosy Be', ADD: 'Addis Ababa', ABJ: 'Abidjan' };
const NOT_IATA = new Set('EUR USD GBP CHF TTC PNR VOL THE AND FOR AIR BAG SEQ GMT UTC NOM DES LES PAR SUR AVEC POUR ETA ETD REF TVA FLY BUS CLS ECO MRS MME MLE MME MR'.split(' '));
function parseTicket(txt, kind) {
  const T = txt.replace(/ /g, ' '), up = T.toUpperCase(), r = { kind: kind || 'avion' };
  const pair = up.match(/\b([A-Z]{3})\s*(?:-|–|—|→|>|\/|TO|À|A)\s*([A-Z]{3})\b/) || up.match(/\(([A-Z]{3})\)[\s\S]{1,80}?\(([A-Z]{3})\)/);
  let codes = pair ? [pair[1], pair[2]] : [...new Set((up.match(/\b[A-Z]{3}\b/g) || []).filter(c => AIRPORTS[c]))].slice(0, 2);
  codes = codes.filter(c => !NOT_IATA.has(c)); if (codes[0]) { r.from = codes[0]; r.fromN = AIRPORTS[codes[0]] || ''; } if (codes[1]) { r.to = codes[1]; r.toN = AIRPORTS[codes[1]] || ''; }
  const fl = up.match(/(?:VOL|FLIGHT|FLT|N° DE VOL|FLIGHT NO\.?)\s*:?\s*([A-Z0-9]{2})\s?(\d{1,4})\b/) || up.match(/\b(AF|KL|U2|FR|VY|TO|IB|AZ|LH|BA|EK|QR|TK|AT|TU|AH|SN|LX|OS|TP|A3|W6|HV|DL|UA|AA|AC|TS|SS|BF|JL|NH|SQ|CX|EY|SV|MS|RJ|ET|KQ|UX|V7|EW|EN|ZB|LS|DY|SK|AY|FI|PC|JU|OU|WK)\s?(\d{2,4})\b/);
  if (fl) r.num = `${fl[1]} ${fl[2]}`;
  const times = [...T.matchAll(/\b([01]?\d|2[0-3])[:hH]([0-5]\d)\b/g)].map(m => `${m[1].padStart(2, '0')}:${m[2]}`); if (times[0]) r.dep = times[0]; if (times[1]) r.arr = times[1];
  r.date = findDate(T);
  const g = (re) => { const m = up.match(re); return m ? m[1].trim() : ''; };
  r.seat = g(/(?:SIÈGE|SIEGE|SEAT|PLACE)\s*(?:N°)?\s*:?\s*(\d{1,3}\s?[A-K]?)\b/); r.gate = g(/(?:PORTE|GATE)\s*:?\s*([A-Z]?\d{1,3}[A-Z]?)\b/); r.term = g(/(?:TERMINAL|TERM\.?)\s*:?\s*(\d[A-Z]?|[A-Z]\d?)\b/);
  r.ref = g(/(?:RÉFÉRENCE|REFERENCE|RÉSERVATION|RESERVATION|BOOKING|PNR|CONFIRMATION|DOSSIER)[^A-Z0-9]{0,24}([A-Z0-9]{6})\b/);
  r.cls = /BUSINESS|AFFAIRES/.test(up) ? 'Business' : /PREMIUM/.test(up) ? 'Premium' : /PREMI[EÈ]RE|FIRST/.test(up) ? 'First' : 'Economy';
  const pax = T.match(/(?:Passager|Passenger|Nom du passager|Name|Voyageur)\s*:?\s*([A-ZÀ-Ý][A-Za-zÀ-ÿ'\- ]{2,30}(?:\/[A-Za-zÀ-ÿ'\- ]{2,20})?)/); if (pax) r.pax = pax[1].replace(/\s+(MR|MRS|MME|MLLE|MISS|MS)$/i, '').trim();
  if (r.kind === 'train') { r.from = r.fromN = r.to = r.toN = ''; const st = T.match(/(?:De|Départ|From)\s*:?\s*([A-ZÀ-Ý][\wÀ-ÿ'\- ]{2,30})\s*(?:→|>|-|à|vers|To)\s*([A-ZÀ-Ý][\wÀ-ÿ'\- ]{2,30})/); if (st) { r.fromN = st[1].trim(); r.toN = st[2].trim(); } const tn = up.match(/(?:TRAIN|TGV|INOUI|OUIGO|TER|ICE|AVE|FRECCIAROSSA)\s*(?:N°)?\s*(\d{3,5})/); r.num = tn ? tn[0].replace(/\s+/g, ' ') : ''; r.seat = g(/(?:PLACE|SEAT)\s*:?\s*(\d{1,3})/); r.coach = g(/(?:VOITURE|COACH|CAR)\s*:?\s*(\d{1,2})/); }
  return r;
}
const KIND_N = { avion: 'Plane', train: 'Train', bus: 'Bus', bateau: 'Boat' };
const KIND_IC = { avion: '✈', train: '🚆', bus: '🚌', bateau: '⛴' };
function barcodeSVG(seed) { let h = 0; for (const ch of String(seed || 'ESCALE')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; let x = 0, out = '';
  while (x < 300) { h = (h * 1103515245 + 12345) >>> 0; const w = 1 + (h >>> 28) % 4; if ((h >>> 20) & 1) out += `<rect x="${x}" width="${w}" height="44"/>`; x += w + 1; } return `<svg viewBox="0 0 300 44" preserveAspectRatio="none" aria-hidden="true">${out}</svg>`; }
function ticketHTML(k, t, edit) { const big = (c, n) => `<b>${esc(c || (n ? n.slice(0, 3).toUpperCase() : '—'))}</b><span>${esc(n || '')}</span>`;
  return `<article class="bpass ${k.kind}" ${edit ? '' : `data-act="ticketOpen" data-trip="${t.id}" data-id="${k.id}" role="button" tabindex="0"`}>
   <div class="bp-top"><span>${KIND_IC[k.kind] || '✈'} ${esc(k.company || KIND_N[k.kind] || '')}</span><span>${k.date ? fd(k.date) : ''}</span></div>
   <div class="bp-route"><div class="bp-a">${big(k.from, k.fromN)}<em>${esc(k.dep || '')}</em></div><div class="bp-line"><i></i><span>${KIND_IC[k.kind] || '✈'}</span><i></i></div><div class="bp-b">${big(k.to, k.toN)}<em>${esc(k.arr || '')}</em></div></div>
   <div class="bp-band">${(k.kind === 'train' ? [['Train', k.num], ['Car', k.coach], ['Seat', k.seat], ['Ref.', k.ref]] : [['Flight', k.num], ['Terminal', k.term], ['Gate', k.gate], ['Seat', k.seat]]).map(([l, v]) => `<div><span>${l}</span><b>${esc(v || '–')}</b></div>`).join('')}</div>
   <div class="bp-pax"><div><span>Passenger</span><b>${esc(k.pax || '–')}</b></div><div><span>${k.kind === 'train' ? 'Class' : 'Class'}</span><b>${esc(k.cls || '–')}</b></div>${k.kind !== 'train' ? `<div><span>Ref.</span><b>${esc(k.ref || '–')}</b></div>` : ''}</div>
   <div class="bp-cut"></div>${k.bc && k.bc.t ? `<div class="bp-code real" data-bc="${esc(k.bc.t)}" data-f="${esc(k.bc.f)}" data-id="${esc(k.id)}"><div class="bp-real"></div><p>Your ticket code. Remember to turn up the brightness. Keep your original ticket too.</p></div>` : `<div class="bp-code">${barcodeSVG(k.ref || k.num || k.id)}<p>Decorative: add the PDF or a photo of your ticket to get the real code</p></div>`}</article>`; }
const ticketsOf = t => (t.tickets = Array.isArray(t.tickets) ? t.tickets : []);
function ticketsHTML(t) { setTimeout(() => bcHydrate(), 60); const L = ticketsOf(t); if (!L.length && !info(t).futur && !info(t).enCours) return '';
  return `<div class="sec"><h2>Tickets</h2><button class="more" data-act="ticketAdd" data-trip="${t.id}">Add</button></div>
   ${L.length ? `<div class="bpasses">${L.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.dep || '').localeCompare(String(b.dep || ''))).map(k => ticketHTML(k, t)).join('')}</div>` : `<button class="prep-cta" data-act="ticketAdd" data-trip="${t.id}"><i>✈</i><span><b>Add your ticket</b><em>A PDF or a photo: Eskalys turns it into a ticket</em></span>${SV.right}</button>`}`; }
ACT.ticketAdd = d => { const t = trip(d.trip); if (!t) return;
  openPanel(`<h2>Add a ticket</h2><p class="small">Import your booking PDF or a photo of your boarding pass. Reading happens on your phone; the file isn’t sent, only the ticket details are kept.</p>
   <div class="seg wide" id="tk-k">${Object.entries(KIND_N).map(([k, n], i) => `<button type="button" data-k="${k}" class="${i ? '' : 'on'}">${KIND_IC[k]} ${n}</button>`).join('')}</div>
   <button class="btn full" id="tk-file" style="margin-top:14px">Choose a PDF or a photo<i>${SV.arrow}</i></button>
   <button class="btn2 wide" id="tk-hand" style="margin-top:8px">Fill it in manually</button>
   ${typeof PRO !== 'undefined' && PRO.lock ? `<button class="btn2 wide pro-soon" disabled style="margin-top:8px">${SV.spark || '✦'} AI reading, more reliable · coming soon with PRO</button>` : ''}${CLOSE()}`, p => {
    let kind = 'avion'; p.querySelectorAll('#tk-k button').forEach(b => b.onclick = () => { kind = b.dataset.k; p.querySelectorAll('#tk-k button').forEach(x => x.classList.toggle('on', x === b)); });
    p.querySelector('#tk-hand').onclick = () => { closePanel(); setTimeout(() => ticketEdit(t.id, { id: uid(), kind, date: t.du }), 360); };
    p.querySelector('#tk-file').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/*';
      i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return; if (f.size > 15e6) { toast('File too large (15 MB max)'); return; }
        const btn = p.querySelector('#tk-file'); btn.disabled = true; btn.firstChild.textContent = 'Reading the ticket…';
        try { const txt = /pdf/.test(f.type) || /\.pdf$/i.test(f.name) ? await pdfText(f) : await ocrText(f, (s, pr) => { btn.firstChild.textContent = s === 'recognizing text' ? `Reading… ${Math.round(pr * 100)}%` : 'Loading the reading module…'; });
          btn.firstChild.textContent = 'Looking for the ticket code…'; const bc = await readCode(f); let k = { id: uid(), ...parseTicket(txt, kind) }; if (bc) { k.bc = bc; k = bcbpFill(k, bc.t); } closePanel(); setTimeout(() => ticketEdit(t.id, k, true), 360);
        } catch (e) { btn.disabled = false; btn.firstChild.textContent = 'Choose a PDF or a photo'; toast('Can’t read it, fill in the ticket manually'); } };
      i.click(); };
  }, { nofocus: true }); };
function ticketEdit(tid, k, fromScan) { const t = trip(tid), L = ticketsOf(t), ex = L.find(x => x.id === k.id);
  const F = k.kind === 'train' ? [['fromN', 'Departure station'], ['toN', 'Arrival station'], ['date', 'Date', 'date'], ['dep', 'Departure', 'time'], ['arr', 'Arrival', 'time'], ['num', 'Train'], ['coach', 'Car'], ['seat', 'Seat'], ['cls', 'Class'], ['pax', 'Passenger'], ['ref', 'Reference'], ['company', 'Company']]
    : [['from', 'Departure code (e.g. CDG)'], ['fromN', 'Departure city'], ['to', 'Arrival code'], ['toN', 'Arrival city'], ['date', 'Date', 'date'], ['dep', 'Departure', 'time'], ['arr', 'Arrival', 'time'], ['num', k.kind === 'avion' ? 'Flight' : 'Number'], ['term', 'Terminal'], ['gate', 'Gate'], ['seat', 'Seat'], ['cls', 'Class'], ['pax', 'Passenger'], ['ref', 'Reference'], ['company', 'Company']];
  openPanel(`<h2>${fromScan ? 'Check your ticket' : ex ? 'Edit the ticket' : 'New ticket'}</h2>${fromScan ? '<p class="small">Here’s what was read. Fix anything missing or wrong.</p>' : ''}
   <div id="tk-prev">${ticketHTML(k, t, true)}</div>
   <div class="tk-grid">${F.map(([f, l, ty]) => `<label class="fld"><span>${l}</span><input data-f="${f}" ${ty ? `type="${ty}"` : ''} maxlength="40" value="${esc(k[f] || '')}"></label>`).join('')}</div>
   <button class="btn2 wide" id="tk-code" style="margin-top:4px">${k.bc ? 'Replace the ticket code' : 'Add the real code (PDF or photo of the ticket)'}</button>${k.bc ? '<button class="ghostbtn" id="tk-nocode">Remove the code</button>' : ''}
   <button class="btn full" id="tk-ok">Save the ticket<i>${SV.arrow}</i></button>${ex ? '<button class="danger" id="tk-del">Delete this ticket</button>' : ''}${CLOSE()}`, p => {
    setTimeout(() => bcHydrate(p), 60);
    const prev = () => { const box = p.querySelector('#tk-prev'); if (box) { box.innerHTML = ticketHTML(k, t, true); bcHydrate(box); } };
    p.querySelector('#tk-code').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/pdf,image/*';
      i.onchange = async () => { const f = i.files && i.files[0]; if (!f) return; const b = p.querySelector('#tk-code'); b.disabled = true; b.textContent = 'Looking for the code…';
        const bc = await readCode(f); b.disabled = false;
        if (!bc) { b.textContent = 'Add the real code (PDF or photo of the ticket)'; toast('No code found. Try the original PDF or a sharp, well-framed photo'); return; }
        k.bc = bc; bcbpFill(k, bc.t); p.querySelectorAll('[data-f]').forEach(x => { if (!x.value && k[x.dataset.f]) x.value = k[x.dataset.f]; }); b.textContent = 'Code found ✓'; prev(); toast('Ticket code added'); };
      i.click(); };
    const nc = p.querySelector('#tk-nocode'); if (nc) nc.onclick = () => { delete k.bc; nc.remove(); prev(); toast('Code removed'); };
    const upd = () => { p.querySelectorAll('[data-f]').forEach(i => { let v = i.value.trim(); if (i.dataset.f === 'from' || i.dataset.f === 'to') { v = v.toUpperCase().slice(0, 4); const n = AIRPORTS[v]; const nf = p.querySelector(`[data-f="${i.dataset.f}N"]`); if (n && nf && !nf.value) nf.value = k[i.dataset.f + 'N'] = n; } k[i.dataset.f] = v; }); p.querySelector('#tk-prev').innerHTML = ticketHTML(k, t, true); bcHydrate(p.querySelector('#tk-prev')); };
    p.querySelectorAll('[data-f]').forEach(i => i.addEventListener('input', upd));
    p.querySelector('#tk-ok').onclick = () => { upd(); const clean = { id: k.id, kind: k.kind }; F.forEach(([f]) => { if (k[f]) clean[f] = String(k[f]).slice(0, 40); }); if (k.bc && k.bc.t) clean.bc = { f: String(k.bc.f).slice(0, 20), t: String(k.bc.t).slice(0, 2000) };
      if (ex) Object.keys(ex).forEach(x => delete ex[x]), Object.assign(ex, clean); else { if (L.length >= 20) { toast('20 tickets maximum'); return; } L.push(clean); }
      save(); closePanel(); setTimeout(refresh, 320); toast('Ticket saved'); };
    const del = p.querySelector('#tk-del'); if (del) del.onclick = () => { t.tickets = L.filter(x => x.id !== k.id); save(); closePanel(); setTimeout(refresh, 320); toast('Ticket deleted'); };
  }, { nofocus: true }); }
ACT.ticketOpen = d => { const t = trip(d.trip), k = t && ticketsOf(t).find(x => x.id === d.id); if (k) ticketEdit(t.id, { ...k }); };
