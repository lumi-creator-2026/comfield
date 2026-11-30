import { useEffect, useRef, type ReactElement, cloneElement } from 'react'
import { isTouch, prefersReducedMotion } from '../lib/device'

/** Rend son enfant « magnétique » : il est attiré par le curseur dans un rayon donné. */
export function Magnetic({ children, strength = 0.35 }: { children: ReactElement; strength?: number }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || isTouch() || prefersReducedMotion()) return
    const inner = el.querySelector<HTMLElement>('.btn__label')
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - (r.left + r.width / 2)
      const y = e.clientY - (r.top + r.height / 2)
      el.style.transform = `translate3d(${x * strength}px, ${y * strength}px, 0)`
      if (inner) inner.style.transform = `translate3d(${x * strength * 0.4}px, ${y * strength * 0.4}px, 0)`
    }
    const reset = () => {
      el.style.transform = ''
      if (inner) inner.style.transform = ''
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', reset)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', reset)
    }
  }, [strength])
  return cloneElement(children, { ref, className: `${children.props.className ?? ''} magnetic` })
}
