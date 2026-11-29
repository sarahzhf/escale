// Eskalys : génère la version anglaise de l'appli (js-en/ et en.html) à partir du code français.
// Usage : node build-en.js <dossier de l'appli>
// 1. applique les retouches de code propres à l'anglais (patches.js), 2. remplace chaque texte français
//    par sa traduction (en.json), 3. vérifie que chaque fichier généré est du JavaScript valide.
'use strict';
const fs = require('fs'), path = require('path');
const acorn = require('acorn');
const { extract, escapeFor } = require('./i18n-core');
const ROOT = path.resolve(process.argv[2] || '.');
const HERE = __dirname;
const dict = JSON.parse(fs.readFileSync(path.join(HERE, 'en.json'), 'utf8'));
const PATCHES = require('./patches.js'), QUASI = PATCHES.QUASI, GLOBAL = PATCHES.GLOBAL, QLOG = [];
const SKIP = new Set(['world.js', 'lang.js', 'i18n.js', 'villes-monde.js', 'plats.js']);
const OUT = path.join(ROOT, 'js-en');
fs.mkdirSync(OUT, { recursive: true });

const missing = new Map(); let replaced = 0, problems = 0;
function patch(file, src) {
  for (const p of PATCHES.filter(p => p.file === file)) {
    if (!src.includes(p.find)) { console.error(`✗ retouche introuvable dans ${file} : ${p.find.slice(0, 80)}`); problems++; continue; }
    src = p.all ? src.split(p.find).join(p.repl) : src.replace(p.find, () => p.repl);
  }
  return src;
}
function translate(file, src) {
  const segs = extract(src, file);
  let out = '', last = 0;
  for (const s of segs) {
    if (s.ctx === 'call:has') continue; // mots-clés de l'assistant simple : gérés par patches.js
    let en = Object.prototype.hasOwnProperty.call(dict, s.text) ? dict[s.text] : null;
    if (s.qword) { en = QUASI[s.text] || null; if (en) QLOG.push(file + '\t' + s.text + '\t' + src.slice(Math.max(0, s.start - 50), s.end + 30).replace(/\s+/g, ' ')); else continue; }
    if (en == null) { if (/[àâçéèêëîïôûùüœ]|\b(le|la|les|des|du|une|un|et|pour|avec|ton|ta|tes|sur|dans|pas|est)\b/i.test(s.text)) missing.set(s.text, file); continue; }
    if (s.start < last) continue;
    out += src.slice(last, s.start) + escapeFor(en, s); last = s.end; replaced++;
  }
  return out + src.slice(last);
}
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js'))) {
  let src = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8');
  if (SKIP.has(f)) { fs.writeFileSync(path.join(OUT, f), src); continue; }
  src = patch(f, src);
  let en = translate(f, src);
  en = patch('after:' + f, en);
  for (const [re, rep] of GLOBAL) en = en.replace(re, rep);
  try { acorn.parse(en, { ecmaVersion: 'latest', sourceType: 'script' }); }
  catch (e) { console.error(`✗ ${f} : JavaScript invalide après traduction (${e.message})`); problems++; }
  fs.writeFileSync(path.join(OUT, f), en);
}
// page de l'appli en anglais
const html = require('./build-html.js')(ROOT, dict);
fs.writeFileSync(path.join(HERE, 'qwords.tsv'), QLOG.join('\n'));
fs.writeFileSync(path.join(HERE, 'missing.tsv'), [...missing].map(([t, f]) => f + '\t' + t.replace(/\n/g, '⏎')).join('\n'));
console.log(`textes remplacés : ${replaced}, sans traduction (à vérifier) : ${missing.size}, problèmes : ${problems}`);
if (problems) process.exitCode = 1;
