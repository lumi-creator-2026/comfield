import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // React à part : les pages 2D ne téléchargent pas Three.js
        manualChunks(id) {
          if (id.includes('preload-helper') || id.includes('commonjsHelpers')) return 'react'
          if (!id.includes('node_modules')) return
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react'
          if (id.includes('node_modules/three/')) return 'three'
          if (/node_modules\/(@react-three|postprocessing|three-|troika|maath|camera-controls|@monogrid|n8ao|meshline|stats|detect-gpu|zustand|its-fine|suspend-react|use-sync|tunnel-rat|hls|@mediapipe|bidi-js|webgl-sdf|@use-gesture|glsl)/.test(id)) return 'r3f'
        },
      },
    },
  },
})
