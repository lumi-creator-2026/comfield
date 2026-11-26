import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base relative : le site fonctionne à la racine d'un domaine comme dans un sous-dossier.
// Les polices sont intégrées au CSS (aucun fichier de police à servir).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? true : undefined),
  },
})
