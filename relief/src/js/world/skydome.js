/**
 * LE CIEL — une sphère collée à la caméra, toujours au fond de l'image.
 *
 * Dégradé du zénith vers une bande lumineuse à l'horizon, le disque du
 * soleil (net, rougi et noyé dans la brume quand il touche l'horizon), son
 * halo et de fins nuages étirés, embrasés du côté du soleil. Les mêmes
 * fonctions (sky.js) colorent la brume du paysage : l'horizon est continu.
 *
 * La même matière sert à l'environnement des objets (reflets du monolithe),
 * rendu une fois en cube : l'aube se reflète dans le verre orange.
 */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { GLSL_SKY } from './sky.js';

export function makeSkyDome({ uniforms: TU }) {
  const uniforms = {
    uTop: { value: new Color('#08080a') },
    uHorizon: TU.uHorizon,
    uSunCol: TU.uSunCol,
    uSkySun: TU.uSkySun,
    uGlow: TU.uGlow,
    uTime: TU.uTime,
    uDisc: { value: 1 },
    uClouds: { value: 1 },
    uUnder: { value: new Color('#120a07') },
  };
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // la rotation seule : le ciel suit la caméra, il est toujours à l'infini
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunCol;
      uniform vec3 uSkySun;
      uniform vec3 uUnder;
      uniform float uGlow;
      uniform float uTime;
      uniform float uDisc;
      uniform float uClouds;
      varying vec3 vDir;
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
      void main() {
        vec3 rd = normalize(vDir);
        vec3 col = skyColor(rd, uTop, uHorizon);
        // sous l'horizon (jamais vu, sauf au bord du monde) : la plaine dans la brume
        col = mix(col, mix(uHorizon, uUnder, 0.35), smoothstep(-0.005, -0.08, rd.y));
        vec3 glow = skyGlow(rd, uSkySun, uSunCol, uGlow);
        float c = max(dot(rd, uSkySun), 0.0);
        // le disque : net mais sans crénelage ; près de l'horizon il rougit et se perd dans la brume
        float ang = acos(clamp(dot(rd, uSkySun), -1.0, 1.0));
        float aa = max(fwidth(ang), 1e-4);
        float disc = 1.0 - smoothstep(0.0195 - aa, 0.0195 + aa, ang);
        float haze = smoothstep(-0.036, 0.004, rd.y);
        vec3 discCol = mix(uSunCol * 0.85, vec3(1.0, 0.96, 0.9), 0.6 * haze);
        glow += discCol * disc * uDisc * 2.4 * haze;
        // fins nuages étirés au-dessus de l'horizon : sombres, embrasés près du soleil
        float th = asin(clamp(rd.y, -1.0, 1.0));
        vec2 ra = rd.xz / max(length(rd.xz), 1e-4);
        vec2 sb = uSkySun.xz / max(length(uSkySun.xz), 1e-4);
        float ph = atan(ra.x * sb.y - ra.y * sb.x, dot(ra, sb));
        float band = smoothstep(0.004, 0.03, th) * (1.0 - smoothstep(0.08, 0.2, th)) * smoothstep(-0.96, -0.5, dot(ra, sb));
        float f = fbm(vec2(ph * 3.2 + uTime * 0.004, th * 52.0 + sin(ph * 5.0) * 0.6));
        float cl = smoothstep(0.5, 0.74, f) * band * uClouds;
        vec3 under = uSunCol * (0.12 + 2.2 * pow(c, 24.0));
        float lit = 0.12 + 0.88 * pow(c, 8.0);
        col = mix(col, mix(col * 0.6, under, lit), cl * 0.65);
        glow *= 1.0 - cl * 0.45 * (1.0 - pow(c, 40.0));
        gl_FragColor = vec4(col + glow, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const geo = new SphereGeometry(1, 48, 24);
  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return {
    mesh,
    uniforms,
    /** Une copie pour le rendu de l'environnement (même matière, donc même ciel). */
    envMesh: () => {
      const m = new Mesh(geo, material);
      m.frustumCulled = false;
      return m;
    },
    dir: new Vector3(),
  };
}
