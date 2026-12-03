import { useEffect, useRef } from 'react'
import { gsap } from '../lib/motion'
import { isTouch } from '../lib/device'
import { useLang } from '../lib/i18n'

/**
 * A small ring that follows the pointer and grows to show a label
 * on elements with data-cursor="view|drag|book".
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const { t } = useLang()

  useEffect(() => {
    if (isTouch || !ref.current) return
    const el = ref.current
    document.documentElement.classList.add('has-cursor')
    const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' })
    let state = ''
    const move = (e: PointerEvent) => {
      xTo(e.clientX)
      yTo(e.clientY)
      const target = (e.target as HTMLElement)?.closest?.<HTMLElement>('[data-cursor], a, button, input')
      const kind = target?.dataset.cursor ?? (target ? 'link' : '')
      if (kind !== state) {
        state = kind
        el.dataset.state = kind
        const map: Record<string, string> = { view: t.cursor.view, drag: t.cursor.drag, book: t.cursor.book }
        if (label.current) label.current.textContent = map[kind] ?? ''
      }
    }
    const down = () => el.classList.add('is-down')
    const up = () => el.classList.remove('is-down')
    const leave = () => el.classList.add('is-hidden')
    const enter = () => el.classList.remove('is-hidden')
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    document.addEventListener('pointerleave', leave)
    document.addEventListener('pointerenter', enter)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      document.removeEventListener('pointerleave', leave)
      document.removeEventListener('pointerenter', enter)
    }
  }, [t])

  if (isTouch) return null
  return (
    <div className="cursor" ref={ref} aria-hidden="true">
      <span className="cursor__ring" />
      <span className="cursor__label" ref={label} />
    </div>
  )
}
