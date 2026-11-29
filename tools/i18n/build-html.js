// Génère en.html (page de l'appli en anglais) à partir d'index.html.
'use strict';
const fs = require('fs'), path = require('path');
const { scanPieces, escapeFor } = require('./i18n-core');
module.exports = (ROOT, dict) => {
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const missing = [];
  let out = '', last = 0;
  for (const s of scanPieces([{ start: 0, raw: src }])) {
    const en = dict[s.text];
    if (en == null) { missing.push(s.text); continue; }
    out += src.slice(last, s.start) + escapeFor(en, { ...s, lit: '`' }).replace(/\\`/g, '`'); last = s.end;
  }
  out += src.slice(last);
  out = out.replace('<html lang="fr">', '<html lang="en">')
    .replace('content="fr_FR"', 'content="en_GB"')
    .replace(/<script src="js\//g, '<script src="js-en/')
    .replace('href="manifest.webmanifest"', 'href="manifest-en.webmanifest"');
  fs.writeFileSync(path.join(ROOT, 'en.html'), out);
  if (missing.length) console.log('en.html, textes sans traduction :\n  ' + missing.join('\n  '));
  return out;
};
