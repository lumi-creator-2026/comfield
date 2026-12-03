import { useMemo } from 'react'

/** Film grain overlay — a tiny noise tile generated once, animated with CSS steps. */
export function Grain() {
  const url = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const img = g.createImageData(128, 128)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    g.putImageData(img, 0, 0)
    return c.toDataURL('image/png')
  }, [])
  return <div className="grain" aria-hidden="true" style={{ backgroundImage: `url(${url})` }} />
}
