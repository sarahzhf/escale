// Copie les fichiers de l'appli web (dossier parent) dans www/, ce que Capacitor met dans l'appli.
// Le service worker, le code du serveur et les outils ne partent pas dans l'appli.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), web = join(ici, '..'), www = join(ici, 'www');
const A_COPIER = ['index.html', 'en.html', 'confirme.html', 'manifest.webmanifest', 'manifest-en.webmanifest', 'css', 'js', 'js-en', 'icons', 'fonts', 'vendor', 'legal'];
rmSync(www, { recursive: true, force: true }); mkdirSync(www);
for (const f of A_COPIER) if (existsSync(join(web, f))) cpSync(join(web, f), join(www, f), { recursive: true });
// v2.21.1 : code allégé pour les applis des stores (espaces et commentaires retirés, mêmes noms de fonctions),
// pour que l'appli démarre plus vite sur les téléphones modestes. Le code d'origine ne change pas.
// Si esbuild n'est pas installé (npm install dans app-native), les fichiers partent tels quels.
try {
  const { transformSync } = await import('esbuild');
  const { readdirSync } = await import('node:fs');
  let n = 0, avant = 0, apres = 0;
  for (const dir of ['js', 'js-en']) {
    const d = join(www, dir); if (!existsSync(d)) continue;
    for (const f of readdirSync(d)) {
      if (!f.endsWith('.js')) continue;
      const file = join(d, f), src = readFileSync(file, 'utf8');
      const out = transformSync(src, { loader: 'js', minifyWhitespace: true, minifySyntax: true, legalComments: 'none', charset: 'utf8' }).code;
      avant += src.length; apres += out.length; writeFileSync(file, out); n++;
    }
  }
  for (const f of ['app.css', 'dark.css', 'dark-extra.css', 'fonts.css']) {
    const file = join(www, 'css', f); if (!existsSync(file)) continue;
    const src = readFileSync(file, 'utf8'), out = transformSync(src, { loader: 'css', minify: true, charset: 'utf8' }).code;
    avant += src.length; apres += out.length; writeFileSync(file, out); n++;
  }
  console.log(`Code allégé : ${n} fichiers, ${Math.round(avant / 1024)} Ko -> ${Math.round(apres / 1024)} Ko`);
} catch (e) {
  if (e && e.code === 'ERR_MODULE_NOT_FOUND') console.log('esbuild absent : fichiers copiés sans les alléger (lance npm install dans app-native).');
  else { console.error('Allègement du code impossible :', e.message || e); process.exit(1); }
}
// vérifie que les deux pages chargent bien js/native.js
for (const p of ['index.html', 'en.html']) { const s = readFileSync(join(www, p), 'utf8'); if (!/native\.js/.test(s)) { console.error(`${p} ne charge pas native.js`); process.exit(1); } }
console.log('Fichiers copiés dans www/ :', A_COPIER.filter(f => existsSync(join(web, f))).join(', '));
