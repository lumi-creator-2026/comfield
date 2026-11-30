/**
 * Photos réelles : déposez les originaux dans /photos-src puis `npm run grade`.
 * Le script applique l'étalonnage commun et écrit des WebP dans src/assets/photos
 * (`<slot>-800.webp`, `<slot>-1600.webp`). Si une photo manque, un rendu 3D prend le relais.
 */
const files = import.meta.glob('../assets/photos/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const renders = import.meta.glob('../assets/renders/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export type PhotoSlot =
  | 'avant'
  | 'apres'
  | 'analyse-combustion'
  | 'equipe'
  | 'entrepot-techniciens'
  | 'coulisses-entrepot'
  | 'coulisses-showroom'
  | 'coulisses-pompe-toit'
  | 'coulisses-camionnette'
  | 'realisation-ballon'
  | 'realisation-brique'

export type ResolvedPhoto = { src: string; srcSet: string; isRender: boolean }

const find = (map: Record<string, string>, name: string) =>
  Object.entries(map).find(([k]) => k.endsWith('/' + name))?.[1]

export function resolvePhoto(slot: PhotoSlot): ResolvedPhoto | null {
  const s = find(files, `${slot}-800.webp`)
  const l = find(files, `${slot}-1600.webp`)
  if (s && l) return { src: l, srcSet: `${s} 800w, ${l} 1600w`, isRender: false }
  const rs = find(renders, `${slot}-800.webp`)
  const rl = find(renders, `${slot}-1600.webp`)
  if (rs && rl) return { src: rl, srcSet: `${rs} 800w, ${rl} 1600w`, isRender: true }
  return null
}
