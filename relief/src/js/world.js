/**
 * LE MONDE RELIEF — une seule scène 3D, fixe derrière tout le site.
 *
 * Un paysage en terrasses, façon maquette topographique : une montagne dont
 * les couches sont les paliers du site, avec les courbes de niveau tracées
 * dessus. Le logo-relief trône au sommet. Au fil du défilement, la caméra
 * part de la vallée (de nuit) et monte en spirale jusqu'au sommet ; le
 * paysage prend la couleur de chaque palier. Le terrain se soulève sous la
 * souris. Au pied de page, la caméra s'élève vers le mot « relief » sculpté
 * en 3D, où la sphère orange vient se poser comme point du « i ».
 */
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  PointsMaterial,
  MeshPhysicalMaterial,
  ShaderMaterial,
  ShadowMaterial,
  ExtrudeGeometry,
  Shape,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  LineCurve3,
  CatmullRomCurve3,
  Vector2,
  Vector3,
  Color,
  Fog,
  Raycaster,
  Plane,
  SRGBColorSpace,
  NeutralToneMapping,
  PMREMGenerator,
  HemisphereLight,
  DirectionalLight,
  PointLight,
  PCFShadowMap,
  MathUtils,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { state } from './state.js';

const PALETTE = ['#5A1C07', '#9A3510', '#D9481A', '#FF5A1F', '#FFB08A', '#F4F1EC'];
const DARK = new Color('#0A0A0C');
const U = 0.01; // 1 unité du logo (viewBox) = 0,01 unité 3D
const SLAB_H = 0.42; // épaisseur d'une terrasse
const HALF = 3.075; // demi-côté de la plus grande couche
const PEAK = 24; // altitude du sommet (unités 3D)
const STEP = PEAK / 6; // hauteur d'une terrasse du paysage
const SUMMIT = new Vector3(0, PEAK, 0);
const WORD_POS = new Vector3(0, PEAK + 9, -12); // le mot « relief » du pied de page
const WORD_W = 12.4; // largeur du mot avec son extrusion

const { clamp, lerp, smoothstep, degToRad } = MathUtils;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ───────────────────────── Géométries ───────────────────────── */

