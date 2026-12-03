import { useEffect, useRef, type ElementType, type ReactNode } from 'react'
import { gsap } from '../lib/motion'
import { prefersReducedMotion } from '../lib/device'
import { useSplit } from '../lib/useSplit'

/** Title split into chars, rising out of a mask when it enters the viewport. */
export function SplitTitle({ as: Tag = 'h2', className = '', children }: { as?: ElementType; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const split = useSplit(ref, 'lines,words,chars')
  useEffect(() => {
    if (!split?.chars || prefersReducedMotion) return
    const tw = gsap.from(split.chars, {
      yPercent: 115,
      rotate: 4,
      stagger: 0.03,
      duration: 1.2,
      scrollTrigger: { trigger: ref.current, start: 'top 85%' },
    })
    return () => {
      tw.scrollTrigger?.kill()
      tw.kill()
    }
  }, [split])
  return (
    <Tag ref={ref} className={`split-title serif ${className}`}>
      {children}
    </Tag>
  )
}
