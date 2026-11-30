import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { Photo } from '../components/Photo'
import { RevealText } from '../components/Reveal'
import { gsap } from '../lib/smooth'
import { createQuad } from '../components/glQuad'
import { isTouch, prefersReducedMotion } from '../lib/device'
import type { PhotoSlot } from '../lib/photos'

/** Ordre et format de chaque vignette (portrait / paysage selon la photo). */
const SLOTS: { slot: PhotoSlot; portrait: boolean }[] = [
  { slot: 'realisation-ballon', portrait: true },
  { slot: 'coulisses-camionnette', portrait: false },
  { slot: 'coulisses-pompe-toit', portrait: true },
  { slot: 'coulisses-showroom', portrait: false },
  { slot: 'realisation-brique', portrait: true },
]

const DISTORT = /* glsl */ `
uniform sampler2D uTex; uniform vec2 uMouse, uRes, uImg; uniform float uAmt, uTime;
varying vec2 vUv;
vec2 cover(vec2 uv){ float rs = uRes.x/uRes.y, ri = uImg.x/uImg.y;
  vec2 s = rs > ri ? vec2(1.0, ri/rs) : vec2(rs/ri, 1.0); return (uv - 0.5) * s + 0.5; }
void main(){
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 m = vec2(uMouse.x, uMouse.y);
  float d = distance(uv * vec2(uRes.x/uRes.y, 1.0), m * vec2(uRes.x/uRes.y, 1.0));
  float ripple = sin(d * 28.0 - uTime * 4.0) * exp(-d * 4.0);
  vec2 dir = normalize(uv - m + 1e-4);
  vec2 off = dir * ripple * 0.018 * uAmt + vec2(0.0, sin(uv.x * 9.0 + uTime) * 0.004 * uAmt);
  vec2 c = cover(uv + off);
  float r = texture2D(uTex, cover(uv + off * 1.25)).r;
  float g = texture2D(uTex, c).g;
  float b = texture2D(uTex, cover(uv + off * 0.75)).b;
  gl_FragColor = vec4(r, g, b, 1.0);
}`

/** Distorsion WebGL au survol : un canvas est créé à la demande au-dessus de l'image. */
function useDistortion(card: React.RefObject<HTMLDivElement>) {
  useEffect(() => {
    const el = card.current
    if (!el || isTouch() || prefersReducedMotion()) return
    let canvas: HTMLCanvasElement | null = null
    let quad: ReturnType<typeof createQuad> = null
    let raf = 0
    const s = { amt: 0, target: 0, mx: 0.5, my: 0.5, t0: performance.now() }
    const loop = () => {
      if (!quad) return
      s.amt += (s.target - s.amt) * 0.08
      const { gl, u } = quad
      gl.uniform1f(u('uAmt'), s.amt)
      gl.uniform1f(u('uTime'), (performance.now() - s.t0) / 1000)
      gl.uniform2f(u('uMouse'), s.mx, s.my)
      quad.draw()
      if (s.target === 0 && s.amt < 0.01) {
        canvas!.style.opacity = '0'
        raf = 0
        return
      }
      raf = requestAnimationFrame(loop)
    }
    const init = () => {
      const img = el.querySelector('img')
      if (!img || !img.complete || !img.naturalWidth) return false
      canvas = document.createElement('canvas')
      canvas.className = 'distort'
      canvas.setAttribute('aria-hidden', 'true')
      el.querySelector('.photo')!.appendChild(canvas)
      quad = createQuad(canvas, DISTORT)
      if (!quad) return false
      const { gl, u } = quad
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      gl.uniform2f(u('uImg'), img.naturalWidth, img.naturalHeight)
      return true
    }
    const enter = () => {
      if (!quad && !init()) return
      quad!.resize()
      canvas!.style.opacity = '1'
      s.target = 1
      if (!raf) raf = requestAnimationFrame(loop)
    }
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      s.mx = (e.clientX - r.left) / r.width
      s.my = (e.clientY - r.top) / r.height
    }
    const leave = () => (s.target = 0)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      quad?.dispose(true)
      canvas?.remove()
    }
  }, [card])
}

function Slide({ slot, title, i, portrait }: { slot: PhotoSlot; title: string; i: number; portrait: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useDistortion(ref)
  return (
    <div className={`slide ${portrait ? 'slide--portrait' : ''}`} ref={ref} data-cursor>
      <Photo slot={slot} alt={title} sizes="(min-width: 960px) 46vw, 82vw" />
      <div className="slide__cap">
        <span className="slide__n">{String(i + 1).padStart(2, '0')}</span>
        <span>{title}</span>
      </div>
    </div>
  )
}

export function Backstage() {
  const { t } = useI18n()
  const section = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersReducedMotion() || matchMedia('(max-width: 899px)').matches) return
    const ctx = gsap.context(() => {
      const dist = () => track.current!.scrollWidth - innerWidth
      gsap.to(track.current, {
        x: () => -dist(),
        ease: 'none',
        scrollTrigger: { trigger: section.current, start: 'top top', end: () => `+=${dist()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
      })
    })
    return () => ctx.revert()
  }, [])

  return (
    <section ref={section} className="backstage" aria-labelledby="backstage-title">
      <div className="backstage__track" ref={track}>
        <div className="backstage__intro">
          <p className="eyebrow">{t.backstage.eyebrow}</p>
          <RevealText as="h2" className="display display--lg" id="backstage-title">
            {t.backstage.title}
          </RevealText>
          <span className="backstage__arrow" aria-hidden>
            →
          </span>
        </div>
        {SLOTS.map((s, i) => (
          <Slide key={s.slot} slot={s.slot} portrait={s.portrait} title={t.backstage.items[i]} i={i} />
        ))}
      </div>
    </section>
  )
}
