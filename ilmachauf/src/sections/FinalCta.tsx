import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { SITE } from '../config/site'
import { createQuad } from '../components/glQuad'
import { prefersReducedMotion } from '../lib/device'
import { PhoneIcon } from '../components/Buttons'
import { Magnetic } from '../components/Magnetic'

const NOISE = /* glsl */ `
uniform vec2 uRes; uniform float uTime;
varying vec2 vUv;
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec2 mod289(vec2 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec3 permute(vec3 x){ return mod289(((x*34.0)+1.0)*x); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0); m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5; vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
void main(){
  vec2 p = vUv * vec2(uRes.x / uRes.y, 1.0) * 1.4;
  float t = uTime * 0.06;
  float n = snoise(p + vec2(t, -t * 1.7)) * 0.5 + snoise(p * 2.1 - vec2(t * 2.0, t)) * 0.25 + snoise(p * 4.3 + t * 3.0) * 0.125;
  float w = n * 0.5 + 0.5;
  float y = vUv.y;
  vec3 black = vec3(0.039, 0.039, 0.047);
  vec3 copper = vec3(0.47, 0.22, 0.07);
  vec3 amber = vec3(1.0, 0.54, 0.24);
  vec3 col = mix(black, copper, smoothstep(0.05, 0.75, (1.0 - y) * 0.9 + w * 0.45));
  col = mix(col, amber, smoothstep(0.62, 1.05, (1.0 - y) * 0.7 + w * 0.55) * 0.9);
  col *= 0.86 + 0.14 * smoothstep(0.0, 1.0, w);
  float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (g - 0.5) * 0.035;
  gl_FragColor = vec4(col, 1.0);
}`

function AmberField() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const quad = createQuad(c, NOISE, 1)
    if (!quad) return
    const reduced = prefersReducedMotion()
    let raf = 0
    let visible = false
    const t0 = performance.now()
    const frame = () => {
      quad.gl.uniform1f(quad.u('uTime'), reduced ? 12 : (performance.now() - t0) / 1000)
      quad.draw()
      if (visible && !reduced) raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) raf = requestAnimationFrame(frame)
    })
    io.observe(c)
    const ro = new ResizeObserver(() => {
      quad.resize()
      frame()
    })
    ro.observe(c)
    return () => {
      io.disconnect()
      ro.disconnect()
      cancelAnimationFrame(raf)
      quad.dispose()
    }
  }, [])
  return <canvas ref={ref} className="cta__field" aria-hidden />
}

type Status = 'idle' | 'sending' | 'ok' | 'err'

export function FinalCta() {
  const { t, lang } = useI18n()
  const f = t.cta.form
  const [status, setStatus] = useState<Status>('idle')

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>
    if (!SITE.formEndpoint) {
      const need = f.needs[data.need as keyof typeof f.needs] ?? data.need
      const body = `${f.name}: ${data.name}\n${f.phone}: ${data.phone}\n${f.zip}: ${data.zip}\n${f.need}: ${need}\n(${lang.toUpperCase()})`
      location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(`${t.quote} — ${need} — ${data.zip}`)}&body=${encodeURIComponent(body)}`
      setStatus('ok')
      return
    }
    setStatus('sending')
    try {
      const r = await fetch(SITE.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ ...data, lang }) })
      setStatus(r.ok ? 'ok' : 'err')
    } catch {
      setStatus('err')
    }
  }

  return (
    <section className="cta" id="devis" aria-labelledby="cta-title" tabIndex={-1}>
      <AmberField />
      <div className="cta__inner">
        <div className="cta__left">
          <h2 className="display display--xl" id="cta-title">
            {t.cta.title}
          </h2>
          <p className="cta__sub">{t.cta.sub}</p>
          <Magnetic strength={0.2}>
            <a className="cta__phone" href={`tel:${SITE.phone.e164}`} data-cursor>
              <span className="btn__label">
                <PhoneIcon />
                {SITE.phone.display}
              </span>
            </a>
          </Magnetic>
          <p className="cta__avail">
            <span className="dot dot--live" aria-hidden /> {t.footer.hoursText}
          </p>
        </div>
        <form className="form" onSubmit={submit} aria-describedby="form-privacy">
          <div className="field">
            <input id="f-name" name="name" required autoComplete="name" placeholder=" " />
            <label htmlFor="f-name">{f.name}</label>
          </div>
          <div className="field">
            <input id="f-phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" pattern="[0-9+ ()./-]{8,}" placeholder=" " />
            <label htmlFor="f-phone">{f.phone}</label>
          </div>
          <div className="field">
            <input id="f-zip" name="zip" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="postal-code" placeholder=" " />
            <label htmlFor="f-zip">{f.zip}</label>
          </div>
          <fieldset className="needs">
            <legend>{f.need}</legend>
            {(Object.keys(f.needs) as (keyof typeof f.needs)[]).map((k, i) => (
              <label key={k} className="need">
                <input type="radio" name="need" value={k} defaultChecked={i === 0} />
                <span>{f.needs[k]}</span>
              </label>
            ))}
          </fieldset>
          <button className="btn btn--dark form__submit" type="submit" disabled={status === 'sending'}>
            <span className="btn__label">{status === 'sending' ? f.sending : f.submit} →</span>
          </button>
          <p className="form__status" role="status" aria-live="polite">
            {status === 'ok' && f.ok}
            {status === 'err' && f.err}
          </p>
          <p className="form__privacy" id="form-privacy">
            {f.privacy}
          </p>
        </form>
      </div>
    </section>
  )
}
