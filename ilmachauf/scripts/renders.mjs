// Capture les visuels 3D de remplacement (photos manquantes) via le studio de rendu.
// Usage : npm run renders  (démarre Vite en dev, capture, convertit en WebP 800/1600)
import { createServer } from 'vite'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright') // npm i -D playwright si absent
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

// Plans encore utilisés (les autres emplacements ont une vraie photo). Les autres
// plans restent disponibles : node scripts/renders.mjs avant apres equipe …
const SHOTS = ['hero-boiler', 'anatomy', 'analyse-combustion', 'coulisses-showroom']
const ALL = [...SHOTS, 'avant', 'apres', 'equipe', 'entrepot-techniciens', 'coulisses-entrepot', 'coulisses-pompe-toit', 'coulisses-camionnette']
const only = process.argv.slice(2)
const OUT = 'src/assets/renders'
mkdirSync(OUT, { recursive: true })

const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.error('pageerror', e.message))

for (const shot of only.length ? ALL.filter((s) => only.includes(s)) : SHOTS) {
  await page.goto(`http://localhost:5199/?render=${shot}`)
  await page.waitForFunction(() => window.__renderReady === true, null, { timeout: 120000 })
  await page.waitForTimeout(400)
  const buf = await page.screenshot({ type: 'png' })
  for (const w of [1600, 800]) {
    await sharp(buf).resize({ width: w }).webp({ quality: 80 }).toFile(`${OUT}/${shot}-${w}.webp`)
  }
  console.log('✓', shot)
}
await browser.close()
await server.close()
