// Copie les fichiers de l'appli web (dossier parent) dans www/, ce que Capacitor met dans l'appli.
// Le service worker, le code du serveur et les outils ne partent pas dans l'appli.
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), web = join(ici, '..'), www = join(ici, 'www');
const A_COPIER = ['index.html', 'en.html', 'confirme.html', 'manifest.webmanifest', 'manifest-en.webmanifest', 'css', 'js', 'js-en', 'icons', 'fonts', 'vendor', 'legal'];
rmSync(www, { recursive: true, force: true }); mkdirSync(www);
for (const f of A_COPIER) if (existsSync(join(web, f))) cpSync(join(web, f), join(www, f), { recursive: true });
// vérifie que les deux pages chargent bien js/native.js
for (const p of ['index.html', 'en.html']) { const s = readFileSync(join(www, p), 'utf8'); if (!/native\.js/.test(s)) { console.error(`${p} ne charge pas native.js`); process.exit(1); } }
console.log('Fichiers copiés dans www/ :', A_COPIER.filter(f => existsSync(join(web, f))).join(', '));
