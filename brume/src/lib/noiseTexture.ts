/** Tileable fbm noise with an alpha channel — used for CSS mist masks. */
let cached: string | null = null

export function mistNoiseUrl() {
  if (cached) return cached
  const S = 256
  const c = document.createElement('canvas')
  c.width = c.height = S
  const g = c.getContext('2d')!
  const img = g.createImageData(S, S)
  const P = 8
  const grid = Array.from({ length: P * P }, () => Math.random())
  const at = (x: number, y: number) => grid[((y % P) + P) % P * P + (((x % P) + P) % P)]
  const vn = (x: number, y: number, f: number) => {
    const fx = (x / S) * f, fy = (y / S) * f
    const ix = Math.floor(fx), iy = Math.floor(fy)
    const ux = fx - ix, uy = fy - iy
    const sx = ux * ux * (3 - 2 * ux), sy = uy * uy * (3 - 2 * uy)
    const k = P / f
    const a = at(ix * k, iy * k), b = at((ix + 1) * k, iy * k), cc = at(ix * k, (iy + 1) * k), d = at((ix + 1) * k, (iy + 1) * k)
    return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy
  }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = vn(x, y, 2) * 0.5 + vn(x, y, 4) * 0.3 + vn(x, y, 8) * 0.2
      const i = (y * S + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = Math.max(0, Math.min(255, (v - 0.2) * 1.8 * 255))
    }
  g.putImageData(img, 0, 0)
  cached = c.toDataURL('image/png')
  return cached
}
