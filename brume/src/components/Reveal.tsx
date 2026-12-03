import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap } from '../lib/motion'
import { prefersReducedMotion } from '../lib/device'

/** Fades/rises its direct children in when they enter the viewport. */
export function Reveal({ children, className = '', as: Tag = 'div', stagger = 0.08 }: { children: ReactNode; className?: string; as?: 'div' | 'ul' | 'p'; stagger?: number }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (prefersReducedMotion) return
    const el = ref.current!
    const ctx = gsap.context(() => {
      gsap.from(el.children, { y: 36, opacity: 0, stagger, duration: 1.2, scrollTrigger: { trigger: el, start: 'top 88%' } })
    }, el)
    return () => ctx.revert()
  }, [stagger])
  const T = Tag as 'div'
  return (
    <T ref={ref as React.RefObject<HTMLDivElement>} className={className}>
      {children}
    </T>
  )
}
