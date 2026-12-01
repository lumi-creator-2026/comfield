/**
 * LE PAYSAGE — sculpté une seule fois (dans un Web Worker), puis presque
 * gratuit à afficher.
 *
 * La lumière est traitée comme un peintre la traiterait :
 *  - un soleil bas, dont les ombres portées (douces, précalculées pour deux
 *    hauteurs puis fondues) traversent les vallées et raccourcissent à mesure
 *    qu'on monte ;
 *  - des ombres colorées (plus rouges, jamais grises) et une lumière de ciel
 *    plus forte sur les replats ;
 *  - un liseré de lumière sur les crêtes à contre-jour ;
 *  - des courbes de niveau éclairées (méthode Tanaka) : claires face au
 *    soleil, sombres à l'ombre — la carte prend du volume comme une gravure ;
 *  - une brume de vallée qui dérive lentement, et une perspective
 *    atmosphérique qui fond les plans lointains exactement dans le ciel.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import LandWorker from './landscape.worker.js?worker&inline';
import { buildLandscape } from './landscape-gen.js';
import { GLSL_SKY, sunDir, SUN_AZ, LOW_EL, HIGH_EL } from './sky.js';

const SIZE = 340;

/** Sans worker (politique de sécurité stricte) : calcul par tranches de 8 ms. */
async function runSliced(opts) {
  const it = buildLandscape(opts);
  for (;;) {
    const t0 = performance.now();
    let s;
    do s = it.next();
    while (!s.done && performance.now() - t0 < 6);
    if (s.done) return s.value;
    await new Promise((r) => setTimeout(r, 0));
  }
}

