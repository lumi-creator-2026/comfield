import { useLayoutEffect, useMemo, useRef } from 'react'
import { gsap } from '../lib/motion'
import { useLang } from '../lib/i18n'
import { prefersReducedMotion } from '../lib/device'
import { SplitTitle } from '../components/SplitTitle'
import { MistSeam } from '../components/MistSeam'
import './around.css'

/**
 * Stylised coast. Real bearings from Bredene; distances on a free
 * logarithmic scale so 500 m and 16 km can share one drawing.
 */
const SIZE = 1000
const C = SIZE / 2
const RMAX = 440
const S = 0.45 // km — log knee
const KM_MAX = 22
const proj = (eastKm: number, northKm: number) => {
  const d = Math.hypot(eastKm, northKm)
  if (d === 0) return [C, C]
  const r = (RMAX * Math.log(1 + d / S)) / Math.log(1 + KM_MAX / S)
  return [C + (eastKm / d) * r, C - (northKm / d) * r]
}
const polar = (km: number, bearingDeg: number) => {
  const b = (bearingDeg * Math.PI) / 180
  return proj(km * Math.sin(b), km * Math.cos(b))
}

// coastline: straight in real space (bearing 60°/240°), passing 0.7 km NW of the house
const P0 = { e: 0.7 * Math.sin((330 * Math.PI) / 180), n: 0.7 * Math.cos((330 * Math.PI) / 180) }
const DIR = { e: Math.sin((60 * Math.PI) / 180), n: Math.cos((60 * Math.PI) / 180) }

export function Around() {
  const { t, lang } = useLang()
  const root = useRef<HTMLElement>(null)

  const geo = useMemo(() => {
    const pts: number[][] = []
    for (let k = -60; k <= 60; k += 0.25) pts.push(proj(P0.e + DIR.e * k, P0.n + DIR.n * k))
    const inside = pts.filter(([x, y]) => Math.hypot(x - C, y - C) <= RMAX + 2)
    const coast = 'M' + inside.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L')
    // sea = everything on the north-west side of the coast, clipped by the outer circle
    const sea = coast + ` A ${RMAX} ${RMAX} 0 0 0 ${inside[0][0].toFixed(1)},${inside[0][1].toFixed(1)} Z`
    const rings = [0.5, 0.7, 7, 16].map((km) => (RMAX * Math.log(1 + km / S)) / Math.log(1 + KM_MAX / S))
    return { coast, sea, rings }
  }, [])

  const fmt = (n: number) => n.toLocaleString(lang === 'en' ? 'en-GB' : lang)
  const points = [
    { key: 'beach', label: t.around.points.beach, dist: '700 m', km: 0.7, b: 330 },
    { key: 'tram', label: t.around.points.tram, dist: '500 m', km: 0.5, b: 15 },
    { key: 'ostend', label: t.around.points.ostend, dist: `${fmt(7)} km`, km: 7, b: 245 },
    { key: 'bruges', label: t.around.points.bruges, dist: `${fmt(16)} km`, km: 16, b: 100 },
  ]

  useLayoutEffect(() => {
    const el = root.current!
    if (prefersReducedMotion) return
    const ctx = gsap.context(() => {
      const paths = el.querySelectorAll<SVGPathElement | SVGCircleElement>('[data-draw]')
      paths.forEach((p) => {
        const len = (p as SVGGeometryElement).getTotalLength()
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len })
      })
      const tl = gsap.timeline({ scrollTrigger: { trigger: el.querySelector('.ar__map'), start: 'top 80%', end: 'center 50%', scrub: 0.8 } })
      tl.to(el.querySelectorAll('[data-draw="coast"]'), { strokeDashoffset: 0, duration: 1, ease: 'none' })
        .from(el.querySelector('.ar__sea'), { opacity: 0, duration: 0.6, ease: 'none' }, 0.2)
        .to(el.querySelectorAll('[data-draw="ring"]'), { strokeDashoffset: 0, duration: 0.8, stagger: 0.12, ease: 'none' }, 0.2)
        .to(el.querySelectorAll('[data-draw="route"]'), { strokeDashoffset: 0, duration: 0.6, stagger: 0.15, ease: 'none' }, 0.5)
        .from(el.querySelectorAll('.ar__pt'), { opacity: 0, scale: 0, transformOrigin: 'center', duration: 0.3, stagger: 0.15, ease: 'none' }, 0.8)
      gsap.from(el.querySelectorAll('.ar__list li'), { y: 30, opacity: 0, stagger: 0.1, scrollTrigger: { trigger: el.querySelector('.ar__list'), start: 'top 85%' } })
    }, el)
    return () => ctx.revert()
  }, [lang])

  return (
    <section className="ar" id="autour" ref={root} data-index="06" data-label={t.around.label}>
      <MistSeam color="var(--surface)" />
      <div className="ar__text">
        <p className="eyebrow">06 — {t.around.label}</p>
        <SplitTitle className="ar__title">
          {t.around.title[0]} <span className="italic">{t.around.title[1]}</span>
        </SplitTitle>
        <p className="ar__intro">{t.around.intro}</p>
        <ul className="ar__list">
          {points.map((p) => (
            <li key={p.key}>
              <span className="ar__l">{p.label}</span>
              <span className="ar__d serif">{p.dist}</span>
            </li>
          ))}
        </ul>
      </div>

      <figure className="ar__map" aria-label={points.map((p) => `${p.label} ${p.dist}`).join(', ')}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-hidden="true">
          <defs>
            <clipPath id="ar-clip">
              <circle cx={C} cy={C} r={RMAX} />
            </clipPath>
            <pattern id="ar-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
              <line x1="0" y1="0" x2="0" y2="10" stroke="currentColor" strokeWidth="1" strokeOpacity="0.22" />
            </pattern>
          </defs>
          <g clipPath="url(#ar-clip)">
            <path className="ar__sea" d={geo.sea} fill="url(#ar-hatch)" />
          </g>
          {geo.rings.map((r, i) => (
            <circle key={i} data-draw="ring" cx={C} cy={C} r={r} className="ar__ring" />
          ))}
          <circle cx={C} cy={C} r={RMAX} className="ar__outer" />
          <path data-draw="coast" d={geo.coast} className="ar__beach" />
          <path data-draw="coast" d={geo.coast} className="ar__coast" />
          {points.map((p) => {
            const [x, y] = polar(p.km, p.b)
            return <path key={p.key} data-draw="route" d={`M${C},${C} L${x.toFixed(1)},${y.toFixed(1)}`} className="ar__route" />
          })}
          {points.map((p) => {
            const [x, y] = polar(p.km, p.b)
            const right = x >= C - 10
            const edge = x > C + 220 // far right: label sits above, anchored to the end
            return (
              <g className="ar__pt" key={p.key}>
                <circle cx={x} cy={y} r={6} />
                <text x={edge ? x + 6 : x + (right ? 16 : -16)} y={edge ? y - 20 : y + 5} textAnchor={edge ? 'end' : right ? 'start' : 'end'}>
                  {p.label} <tspan className="ar__ptd">{p.dist}</tspan>
                </text>
              </g>
            )
          })}
          <g className="ar__home">
            <circle cx={C} cy={C} r={18} className="ar__halo" />
            <circle cx={C} cy={C} r={7} />
            <text x={C} y={C + 50} textAnchor="middle" className="ar__homel">BRUME</text>
          </g>
          <text x={C - 300} y={C - 250} className="ar__sealabel">{t.around.sea}</text>
          <text x={C} y={SIZE - 18} textAnchor="middle" className="ar__scale">N ↑ · éch. log.</text>
        </svg>
      </figure>
    </section>
  )
}
