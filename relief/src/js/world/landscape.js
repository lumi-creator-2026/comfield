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
  RingGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import LandWorker from './landscape.worker.js?worker&inline';
import { buildLandscape } from './landscape-gen.js';
import { GLSL_SKY, sunDir, SUN_AZ, LOW_EL, HIGH_EL } from './sky.js';
import { SIZE, H0, SEEDS_N, GLSL_PLUG, plugSeeds } from './config.js';
import { GLSL_NOISE, GLSL_MEADOW, GLSL_BUMP } from './nature.js';
import { glslShafts } from './light.js';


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

/**
 * Le sol de la surface, et tout ce qu'il sait faire :
 *  - porter l'ombre (exacte) du monolithe, très longue au soleil levant ;
 *  - se fendre : des fissures lumineuses courent du monolithe vers le bord
 *    du bouchon (uCrack), puis le bouchon disparaît (uBreak) — ses éclats
 *    prennent le relais (fracture.js), avec la même matière (define SHARD).
 */
export async function makeLandscape({ isMobile }) {
  const N = isMobile ? 220 : 420;
  const suns = isMobile ? [sunDir(SUN_AZ, LOW_EL)] : [sunDir(SUN_AZ, LOW_EL), sunDir(SUN_AZ, HIGH_EL)];
  const data = await compute({ N, size: SIZE, h0: H0, suns });
  const seeds = plugSeeds().map(([x, z]) => new Vector2(x, z));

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
      uHaze: { value: 1 },
      uShadowH: { value: null },
      uVol: { value: 0 },
      // la fracture
      uCrack: { value: 0 },
      uBreak: { value: 0 },
      uBreakP: { value: 0 },
      uHeat: { value: 0 },
      uSeeds: { value: seeds },
      // le monolithe (boîte englobante) : son ombre portée
      uMonoMin: { value: new Vector3(-4.2, H0, -2.2) },
      uMonoMax: { value: new Vector3(4.2, H0 + 8.4, 2.2) },
      uMonoYaw: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aHeight;
      attribute float aOcc;
      attribute float aShLo;
      attribute float aShHi;
      #ifdef SHARD
      attribute vec3 aRest;
      #endif
      varying vec3 vRest;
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
        #ifdef SHARD
        vRest = aRest;
        vN = normalize(mat3(modelMatrix) * normal);
        #else
        vRest = w.xyz;
        vN = normal;
        #endif
        vOcc = aOcc;
        vSh = mix(aShLo, aShHi, uShMix);
        // variations lentes (pigment, nappes de brume) : calculées par sommet, pas par pixel
        vPig = vn(vRest.xz * 0.045) * 0.6 + vn(vRest.xz * 0.14 + 7.3) * 0.4;
        vDrift = vn(vRest.xz * 0.032 + uTime * vec2(0.045, 0.018)) * 0.65 + vn(vRest.xz * 0.085 - uTime * vec2(0.025, 0.05)) * 0.35;
        // ombres de nuages : de grandes taches qui glissent lentement sur le relief
        vec2 cq = vRest.xz * 0.012 + uTime * vec2(0.021, 0.009);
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
      #ifdef SHARD
      uniform float uDark;
      uniform float uShardGlow;
      #endif
      uniform float uSunInt;
      uniform float uAmb;
      uniform float uExpo;
      uniform float uTime;
      uniform float uFog;
      uniform float uHaze;
      uniform float uShMix;
      uniform float uDpr;
      uniform vec3 uLampPos;
      uniform float uLamp;
      uniform float uCloud;
      uniform float uCrack;
      uniform float uBreak;
      uniform float uBreakP;
      uniform float uHeat;
      uniform vec2 uSeeds[${SEEDS_N}];
      uniform vec3 uMonoMin;
      uniform vec3 uMonoMax;
      uniform float uMonoYaw;
      varying vec3 vW;
      varying vec3 vRest;
      varying vec3 vN;
      varying float vOcc;
      varying float vSh;
      varying float vPig;
      varying float vDrift;
      varying float vCloud;
      ${GLSL_SKY}
      ${GLSL_NOISE}
      ${glslShafts(0, SIZE)}
      ${GLSL_MEADOW}
      ${GLSL_BUMP}
      ${GLSL_PLUG}
      // distance au joint le plus proche entre deux éclats (Voronoï), et à la bordure du bouchon
      float crackDist(vec2 p) {
        float d1 = 1e9, d2 = 1e9;
        vec2 s1 = vec2(0.0);
        for (int i = 0; i < ${SEEDS_N}; i++) {
          float d = distance(p, uSeeds[i]);
          if (d < d1) { d2 = d1; d1 = d; s1 = uSeeds[i]; }
          else if (d < d2) d2 = d;
        }
        // distance au bissecteur (approchée) : (d2² − d1²) / (2 |s2 − s1|) ≈ (d2 − d1) / 2
        return min((d2 - d1) * 0.5, abs(plugDist(p)));
      }
      // l'ombre du monolithe : le rayon vers le soleil traverse-t-il sa boîte ?
      float monoShadow(vec3 p) {
        // dans le repère du monolithe (il est tourné autour de la verticale)
        float cy = cos(uMonoYaw);
        float sy = sin(uMonoYaw);
        p = vec3(cy * p.x - sy * p.z, p.y, sy * p.x + cy * p.z);
        vec3 sd = vec3(cy * uSunDir.x - sy * uSunDir.z, uSunDir.y, sy * uSunDir.x + cy * uSunDir.z);
        vec3 inv = 1.0 / sd;
        vec3 t0 = (uMonoMin - p) * inv;
        vec3 t1 = (uMonoMax - p) * inv;
        vec3 tn = min(t0, t1);
        vec3 tf = max(t0, t1);
        float tN = max(max(tn.x, tn.y), tn.z);
        float tF = min(min(tf.x, tf.y), tf.z);
        float hit = step(max(tN, 0.0), tF);
        // pénombre : plus douce loin de l'objet
        float soft = clamp((tF - max(tN, 0.0)) / (0.35 + max(tN, 0.0) * 0.02), 0.0, 1.0);
        return 1.0 - hit * mix(0.55, 0.88, soft);
      }
      void main() {
        #ifndef SHARD
        // le bouchon est tombé : le sol s'arrête au bord du puits
        if (uBreak > 0.5 && plugDist(vRest.xz) < 0.0) discard;
        #endif
        vec3 n0 = normalize(vN);
        vec3 toCam = cameraPosition - vW;
        float dist = length(toCam);
        vec3 V = toCam / dist;
        vec3 rd = -V;
        float fp = max(length(fwidth(vW)), 1e-4);
        vec2 xz = vRest.xz;
        float m1 = fbmAA(xz * 0.016, fp * 0.016, 3);
        float m2 = fbmAA(xz * 0.06 + 13.1, fp * 0.06, 3);
        float m3 = fbmAA(xz * 0.42 - 4.7, fp * 0.42, 3);
        float m4 = fbmAA(xz * 2.3 + 2.2, fp * 2.3, ${isMobile ? 1 : 2});
        float slope = 1.0 - n0.y;

        // la lande : herbe dorée, creux plus verts, fougères rousses, bruyère
        vec3 meadow = meadowColor(m1, m2, m3 + m4 * 0.5);
        float gh = m3 * 0.5 + m4 * 0.6;

        // la roche des ressauts : des lits horizontaux (grès, schiste), joints et fissures
        // la roche : des lits doux (couleur qui varie d'une strate à l'autre), des arêtes, des coulures
        float sy = vRest.y * 0.72 + m1 * 2.2 + m2 * 1.1 + m3 * 0.3;
        float lh = vnoise(vec2(sy * 1.3, 2.7)) + 0.5;
        vec3 rock = mix(srgb(vec3(0.47, 0.45, 0.42)), srgb(vec3(0.58, 0.51, 0.42)), lh);
        float ridge = 1.0 - abs(fbmAA(xz * 0.55 + vec2(vRest.y * 0.4, 0.0), fp * 0.55, 3) * 2.0);
        rock *= 0.7 + 0.35 * ridge + 0.4 * m4;
        float streak = vnoise(vec2((xz.x + xz.y) * 0.9, vRest.y * 0.12 + sy * 0.2));
        rock *= 0.86 + 0.32 * streak;
        rock = mix(rock, srgb(vec3(0.34, 0.29, 0.24)), smoothstep(0.1, 0.35, m2 + m4 * 0.4) * 0.3);
        // lichens pâles
        rock = mix(rock, srgb(vec3(0.68, 0.65, 0.55)), smoothstep(0.24, 0.4, m3 + m2 * 0.5) * 0.26);
        float rh = ridge * 0.7 + m4 * 0.45 + streak * 0.2;

        // la roche affleure par endroits ; ailleurs, les pentes sont couvertes d'herbe rase
        float rockW = smoothstep(0.22, 0.38, slope + m2 * 0.18 + m3 * 0.06) * smoothstep(-0.12, 0.1, m2 + m3 * 0.6 + slope * 0.4 - 0.12);
        float soilW = smoothstep(0.08, 0.2, slope + m3 * 0.12) * (1.0 - rockW);
        vec3 soil = srgb(vec3(0.42, 0.33, 0.25)) * (0.85 + 0.3 * (m4 + 0.5));
        vec3 albedo = mix(meadow, soil, soilW * 0.7);
        albedo = mix(albedo, rock, rockW);
        float hgt = mix(gh, rh, rockW);

        // relief fin, seulement de près (au loin il ne ferait que scintiller)
        float near = 1.0 - smoothstep(40.0, 150.0, dist);
        vec3 n = bumpNormal(n0, vW, hgt, mix(0.3, 1.6, rockW) * near);

        // lumière : soleil (ombres du relief et des arbres, précalculées), ciel, rebond
        float ndl = max(dot(n, uSunDir), 0.0);
        float sun = ndl * vSh * (1.0 - vCloud * uCloud) * monoShadow(vW);
        vec3 skyAmb = uHorizon * 1.2 + uSunCol * 0.12 + uBase * 0.2;
        skyAmb = mix(vec3(dot(skyAmb, vec3(0.2126, 0.7152, 0.0722))), skyAmb, 0.45);
        float ao = mix(0.5, 1.0, vOcc) * (0.75 + 0.5 * clamp(hgt + 0.5, 0.0, 1.0));
        vec3 bounce = albedo * uSunCol * 0.1 * uSunInt;
        vec3 amb = mix(bounce, skyAmb, 0.5 + 0.5 * n.y) * ao * uAmb;
        vec3 col = albedo * (uSunCol * uSunInt * sun + amb * 1.7);
        // à contre-jour, la lande s'allume (la lumière traverse les herbes)
        float back = max(dot(rd, uSkySun), 0.0);
        col += meadow * uSunCol * pow(back, 6.0) * (1.0 - rockW) * vSh * uSunInt * 0.3 * n0.y;
        col *= uExpo;
        // hautes lumières adoucies, comme sur une pellicule
        col = col / (1.0 + max(col - vec3(0.75), vec3(0.0)) * 0.9);

        // la souris est une lampe : une lumière chaude sur le sol, et le relevé topographique qui apparaît dessous
        vec3 dm = vW - uLampPos;
        float lamp = exp(-dot(dm, dm) / 70.0) * uLamp;
        col += albedo * vec3(1.0, 0.6, 0.32) * lamp * 1.1;

        // la fracture : des fissures partent du monolithe et courent jusqu'au bord du bouchon ;
        // dessous, le cœur de la Terre : elles brûlent orange, la chaleur rougit le sol autour
        if (uCrack > 0.001) {
          float pd = plugDist(xz);
          if (pd < 0.6) {
            float r = length(xz);
            float reach = uCrack * 1.25 * plugR(atan(xz.y, xz.x)) + 0.4;
            float front = smoothstep(reach, reach - 2.2, r);
            float cd = crackDist(xz);
            float w = mix(0.012, 0.085, uCrack) * (0.35 + 1.3 * smoothstep(-0.3, 0.4, vnoise(xz * 2.3 + 4.0)));
            float core = 1.0 - smoothstep(w * 0.3, w, cd);
            float halo = exp(-cd / (0.12 + 0.45 * uCrack));
            vec3 hot = mix(vec3(0.9, 0.16, 0.03), vec3(1.0, 0.48, 0.14), core * core);
            #ifdef SHARD
            // détachés, les éclats refroidissent : la lueur des joints s'éteint en quelques instants
            float cool = 1.0 - smoothstep(0.0, 0.35, uBreakP);
            core *= cool;
            halo *= 0.4 + 0.6 * cool;
            #else
            // le bord du puits reste une lèvre incandescente, fine et rouge
            float lip = smoothstep(0.0, 0.2, uBreakP) * (1.0 - smoothstep(0.06, 0.22, abs(pd))) * (0.6 + 0.6 * vnoise(xz * 4.0));
            core *= 1.0 - smoothstep(0.0, 0.2, uBreakP);
            col += vec3(1.0, 0.26, 0.05) * lip * 1.6 * front;
            #endif
            col = mix(col, col * vec3(0.5, 0.28, 0.2), front * halo * 0.55);
            col += hot * (core * 2.6 + halo * 0.4 * uHeat) * front;
          }
        }

        #ifdef SHARD
        // en tombant, l'éclat quitte le jour ; près du noyau, il rougeoit puis fond
        col = col * uDark + vec3(1.0, 0.32, 0.07) * uShardGlow;
        #endif
        // couleur de l'air dans cette direction (identique au ciel peint à l'horizon)
        vec3 air = uHorizon + skyGlow(rd, uSkySun, uSunCol, uGlow);

        // brume de vallée : brouillard en nappe (intégré le long du regard), qui dérive
        float b = 0.27;
        float ey = exp(-b * max(vW.y, 0.0));
        float ry = rd.y;
        float layer = abs(ry) > 0.01 ? (ey - exp(-b * cameraPosition.y)) / (b * -ry) : dist * ey;
        float mist = 1.0 - exp(-max(layer, 0.0) * 0.024 * mix(0.15, 1.8, vDrift) * uHaze);
        #ifdef SHARD
        mist *= uDark;
        #endif
        col = mix(col, air, mist * 0.85);

        // perspective atmosphérique : les plans lointains se fondent dans le ciel
        float fog = 1.0 - exp(-pow(dist * uHaze / uFog, 2.2));
        // et les rayons du soleil dans la brume
        #ifdef SHARD
        fog *= uDark;
        gl_FragColor = vec4(mix(col, air, fog) + shafts(vW, dist) * uDark, 1.0);
        #else
        gl_FragColor = vec4(mix(col, air, fog) + shafts(vW, dist), 1.0);
        #endif
        #include <colorspace_fragment>
        // tramage invisible : aucun dégradé en escalier
        gl_FragColor.rgb += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
      }`,
  });

  const terrain = new Mesh(geo, material);
  terrain.frustumCulled = false;

  // plaine jusqu'à l'horizon (même matière, hauteur nulle, en pleine lumière)
  // un anneau qui commence au-delà du relief : il ne traverse jamais le puits
  const plainGeo = new RingGeometry(SIZE * 0.42, 4000, 96, 1);
  plainGeo.rotateX(-Math.PI / 2);
  plainGeo.translate(0, -0.05, 0);
  const pc = plainGeo.attributes.position.count;
  plainGeo.setAttribute('aHeight', new BufferAttribute(new Float32Array(pc), 1));
  const ones = () => new BufferAttribute(new Float32Array(pc).fill(1), 1);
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
  const sample = (arr, x, z, out = 0) => {
    const gx = (x + half) / cell;
    const gz = (z + half) / cell;
    if (gx < 0 || gz < 0 || gx >= N || gz >= N) return out;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = arr[j * row + i];
    const b = arr[j * row + i + 1];
    const c = arr[(j + 1) * row + i];
    const d = arr[(j + 1) * row + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
  const ground = (x, z) => sample(data.y, x, z);
  // ce que la vie du sol doit savoir : ensoleillement et creux, à n'importe quel endroit
  const shadeAt = (x, z) => [sample(data.shadowLo, x, z, 1), sample(data.shadowHi, x, z, 1), sample(data.occ, x, z, 1)];

  /**
   * Ombres portées des arbres (soleil bas : elles s'allongent loin sur la lande).
   * Chaque arbre est un cône (hauteur h, rayon r de la couronne) : un point du sol est
   * à l'ombre si le rayon qui le relie au soleil traverse ce cône.
   */
  const bakeShadows = async (trees) => {
    const stamp = new Int32Array(row * row).fill(-1);
    const sets = data.shadowHi === data.shadowLo ? [[data.shadowLo, LOW_EL]] : [[data.shadowLo, LOW_EL], [data.shadowHi, HIGH_EL]];
    let job = 0;
    for (const [arr, el] of sets) {
      const d = sunDir(SUN_AZ, el);
      const sxz = Math.hypot(d[0], d[2]);
      const ax = -d[0] / sxz;
      const az = -d[2] / sxz;
      const tanEl = d[1] / sxz;
      for (let k = 0; k < trees.length; k++) {
        const t = trees[k];
        const L = Math.min(150, t.h / tanEl);
        const id0 = ++job;
        for (let a = -t.r; a < L + t.r; a += cell * 0.7) {
          for (let l = -t.r; l <= t.r; l += cell * 0.7) {
            const x = t.x + ax * a - az * l;
            const z = t.z + az * a + ax * l;
            const gi = Math.round((x + half) / cell);
            const gj = Math.round((z + half) / cell);
            if (gi < 0 || gj < 0 || gi > N || gj > N) continue;
            const id = gj * row + gi;
            if (stamp[id] === id0) continue;
            stamp[id] = id0;
            // position exacte du sommet de la grille, puis hauteur du rayon solaire à l'aplomb de l'arbre
            const px = -half + gi * cell - t.x;
            const pz = -half + gj * cell - t.z;
            const along = px * ax + pz * az;
            const lat = Math.abs(-px * az + pz * ax);
            const hr = along * tanEl + data.y[id] - t.y;
            if (hr < t.h * 0.08 || hr > t.h) continue;
            const cr = t.r * Math.pow(1 - hr / t.h, 0.9) + 0.15;
            if (lat > cr) continue;
            // les aiguilles laissent passer un peu de jour ; bord adouci
            const o = 0.82 * (1 - Math.max(0, (lat - cr * 0.55) / (cr * 0.45)));
            arr[id] *= 1 - o;
          }
        }
        if (k % 120 === 119) await new Promise((r) => setTimeout(r, 0));
      }
    }
    geo.attributes.aShLo.needsUpdate = true;
    geo.attributes.aShHi.needsUpdate = true;
  };

  return { terrain, plain, material, stars, ground, shadeAt, bakeShadows, seeds };
}
