import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, TextureLoader, Vector2, WebGLRenderer, SRGBColorSpace } from 'three'
import { gsap } from './motion'
import { isTouch, prefersReducedMotion } from './device'

/**
 * One shared WebGL canvas that slides over whichever photo is hovered
 * and renders it with a water ripple centred on the pointer.
 */
const frag = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uMouse;
uniform vec2 uCover;
uniform float uAspect;
uniform float uStrength;
uniform float uTime;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec2 p = vec2((uv.x - uMouse.x) * uAspect, uv.y - uMouse.y);
  float d = length(p);
  float wave = sin(d * 38.0 - uTime * 5.0) * exp(-d * 5.0);
  vec2 dir = p / max(d, 1e-4);
  vec2 off = dir * wave * 0.018 * uStrength;
  off += vec2(sin(uv.y * 9.0 + uTime * 1.2), cos(uv.x * 7.0 + uTime)) * 0.004 * uStrength;
  vec2 tuv = (uv + off - 0.5) * uCover + 0.5;
  vec4 c = vec4(texture2D(uTex, tuv + off * 0.4).r, texture2D(uTex, tuv).g, texture2D(uTex, tuv - off * 0.4).b, 1.0);
  c.rgb *= 1.0 + wave * 0.06 * uStrength;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`

class Ripple {
  private renderer?: WebGLRenderer
  private scene = new Scene()
  private cam = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1)
  private mat?: ShaderMaterial
  private loader = new TextureLoader()
  private cache = new Map<string, Texture>()
  private target: HTMLElement | null = null
  private running = false

  private ensure() {
    if (this.renderer) return
    const canvas = document.createElement('canvas')
    canvas.className = 'ripple-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    document.body.appendChild(canvas)
    this.renderer = new WebGLRenderer({ canvas, alpha: false, antialias: false, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.mat = new ShaderMaterial({
      uniforms: {
        uTex: { value: null },
        uMouse: { value: new Vector2(0.5, 0.5) },
        uCover: { value: new Vector2(1, 1) },
        uAspect: { value: 1 },
        uStrength: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
      fragmentShader: frag,
    })
    this.scene.add(new Mesh(new PlaneGeometry(1, 1), this.mat))
  }

  private tex(src: string) {
    let t = this.cache.get(src)
    if (!t) {
      t = this.loader.load(src)
      t.colorSpace = SRGBColorSpace
      this.cache.set(src, t)
    }
    return t
  }

  private tick = () => {
    if (!this.running || !this.target || !this.renderer || !this.mat) return
    const r = this.target.getBoundingClientRect()
    const c = this.renderer.domElement
    c.style.transform = `translate3d(${r.left}px, ${r.top}px, 0)`
    const w = Math.round(r.width), h = Math.round(r.height)
    if (c.width !== Math.round(w * this.renderer.getPixelRatio()) || c.height !== Math.round(h * this.renderer.getPixelRatio()))
      this.renderer.setSize(w, h)
    const u = this.mat.uniforms
    u.uTime.value += 1 / 60
    u.uAspect.value = w / h
    const img = (u.uTex.value as Texture | null)?.image as HTMLImageElement | undefined
    if (img?.width) {
      const ia = img.width / img.height, ea = w / h
      u.uCover.value.set(ea > ia ? 1 : ea / ia, ea > ia ? ia / ea : 1)
    }
    this.renderer.render(this.scene, this.cam)
  }

  attach(el: HTMLElement, src: string) {
    if (isTouch || prefersReducedMotion) return () => {}
    const enter = (e: PointerEvent) => {
      this.ensure()
      const t = this.tex(src)
      this.target = el
      this.mat!.uniforms.uTex.value = t
      this.move(e)
      if (!this.running) {
        this.running = true
        gsap.ticker.add(this.tick)
      }
      gsap.to(this.renderer!.domElement, { opacity: 1, duration: 0.3, overwrite: true })
      gsap.to(this.mat!.uniforms.uStrength, { value: 1, duration: 1.2, overwrite: true })
    }
    const leave = () => {
      if (this.target !== el) return
      gsap.to(this.mat!.uniforms.uStrength, { value: 0, duration: 1.2, overwrite: true })
      gsap.to(this.renderer!.domElement, {
        opacity: 0, duration: 0.6, delay: 0.6, overwrite: true,
        onComplete: () => {
          if (this.target === el) {
            this.running = false
            gsap.ticker.remove(this.tick)
          }
        },
      })
    }
    const move = (e: PointerEvent) => this.move(e)
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointermove', move)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointermove', move)
    }
  }

  private move(e: PointerEvent) {
    if (!this.target || !this.mat) return
    const r = this.target.getBoundingClientRect()
    gsap.to(this.mat.uniforms.uMouse.value, { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height, duration: 0.6, ease: 'power2.out' })
  }
}

export const ripple = new Ripple()
