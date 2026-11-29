// Eskalys i18n : extraction des segments de texte français d'un fichier JS, et remplacement par l'anglais.
// Utilisé par build-en.js (génère js-en/) et par extract-list.js (liste de travail des traductions).
'use strict';
const acorn = require('acorn'), walk = require('acorn-walk');

const TEXT_ATTRS = new Set(['aria-label', 'placeholder', 'title', 'alt', 'data-tip', 'label', 'data-confirm', 'data-empty', 'data-ph', 'data-title', 'data-hint', 'data-txt', 'content', 'aria-roledescription', 'aria-valuetext', 'data-lb', 'data-label', 'data-name']);
const FRW = new Set('le la les un une des de du et ou en au aux pour par sur avec sans ton ta tes mon ma mes ce cette ces qui que dans est sont pas plus voyage voyages ami amis jour jours photo photos'.split(' '));

function isText(t) {
  t = t.trim();
  if (t.length < 2) return false;
  if (!/[A-Za-zÀ-ÿŒœ]{2}/.test(t)) return false;
  if (/^(https?:|mailto:|tel:|data:|blob:|\/|\.\/|#[\w-]+$|[\w./-]+\.(js|css|html|png|svg|webp|jpg|jpeg|json|mp4|woff2)(\?.*)?$)/.test(t)) return false;
  if (/^[a-z0-9_.\-:|]+$/.test(t) && !/[àâçéèêëîïôûùüÿœ]/.test(t)) return false; // identifiant / clé
  if (/^[A-Z0-9_]+$/.test(t)) return false;
  if (/^-?-?[\w-]+\s*:\s*[^;]+;?(\s*-?-?[\w-]+\s*:\s*[^;]+;?)*$/.test(t) && /[;]|^-?-?[\w-]+:\s*(\d|#|var|calc|rgba?|url|none|block|flex|auto|hidden|absolute|relative|center|bold|\.)/.test(t)) return false; // CSS
  if (/^[.#]?[a-z][\w-]*([ .#>~+:,][\w-="'\[\]()]+)+$/.test(t) && !/[àâçéèêëîïôûùü]/.test(t)) {
    if (!t.split(/\s+/).some(w => FRW.has(w.toLowerCase()))) return false;
  }
  if (/^[Mm][\d.\-\s,]/.test(t) && /^[MmLlHhVvCcSsQqTtAaZz\d.\-\s,]+$/.test(t)) return false; // chemin SVG
  if (/^[\d\s.,:%+\-×x/()€$£¥]+$/.test(t)) return false;
  if (/^(\w+\s*=>|function\b|return\b|const\b|let\b|var\b)/.test(t)) return false;
  return true;
}

/** Découpe une suite de morceaux (quasis d'un gabarit, ou un seul littéral) en segments traduisibles.
 *  pieces : [{start, raw}] ; renvoie [{start, end, text, where:'text'|'attr', q}] */
function scanPieces(pieces, QW) {
  const out = [];
  let st = 'TEXT', q = '', attrName = '', textAttr = false, skipUntil = null;
  // heuristique : un littéral isolé qui commence par la fin d'une balise (`">Texte`)
  if (pieces.length === 1) { const m = /^[^<>]*>/.exec(pieces[0].raw); if (m && /["'=]/.test(m[0])) st = 'TAGSTART'; }
  for (const p of pieces) {
    const s = p.raw; let i = 0, runStart = -1, runWhere = '';
    const flush = (end) => { if (runStart >= 0) { const seg = s.slice(runStart, end); const lead = seg.length - seg.trimStart().length, tr = seg.length - seg.trimEnd().length; const txt = seg.trim(); if (txt && isText(txt)) out.push({ start: p.start + runStart + lead, end: p.start + end - tr, text: txt, where: runWhere, q }); else if (txt && QW && runWhere === 'text' && /^[a-zàâçéèêëîïôûùüœ']{2,}$/.test(txt)) out.push({ start: p.start + runStart + lead, end: p.start + end - tr, text: txt, where: runWhere, q, qword: true }); } runStart = -1; };
    if (st === 'TAGSTART') { const k = s.indexOf('>'); i = k + 1; st = 'TEXT'; }
    while (i < s.length) {
      const c = s[i];
      if (skipUntil) { const k = s.toLowerCase().indexOf(skipUntil, i); if (k < 0) { i = s.length; break; } i = k; skipUntil = null; continue; }
      if (st === 'TEXT') {
        if (c === '<' && /[a-zA-Z\/!]/.test(s[i + 1] || '')) { flush(i); st = 'TAG'; const tn = /^<([a-zA-Z]+)/.exec(s.slice(i)); if (tn && /^(style|script)$/i.test(tn[1])) skipUntil = '</' + tn[1].toLowerCase(); i++; continue; }
        if (runStart < 0) { runStart = i; runWhere = 'text'; }
        i++; continue;
      }
      if (st === 'TAG') {
        if (c === '>') { st = 'TEXT'; i++; continue; }
        const m = /^([\w:-]+)\s*=\s*(["'])/.exec(s.slice(i));
        if (m && (i === 0 || /\s/.test(s[i - 1]))) { attrName = m[1].toLowerCase(); q = m[2]; textAttr = TEXT_ATTRS.has(attrName); st = 'ATTR'; i += m[0].length; if (textAttr) { runStart = i; runWhere = 'attr'; } continue; }
        i++; continue;
      }
      if (st === 'ATTR') {
        if (c === q) { if (textAttr) flush(i); st = 'TAG'; i++; continue; }
        if (textAttr && runStart < 0) { runStart = i; runWhere = 'attr'; }
        i++; continue;
      }
    }
    if (st === 'TEXT' || (st === 'ATTR' && textAttr)) flush(s.length); else runStart = -1;
  }
  return out;
}

// fichiers de données au format « a|b|c » dans un gabarit : champs à traduire
const DATA_FIELDS = {
  'countries-all.js': (line) => { const f = line.split('|'); return f.length > 2 ? [1] : []; },
  'conseils-monde.js': null, // traité à part (liste lieu:description;...)
};
function dataSegments(base, q) {
  const raw = q.raw, out = [];
  let off = 0;
  for (const line of raw.split('\n')) {
    const fields = line.split('|'); let fo = off;
    fields.forEach((f, idx) => {
      if (base === 'countries-all.js' && idx === 1 && fields.length > 2) out.push({ start: q.start + fo, end: q.start + fo + f.length, text: f, where: 'data' });
      if (base === 'conseils-monde.js' && idx === 3) {
        let po = fo;
        for (const item of f.split(';')) {
          const k = item.indexOf(':');
          if (k > 0) { let ns = po, nm = item.slice(0, k); if (nm.startsWith('!')) { ns++; nm = nm.slice(1); }
            out.push({ start: q.start + ns, end: q.start + po + k, text: nm, where: 'data' });
            out.push({ start: q.start + po + k + 1, end: q.start + po + item.length, text: item.slice(k + 1), where: 'data' }); }
          po += item.length + 1;
        }
      }
      fo += f.length + 1;
    });
    off += line.length + 1;
  }
  return out.filter(x => x.text.trim());
}

function extract(src, base) {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
  const segs = [];
  walk.fullAncestor(ast, (node, _s, anc) => {
    const parent = anc[anc.length - 2];
    let ctx = '';
    if (parent) {
      if (parent.type === 'Property' && parent.key === node && !parent.computed) ctx = 'key';
      else if (parent.type === 'MemberExpression' && parent.property === node) ctx = 'member';
      else if (parent.type === 'BinaryExpression' && /^[!=]==?$/.test(parent.operator)) ctx = 'cmp';
      else if (parent.type === 'SwitchCase' && parent.test === node) ctx = 'case';
      else if (parent.type === 'CallExpression' && parent.arguments.includes(node)) {
        const c = parent.callee; ctx = 'call:' + (c.type === 'MemberExpression' ? (c.property.name || c.property.value) : c.name);
      }
    }
    if (ctx === 'key' || ctx === 'member') return;
    if (node.type === 'Literal' && typeof node.value === 'string') {
      const qch = src[node.start];
      for (const sg of scanPieces([{ start: node.start + 1, raw: src.slice(node.start + 1, node.end - 1) }])) segs.push({ ...sg, lit: qch, ctx });
    } else if (node.type === 'TemplateLiteral') {
      if (parent && parent.type === 'TaggedTemplateExpression') return;
      const pieces = node.quasis.map(qq => ({ start: qq.start, raw: src.slice(qq.start, qq.end) }));
      if ((base === 'countries-all.js' || base === 'conseils-monde.js') && pieces.length === 1 && pieces[0].raw.includes('|')) { for (const sg of dataSegments(base, pieces[0])) segs.push({ ...sg, lit: '`', ctx }); return; }
      for (const sg of scanPieces(pieces, true)) segs.push({ ...sg, lit: '`', ctx });
    }
  });
  segs.sort((a, b) => a.start - b.start);
  return segs;
}

/** Échappe une traduction pour l'endroit où elle va. */
function escapeFor(en, seg) {
  let v = en;
  if (seg.where === 'attr') v = v.replace(/"/g, '&quot;');
  if (seg.lit === '`') v = v.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  else if (seg.lit === "'" || seg.lit === '"') v = v.replace(new RegExp('(^|[^\\\\])' + seg.lit, 'g'), (m, a) => a + '\\' + seg.lit).replace(new RegExp('(^|[^\\\\])' + seg.lit, 'g'), (m, a) => a + '\\' + seg.lit);
  if (seg.lit !== '`') v = v.replace(/\n/g, '\\n');
  return v;
}
module.exports = { extract, isText, scanPieces, escapeFor };
