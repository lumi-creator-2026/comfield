import { defineConfig, loadEnv } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderOffres, renderFormuleOptions, renderOptionCheckboxes } from './src/data/render.js';

const root = import.meta.dirname;
const pages = {
  main: resolve(root, 'index.html'),
  mentions: resolve(root, 'mentions-legales.html'),
  confidentialite: resolve(root, 'confidentialite.html'),
};

/**
 * Petit moteur de gabarits maison (aucune dépendance) :
 *  <!--@include partials/x.html-->  → insère un fichier partagé (nav, pied de page…)
 *  <!--@offres-->, <!--@formules-->, <!--@options--> → blocs générés depuis src/data/offres.js
 *  __SITE_URL__ → adresse publique du site (variable SITE_URL du fichier .env)
 * Génère aussi sitemap.xml et robots.txt au build.
 */
function reliefHtml(siteUrl) {
  const include = (html, depth = 0) =>
    html.replace(/<!--@include ([\w/.-]+)-->/g, (_, file) => {
      const content = readFileSync(resolve(root, 'src', file), 'utf8');
      return depth < 4 ? include(content, depth + 1) : content;
    });

  return {
    name: 'relief-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return include(html)
          .replace('<!--@offres-->', renderOffres())
          .replace('<!--@formules-->', renderFormuleOptions())
          .replace('<!--@options-->', renderOptionCheckboxes())
          .replaceAll('__SITE_URL__', siteUrl);
      },
    },
    configureServer(server) {
      // Recharge la page quand un gabarit partagé change.
      server.watcher.add(resolve(root, 'src/partials'));
      server.watcher.on('change', (f) => {
        if (f.includes('partials')) server.ws.send({ type: 'full-reload' });
      });
    },
    generateBundle() {
      const today = new Date().toISOString().slice(0, 10);
      const urls = [
        ['/', '1.0'],
        ['/mentions-legales.html', '0.3'],
        ['/confidentialite.html', '0.3'],
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([p, pr]) => `  <url><loc>${siteUrl}${p}</loc><lastmod>${today}</lastmod><priority>${pr}</priority></url>`).join('\n')}
</urlset>
`,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, '');
  const siteUrl = (env.SITE_URL || 'https://www.relief.be').replace(/\/$/, '');
  return {
    plugins: [reliefHtml(siteUrl)],
    build: {
      target: 'es2020',
      cssMinify: true,
      assetsInlineLimit: 2048,
      chunkSizeWarningLimit: 700, // three.js (chargé en différé uniquement)
      rollupOptions: { input: pages },
    },
  };
});
