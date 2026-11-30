/** Mini-moteur WebGL plein cadre (sans three.js) pour les shaders 2D légers. */
export type Quad = {
  gl: WebGLRenderingContext
  prog: WebGLProgram
  u: (name: string) => WebGLUniformLocation | null
  draw: () => void
  resize: () => void
  /** `lose` : libère aussi le contexte (uniquement si le canvas est détruit). */
  dispose: (lose?: boolean) => void
}

export function createQuad(canvas: HTMLCanvasElement, frag: string, dprMax = 1.5): Quad | null {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false, alpha: true })
  if (!gl) return null
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s))
    return s
  }
  const prog = gl.createProgram()!
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }'))
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision highp float;\n' + frag))
  gl.linkProgram(prog)
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'p')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const cache = new Map<string, WebGLUniformLocation | null>()
  const u = (n: string) => {
    if (!cache.has(n)) cache.set(n, gl.getUniformLocation(prog, n))
    return cache.get(n)!
  }
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, dprMax)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.uniform2f(u('uRes'), w, h)
  }
  resize()
  return {
    gl,
    prog,
    u,
    resize,
    draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4),
    dispose: (lose = false) => {
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      if (lose) gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
