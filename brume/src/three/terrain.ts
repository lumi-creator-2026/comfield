/** CPU height field — the single source of truth for dunes, grass and camera. */

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}
function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}
export function fbm(x: number, y: number, oct = 4) {
  let v = 0, a = 0.5
  for (let i = 0; i < oct; i++) {
    v += a * vnoise(x, y)
    const nx = 1.6 * x - 1.2 * y
    y = 1.2 * x + 1.6 * y
    x = nx
    a *= 0.5
  }
  return v
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const shore = (z: number) => -6 + Math.sin(z * 0.012) * 4 + Math.sin(z * 0.031 + 1.3) * 1.5

/** Garden — the destination. Everything else is laid out around it. */
export const GARDEN = { x: 60, z: -150, y: 2.0, rot: -0.34 }

/** Beach-access corridor through the dunes (camera path + line of sight to the house). */
const CORRIDOR: [number, number][] = [
  [9, 6],
  [18, -16],
  [36, -72],
  [GARDEN.x - 6, GARDEN.z + 18],
]

function distToCorridor(x: number, z: number) {
  let best = Infinity
  for (let i = 0; i < CORRIDOR.length - 1; i++) {
    const [ax, az] = CORRIDOR[i], [bx, bz] = CORRIDOR[i + 1]
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    const px = ax + dx * t - x, pz = az + dz * t - z
    best = Math.min(best, Math.hypot(px, pz))
  }
  return best
}

/** Dune envelope: 0 on the beach & inland, 1 in the dune belt. */
export function duneMask(x: number, z: number) {
  const d = x - shore(z)
  return smooth(14, 26, d) * (1 - smooth(52, 68, d))
}

export function heightAt(x: number, z: number) {
  const d = x - shore(z)
  if (d < 0) return d * 0.05
  let h = Math.min(d, 20) * 0.035
  const e = duneMask(x, z)
  const dunes = e * (2.6 + 7.5 * fbm(x * 0.022 + 3.1, z * 0.017 + 1.7) + 1.4 * fbm(x * 0.07, z * 0.07))
  const gap = smooth(5, 16, distToCorridor(x, z))
  h += dunes * (0.18 + 0.82 * gap)
  h += smooth(52, 72, d) * (1.3 + 0.9 * fbm(x * 0.018, z * 0.018))
  // flatten the garden plateau
  const g = 1 - smooth(13, 26, Math.hypot(x - GARDEN.x, z - GARDEN.z))
  return h + (GARDEN.y - h) * g
}
