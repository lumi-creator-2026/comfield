/**
 * Construit un prototype autonome en UN SEUL fichier HTML (CSS, JS, polices,
 * three.js et pages légales intégrés), pour un aperçu hébergé qui n'autorise
 * aucun fichier séparé. L'envoi du formulaire y est simulé.
 *   node scripts/build-prototype.mjs   →  prototype-dist/index.html
 */
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'prototype-dist');
const tmp = resolve(root, 'node_modules/.relief-proto');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

process.env.VITE_DEMO = '1';
process.env.VITE_WEB3FORMS_KEY = '';

async function buildPage(name) {
  const dir = resolve(tmp, name);
  await build({
    root,
    configFile: resolve(root, 'vite.config.js'),
    base: './',
    logLevel: 'warn',
    build: {
      outDir: dir,
      emptyOutDir: true,
      assetsInlineLimit: 100_000_000, // polices en data: URI
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        input: resolve(root, `${name}.html`),
        output: { codeSplitting: false },
      },
    },
  });
  let html = readFileSync(resolve(dir, `${name}.html`), 'utf8');
  const assets = resolve(dir, 'assets');
  for (const f of readdirSync(assets)) {
    const code = readFileSync(resolve(assets, f), 'utf8');
    if (f.endsWith('.css')) {
      html = html.replace(new RegExp(`<link rel="stylesheet"[^>]*${f}[^>]*>`), () => `<style>${code}</style>`);
    } else if (f.endsWith('.js')) {
      const safe = code.replace(/<\/script/gi, '<\\/script');
      html = html.replace(new RegExp(`<script type="module"[^>]*${f}[^>]*></script>`), () => `<script type="module">${safe}</script>`);
    }
  }
  return html;
}

const home = await buildPage('index');
const legal = {};
for (const name of ['mentions-legales', 'confidentialite']) {
  const html = await buildPage(name);
  legal[name] = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1].replace(/\sdata-reveal/g, '');
}

// Pages légales intégrées en panneaux (#mentions-legales, #confidentialite)
const panels = Object.entries(legal)
  .map(
    ([id, content]) => `
<div class="proto-legal" id="${id}" hidden data-lenis-prevent role="dialog" aria-modal="true" aria-label="${id === 'confidentialite' ? 'Politique de confidentialité' : 'Mentions légales'}">
  <div class="proto-legal__bar"><button type="button" class="btn btn--primary btn--sm" data-proto-close>← Retour au site</button></div>
  <div class="legal container">${content}</div>
</div>`
  )
  .join('');

const protoCss = `<style>
.proto-legal{position:fixed;inset:0;z-index:9000;overflow-y:auto;background:var(--bg);overscroll-behavior:contain}
.proto-legal__bar{position:sticky;top:0;z-index:2;display:flex;justify-content:flex-end;padding:16px max(16px,5vw);background:rgba(10,10,12,.7);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.proto-legal .legal{padding-top:clamp(32px,6vw,80px)}
</style>`;

