/**
 * LE NOYAU — tout au fond du puits, un cœur incandescent.
 *
 *  - Une boule de roche en fusion : des plaques de croûte sombre qui dérivent,
 *    séparées par des coutures brûlantes ; elle respire et pulse lentement,
 *    entourée d'un halo de chaleur ; quelques braises montent.
 *  - Sa lumière bat sur les parois, au rythme du cœur.
 *  - Le mot « relief » en 3D, à la place exacte du mot géant du pied de page :
 *    une face crème et quatre couches aux couleurs de la marque, posées l'une
 *    derrière l'autre. Il se détache en silhouette sur la lueur du noyau ; ses
 *    couches se décalent en vraie parallaxe quand la souris bouge.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  FrontSide,
  Group,
  IcosahedronGeometry,
  LineCurve3,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H0 } from './config.js';
import { K } from './strata.js';
import { state } from '../state.js';

const { degToRad } = MathUtils;
export const CORE_D = 136; // m
export const CORE_R = 3.8;
const U = 0.01;

const GLSL_N3 = /* glsl */ `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm3(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n3(p); p = p * 2.02 + vec3(1.7, 9.2, 4.1); a *= 0.5; } return v; }
`;

/** Le mot « relief » en tubes, d'après les tracés exacts du logo (centré, 1 unité = 100 unités du logo). */
function wordGeometry(radial, arcSeg) {
  const R = 0.3;
  const P = (x, y) => new Vector3((x - 1233) * U, -(y - 340) * U, 0);
  const lines = [
    [693, 520, 693, 293],
    [773, 293, 800, 293],
    [866, 406, 1066, 406],
    [1147, 160, 1147, 520],
    [1253, 293, 1253, 520],
    [1346, 406, 1546, 406],
    [1667, 520, 1667, 267],
    [1747, 187, 1773, 187],
    [1607, 313, 1740, 313],
  ];
  const arcs = [
    [773, 373, 80, 180, 270],
    [966, 406, 100, 0, -315],
    [1446, 406, 100, 0, -315],
    [1747, 267, 80, 180, 270],
  ];
  const parts = [];
  const cap = (v) => {
    const g = new SphereGeometry(R, radial, Math.max(6, radial / 2));
    g.translate(v.x, v.y, v.z);
    parts.push(g);
  };
  for (const [x1, y1, x2, y2] of lines) {
    const a = P(x1, y1);
    const b = P(x2, y2);
    parts.push(new TubeGeometry(new LineCurve3(a, b), 1, R, radial, false));
    cap(a);
    cap(b);
  }
  for (const [cx, cy, r, a0, a1] of arcs) {
    const pts = [];
    for (let i = 0; i <= 32; i++) {
      const t = degToRad(a0 + (a1 - a0) * (i / 32));
      pts.push(P(cx + r * Math.cos(t), cy + r * Math.sin(t)));
    }
    parts.push(new TubeGeometry(new CatmullRomCurve3(pts), arcSeg, R, radial, false));
    cap(pts[0]);
    cap(pts[pts.length - 1]);
  }
  parts.forEach((g) => {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  });
  return mergeGeometries(parts);
}

