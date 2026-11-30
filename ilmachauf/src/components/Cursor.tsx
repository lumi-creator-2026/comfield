import { useEffect, useRef } from 'react'
import { isTouch, prefersReducedMotion } from '../lib/device'

/** Point cuivre qui « chauffe » (vire à l'ambre et s'élargit) sur les éléments cliquables. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const halo = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isTouch()) return
    document.documentElement.classList.add('has-cursor')
    const pos = { x: innerWidth / 2, y: innerHeight / 2 }
    const h = { ...pos }
    let raf = 0
    const lerp = prefersReducedMotion() ? 1 : 0.18
    const move = (e: PointerEvent) => {
      pos.x = e.clientX
      pos.y = e.clientY
      const hot = (e.target as Element)?.closest?.('a, button, [role="slider"], input, select, label, [data-cursor]')
      dot.current?.classList.toggle('is-hot', !!hot)
      halo.current?.classList.toggle('is-hot', !!hot)
    }
    const tick = () => {
      h.x += (pos.x - h.x) * lerp
      h.y += (pos.y - h.y) * lerp
      if (dot.current) dot.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
      if (halo.current) halo.current.style.transform = `translate3d(${h.x}px, ${h.y}px, 0)`
      raf = requestAnimationFrame(tick)
    }
    const leave = () => document.documentElement.classList.add('cursor-out')
    const enter = () => document.documentElement.classList.remove('cursor-out')
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerleave', leave)
    document.addEventListener('pointerenter', enter)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerleave', leave)
      document.removeEventListener('pointerenter', enter)
      document.documentElement.classList.remove('has-cursor')
    }
  }, [])
  return (
    <>
      <div ref={halo} className="cursor-halo" aria-hidden />
      <div ref={dot} className="cursor-dot" aria-hidden />
    </>
  )
}
