// Moteur « photo en relief » : chaque vraie photo est rendue en 2,5D grâce à sa
// carte de profondeur (estimée par IA). Avancer = dolly qui agrandit davantage
// l'avant-plan que le fond ; la souris/le doigt font légèrement tourner la tête.

const VERT = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uMix, uBlur, uFade, uGrain;
uniform vec2 uMouse;
uniform sampler2D uTex0, uDep0, uTex1, uDep1;
uniform vec4 uCam0, uCam1;   // panX, panY, zoom, overscan
uniform vec4 uFoc0, uFoc1;   // focusX, focusY, imageAspect, depthGain
uniform vec4 uPar0, uPar1;   // kFar, kNear, parallax, depthGamma

vec2 coverScale(float ia, float os){
  float sa = uRes.x / uRes.y;
  vec2 s = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  return s / os;
}

vec3 layer(sampler2D tex, sampler2D dep, vec2 sc, vec4 cam, vec4 foc, vec4 par){
  vec2 scale = coverScale(foc.z, cam.w);
  vec2 center = 0.5 + cam.xy * (0.5 - scale * 0.5);
  vec2 b = center + (sc - 0.5) * scale;
  vec2 f = foc.xy;
  vec2 m = uMouse * par.z * scale;
  vec2 u = f + (b - f) / (1.0 + cam.z * mix(par.x, par.y, 0.5));
  for (int i = 0; i < 6; i++) {
    float d = pow(clamp(texture2D(dep, u).r * foc.w, 0.0, 1.0), par.w);
    float g = 1.0 + cam.z * mix(par.x, par.y, d);
    u = f + (b - m * (d - 0.35) - f) / g;
  }
  u = clamp(u, 0.001, 0.999);
  vec3 c = texture2D(tex, u).rgb;
  if (uBlur > 0.001) {
    vec2 dir = (u - f) * uBlur * 0.06;
    c = (c + texture2D(tex, clamp(u - dir, 0.0, 1.0)).rgb + texture2D(tex, clamp(u - dir * 2.0, 0.0, 1.0)).rgb
           + texture2D(tex, clamp(u - dir * 3.0, 0.0, 1.0)).rgb + texture2D(tex, clamp(u - dir * 4.0, 0.0, 1.0)).rgb) / 5.0;
  }
  return c;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec2 sc = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  vec3 c = layer(uTex0, uDep0, sc, uCam0, uFoc0, uPar0);
  if (uMix > 0.001) {
    vec3 c1 = layer(uTex1, uDep1, sc, uCam1, uFoc1, uPar1);
    // fondu doux qui révèle d'abord les zones sombres (comme une lumière qui s'allume)
    float l = dot(c1, vec3(0.3, 0.59, 0.11));
    float t = smoothstep(0.0, 1.0, clamp(uMix * 1.35 - (1.0 - l) * 0.35, 0.0, 1.0));
    c = mix(c, c1, t);
  }
  // étalonnage léger : contraste, noirs profonds
  c = pow(c, vec3(1.06));
  c = (c - 0.5) * 1.05 + 0.5;
  // vignette
  vec2 q = sc - 0.5;
  c *= 1.0 - dot(q, q) * 0.9;
  // grain argentique
  c += (hash(sc * uRes + fract(uTime) * 91.0) - 0.5) * uGrain;
  c = mix(c, vec3(0.03, 0.03, 0.025), uFade);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`

const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  lin: (t) => t,
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'))
  } catch {
    return false
  }
}

export class Stage {
  constructor(canvas, { lowPower = false } = {}) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL indisponible')
    this.gl = gl
    this.dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2)
    this.cache = new Map()
    this.layers = [null, null]
    this.mix = 0
    this.blur = 0
    this.fade = 1
    this.mouse = { x: 0, y: 0, tx: 0, ty: 0 }
    this.tweens = new Set()
    this.onFrame = null
    this.t0 = performance.now()
    this._build()
    this._resize = this.resize.bind(this)
    window.addEventListener('resize', this._resize)
    this.resize()
    this._loop = this._loop.bind(this)
    this.raf = requestAnimationFrame(this._loop)
  }

  _build() {
    const gl = this.gl
    const sh = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      return s
    }
    const pr = gl.createProgram()
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(pr)
    gl.useProgram(pr)
    this.pr = pr
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(pr, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    this.u = {}
    for (const n of ['uRes', 'uTime', 'uMix', 'uBlur', 'uFade', 'uGrain', 'uMouse', 'uTex0', 'uDep0', 'uTex1', 'uDep1', 'uCam0', 'uCam1', 'uFoc0', 'uFoc1', 'uPar0', 'uPar1'])
      this.u[n] = gl.getUniformLocation(pr, n)
    gl.uniform1i(this.u.uTex0, 0)
    gl.uniform1i(this.u.uDep0, 1)
    gl.uniform1i(this.u.uTex1, 2)
    gl.uniform1i(this.u.uDep1, 3)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.w = w
    this.h = h
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)
  }

  _tex(img) {
    const gl = this.gl
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img) // lève une erreur si l'image est bloquée
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }

  // Charge une scène (photo + profondeur) ; mis en cache
  load(scene) {
    if (this.cache.has(scene.id)) return this.cache.get(scene.id)
    const img = (src) =>
      new Promise((res, rej) => {
        const i = new Image()
        i.decoding = 'async'
        i.onload = () => res(i)
        i.onerror = rej
        i.src = src
      })
    const p = Promise.all([img(scene.img), img(scene.depth)]).then(([im, dm]) => {
      const c = document.createElement('canvas')
      c.width = dm.naturalWidth
      c.height = dm.naturalHeight
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(dm, 0, 0)
      const data = g.getImageData(0, 0, c.width, c.height).data
      return {
        scene,
        tex: this._tex(im),
        dep: this._tex(dm),
        aspect: im.naturalWidth / im.naturalHeight,
        depth: { w: c.width, h: c.height, data },
      }
    })
    this.cache.set(scene.id, p)
    return p
  }

  makeLayer(res, cam = {}) {
    const s = res.scene
    return {
      res,
      cam: { x: 0, y: 0, z: 0, os: 1.1, fx: s.focus?.[0] ?? 0.5, fy: s.focus?.[1] ?? 0.5, ...s.cam, ...cam },
    }
  }

  show(res, cam) {
    this.layers[0] = this.makeLayer(res, cam)
    return this.layers[0]
  }

  // ——— tweens ———
  tween(obj, to, dur = 1, e = 'inOut') {
    // remplace les tweens en cours sur les mêmes propriétés du même objet
    for (const tw of this.tweens) if (tw.obj === obj) for (const k of Object.keys(to)) delete tw.to[k]
    return new Promise((resolve) => {
      const from = {}
      for (const k of Object.keys(to)) from[k] = obj[k]
      this.tweens.add({ obj, from, to: { ...to }, t0: performance.now(), dur: dur * 1000, e: ease[e] || ease.inOut, resolve })
    })
  }
  stopTweens(obj) {
    for (const tw of this.tweens) if (!obj || tw.obj === obj) (this.tweens.delete(tw), tw.resolve())
  }

  // Transition vers une autre scène : on avance dans la photo courante, fondu, on arrive dans la suivante
  async go(res, { cam = {}, through = null, dur = 2.2, fromZ = 0.55 } = {}) {
    const cur = this.layers[0]
    const next = this.makeLayer(res, { ...cam, z: fromZ })
    this.layers[1] = next
    const to = cam.z ?? 0
    const pIn = cur
      ? this.tween(cur.cam, { z: cur.cam.z + 0.9, ...(through ? { fx: through[0], fy: through[1] } : {}) }, dur * 0.75, 'in')
      : Promise.resolve()
    this.tween(this, { blur: 1 }, dur * 0.45, 'in').then(() => this.tween(this, { blur: 0 }, dur * 0.6, 'out'))
    await new Promise((r) => setTimeout(r, dur * 350))
    this.tween(this, { mix: 1 }, dur * 0.55, 'inOut')
    await this.tween(next.cam, { z: to }, dur, 'out')
    await pIn
    this.layers[0] = next
    this.layers[1] = null
    this.mix = 0
    return next
  }

  // ——— projection d'un point de la photo vers l'écran (pour les repères) ———
  depthAt(res, u, v) {
    const { w, h, data } = res.depth
    const x = Math.min(w - 1, Math.max(0, Math.round(u * (w - 1))))
    const y = Math.min(h - 1, Math.max(0, Math.round(v * (h - 1))))
    return data[(y * w + x) * 4] / 255
  }
  project(layer, u, v) {
    if (!layer) return null
    const { res, cam } = layer
    const s = res.scene
    const par = { kf: 0.35, kn: 1.15, px: 0.035, gamma: 1, gain: 1, ...s.par }
    const sa = this.w / this.h
    const ia = res.aspect
    let sx = sa > ia ? 1 : sa / ia
    let sy = sa > ia ? ia / sa : 1
    sx /= cam.os
    sy /= cam.os
    const cx = 0.5 + cam.x * (0.5 - sx * 0.5)
    const cy = 0.5 + cam.y * (0.5 - sy * 0.5)
    const d = Math.pow(Math.min(1, this.depthAt(res, u, v) * par.gain), par.gamma)
    const g = 1 + cam.z * (par.kf + (par.kn - par.kf) * d)
    const bx = cam.fx + (u - cam.fx) * g + this.mouse.x * par.px * sx * (d - 0.35)
    const by = cam.fy + (v - cam.fy) * g + this.mouse.y * par.px * sy * (d - 0.35)
    return { x: ((bx - cx) / sx + 0.5) * this.w, y: ((by - cy) / sy + 0.5) * this.h, d }
  }
  // Point de la photo au centre de l'écran (pour avancer « là où l'on regarde »)
  centerUV(layer) {
    const { res, cam } = layer
    const sa = this.w / this.h
    const ia = res.aspect
    const sx = (sa > ia ? 1 : sa / ia) / cam.os
    const sy = (sa > ia ? ia / sa : 1) / cam.os
    return [0.5 + cam.x * (0.5 - sx * 0.5), 0.5 + cam.y * (0.5 - sy * 0.5)]
  }

  _bindLayer(i, L) {
    const gl = this.gl
    const s = L.res.scene
    const par = { kf: 0.35, kn: 1.15, px: 0.035, gamma: 1, gain: 1, ...s.par }
    gl.activeTexture(gl.TEXTURE0 + i * 2)
    gl.bindTexture(gl.TEXTURE_2D, L.res.tex)
    gl.activeTexture(gl.TEXTURE1 + i * 2)
    gl.bindTexture(gl.TEXTURE_2D, L.res.dep)
    const c = L.cam
    gl.uniform4f(this.u['uCam' + i], c.x, c.y, c.z, c.os)
    gl.uniform4f(this.u['uFoc' + i], c.fx, c.fy, L.res.aspect, par.gain)
    gl.uniform4f(this.u['uPar' + i], par.kf, par.kn, par.px, par.gamma)
  }

  _loop(now) {
    this.raf = requestAnimationFrame(this._loop)
    for (const tw of this.tweens) {
      const k = Math.min(1, (now - tw.t0) / tw.dur)
      const e = tw.e(k)
      for (const key of Object.keys(tw.to)) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e
      if (k >= 1) {
        this.tweens.delete(tw)
        tw.resolve()
      }
    }
    const m = this.mouse
    m.x += (m.tx - m.x) * 0.06
    m.y += (m.ty - m.y) * 0.06
    if (!this.layers[0]) return
    const gl = this.gl
    const t = (now - this.t0) / 1000
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height)
    gl.uniform1f(this.u.uTime, t)
    gl.uniform1f(this.u.uMix, this.layers[1] ? this.mix : 0)
    gl.uniform1f(this.u.uBlur, this.blur)
    gl.uniform1f(this.u.uFade, this.fade)
    gl.uniform1f(this.u.uGrain, 0.045)
    gl.uniform2f(this.u.uMouse, m.x, m.y)
    this._bindLayer(0, this.layers[0])
    this._bindLayer(1, this.layers[1] || this.layers[0])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.onFrame?.(t)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this._resize)
    this.tweens.clear()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