const protoJs = `<script>
(function(){
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function curtain(cb){
    var c = document.querySelector('[data-curtain]');
    if(!c || reduced || !c.animate){ cb(); return; }
    var layers = [].slice.call(c.querySelectorAll('i'));
    c.style.visibility = 'visible';
    var anims = layers.map(function(l,i){ return l.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'},{transform:'translateY(0)'},{transform:'translateY(-100%)'}],{duration:1300,delay:i*60,easing:'cubic-bezier(.7,0,.3,1)',fill:'both'}); });
    setTimeout(cb, 620);
    anims[anims.length-1].finished.then(function(){ c.style.visibility=''; anims.forEach(function(a){a.cancel();}); });
  }
  function open(id){
    curtain(function(){
      document.querySelectorAll('.proto-legal').forEach(function(p){ p.hidden = p.id !== id; });
      var p = document.getElementById(id); p.scrollTop = 0; document.documentElement.style.overflow='hidden';
      p.querySelector('[data-proto-close]').focus({preventScroll:true});
    });
  }
  function close(){
    curtain(function(){
      document.querySelectorAll('.proto-legal').forEach(function(p){ p.hidden = true; });
      document.documentElement.style.overflow='';
    });
  }
  document.addEventListener('click', function(e){
    var a = e.target.closest('a[href]');
    if (e.target.closest('[data-proto-close]')) { e.preventDefault(); close(); return; }
    if (!a) return;
    var h = a.getAttribute('href');
    var m = h.match(/^(mentions-legales|confidentialite)\\.html$/);
    if (m) { e.preventDefault(); e.stopPropagation(); open(m[1]); return; }
    if (a.closest('.proto-legal') && /^(index\\.html)?#/.test(h)) {
      e.preventDefault(); e.stopPropagation();
      document.querySelectorAll('.proto-legal').forEach(function(p){ p.hidden = true; });
      document.documentElement.style.overflow='';
      var t = document.querySelector(h.replace('index.html','')); if (t) t.scrollIntoView();
    }
  }, true);
  document.addEventListener('keydown', function(e){ if(e.key==='Escape' && document.querySelector('.proto-legal:not([hidden])')) close(); });
})();
</script>`;

let page = home
  .replaceAll('href="/#', 'href="#')
  .replaceAll('href="/"', 'href="#contenu"')
  .replace(/href="\/(mentions-legales|confidentialite)\.html"/g, 'href="$1.html"')
  .replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
  .replace(/<!doctype html>\s*/i, '')
  .replace(/<html[^>]*>\s*/, '')
  .replace('</html>', '')
  .replace(/<head>\s*/, '')
  .replace('</head>', protoCss)
  // la page hébergée fournit son propre <body> : on garde la balise (fichier ouvert seul)
  // et on redonne la classe de l'accueil par script (page hébergée)
  .replace(/<body[^>]*>/, (tag) => `${tag}<script>document.body.classList.add('page-home')</script>`)
  .replace('</body>', `${panels}\n${protoJs}`)
  .replace(/<title>[\s\S]*?<\/title>\s*/, '');
// Réalisations : le prototype ne peut pas héberger les projets → liens vers les artefacts,
// aperçus intégrés en data: URI, sans vidéo (trop lourde pour un fichier unique).
const PROTO_LINKS = {
  scentparfums: 'https://claude.ai/artifact/XFGRnWHQZSysi9hceU6cNA',
  'trente-trois-tours': 'https://claude.ai/artifact/NUKebH6ScmWkRcaQYdQ6Et',
  bifurk: 'https://claude.ai/artifact/5wLcNKCMi1YVH8F56xpzey',
};
for (const [slug, url] of Object.entries(PROTO_LINKS)) {
  page = page.replace(`href="/projets/${slug}/"`, `href="${url}" target="_blank" rel="noopener"`).replace(`data-video="/projets/${slug}.webm"`, 'data-video=""');
  try {
    const img = readFileSync(resolve(root, 'public/projets', `${slug}.webp`)).toString('base64');
    page = page.replace(`data-poster="/projets/${slug}.webp"`, `data-poster="data:image/webp;base64,${img}"`);
  } catch {
    /* pas d'aperçu */
  }
}
// La version fixe (sans 3D / « réduire les animations ») : ses images, intégrées
const stills = {};
for (const f of readdirSync(resolve(root, 'public/stills'))) {
  if (f.endsWith('.webp')) stills[f.replace('.webp', '')] = `data:image/webp;base64,${readFileSync(resolve(root, 'public/stills', f)).toString('base64')}`;
}
page = page.replace(/<body[^>]*>/, (tag) => `${tag}<script>window.__RELIEF_STILLS=${JSON.stringify(stills)}</script>`);
// Les pages légales intégrées pointent vers l'accueil : liens internes au document
page = page.replace(/href="index\.html#/g, 'href="#');
page = `<title>Prototype Relief</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n${page}`;

writeFileSync(resolve(out, 'index.html'), page);
rmSync(tmp, { recursive: true, force: true });
console.log(`Prototype prêt : prototype-dist/index.html (${Math.round(page.length / 1024)} Ko)`);
