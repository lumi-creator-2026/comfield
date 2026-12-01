/**
 * LE CIEL ET LA MONTÉE DES PALIERS — fond de page en WebGL.
 *
 * 1. Un ciel peint : dégradé du zénith (couleur du palier) vers une bande
 *    lumineuse à l'horizon, avec le soleil et son halo. Le ciel suit
 *    exactement la caméra de la scène 3D : l'horizon et le soleil sont à
 *    leur vraie place derrière les montagnes.
 * 2. Quand on passe d'une section à l'autre, le palier suivant monte par le
 *    bas de l'écran comme un terrain : le bord est organique (bruit), précédé
 *    de courbes de niveau qui annoncent la couche suivante.
 */
import { GLSL_SKY } from './sky.js';
import { viewport, onViewportResize, finePointer, fitCanvas } from './env.js';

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
uniform vec3 uHor;
uniform float uSky;
uniform vec3 uCamR;
uniform vec3 uCamU;
uniform vec3 uCamF;
uniform vec2 uTan;
uniform vec2 uOff;
uniform vec3 uSun;
uniform vec3 uSunCol;
uniform float uGlow;
uniform float uDisc;
out vec4 o;
${GLSL_SKY}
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
  if (y0 > 1e5) return 1e9;
  return y0 + (fbm(vec2(x * 0.0021 / uDpr + seed, uTime * 0.07 + seed * 3.0)) - 0.5) * uAmp * uDpr;
}
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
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

  // les trois bandes de palier (couleurs linéaires), chacune avec son ciel
  vec3 s0 = uC0, s1 = uC1, s2 = uC2;
  vec3 glow = vec3(0.0);
  if (uSky > 0.0) {
    // direction du regard pour ce pixel (même caméra que la scène 3D, décalage compris)
    vec2 ndc = vec2((px.x / uRes.x - uOff.x) * 2.0 - 1.0, 1.0 - (px.y / uRes.y + uOff.y) * 2.0);
    vec3 rd = normalize(uCamF + ndc.x * uTan.x * uCamR + ndc.y * uTan.y * uCamU);
    // l'horizon est commun à toutes les bandes (et identique à la brume de la scène 3D)
    s0 = mix(uC0, skyColor(rd, uC0, uHor), uSky);
    s1 = mix(uC1, skyColor(rd, uC1, uHor), uSky);
    s2 = mix(uC2, skyColor(rd, uC2, uHor), uSky);
    glow = skyGlow(rd, uSun, uSunCol, uGlow);
    float c = max(dot(rd, uSun), 0.0);
    // le disque, net mais sans crénelage ; près de l'horizon il rougit et se perd dans la brume
    float ang = acos(clamp(dot(rd, uSun), -1.0, 1.0));
    float pxA = 2.0 * uTan.y / uRes.y;
    float disc = 1.0 - smoothstep(0.0195 - pxA, 0.0195 + pxA, ang);
    float haze = smoothstep(-0.036, 0.004, rd.y);
    vec3 discCol = mix(uSunCol * 0.85, vec3(1.0, 0.96, 0.9), 0.6 * haze);
    glow += discCol * disc * uDisc * 1.5 * haze;
    // fins nuages étirés au-dessus de l'horizon : sombres, embrasés près du soleil
    float clouds = smoothstep(0.55, 1.0, uGlow);
    if (clouds > 0.0) {
      float th = asin(clamp(rd.y, -1.0, 1.0));
      // azimut compté depuis le soleil : la couture du repère reste dans le dos du soleil, jamais à l'écran
      vec2 ra = rd.xz / max(length(rd.xz), 1e-4);
      vec2 sb = uSun.xz / max(length(uSun.xz), 1e-4);
      float ph = atan(ra.x * sb.y - ra.y * sb.x, dot(ra, sb));
      float band = smoothstep(0.004, 0.03, th) * (1.0 - smoothstep(0.07, 0.16, th)) * smoothstep(-0.96, -0.6, dot(ra, sb));
      float f = fbm(vec2(ph * 3.2 + uTime * 0.003, th * 58.0 + sin(ph * 5.0) * 0.6));
      float cl = smoothstep(0.5, 0.74, f) * band * clouds;
      vec3 under = uSunCol * (0.1 + 2.0 * pow(c, 24.0));
      float lit = 0.12 + 0.88 * pow(c, 8.0);
      s0 = mix(s0, mix(s0 * 0.62, under, lit), cl * 0.6);
      s1 = mix(s1, mix(s1 * 0.62, under, lit), cl * 0.6);
      s2 = mix(s2, mix(s2 * 0.62, under, lit), cl * 0.6);
      glow *= 1.0 - cl * 0.45 * (1.0 - pow(c, 40.0));
    }
    glow *= uSky;
  }
  vec3 col = d1 > 0.0 ? s2 : (d0 > 0.0 ? s1 : s0);
  float sp = 13.0 * uDpr;
  if (d0 < 0.0) col = contours(col, s1, d0, sp);
  else if (d1 < 0.0) col = contours(col, s2, d1, sp);
  col = toSrgb(col + glow);
  // tramage invisible : aucun dégradé en escalier
  col += (h(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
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
  const U = {};
  for (const name of ['Res', 'Time', 'Dpr', 'Amp', 'Y', 'C0', 'C1', 'C2', 'Hor', 'Sky', 'CamR', 'CamU', 'CamF', 'Tan', 'Off', 'Sun', 'SunCol', 'Glow', 'Disc']) {
    U[name] = gl.getUniformLocation(prog, 'u' + name);
  }

  let dpr = 1;
  const resize = () => {
    const { w, h } = viewport();
    dpr = Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    fitCanvas(canvas, h);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  onViewportResize(resize);

  return {
    /**
     * y0, y1 : frontières à l'écran (px CSS, depuis le haut) ;
     * c0..c2 : couleur de chaque bande (haut du ciel, linéaire) ;
     * sky : caméra, horizon et soleil de la scène 3D (ou null : aplats simples).
     */
    render({ time, y0, y1, c0, c1, c2, amp, sky }) {
      gl.uniform2f(U.Res, canvas.width, canvas.height);
      gl.uniform1f(U.Time, time);
      gl.uniform1f(U.Dpr, dpr);
      gl.uniform1f(U.Amp, amp);
      gl.uniform2f(U.Y, y0 * dpr, y1 * dpr);
      gl.uniform3fv(U.C0, c0);
      gl.uniform3fv(U.C1, c1);
      gl.uniform3fv(U.C2, c2);
      gl.uniform1f(U.Sky, sky ? sky.amount : 0);
      if (sky) {
        gl.uniform3fv(U.CamR, sky.right);
        gl.uniform3fv(U.CamU, sky.up);
        gl.uniform3fv(U.CamF, sky.fwd);
        gl.uniform2fv(U.Tan, sky.tan);
        gl.uniform2fv(U.Off, sky.off);
        gl.uniform3fv(U.Sun, sky.sun);
        gl.uniform3fv(U.SunCol, sky.sunCol);
        gl.uniform3fv(U.Hor, sky.hor);
        gl.uniform1f(U.Glow, sky.glow);
        gl.uniform1f(U.Disc, sky.disc);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