function roundedSquare(size, r) {
  const s = new Shape();
  const h = size / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.absarc(h - r, -h + r, r, -Math.PI / 2, 0, false);
  s.lineTo(h, h - r);
  s.absarc(h - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(-h + r, h);
  s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-h, -h + r);
  s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Le mot « relief » en tubes, d'après les tracés exacts du logo. */
function wordGeometry(radial) {
  const R = 0.3;
  const P = (x, y) => new Vector3((x - 1233) * U, -(y - 340) * U, 0);
  const lines = [
    [693, 520, 693, 293], [773, 293, 800, 293], [866, 406, 1066, 406], [1147, 160, 1147, 520],
    [1253, 293, 1253, 520], [1346, 406, 1546, 406], [1667, 520, 1667, 267], [1747, 187, 1773, 187],
    [1607, 313, 1740, 313],
  ];
  const arcs = [
    [773, 373, 80, 180, 270], [966, 406, 100, 0, -315], [1446, 406, 100, 0, -315], [1747, 267, 80, 180, 270],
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
    for (let i = 0; i <= 16; i++) {
      const t = degToRad(a0 + (a1 - a0) * (i / 16));
      pts.push(P(cx + r * Math.cos(t), cy + r * Math.sin(t)));
    }
    parts.push(new TubeGeometry(new CatmullRomCurve3(pts), 28, R, radial, false));
    cap(pts[0]);
    cap(pts[pts.length - 1]);
  }
  // toutes les géométries doivent avoir les mêmes attributs
  parts.forEach((g) => {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  });
  return mergeGeometries(parts);
}

/* ───────────────────── Le paysage en terrasses (shader) ───────────────────── */

const TERRAIN_GLSL = /* glsl */ `
  #define PEAK ${PEAK.toFixed(1)}
  #define STEP ${STEP.toFixed(1)}
  float baseH(vec2 p) {
    float r = length(p);
    float a = atan(p.y, p.x);
    float m = PEAK * exp(-(r * r) / 1600.0) * (1.0 + 0.16 * sin(3.0 * a + r * 0.12) + 0.07 * sin(5.0 * a - r * 0.21));
    m += 8.0 * exp(-((p.x + 62.0) * (p.x + 62.0) + (p.y + 26.0) * (p.y + 26.0)) / 560.0);
    m += 10.0 * exp(-((p.x - 70.0) * (p.x - 70.0) + (p.y + 58.0) * (p.y + 58.0)) / 760.0);
    m += 6.0 * exp(-((p.x - 34.0) * (p.x - 34.0) + (p.y - 78.0) * (p.y - 78.0)) / 420.0);
    m += 1.5 * sin(p.x * 0.085) * cos(p.y * 0.07) + 0.6 * sin((p.x - p.y) * 0.05);
    m = mix(m, PEAK, smoothstep(7.5, 4.6, r)); // plateau du sommet, où trône le logo
    return max(m, 0.0);
  }
  // marches douces : assez marquées pour lire les couches, sans dents de scie
  float terrace(float h) {
    float s = h / STEP;
    float k = floor(s);
    return mix(h, (k + smoothstep(0.25, 1.0, s - k)) * STEP, 0.8);
  }
`;

const terrainMaterial = () =>
  new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uBase: { value: new Color('#0a0a0c') },
      uLine: { value: new Color('#ff5a1f') },
      uMouse: { value: new Vector2(999, 999) },
      uBump: { value: 0 },
      uFogNear: { value: 90 },
      uFogFar: { value: 280 },
    },
    vertexShader: /* glsl */ `
      ${TERRAIN_GLSL}
      uniform vec2 uMouse;
      uniform float uBump;
      varying vec3 vW;
      varying float vH;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float h = baseH(w.xz);
        // le relief se soulève sous la souris (jamais sur le sommet)
        float d = distance(w.xz, uMouse);
        h += uBump * STEP * 1.7 * exp(-d * d / 60.0) * smoothstep(7.0, 10.0, length(w.xz));
        vH = h;
        w.y += terrace(h);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      #define STEP ${STEP.toFixed(1)}
      uniform vec3 uBase;
      uniform vec3 uLine;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vW;
      varying float vH;
      float iso(float f, float w) {
        float g = abs(fract(f - 0.5) - 0.5) / (max(fwidth(f), 1e-4) * w);
        return 1.0 - min(g, 1.0);
      }
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        if (n.y < 0.0) n = -n;
        float diff = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.4))), 0.0, 1.0);
        float band = clamp(floor(vW.y / STEP + 0.001), 0.0, 6.0);
        vec3 col = mix(uBase, uLine, 0.07 + 0.06 * band / 6.0);
        col *= 0.6 + 0.55 * diff;
        float minor = iso(vH / (STEP / 3.0), 1.0);
        float major = iso(vH / STEP, 1.5);
        col = mix(col, uLine, minor * 0.2 + major * 0.75);
        float fog = smoothstep(uFogNear, uFogFar, distance(cameraPosition, vW));
        gl_FragColor = vec4(mix(col, uBase, fog), 1.0);
        #include <colorspace_fragment>
      }`,
  });

/* ───────────────────────── Plans de caméra ───────────────────────── */
/*
 * Un plan par section : orbite (az, el, dist), cible, décalage du sujet à
 * l'écran (sx, sy en fraction de l'écran), écartement des couches, etc.
 * m* = variantes mobile.
 */
