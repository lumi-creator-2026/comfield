/**
 * Construit un prototype statique autonome dans ./prototype :
 *  - export Next.js sans serveur (les routes /api sont mises de côté le temps du build ;
 *    le paiement et la newsletter affichent alors leur message d'indisponibilité)
 *  - tous les chemins rendus relatifs, pour être servis depuis n'importe quel dossier
 *  - index.html découpé en fragment (sans <html>/<head>/<body>) : prototype/page.html
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const api = path.join(root, 'app/api');
const parked = path.join(root, '.api-parked');
const out = path.join(root, 'out');
const dest = path.join(root, 'prototype');

fs.renameSync(api, parked);
try {
  execSync('npx next build', { cwd: root, stdio: 'inherit', env: { ...process.env, PROTOTYPE: '1', NEXT_TELEMETRY_DISABLED: '1' } });
} finally {
  fs.renameSync(parked, api);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest);
const copy = (rel) => fs.cpSync(path.join(out, rel), path.join(dest, rel), { recursive: true });
// « _next » est un nom réservé chez certains hébergeurs : on le publie sous « next »
fs.cpSync(path.join(out, '_next'), path.join(dest, 'next'), { recursive: true });
copy('images');
copy('favicon.svg');
copy('index.html');

const relink = (s) =>
  s
    .replace(/(["'(=\\])\/_next\//g, '$1./next/')
    .replace(/(["'(\\])\/images\//g, '$1./images/')
    .replace(/(["'(\\])\/favicon\.svg/g, '$1./favicon.svg');

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

for (const f of walk(dest)) {
  if (f.endsWith('.css')) {
    // les polices sont référencées depuis _next/static/css/ → ../media/
    const s = fs.readFileSync(f, 'utf8').replace(/url\(\/_next\/static\/media\//g, 'url(../media/');
    fs.writeFileSync(f, s);
  } else if (f.endsWith('.js') || f.endsWith('.html')) {
    // U+FFFD littéral (polyfills) → séquence d'échappement équivalente, refusée tel quel par certains hébergeurs
    fs.writeFileSync(f, relink(fs.readFileSync(f, 'utf8')).replace(/\uFFFD/g, '\\ufffd'));
  }
}

// Fragment de page : contenu de <head> + <body>, et classes de <html> rétablies par script.
const html = fs.readFileSync(path.join(dest, 'index.html'), 'utf8');
const htmlAttrs = html.match(/<html([^>]*)>/)[1];
const cls = (htmlAttrs.match(/class="([^"]*)"/) || [])[1] || '';
const head = html.match(/<head>([\s\S]*?)<\/head>/)[1]
  .replace(/<title>[\s\S]*?<\/title>/, '')
  .replace(/<meta charSet="utf-8"\/>/, '')
  .replace(/<meta name="viewport"[^>]*\/>/, '');
const bodyMatch = html.match(/<body([^>]*)>([\s\S]*)<\/body>/);
const bodyCls = (bodyMatch[1].match(/class="([^"]*)"/) || [])[1] || '';
const fragment = `<title>Scentparfums</title>
<script>document.documentElement.lang="fr";document.documentElement.className=${JSON.stringify(cls)};document.body&&(document.body.className=${JSON.stringify(bodyCls)});</script>
${head}
${bodyMatch[2]}`;
fs.writeFileSync(path.join(dest, 'page.html'), fragment);
console.log('Prototype prêt :', dest);
