import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base relative : le site fonctionne à la racine d'un domaine comme dans un sous-dossier.
// Les polices sont intégrées au CSS (aucun fichier de police à servir).
// PROTO=1 : build « fichier unique » pour le prototype (voir scripts/build-prototype.mjs).
const proto = !!process.env.PROTO

export default defineConfig({
  base: './',
  plugins: [react()],
  build: proto
    ? {
        outDir: 'dist-proto',
        cssCodeSplit: false,
        assetsInlineLimit: () => true,
        copyPublicDir: false,
        rollupOptions: { output: { inlineDynamicImports: true } },
      }
    : {
        assetsInlineLimit: (file) => (file.endsWith('.woff2') ? true : undefined),
      },
})
