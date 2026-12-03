import { palette } from './tokens'
import { subscribe, world } from './store'

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b)
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`
}

/** Writes the heat into CSS custom properties so the whole page warms up. */
export function bindHeatToCss() {
  const root = document.documentElement
  const meta = document.querySelector('meta[name="theme-color"]')
  const apply = () => {
    const h = world.heat
    root.style.setProperty('--heat', h.toFixed(3))
    root.style.setProperty('--bg', mix(palette.night, palette.nightHot, h))
    root.style.setProperty('--surface', mix(palette.sea, palette.seaHot, h))
    root.style.setProperty('--line', `rgba(${h > 0.5 ? '232,170,140' : '201,210,209'}, 0.28)`)
    meta?.setAttribute('content', mix(palette.night, palette.nightHot, h))
  }
  apply()
  return subscribe(apply)
}
