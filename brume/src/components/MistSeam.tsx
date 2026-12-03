import { useLayoutEffect, useRef } from 'react'
import { gsap } from '../lib/motion'
import { mistNoiseUrl } from '../lib/noiseTexture'
import { prefersReducedMotion } from '../lib/device'

/**
 * Transition between two sections: the next section's colour rises
 * through an fbm noise mask, like brume rolling over the page.
 */
export function MistSeam({ color = 'var(--bg)' }: { color?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    const url = mistNoiseUrl()
    el.style.setProperty('--noise', `url(${url})`)
    if (prefersReducedMotion) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { '--mx': '0px', '--my': '0px', scaleY: 0.4 },
        {
          '--mx': '-260px',
          '--my': '-120px',
          scaleY: 1,
          ease: 'none',
          scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'top 30%', scrub: true },
        },
      )
    })
    return () => ctx.revert()
  }, [])
  return (
    <div className="mist-seam" ref={ref} aria-hidden="true">
      <i className="mist-seam__solid" style={{ background: color }} />
      <i className="mist-seam__noise" style={{ background: color }} />
      <i className="mist-seam__noise is-b" style={{ background: color }} />
    </div>
  )
}