function compute(opts) {
  return new Promise((resolve) => {
    let done = false;
    let w = null;
    const fallback = () => {
      if (done) return;
      done = true;
      w?.terminate();
      runSliced(opts).then(resolve);
    };
    // le prototype hébergé interdit les workers : on calcule directement par tranches
    if (import.meta.env.VITE_NO_WORKER) {
      fallback();
      return;
    }
    try {
      w = new LandWorker();
      w.onmessage = (e) => {
        if (done) return;
        done = true;
        w.terminate();
        resolve(e.data);
      };
      w.onerror = fallback;
      w.postMessage(opts);
      setTimeout(fallback, 9000);
    } catch {
      fallback();
    }
  });
}

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export async function makeLandscape({ peak, isMobile }) {
  const STEP = peak / 6;
  const N = isMobile ? 220 : 420;
  const suns = isMobile ? [sunDir(SUN_AZ, LOW_EL)] : [sunDir(SUN_AZ, LOW_EL), sunDir(SUN_AZ, HIGH_EL)];
  const data = await compute({ N, size: SIZE, peak, suns });

  /* ── géométrie ── */
  const geo = new PlaneGeometry(SIZE, SIZE, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, data.y[i]);
  geo.setAttribute('aHeight', new BufferAttribute(data.raw, 1));
  geo.setAttribute('aOcc', new BufferAttribute(data.occ, 1));
  geo.setAttribute('aShLo', new BufferAttribute(data.shadowLo, 1));
  geo.setAttribute('aShHi', new BufferAttribute(data.shadowHi, 1));
  geo.computeVertexNormals();

  const material = new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uBase: { value: new Color('#0a0a0c') },
      uLine: { value: new Color('#ff5a1f') },
      uHorizon: { value: new Color('#3b1408') },
      uSunCol: { value: new Color('#ff6d30') },
      uSunDir: { value: new Vector3(...sunDir(SUN_AZ, LOW_EL)) },
      uSkySun: { value: new Vector3(...sunDir(SUN_AZ, 0)) },
      uGlow: { value: 1 },
      uSunInt: { value: 1.2 },
      uAmb: { value: 0.62 },
      uExpo: { value: 1 },
      uShMix: { value: 0 },
      uTime: { value: 0 },
      uMouse: { value: new Vector2(999, 999) },
      uBump: { value: 0 },
      uLamp: { value: 0 },
      uLampPos: { value: new Vector3(999, -99, 999) },
      uCloud: { value: 0.6 },
      uDpr: { value: 1 },
      uFog: { value: 215 },
    },
    vertexShader: /* glsl */ `
      attribute float aHeight;
      attribute float aOcc;
      attribute float aShLo;
      attribute float aShHi;
      uniform vec2 uMouse;
      uniform float uBump;
      uniform float uShMix;
      uniform float uTime;
      varying vec3 vW;
      varying vec3 vN;
      varying float vOcc;
      varying float vSh;
      varying float vPig;
      varying float vDrift;
      varying float vCloud;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), u.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        // le relief se soulève sous la souris (jamais sur le sommet)
        vec2 d = w.xz - uMouse;
        float g = exp(-dot(d, d) / 70.0) * smoothstep(8.0, 12.0, length(w.xz)) * uBump;
        float lift = g * ${STEP.toFixed(2)};
        w.y += lift;
        vec2 grad = -2.0 * d / 70.0 * lift;
        vN = normalize(normal - vec3(grad.x, 0.0, grad.y));
        vOcc = aOcc;
        vSh = mix(aShLo, aShHi, uShMix);
        // variations lentes (pigment, nappes de brume) : calculées par sommet, pas par pixel
        vPig = vn(w.xz * 0.045) * 0.6 + vn(w.xz * 0.14 + 7.3) * 0.4;
        vDrift = vn(w.xz * 0.032 + uTime * vec2(0.045, 0.018)) * 0.65 + vn(w.xz * 0.085 - uTime * vec2(0.025, 0.05)) * 0.35;
        // ombres de nuages : de grandes taches qui glissent lentement sur le relief
        vec2 cq = w.xz * 0.012 + uTime * vec2(0.021, 0.009);
        vCloud = smoothstep(0.5, 0.78, vn(cq) * 0.7 + vn(cq * 2.3 + 4.1) * 0.3);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uLine;
      uniform vec3 uHorizon;
      uniform vec3 uSunCol;
      uniform vec3 uSunDir;
      uniform vec3 uSkySun;
      uniform float uGlow;
      uniform float uSunInt;
      uniform float uAmb;
      uniform float uExpo;
      uniform float uTime;
      uniform float uFog;
      uniform float uDpr;
      uniform vec3 uLampPos;
      uniform float uLamp;
      uniform float uCloud;
      varying vec3 vW;
      varying vec3 vN;
      varying float vOcc;
      varying float vSh;
      varying float vPig;
      varying float vDrift;
      varying float vCloud;
      ${GLSL_SKY}
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float iso(float f, float px) {
        float w = max(fwidth(f), 1e-4);
        float g = abs(fract(f - 0.5) - 0.5) / (w * px * uDpr);
        // au loin, les lignes se resserrent : on les efface au lieu de les laisser scintiller
        return (1.0 - min(g, 1.0)) * (1.0 - smoothstep(0.12, 0.45, w * uDpr));
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 toCam = cameraPosition - vW;
        float dist = length(toCam);
        vec3 V = toCam / dist;
        vec3 rd = -V;
        float alt = clamp(vW.y / ${peak.toFixed(1)}, 0.0, 1.0);

        // pigment : la matière varie un peu, comme une couche peinte à la main
        vec3 albedo = mix(uBase, uLine, 0.05 + 0.1 * alt + (vPig - 0.5) * 0.06);

        // lumière : ciel (plus forte sur les replats) + soleil (ombres portées précalculées)
        float ndl = clamp((dot(n, uSunDir) + 0.2) / 1.2, 0.0, 1.0);
        float sun = ndl * vSh * (1.0 - vCloud * uCloud);
        float skyL = 0.62 + 0.38 * n.y;
        // ombres d'un peintre : chaudes (pêche, brique), jamais grises
        vec3 tint = mix(vec3(1.0, 0.68, 0.56), vec3(1.0), clamp(sun * 2.2, 0.0, 1.0));
        vec3 col = albedo * (uAmb * skyL * mix(0.7, 1.0, vOcc) * tint + uSunCol * sun * uSunInt) * uExpo;

        // liseré de lumière sur les crêtes, quand on regarde vers le soleil
        float back = max(dot(rd, uSkySun), 0.0);
        float rim = pow(1.0 - max(dot(n, V), 0.0), 6.0) * back * back * smoothstep(0.985, 0.75, n.y);
        col += uSunCol * rim * 0.3 * (1.0 - smoothstep(60.0, 160.0, dist));

        // courbes de niveau éclairées (Tanaka) : plus vives face au soleil, plus sourdes à l'ombre
        vec2 g = n.xz;
        float gl = length(g);
        vec2 sxz = normalize(uSunDir.xz);
        float face = gl > 0.02 ? dot(g / gl, sxz) : 0.0;
        float lit = smoothstep(-0.6, 0.6, face) * mix(0.35, 1.0, vSh);
        vec3 lineCol = mix(uLine * 0.68, mix(uLine, uSunCol, 0.2) * 1.18, lit);
        float fade = 1.0 - smoothstep(70.0, 190.0, dist);
        float major = iso(vW.y / ${STEP.toFixed(2)} + 0.5, 1.3);
        float minor = iso(vW.y / ${(STEP / 2).toFixed(2)} + 0.25, 0.85);
        // la souris est une lampe : elle réchauffe le sol et révèle les courbes autour d'elle
        vec3 dm = vW - uLampPos;
        float lamp = exp(-dot(dm, dm) / 70.0) * uLamp;
        float fine = iso(vW.y / ${(STEP / 4).toFixed(2)} + 0.125, 0.7);
        col += uLine * lamp * 0.28;
        lineCol = mix(lineCol, mix(uLine, vec3(1.0, 0.8, 0.6), 0.28) * 1.3, lamp);
        col = mix(col, lineCol, clamp((minor * (0.12 + 0.5 * lamp) + major * 0.8 + fine * 0.28 * lamp) * fade, 0.0, 1.0));

        // couleur de l'air dans cette direction (identique au ciel peint à l'horizon)
        vec3 air = uHorizon + skyGlow(rd, uSkySun, uSunCol, uGlow);

        // brume de vallée : brouillard en nappe (intégré le long du regard), qui dérive
        float b = 0.27;
        float ey = exp(-b * max(vW.y, 0.0));
        float ry = rd.y;
        float layer = abs(ry) > 0.01 ? (ey - exp(-b * cameraPosition.y)) / (b * -ry) : dist * ey;
        float mist = 1.0 - exp(-max(layer, 0.0) * 0.024 * mix(0.15, 1.8, vDrift));
        col = mix(col, air, mist * 0.85);

        // perspective atmosphérique : les plans lointains se fondent dans le ciel
        float fog = 1.0 - exp(-pow(dist / uFog, 2.2));
        gl_FragColor = vec4(mix(col, air, fog), 1.0);
        #include <colorspace_fragment>
        // tramage invisible : aucun dégradé en escalier
        gl_FragColor.rgb += (h2(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
      }`,
  });

  const terrain = new Mesh(geo, material);
  terrain.frustumCulled = false;

  // plaine jusqu'à l'horizon (même matière, hauteur nulle, en pleine lumière)
  const plainGeo = new PlaneGeometry(4000, 4000, 1, 1);
  plainGeo.rotateX(-Math.PI / 2);
  plainGeo.translate(0, -0.05, 0);
  plainGeo.setAttribute('aHeight', new BufferAttribute(new Float32Array(4), 1));
  const ones = () => new BufferAttribute(new Float32Array([1, 1, 1, 1]), 1);
  plainGeo.setAttribute('aOcc', ones());
  plainGeo.setAttribute('aShLo', ones());
  plainGeo.setAttribute('aShHi', ones());
  const plain = new Mesh(plainGeo, material);
  plain.renderOrder = -1;

  /* ── étoiles : elles scintillent, et s'effacent près de l'horizon et de l'aube ── */
  const starCount = isMobile ? 320 : 900;
  const sp = new Float32Array(starCount * 3);
  const seed = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const th = hash(i, 1.3) * Math.PI * 2;
    const ph = 0.03 + Math.pow(hash(i, 7.7), 0.8) * 1.3;
    const rr = 520;
    sp[i * 3] = Math.cos(th) * Math.cos(ph) * rr;
    sp[i * 3 + 1] = Math.sin(ph) * rr;
    sp[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * rr;
    seed[i] = hash(i, 3.1);
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new Float32BufferAttribute(sp, 3));
  starGeo.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const stars = new Points(
    starGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.8 }, uDpr: { value: 1 }, uSkySun: material.uniforms.uSkySun },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uOpacity;
        uniform float uDpr;
        uniform vec3 uSkySun;
        varying float vA;
        void main() {
          vec3 d = normalize(position);
          float tw = 0.65 + 0.35 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0);
          float horizon = smoothstep(0.04, 0.3, d.y);
          float dawn = 1.0 - pow(max(dot(d, uSkySun), 0.0), 3.0);
          vA = uOpacity * tw * horizon * dawn * (0.35 + 0.65 * aSeed);
          gl_PointSize = (1.1 + aSeed * aSeed * 1.9) * uDpr;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = (1.0 - smoothstep(0.35, 1.0, d)) * vA;
          gl_FragColor = vec4(vec3(1.0, 0.95, 0.9), a);
        }`,
    })
  );
  stars.frustumCulled = false;

  /** Altitude du sol (interpolée) en (x, z) : la caméra ne traverse jamais le relief. */
  const row = N + 1;
  const cell = SIZE / N;
  const half = SIZE / 2;
  const hy = data.y;
  const ground = (x, z) => {
    const gx = (x + half) / cell;
    const gz = (z + half) / cell;
    if (gx < 0 || gz < 0 || gx >= N || gz >= N) return 0;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = hy[j * row + i];
    const b = hy[j * row + i + 1];
    const c = hy[(j + 1) * row + i];
    const d = hy[(j + 1) * row + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };

  return { terrain, plain, material, stars, ground };
}
