/**
 * Construit une version « prototype » autonome (liens relatifs, envoi simulé)
 * pour la partager en aperçu. Sortie : prototype-dist/
 *   node scripts/build-prototype.mjs
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'prototype-dist');
execSync(`npx vite build --base ./ --outDir prototype-dist --emptyOutDir`, {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, VITE_DEMO: '1', VITE_WEB3FORMS_KEY: '' },
});

const fonts =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Syne:wght@700;800&display=swap">';

for (const page of ['index.html', 'mentions-legales.html', 'confidentialite.html']) {
  const file = resolve(out, page);
  let html = readFileSync(file, 'utf8');
  const home = page === 'index.html';
  html = html
    .replaceAll('href="/#', home ? 'href="#' : 'href="index.html#')
    .replaceAll('href="/"', 'href="index.html"')
    .replace(/(href|src)="\/(?!\/)/g, '$1="')
    .replace('</head>', `    ${fonts}\n  </head>`);
  writeFileSync(file, html);
}
console.log('Prototype prêt dans prototype-dist/');
