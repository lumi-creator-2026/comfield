import { useEffect, useRef, type ElementType, type ReactNode } from 'react'
import { gsap } from '../lib/smooth'
import { splitLines } from '../lib/splitLines'
import { prefersReducedMotion } from '../lib/device'

/** Texte révélé ligne par ligne au scroll (lignes mesurées, recalculées au resize). */
export function RevealText({
  as: Tag = 'p',
  children,
  className,
  delay = 0,
  immediate = false,
  id,
}: {
  as?: ElementType
  children: string
  className?: string
  delay?: number
  immediate?: boolean
  id?: string
}) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) return
    let tween: gsap.core.Tween | null = null
    let played = false
    const build = () => {
      tween?.kill()
      el.dataset.text = children
      const lines = splitLines(el)
      if (played) return
      gsap.set(lines, { yPercent: 110, rotate: 2 })
      tween = gsap.to(lines, {
        yPercent: 0,
        rotate: 0,
        duration: 1.1,
        ease: 'expo.out',
        stagger: 0.09,
        delay,
        paused: immediate,
        scrollTrigger: immediate ? undefined : { trigger: el, start: 'top 88%', once: true },
        onComplete: () => {
          played = true
        },
      })
      if (immediate) el.addEventListener('reveal', () => tween?.play(), { once: true })
    }
    build()
    let w = innerWidth
    const onResize = () => {
      if (Math.abs(innerWidth - w) < 40) return
      w = innerWidth
      build()
    }
    addEventListener('resize', onResize)
    return () => {
      removeEventListener('resize', onResize)
      tween?.scrollTrigger?.kill()
      tween?.kill()
    }
  }, [children, delay, immediate])
  return (
    <Tag ref={ref} className={className} id={id}>
      {children}
    </Tag>
  )
}

/** Fondu + montée générique pour des blocs. */
export function Rise({ children, className, as: Tag = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: ElementType; delay?: number }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const t = gsap.fromTo(
      el,
      { y: 40, opacity: 0 },
      { y: 0, opacity: 1, duration: 1.2, delay, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } },
    )
    return () => {
      t.scrollTrigger?.kill()
      t.kill()
    }
  }, [delay])
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}