export function makeCore({ isMobile, uniforms: TU, strata }) {
  const group = new Group();
  group.visible = false;
  const center = new Vector3(0, H0 - CORE_D * K, 0);
  const pulse = { value: 0 };
  // uHeat : le cœur s'emballe (un choix dans le formulaire, l'envoi, la main qui s'approche)
  const heatU = { value: 0 };
  const visU = { value: 1 };

  /* ── Le cœur ── */
  const core = new Mesh(
    new IcosahedronGeometry(CORE_R, isMobile ? 5 : 6),
    new ShaderMaterial({
      toneMapped: false,
      uniforms: { uTime: TU.uTime, uPulse: pulse, uHeat: heatU, uVis: visU },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPulse;
        uniform float uHeat;
        varying vec3 vW;
        varying vec3 vN;
        varying vec3 vP;
        ${GLSL_N3}
        void main() {
          vec3 dir = normalize(position);
          float n = fbm3(dir * 2.2 + vec3(0.0, uTime * 0.05, 0.0));
          vec3 p = position + normal * ((n - 0.5) * 0.42 + uPulse * 0.16 + uHeat * 0.12);
          vP = position;
          vec4 w = modelMatrix * vec4(p, 1.0);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPulse;
        uniform float uHeat;
        uniform float uVis;
        varying vec3 vW;
        varying vec3 vN;
        varying vec3 vP;
        ${GLSL_N3}
        void main() {
          vec3 dir = normalize(vP);
          // la croûte dérive : un bruit replié sur lui-même, qui coule lentement
          vec3 q = dir * 2.4 + vec3(0.0, uTime * 0.05, uTime * 0.02);
          float w1 = fbm3(q + fbm3(q * 1.7 + uTime * 0.035) * 1.5);
          float fw = max(fwidth(w1), 1e-4);
          // les plaques de croûte, sombres ; entre elles, des coutures de roche en fusion
          float d = abs(w1 - 0.5);
          float seam = 1.0 - smoothstep(0.0, 0.016 + fw * 1.5, d);
          float glow = exp(-d * 18.0);
          float grain = fbm3(dir * 14.0);
          vec3 V = normalize(cameraPosition - vW);
          float ndv = max(dot(normalize(vN), V), 0.0);
          float rim = pow(1.0 - ndv, 3.0);
          float beat = (0.75 + 0.5 * uPulse) * (1.0 + uHeat);
          // la croûte : du basalte presque noir, rougi de l'intérieur près des coutures
          vec3 col = vec3(0.05, 0.012, 0.006) * (0.6 + 0.8 * grain) + vec3(0.5, 0.07, 0.012) * glow * beat;
          // les coutures : jaune-orangé au centre, orange vif autour (sans brûler au blanc)
          col += mix(vec3(1.5, 0.32, 0.05), vec3(2.3, 0.95, 0.22), seam) * (seam * 0.85 + glow * 0.25) * beat;
          // le bord : la chaleur qui déborde de la sphère
          col += vec3(0.9, 0.2, 0.04) * rim * beat;
          // l'air chaud du puits : de loin, le cœur se fond dans la brume ; il n'apparaît jamais d'un coup
          float fogD = (1.0 - exp(-length(vW - cameraPosition) * 0.017)) * 0.5;
          vec3 air = vec3(0.22, 0.06, 0.015);
          col = mix(air, mix(col, air, fogD), uVis);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    })
  );
  core.position.copy(center);
  group.add(core);

  /* ── Le halo de chaleur ── */
  const halo = new Mesh(
    new PlaneGeometry(CORE_R * 6, CORE_R * 6),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: FrontSide,
      toneMapped: false,
      uniforms: { uPulse: pulse, uHeat: heatU, uVis: visU, uC: { value: new Vector3() }, uR: { value: CORE_R } },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uPulse;
        uniform float uHeat;
        uniform float uVis;
        uniform vec3 uC;
        uniform float uR;
        varying vec3 vW;
        void main() {
          // distance du rayon de vue au centre du cœur : une couronne qui s'éteint vers l'extérieur
          vec3 rd = normalize(vW - cameraPosition);
          vec3 oc = uC - cameraPosition;
          float b = length(oc - rd * dot(oc, rd)) / uR;
          float outside = smoothstep(0.92, 1.04, b) * smoothstep(3.0, 2.2, b);
          float a = exp(-(b - 1.0) * 2.4) * outside * 0.42 * (0.75 + 0.5 * uPulse);
          a += exp(-(b - 1.0) * 0.9) * outside * 0.08;
          // l'air chaud du puits : de loin, le cœur se fond dans la brume ; il n'apparaît jamais d'un coup
          float fogD = (1.0 - exp(-length(vW - cameraPosition) * 0.017)) * 0.5;
          a *= (1.0 + uHeat * 1.2) * uVis * (1.0 - fogD);
          gl_FragColor = vec4(vec3(1.0, 0.33, 0.07) * a, a);
        }`,
    })
  );
  halo.position.copy(center);
  halo.material.uniforms.uC.value.copy(center);
  group.add(halo);

  /* ── Sa lumière, qui bat sur les parois et sur le mot ── */
  const light = new PointLight('#ff6a2a', 0, 120, 1.2);
  light.position.copy(center).add(new Vector3(0, CORE_R + 1.5, 0));
  group.add(light);

  /* ── Des braises qui montent ── */
  const NE = isMobile ? 60 : 140;
  const seeds = new Float32Array(NE * 4);
  for (let i = 0; i < NE; i++) {
    const a = Math.random() * Math.PI * 2;
    seeds.set([Math.cos(a) * CORE_R * (0.3 + Math.random() * 0.8), Math.sin(a) * CORE_R * (0.3 + Math.random() * 0.8), Math.random(), 0.4 + Math.random() * 0.8], i * 4);
  }
  const eGeo = new BufferGeometry();
  eGeo.setAttribute('position', new BufferAttribute(new Float32Array(NE * 3), 3));
  eGeo.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  const embersU = { uTime: TU.uTime, uDpr: { value: 1 }, uBase: { value: center.y + CORE_R * 0.6 }, uVis: visU };
  const embers = new Points(
    eGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true, // (alpha 0 : ajout pur, ONE + ONE)
      toneMapped: false,
      uniforms: embersU,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uTime;
        uniform float uDpr;
        uniform float uBase;
        uniform float uVis;
        varying float vA;
        void main() {
          float life = fract(uTime * 0.07 * aSeed.w + aSeed.z);
          vec3 p = vec3(aSeed.x, uBase + life * 24.0, aSeed.y);
          p.xz *= 1.0 + life * 1.4;
          p.x += sin(uTime * 0.9 + aSeed.z * 40.0) * life * 1.8;
          p.z += cos(uTime * 0.7 + aSeed.z * 30.0) * life * 1.8;
          vA = smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.5, 1.0, life)) * (0.6 + 0.4 * sin(uTime * 9.0 + aSeed.z * 60.0)) * uVis;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.6 + aSeed.w * 2.2) * uDpr * clamp(16.0 / -mv.z, 0.4, 2.4);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(2.4, 0.9, 0.25) * exp(-d * d * 5.0) * vA, 0.0);
        }`,
    })
  );
  embers.frustumCulled = false;
  group.add(embers);

  /* ── L'envoi du formulaire : le cœur répond, une gerbe de braises jaillit ── */
  const NB = isMobile ? 70 : 140;
  const bSeed = new Float32Array(NB * 4);
  for (let i = 0; i < NB; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    bSeed.set([Math.cos(a) * s, Math.abs(u) * 0.8 + 0.2, Math.sin(a) * s, 0.5 + Math.random()], i * 4);
  }
  const bGeo = new BufferGeometry();
  bGeo.setAttribute('position', new BufferAttribute(new Float32Array(NB * 3), 3));
  bGeo.setAttribute('aSeed', new BufferAttribute(bSeed, 4));
  const burstU = { uT: { value: 99 }, uDpr: embersU.uDpr, uC: { value: center.clone() }, uR: { value: CORE_R } };
  const burst = new Points(
    bGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true, // (alpha 0 : ajout pur, ONE + ONE)
      toneMapped: false,
      uniforms: burstU,
      vertexShader: /* glsl */ `
        attribute vec4 aSeed;
        uniform float uT;
        uniform float uDpr;
        uniform vec3 uC;
        uniform float uR;
        varying float vA;
        void main() {
          float t = uT * aSeed.w;
          // projetées hors de la croûte, freinées par l'air, puis emportées par la chaleur qui monte
          float r = uR + 17.0 * (1.0 - exp(-t * 1.4));
          vec3 p = uC + normalize(aSeed.xyz) * r + vec3(0.0, t * t * 1.1, 0.0);
          vA = (1.0 - smoothstep(0.6, 2.6, t)) * smoothstep(0.0, 0.05, t);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (2.6 + aSeed.w * 3.2) * uDpr * clamp(18.0 / -mv.z, 0.5, 2.8) * (1.0 - 0.5 * smoothstep(0.3, 2.4, t));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vec3(2.6, 1.0, 0.3) * exp(-d * d * 5.0) * vA, 0.0);
        }`,
    })
  );
  burst.frustumCulled = false;
  burst.visible = false;
  group.add(burst);
  let kick = 0;
  let near = 0;
  let lastPh = 0;
  let lastBeat = state.coreBeat || 0;
  let lastBurst = state.coreBurst || 0;
  const scr = new Vector3();

  /* ── Le mot « relief » en 3D ── */
  const word = new Group();
  const inner = new Group();
  word.add(inner);
  const wGeo = wordGeometry(isMobile ? 12 : 16, isMobile ? 40 : 48);
  const lGeo = wordGeometry(isMobile ? 8 : 10, isMobile ? 32 : 40);
  const LAYERS = ['#FF5A1F', '#D9481A', '#9A3510', '#5A1C07'];
  const layers = LAYERS.map((hex, k) => {
    const m = new Mesh(lGeo, new MeshStandardMaterial({ color: hex, roughness: 0.45, metalness: 0, emissive: new Color(hex), emissiveIntensity: 0.12 }));
    m.renderOrder = 4 - k;
    inner.add(m);
    return m;
  });
  const face = new Mesh(wGeo, new MeshPhysicalMaterial({ color: '#F4F1EC', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.55, emissive: '#F4F1EC', emissiveIntensity: 0.14 }));
  inner.add(face);
  const dot = new Mesh(
    new SphereGeometry(0.37, isMobile ? 24 : 40, isMobile ? 16 : 28),
    new MeshPhysicalMaterial({ color: '#FF5A1F', roughness: 0.25, clearcoat: 1, emissive: '#c2300a', emissiveIntensity: 0.6, envMapIntensity: 0.4 })
  );
  dot.position.set((1253 - 1233) * U, -(173 - 340) * U, 0.05);
  inner.add(dot);
  word.visible = false;
  group.add(word);
  const wordLight = new PointLight('#ffe2cc', 0, 40, 1.4);
  word.add(wordLight);
  wordLight.position.set(-3, 3, 7);

  // un point de l'écran (NDC) → la scène, à une distance donnée devant la caméra
  const fwd = new Vector3();
  const tmp = new Vector3();
  const ndcTo = (x, y, camera, D, out) => {
    tmp.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    camera.getWorldDirection(fwd);
    return out.copy(camera.position).addScaledVector(tmp, D / Math.max(0.2, tmp.dot(fwd)));
  };
  const L = new Vector3();
  const Rr = new Vector3();
  const Cc = new Vector3();
  const par = new Vector2();

  const update = ({ dt, time, camera, dpr, pointer, wordRect, visible }) => {
    // il n'apparaît qu'à l'approche du fond, en sortant de la brume
    const dCam = (H0 - camera.position.y) / K;
    visU.value = MathUtils.smoothstep(dCam, 96, 110);
    group.visible = visible && visU.value > 0.001;
    burstU.uT.value += dt;
    if (!group.visible) return;
    embersU.uDpr.value = dpr;
    // un choix dans le formulaire : un battement fort ; l'envoi : un battement et une gerbe de braises
    if ((state.coreBeat || 0) !== lastBeat) {
      lastBeat = state.coreBeat;
      kick = Math.max(kick, 0.8);
    }
    if ((state.coreBurst || 0) !== lastBurst) {
      lastBurst = state.coreBurst;
      kick = 1.6;
      burstU.uT.value = 0;
    }
    kick *= Math.exp(-dt * 2.2);
    burst.visible = burstU.uT.value < 3;
    // la main qui s'approche du cœur l'attise
    scr.copy(center).project(camera);
    const dx = (scr.x - pointer.x) * (innerWidth / innerHeight);
    const dy = scr.y - pointer.y;
    const n = scr.z < 1 ? Math.exp(-(dx * dx + dy * dy) / 0.09) : 0;
    near += (n - near) * (1 - Math.exp(-dt * 4));
    heatU.value = kick * 0.9 + near * 0.35;
    // le cœur bat lentement : une montée, une retombée, un temps de repos
    const ph = (time * 0.42) % 1;
    if (ph < lastPh) state.heartbeat = (state.heartbeat || 0) + 1;
    lastPh = ph;
    const beat = Math.pow(Math.sin(Math.min(1, ph / 0.55) * Math.PI), 2);
    pulse.value += (beat - pulse.value) * (1 - Math.exp(-dt * 8));
    light.intensity = (420 + pulse.value * 380) * (1 + heatU.value * 0.8) * visU.value;
    strata.uniforms.uPulse.value = pulse.value + kick * 0.6;
    core.rotation.y += dt * 0.03;
    halo.quaternion.copy(camera.quaternion);

    // le mot : posé exactement sur le mot géant du pied de page, face à la caméra
    if (wordRect && wordRect.bottom > 0 && wordRect.top < innerHeight) {
      const W = innerWidth;
      const H = innerHeight;
      const cy = -(((wordRect.top + wordRect.height / 2) / H) * 2 - 1);
      const D = 15;
      ndcTo((wordRect.left / W) * 2 - 1, cy, camera, D, L);
      ndcTo((wordRect.right / W) * 2 - 1, cy, camera, D, Rr);
      ndcTo(((wordRect.left + wordRect.width / 2) / W) * 2 - 1, cy, camera, D, Cc);
      const s = L.distanceTo(Rr) / 11.8;
      word.position.copy(Cc);
      word.quaternion.copy(camera.quaternion);
      word.scale.setScalar(s);
      word.visible = true;
      // vraie parallaxe : le mot pivote un peu vers la main, ses couches s'écartent à l'opposé
      par.lerp(pointer, 1 - Math.exp(-dt * 3));
      inner.rotation.set(-par.y * 0.16, par.x * 0.24, 0);
      inner.position.y = Math.sin(time * 0.8) * 0.06;
      layers.forEach((m, k) => {
        const n = k + 1;
        const spread = 1 + pulse.value * 0.08;
        m.position.set((0.075 - par.x * 0.05) * n * spread, (-0.075 - par.y * 0.04) * n * spread, -0.16 * n);
      });
      wordLight.intensity = 24;
    } else {
      word.visible = false;
    }
  };

  return { group, update, center, word };
}

