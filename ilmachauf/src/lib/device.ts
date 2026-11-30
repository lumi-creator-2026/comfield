export type Tier = 'high' | 'low' | 'none'

export const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const isTouch = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(hover: none), (pointer: coarse)').matches

/** 'none' = pas de WebGL · 'soft' = rendu logiciel (SwiftShader, llvmpipe…) · 'gpu'. */
function probeWebGL(): 'none' | 'soft' | 'gpu' {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return 'none'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return /swiftshader|llvmpipe|software|basic render/i.test(r) ? 'soft' : 'gpu'
  } catch {
    return 'none'
  }
}

/** high : 3D complète · low : 3D allégée (mobile) · none : image fixe pré-rendue. */
export function detectTier(): Tier {
  if (typeof window === 'undefined') return 'none'
  const forced = new URLSearchParams(location.search).get('tier')
  if (forced === 'high' || forced === 'low' || forced === 'none') return forced
  // Pas de GPU (WebGL logiciel) = appareil faible : image fixe plutôt qu'une 3D saccadée.
  if (probeWebGL() !== 'gpu') return 'none'
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return 'none'
  const mem = nav.deviceMemory ?? 4
  const cores = nav.hardwareConcurrency ?? 4
  if (mem <= 2 || cores <= 2) return 'none'
  const small = Math.min(innerWidth, innerHeight) < 768
  if (small || mem <= 4 || cores <= 4) return 'low'
  return 'high'
}
