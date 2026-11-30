// Étalonnage commun des vraies photos : noirs denses, tons chauds, grain ciné léger, vignettage subtil.
// Déposez les originaux dans photos-src/<slot>.(jpg|jpeg|png|webp|heic) puis : npm run grade
import sharp from 'sharp'
import { readdirSync, mkdirSync } from 'node:fs'
import { parse } from 'node:path'

const SRC = 'photos-src'
const OUT = 'src/assets/photos'
const SLOTS = new Set([
  'avant', 'apres', 'analyse-combustion', 'equipe', 'entrepot-techniciens',
  'coulisses-showroom', 'coulisses-pompe-toit', 'coulisses-camionnette',
  'realisation-ballon', 'realisation-brique',
])
mkdirSync(OUT, { recursive: true })

function vignette(w, h) {
  return Buffer.from(
    `<svg width="${w}" height="${h}"><defs><radialGradient id="v" cx="50%" cy="46%" r="75%">
      <stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#050506" stop-opacity="0.55"/>
    </radialGradient></defs><rect width="100%" height="100%" fill="url(#v)"/></svg>`,
  )
}
function grain(w, h) {
  const px = Buffer.alloc(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const n = 128 + Math.round((Math.random() - 0.5) * 60)
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = n
    px[i * 4 + 3] = 18
  }
  return sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()
}

for (const f of readdirSync(SRC)) {
  const { name, ext } = parse(f)
  if (!/\.(jpe?g|png|webp|heic|tiff?)$/i.test(ext)) continue
  if (!SLOTS.has(name)) {
    console.warn(`⚠ ${f} : nom non reconnu (attendu : ${[...SLOTS].join(', ')})`)
    continue
  }
  for (const w of [1600, 800]) {
    const base = sharp(`${SRC}/${f}`).rotate().resize({ width: w, withoutEnlargement: true })
    const { info } = await base.clone().raw().toBuffer({ resolveWithObject: true })
    const graded = await base
      // Tonalité : noirs plus denses + légère compression des hautes lumières
      .linear(1.08, -10)
      .modulate({ saturation: 0.9, brightness: 0.98 })
      // Balance chaude : rouge ↑, bleu ↓
      .recomb([
        [1.06, 0.02, 0],
        [0.01, 1.0, 0],
        [0, 0.02, 0.9],
      ])
      .gamma(1.05)
      .toBuffer()
    await sharp(graded)
      .composite([
        { input: vignette(info.width, info.height), blend: 'multiply' },
        { input: await grain(info.width, info.height), blend: 'overlay' },
      ])
      .webp({ quality: 78 })
      .toFile(`${OUT}/${name}-${w}.webp`)
  }
  console.log('✓', name)
}
