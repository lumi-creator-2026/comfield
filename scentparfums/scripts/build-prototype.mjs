/**
 * Prototype autonome dans ./prototype (npm run prototype) :
 *  - page.html : un seul fichier, sans <html>/<head>/<body>, avec tout le JavaScript et le CSS
 *    intégrés (aucun routeur Next.js, aucune réhydratation : robuste dans un cadre sécurisé)
 *  - images/ : photos des parfums, chargées en chemins relatifs
 * Polices : Google Fonts. Le paiement et la newsletter (routes serveur) y sont indisponibles.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const dest = path.join(root, 'prototype');
const tmp = path.join(root, '.prototype-tmp');
fs.rmSync(dest, { recursive: true, force: true });
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(dest);
fs.mkdirSync(tmp);

// 1. CSS Tailwind
execSync(`npx tailwindcss -i app/globals.css -o ${path.join(tmp, 'app.css')} --minify`, { cwd: root, stdio: 'inherit' });
const css = fs.readFileSync(path.join(tmp, 'app.css'), 'utf8');

// 2. Photos intégrées en data URI : l'hébergeur du prototype ne sert pas toujours les fichiers voisins
const photos = {};
for (const dir of ['images', 'images/parfums']) {
  for (const f of fs.readdirSync(path.join(root, 'public', dir))) {
    if (!f.endsWith('.webp')) continue;
    photos[`/${dir}/${f}`] = `data:image/webp;base64,${fs.readFileSync(path.join(root, 'public', dir, f)).toString('base64')}`;
  }
}
fs.writeFileSync(
  path.join(root, 'scripts/proto/photos.generated.ts'),
  `// Fichier généré par scripts/build-prototype.mjs — ne pas modifier.\nexport const PHOTOS: Record<string, string> = ${JSON.stringify(photos)};\n`,
);

// 3. JavaScript (un seul bundle, ASCII uniquement)
const proto = path.join(root, 'scripts/proto');
const res = await build({
  entryPoints: [path.join(proto, 'main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  charset: 'ascii',
  jsx: 'automatic',
  write: false,
  legalComments: 'none',
  tsconfig: path.join(root, 'tsconfig.json'),
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_SITE_URL': '""' },
  alias: {
    'next/dynamic': path.join(proto, 'dynamic.tsx'),
    'next/image': path.join(proto, 'image.tsx'),
    'next/link': path.join(proto, 'link.tsx'),
  },
  logLevel: 'warning',
});
const js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// 4. Page
const fonts =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,400;1,500&family=Manrope:wght@200;300;400;500;600;700&display=swap';
const page = `<title>Scentparfums</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${fonts}">
<style>
:root{--font-serif:'Cormorant Garamond';--font-sans:'Manrope';background:#F6F1E9;color-scheme:light}
body{background:#F6F1E9;color:#1A1612;font-family:'Manrope',system-ui,sans-serif;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
${css}
</style>
<div id="scent-root"></div>
<script>document.documentElement.lang="fr";</script>
<script>${js}</script>
`;
fs.writeFileSync(path.join(dest, 'page.html'), page);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Prototype prêt : ${dest} (${(page.length / 1e6).toFixed(2)} Mo)`);
