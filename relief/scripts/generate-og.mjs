/**
 * Génère l'image de partage (Open Graph) et les icônes PNG depuis les SVG du logo.
 * Optionnel — les fichiers générés sont déjà dans public/.
 * Nécessite Playwright : `npx playwright install chromium` puis `npm run og`.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '..');
const pub = (f) => resolve(root, 'public', f);
const svg = (f) => readFileSync(pub(`brand/${f}`), 'utf8');

const syne = readFileSync(resolve(root, 'node_modules/@fontsource/syne/files/syne-latin-700-normal.woff2')).toString('base64');

const og = `<!doctype html><html><head><style>
@font-face{font-family:Syne;font-weight:700;src:url(data:font/woff2;base64,${syne}) format('woff2')}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:#0A0A0C;display:grid;place-items:center;overflow:hidden;position:relative;font-family:Syne}
.glow{position:absolute;right:-180px;top:-160px;width:760px;height:760px;background:radial-gradient(closest-side,rgba(255,90,31,.22),transparent 70%)}
.stack{position:absolute;right:-90px;bottom:-90px}
.stack i{position:absolute;right:0;bottom:0;border-radius:28%}
.wrap{position:relative;display:grid;gap:34px;justify-items:center}
.logo{width:760px}
p{color:#F4F1EC;font-size:44px;letter-spacing:-.03em}
p b{color:#FF5A1F;font-weight:700}
.bar{position:absolute;left:0;right:0;bottom:0;height:14px;background:linear-gradient(90deg,#5A1C07,#9A3510,#D9481A,#FF5A1F,#FFB08A)}
</style></head><body><div class="glow"></div>
<div class="wrap"><div class="logo">${svg('logo-relief-fond-sombre.svg').replace(/<rect x="0" y="0" width="2000" height="667"[^>]*\/>/, '').replace('viewBox="0 0 2000 667"', 'viewBox="120 120 1700 440"')}</div>
<p>Des sites qui ont du <b>relief.</b></p></div><div class="bar"></div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(og);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: pub('og-relief.png') });

for (const [name, size] of [
  ['favicon-32.png', 32],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}body{background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${svg('icone-relief.svg')}`);
  await page.screenshot({ path: pub(name), omitBackground: true });
}
await browser.close();
console.log('Images générées dans public/.');