const SHOTS = [
  { sel: '[data-hero]', az: 24, el: 5, dist: 62, sx: 0.22, sy: 0.02, msy: -0.14, spread: 0 },
  { sel: '.ridge', az: 46, el: 5, dist: 72, sx: 0.22, sy: 0.2, msy: 0.2, spread: 0.3 },
  { sel: '.manifesto', az: 92, el: 7, dist: 64, sx: 0.28, sy: 0.1, msy: 0.2, spread: 1.25 },
  { sel: '#services', az: 148, el: 10, dist: 56, sx: -0.28, sy: -0.16, msy: 0.2, spread: 0.7 },
  { sel: '#methode', az: 208, el: 16, dist: 48, sx: 0.32, sy: -0.2, msy: 0.2, spread: 0, build: true },
  { sel: '#realisations', az: 262, el: 24, dist: 48, sx: 0.38, sy: 0.38, msy: 0.2, spread: 0 },
  { sel: '#offres', az: 316, el: 34, dist: 44, sx: 0.4, sy: 0.4, msy: 0.2, spread: 0.3 },
  { sel: '#contact', az: 360, el: 60, dist: 38, sx: 0.38, sy: 0.36, msx: 0, msy: 0.2, spread: 0 },
  // la caméra ne s'élève vers le mot qu'à l'arrivée du pied de page
  { sel: '.footer', az: 360, el: 60, dist: 38, sx: 0.38, sy: 0.36, msx: 0, msy: 0.2, spread: 0 },
  { sel: '[data-giant]', footer: true, az: 360, el: 6, dist: 18, sx: 0, sy: 0, spread: 0 },
];

/* ───────────────────────── Initialisation ───────────────────────── */

