/**
 * LA MONTÉE DES PALIERS — fond de page en WebGL.
 *
 * Quand on passe d'une section à l'autre, la couleur du palier suivant monte
 * par le bas de l'écran comme un terrain : le bord est organique (bruit), et
 * il est précédé de courbes de niveau qui annoncent la couche suivante.
 * Aucune image n'est calculée quand aucune frontière n'est à l'écran.
 */
const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
uniform float uAmp;
uniform vec2 uY;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
out vec4 o;

float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), u.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { v += a * n(p); p *= 2.03; a *= 0.5; }
  return v;
}
float edgeY(float y0, float x, float seed) {
  return y0 + (fbm(vec2(x * 0.0021 / uDpr + seed, uTime * 0.07 + seed * 3.0)) - 0.5) * uAmp * uDpr;
}
// courbes de niveau au-dessus du bord, dans la couleur du palier qui arrive
vec3 contours(vec3 col, vec3 inc, float d, float sp) {
  float u = -d / sp;
  if (u <= 0.0 || u > 4.5) return col;
  float f = abs(fract(u) - 0.5) * sp;
  float line = 1.0 - smoothstep(0.55 * uDpr, 1.6 * uDpr, f);
  float fade = 1.0 - smoothstep(0.0, 4.5, u);
  return mix(col, inc, line * fade * 0.9);
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float d0 = px.y - edgeY(uY.x, px.x, 1.7);
  float d1 = px.y - edgeY(uY.y, px.x, 5.3);
  vec3 col = d1 > 0.0 ? uC2 : (d0 > 0.0 ? uC1 : uC0);
  float sp = 13.0 * uDpr;
  if (d0 < 0.0) col = contours(col, uC1, d0, sp);
  else if (d1 < 0.0) col = contours(col, uC2, d1, sp);
  o = vec4(col, 1.0);
}`;

export function createTerrain(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  // rendu logiciel (pas de carte graphique) : on garde le fond CSS
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && !/[?&]3d\b/.test(location.search)) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(prog, name);
  const U = { res: u('uRes'), time: u('uTime'), dpr: u('uDpr'), amp: u('uAmp'), y: u('uY'), c0: u('uC0'), c1: u('uC1'), c2: u('uC2') };

  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener('resize', resize);

  return {
    /** y0, y1 : frontières à l'écran (px CSS, depuis le haut) ; c0..c2 : couleurs [0..1]. */
    render({ time, y0, y1, c0, c1, c2, amp }) {
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, time);
      gl.uniform1f(U.dpr, dpr);
      gl.uniform1f(U.amp, amp);
      gl.uniform2f(U.y, y0 * dpr, y1 * dpr);
      gl.uniform3fv(U.c0, c0);
      gl.uniform3fv(U.c1, c1);
      gl.uniform3fv(U.c2, c2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