export async function initWorld({ canvas, backdrop, reducedMotion, isMobile, ScrollTrigger }) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  // Pas de carte graphique (rendu logiciel) : on garde l'illustration statique.
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && !/[?&]3d\b/.test(location.search)) {
    renderer.dispose();
    return null;
  }

  const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
  let dpr = maxDpr;
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  if (!isMobile) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }

  const scene = new Scene();
  scene.fog = new Fog(DARK.clone(), 120, 420);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  const camera = new PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 900);

  // Lumières
  scene.add(new HemisphereLight(0xfff3ea, 0x2a0f05, 0.9));
  const key = new DirectionalLight(0xfff1e6, 2.6);
  key.position.set(7, PEAK + 13, 9);
  key.target.position.copy(SUMMIT);
  scene.add(key.target);
  if (!isMobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 3;
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
  }
  scene.add(key);
  const rim = new PointLight(0xff5a1f, 55, 32, 1.6);
  rim.position.set(-7, PEAK + 4, -6);
  scene.add(rim);

  /* ── Le relief : 6 terrasses ── */
  const relief = new Group();
  const slabs = PALETTE.map((col, k) => {
    const size = (615 - 82 * k) * U;
    const r = (175 - 21 * k) * U;
    const geo = new ExtrudeGeometry(roundedSquare(size, r), {
      depth: SLAB_H - 0.1,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: isMobile ? 2 : 4,
      curveSegments: isMobile ? 8 : 18,
    });
    geo.rotateX(-Math.PI / 2);
    // toutes les couches partagent le coin haut-gauche, comme dans le logo
    geo.translate(-HALF + size / 2, 0.05, -HALF + size / 2);
    const mesh = new Mesh(
      geo,
      new MeshPhysicalMaterial({
        color: col,
        roughness: k === 5 ? 0.35 : 0.55,
        metalness: 0,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
        emissive: new Color(col),
        emissiveIntensity: 0,
      })
    );
    mesh.castShadow = !isMobile;
    mesh.receiveShadow = !isMobile;
    mesh.userData = { k, lift: 0 };
    relief.add(mesh);
    return mesh;
  });
  relief.position.copy(SUMMIT);
  scene.add(relief);

  // Ombres portées au sol
  if (!isMobile) {
    const shadowPlane = new Mesh(new PlaneGeometry(16, 16), new ShadowMaterial({ opacity: 0.35 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, PEAK + 0.06, 0);
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
  }

  // Le paysage : maillage dense au centre, plaine lointaine qui file jusqu'à l'horizon
  const terrainMat = terrainMaterial();
  const seg = isMobile ? 190 : 380;
  const terrainGeo = new PlaneGeometry(260, 260, seg, seg);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrain = new Mesh(terrainGeo, terrainMat);
  terrain.frustumCulled = false;
  scene.add(terrain);
  const plainGeo = new PlaneGeometry(3000, 3000, 1, 1);
  plainGeo.rotateX(-Math.PI / 2);
  plainGeo.translate(0, -0.6, 0);
  const plain = new Mesh(plainGeo, terrainMat);
  plain.renderOrder = -1;
  scene.add(plain);

  // Poussière en suspension
  const dustCount = isMobile ? 400 : 1400;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 160;
    dustPos[i * 3 + 1] = 2 + Math.random() * (PEAK + 26);
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(dustPos, 3));
  const dust = new Points(
    dustGeo,
    new PointsMaterial({ color: 0xff7a45, size: 0.16, transparent: true, opacity: 0.6, depthWrite: false, sizeAttenuation: true })
  );
  scene.add(dust);

  // La sphère orange : le repère « vous êtes ici », posé sur la terrasse du palier en cours.
  // Au pied de page, elle devient le point du « i ».

  const dot = new Mesh(
    new SphereGeometry(0.37, isMobile ? 32 : 64, isMobile ? 24 : 48),
    new MeshPhysicalMaterial({
      color: 0xff5a1f,
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      emissive: 0xc2300a,
      emissiveIntensity: 0.55,
      toneMapped: false,
    })
  );
  dot.castShadow = !isMobile;
  scene.add(dot);

  /* ── Le mot « relief » en 3D, extrudé en couches ── */
  const word = new Group();
  word.position.copy(WORD_POS);
  const wordGeo = wordGeometry(isMobile ? 8 : 12);
  const wordLayers = ['#F4F1EC', '#FF5A1F', '#D9481A', '#9A3510', '#5A1C07'].map((col, i) => {
    const m = new Mesh(
      wordGeo,
      new MeshPhysicalMaterial({ color: col, roughness: i ? 0.5 : 0.3, clearcoat: i ? 0.3 : 1, clearcoatRoughness: 0.1 })
    );
    m.userData.i = i;
    m.castShadow = false;
    word.add(m);
    return m;
  });
  const iDotLocal = new Vector3((1253 - 1233) * U, -(173 - 340) * U, 0.05);
  scene.add(word);
  const wordLight = new PointLight(0xfff1e6, 30, 30, 1.5);
  wordLight.position.set(-4, 6, 8);
  word.add(wordLight);

  /* ───────────────────── Mise en scène au défilement ───────────────────── */

  const anchors = [];
  const computeAnchors = () => {
    anchors.length = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    SHOTS.forEach((s, i) => {
      const el = document.querySelector(s.sel);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      let y = i === 0 ? 0 : rect.top + scrollY - innerHeight * 0.45;
      const shot = { ...s };
      if (s.footer) {
        y = max;
        // cadre le mot 3D exactement sur l'emplacement du mot géant du pied de page
        const top = rect.top + scrollY - max;
        const svgW = el.querySelector('svg')?.getBoundingClientRect().width || rect.width;
        const frac = Math.min(0.94, svgW / innerWidth);
        const t = Math.tan(degToRad(camera.fov / 2));
        shot.dist = WORD_W / (frac * 2 * t * (innerWidth / innerHeight));
        const svg = el.querySelector('svg');
        const sr = svg ? svg.getBoundingClientRect() : rect;
        // sans la translation de l'animation d'apparition du SVG
        const ty = svg ? new DOMMatrix(getComputedStyle(svg).transform).m42 : 0;
        const cy = sr.top - ty + scrollY - max + sr.height / 2;
        shot.sy = 0.5 - cy / innerHeight;
        shot.msy = shot.sy;
        shot.top = top;
      }
      if (isMobile) {
        shot.dist = s.footer ? shot.dist : s.dist * 1.6;
        shot.sx = s.msx ?? 0;
        shot.sy = shot.msy ?? shot.sy;
      }
      anchors.push({ y: Math.min(y, max), shot });
    });
    anchors.sort((a, b) => a.y - b.y);
  };

  const target = {};
  const cur = {
    az: 24, el: 5, dist: 62, sx: 0.22, sy: 0.02, spread: 0, build: 1, word: 0,
  };
  const shotValue = (s, k) => (k === 'build' ? (s.build ? state.methodProgress : 1) : k === 'word' ? (s.footer ? 1 : 0) : s[k]);
  const KEYS = ['az', 'el', 'dist', 'sx', 'sy', 'spread', 'build', 'word'];

  const direct = () => {
    const y = scrollY;
    let i = 0;
    while (i < anchors.length - 1 && y >= anchors[i + 1].y) i++;
    const a = anchors[i];
    const b = anchors[Math.min(i + 1, anchors.length - 1)];
    const t = a === b ? 0 : ease(clamp((y - a.y) / (b.y - a.y), 0, 1));
    for (const k of KEYS) target[k] = lerp(shotValue(a.shot, k), shotValue(b.shot, k), t);
  };

  /* ── Entrées : souris, survol des couches, gyroscope ── */
  const pointer = new Vector2(0, 0);
  const smoothPointer = new Vector2(0, 0);
  let pointerActive = false;
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      pointerActive = e.pointerType === 'mouse';
    },
    { passive: true }
  );
  if (isMobile && !reducedMotion) {
    const onOrient = (e) => {
      if (e.gamma == null) return;
      pointer.set(clamp(e.gamma / 30, -1, 1), clamp(-(e.beta - 45) / 30, -1, 1));
    };
    const DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      window.addEventListener(
        'touchend',
        () => DOE.requestPermission().then((s) => s === 'granted' && addEventListener('deviceorientation', onOrient)).catch(() => {}),
        { once: true, passive: true }
      );
    } else if (DOE) addEventListener('deviceorientation', onOrient, { passive: true });
  }
  const raycaster = new Raycaster();
  let hovered = -1;
  let wasHover = false;
  let atWord = false;

  /* ── Dimensionnement ── */
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    computeAnchors();
  };
  window.addEventListener('resize', resize);
  ScrollTrigger.addEventListener('refresh', computeAnchors);
  resize();

  /* ── Boucle ── */
  let intro = reducedMotion ? 1 : 0;
  let time = 0;
  let last = performance.now();
  let running = true;
  const tgt = new Vector3();
  const markerTarget = new Vector3();
  const markerPos = new Vector3(0, 1, 0);
  const corner = new Vector3();
  const dotTarget = new Vector3();
  let lastBg = '';
  let lastLine = '';
  const fogTarget = new Color('#0a0a0c');
  const lineTarget = new Color('#ff5a1f');
  const groundPlane = new Plane(new Vector3(0, 1, 0), -STEP * 1.5);
  const hitPoint = new Vector3();
  const hitXZ = new Vector2();
  const mouseXZ = new Vector2(999, 999);
  let bump = 0;
  let bumpTarget = 0;
  let lastMove = 0;
  window.addEventListener('pointermove', () => (lastMove = time), { passive: true });

  const update = (dt) => {
    time += dt;
    if (!reducedMotion) {
      direct();
      intro = Math.min(1, intro + dt / 2.6);
    } else {
      Object.assign(target, cur);
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.4);
    for (const key of KEYS) cur[key] += (target[key] - cur[key]) * k;
    smoothPointer.lerp(pointer, 1 - Math.exp(-dt * 2.5));

    // intro : vue de dessus (la carte, le logo au centre) → plongée vers la vallée
    const ie = ease(intro);
    const az = lerp(0, cur.az + smoothPointer.x * 5, ie) + (reducedMotion ? 0 : time * 0.35 * (1 - cur.word));
    const el = lerp(89, cur.el + smoothPointer.y * 3, ie);
    const dist = lerp(isMobile ? 120 : 70, cur.dist, ie);
    const sx = lerp(0, cur.sx, ie);
    const sy = lerp(0, cur.sy, ie);

    // la cible glisse du relief vers le mot du pied de page
    tgt.set(0, PEAK + 1.1, 0).lerp(WORD_POS, cur.word);
    const azr = degToRad(az);
    const elr = degToRad(el);
    camera.position.set(
      tgt.x + dist * Math.cos(elr) * Math.sin(azr),
      tgt.y + dist * Math.sin(elr),
      tgt.z + dist * Math.cos(elr) * Math.cos(azr)
    );
    camera.lookAt(tgt);
    camera.setViewOffset(innerWidth, innerHeight, -sx * innerWidth, sy * innerHeight, innerWidth, innerHeight);

    // survol : la couche sous le curseur se soulève
    if (pointerActive && !reducedMotion && cur.word < 0.5) {
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(slabs, false)[0];
      hovered = hit ? hit.object.userData.k : -1;
    } else hovered = -1;
    if ((hovered >= 0) !== wasHover) {
      wasHover = hovered >= 0;
      document.documentElement.classList.toggle('world-hover', wasHover);
    }

    // le terrain se soulève sous la souris
    if (pointerActive && !reducedMotion && cur.word < 0.5) {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        mouseXZ.lerp(hitXZ.set(hitPoint.x, hitPoint.z), 1 - Math.exp(-dt * 8));
        bumpTarget = 1;
      } else bumpTarget = 0;
      if (time - lastMove > 2.5) bumpTarget = 0;
    } else bumpTarget = 0;
    bump += (bumpTarget - bump) * (1 - Math.exp(-dt * 3));
    terrainMat.uniforms.uMouse.value.copy(mouseXZ);
    terrainMat.uniforms.uBump.value = bump;

    // terrasses : montée d'intro, écartement, reconstruction, survol
    slabs.forEach((m, i) => {
      const rise = clamp(intro * 1.9 - i * 0.14, 0.02, 1);
      const away = (1 - smoothstep(cur.build, i / 6.4, (i + 1) / 6.4)) * (5.5 + i * 1.4);
      m.userData.lift += ((hovered === i ? 0.45 : 0) - m.userData.lift) * k;
      m.scale.y = rise;
      m.position.y = i * SLAB_H * rise + i * cur.spread + away + m.userData.lift + Math.sin(time * 0.8 + i) * 0.04 * cur.spread;
      m.rotation.y = away * 0.06;
      m.material.emissiveIntensity = m.userData.lift * 0.35;
    });
    relief.position.y = PEAK - cur.word * 2;
    relief.visible = cur.word < 0.97;
    word.visible = cur.word > 0.02;
    if ((cur.word > 0.25) !== atWord) {
      atWord = cur.word > 0.25;
      document.documentElement.classList.toggle('world-word', atWord);
    }

    // repère « vous êtes ici » : il saute de terrasse en terrasse au fil des paliers
    const lf = clamp(state.level, 0, 5);
    const i0 = Math.floor(lf);
    const i1 = Math.min(5, i0 + 1);
    const f = lf - i0;
    const onSlab = (i, out) => {
      const m = slabs[i];
      const size = (615 - 82 * i) * U;
      const inset = i === 5 ? size / 2 : 0.42;
      return out.set(-HALF + size - inset, m.position.y + SLAB_H * m.scale.y + 0.37, -HALF + size - inset);
    };
    onSlab(i0, markerTarget);
    if (f > 0) markerTarget.lerp(onSlab(i1, corner), f).y += Math.sin(Math.PI * f) * 1.4;
    markerTarget.y += relief.position.y;
    markerPos.lerp(markerTarget, 1 - Math.exp(-dt * 6));
    word.localToWorld(dotTarget.copy(iDotLocal));
    const w = smoothstep(cur.word, 0.15, 1);
    dot.position.lerpVectors(markerPos, dotTarget, w);
    dot.position.y += Math.sin(Math.PI * w) * 5 + (w > 0.98 ? 0 : Math.sin(time * 2) * 0.05 * (1 - w));

    // le mot : il monte du sol et ses couches s'écartent
    word.position.y = WORD_POS.y - (1 - smoothstep(cur.word, 0.4, 1)) * 7;
    word.rotation.y = smoothPointer.x * 0.25 * cur.word;
    word.rotation.x = -smoothPointer.y * 0.12 * cur.word;
    const depth = (state.giantHover ? 1.6 : 1) * smoothstep(cur.word, 0.6, 1);
    wordLayers.forEach((m) => {
      const i = m.userData.i;
      m.position.set(i * 0.11 * depth, -i * 0.11 * depth, -i * 0.22 * depth);
    });

    // poussière, couleurs du paysage (palier en cours, calculé par levels.js)
    dust.rotation.y = time * 0.012;
    dust.position.y = Math.sin(time * 0.2) * 0.4;
    if (state.bgHex !== lastBg || state.lineHex !== lastLine) {
      lastBg = state.bgHex;
      lastLine = state.lineHex;
      fogTarget.set(state.bgHex);
      lineTarget.set(state.lineHex);
    }
    const kc = reducedMotion ? 1 : 1 - Math.exp(-dt * 2.5);
    scene.fog.color.lerp(fogTarget, kc);
    terrainMat.uniforms.uBase.value.lerp(fogTarget, kc);
    terrainMat.uniforms.uLine.value.lerp(lineTarget, kc);
    dust.material.color.copy(terrainMat.uniforms.uLine.value);
  };

  // Qualité adaptative : on mesure la durée moyenne des images et on ajuste la
  // résolution (et les ombres) pour rester fluide sur la machine du visiteur.
  let acc = 0;
  let frames = 0;
  let calm = 0;
  const adapt = (dtMs) => {
    acc += dtMs;
    frames++;
    if (acc < 1000) return;
    const avg = acc / frames;
    acc = frames = 0;
    if (avg > 22 && dpr > 0.75) {
      dpr = Math.max(0.75, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(innerWidth, innerHeight, false);
      calm = 0;
    } else if (avg > 22 && renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      scene.traverse((o) => o.material && (o.material.needsUpdate = true));
    } else if (avg < 14 && dpr < maxDpr && ++calm > 4) {
      dpr = Math.min(maxDpr, dpr + 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(innerWidth, innerHeight, false);
      calm = 0;
    }
  };

  const loop = (now) => {
    requestAnimationFrame(loop);
    const dtMs = now - last;
    const dt = Math.min(dtMs / 1000, 0.1);
    last = now;
    if (!running) return;
    update(dt);
    renderer.render(scene, camera);
    adapt(dtMs);
  };

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    last = performance.now();
  });

  if (reducedMotion) {
    // 3D figée : une image du plan d'ouverture, re-rendue au redimensionnement
    canvas.classList.add('world--static');
    const still = () => {
      Object.assign(cur, { az: 24, el: 5, dist: isMobile ? 100 : 62, sx: isMobile ? 0 : 0.22, sy: isMobile ? -0.14 : 0.02 });
      update(0);
      renderer.render(scene, camera);
    };
    still();
    window.addEventListener('resize', still);
  } else {
    requestAnimationFrame(loop);
  }

  document.documentElement.classList.add('has-world');
  return { scene, camera };
}
