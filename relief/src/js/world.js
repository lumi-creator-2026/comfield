/**
 * LE MONDE RELIEF — une seule scène 3D, fixe derrière tout le site.
 *
 * Une vraie lande d'altitude à l'aube (Hautes Fagnes) : une colline en
 * strates de roche, couverte d'herbe dorée, des forêts d'épicéas, la brume
 * dans les vallées. Le logo-relief trône au sommet. Au fil du défilement, la
 * caméra part de la lande, à hauteur d'homme, et monte jusqu'au-dessus du
 * sommet pendant que le jour se lève. La souris est une lampe : elle couche
 * l'herbe, fait plier les arbres, dérange les corneilles, attire les
 * lucioles et révèle le relevé topographique du sol. Au pied de page, la
 * caméra s'élève vers le mot « relief » sculpté en 3D, où la sphère orange
 * vient se poser comme point du « i ».
 */
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  MeshPhysicalMaterial,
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
import { viewport, onViewportResize, fitCanvas } from './env.js';
import { gsap } from './scroll.js';
import { makeLandscape } from './landscape.js';
import { makeBirds } from './birds.js';
import { makeLife } from './life.js';
import { makeFlock } from './flock.js';
import { makeLight } from './light.js';
import { HORIZON, SUN_COL, LIGHT_EL, SKY_EL, GLOW, SUN_INT, AMB, SUN_AZ, LOW_EL, HIGH_EL, at, sunDir } from './sky.js';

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
const FOV = 34; // champ de vision au repos (il s'ouvre un peu avec la vitesse)
// brume du matin, par palier : légère à l'aube, plus dense à mi-parcours, levée au sommet
const HAZE = [1, 1.35, 1.6, 1.6, 1.45, 1.3, 1.15, 1];
// force des rayons de soleil dans la brume : intenses à l'aube, discrets en plein jour, absents la nuit
const VOL = [1, 0.9, 0.75, 0.6, 0.45, 0.35, 0.3, 0];

const { clamp, lerp, smoothstep, degToRad } = MathUtils;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// laisse le navigateur afficher une image entre deux étapes lourdes de préparation
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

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
    for (let i = 0; i <= 32; i++) {
      const t = degToRad(a0 + (a1 - a0) * (i / 32));
      pts.push(P(cx + r * Math.cos(t), cy + r * Math.sin(t)));
    }
    parts.push(new TubeGeometry(new CatmullRomCurve3(pts), 64, R, radial, false));
    cap(pts[0]);
    cap(pts[pts.length - 1]);
  }
  // toutes les géométries doivent avoir les mêmes attributs
  parts.forEach((g) => {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  });
  return mergeGeometries(parts);
}

/* ───────────────────────── Plans de caméra ───────────────────────── */
/*
 * Un plan par section : orbite (az, el, dist), cible, décalage du sujet à
 * l'écran (sx, sy en fraction de l'écran), écartement des couches, etc.
 * m* = variantes mobile.
 */
const SHOTS = [
  // départ au pied de la montagne, dans la vallée : on lève les yeux vers le sommet…
  { sel: '[data-hero]', az: 24, maz: 17, el: -13, mel: -3, dist: 88, sx: 0.22, sy: 0.04, msy: -0.16, spread: 0 },
  { sel: '.ridge', az: 46, el: -5, mel: -1, dist: 86, sx: 0.22, sy: 0.2, msy: 0.2, spread: 0.3 },
  // … puis on monte vraiment, palier après palier, jusqu'au-dessus du sommet
  { sel: '.manifesto', az: 92, el: -1, dist: 74, sx: 0.28, sy: 0.1, msy: 0.2, spread: 1.25 },
  { sel: '#services', az: 148, el: 5, dist: 62, sx: -0.28, sy: -0.16, msy: 0.2, spread: 0.7 },
  { sel: '#methode', az: 208, el: 10, dist: 50, sx: 0.32, sy: -0.2, msy: 0.2, spread: 0, build: true },
  { sel: '#realisations', az: 262, el: 13, dist: 48, sx: 0.38, sy: 0.38, msy: 0.2, spread: 0 },
  { sel: '#offres', az: 316, el: 17, dist: 46, sx: 0.4, sy: 0.4, msy: 0.2, spread: 0.3 },
  { sel: '#contact', az: 360, el: 21, dist: 44, sx: 0.38, sy: 0.36, msx: 0, msy: 0.2, spread: 0 },
  // la caméra ne s'élève vers le mot qu'à l'arrivée du pied de page
  { sel: '.footer', az: 360, el: 21, dist: 44, sx: 0.38, sy: 0.36, msx: 0, msy: 0.2, spread: 0 },
  { sel: '[data-giant]', footer: true, az: 360, el: 6, dist: 18, sx: 0, sy: 0, spread: 0 },
];

/* ───────────────────────── Initialisation ───────────────────────── */

/**
 * renderer : le moteur partagé avec le hero (voir stage.js). Avec lui, le paysage
 * ne lance pas sa propre boucle : la scène appelle tick() quand le hero est passé,
 * et la plongée d'ouverture est sautée (le hero fait déjà l'entrée).
 */
export async function initWorld({ canvas, renderer: shared = null, reducedMotion, isMobile, ScrollTrigger }) {
  let renderer = shared;
  let gpu = '';
  if (!renderer) {
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return null;
    }
    // Pas de carte graphique (rendu logiciel) : on garde l'illustration statique.
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && !/[?&]3d\b/.test(location.search)) {
      renderer.dispose();
      return null;
    }
  }

  // netteté : on rend à la densité réelle de l'écran (jusqu'à 2x, au-delà l'œil ne voit plus la différence)
  const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  const minDpr = isMobile ? 1 : 1.25;
  let dpr = maxDpr;
  if (!shared) renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  if (!isMobile && !shared) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }

  const scene = new Scene();
  scene.fog = new Fog(DARK.clone(), 120, 420);
  await breathe();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  let { w: W, h: H } = viewport();
  const camera = new PerspectiveCamera(FOV, W / H, 0.1, 900);

  // Lumières
  scene.add(new HemisphereLight(0xfff3ea, 0x2a0f05, 0.9));
  const key = new DirectionalLight(0xfff1e6, 2.6);
  key.position.set(7, PEAK + 13, 9);
  key.target.position.copy(SUMMIT);
  scene.add(key.target);
  if (!isMobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 3;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 40 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
  }
  scene.add(key);
  // contre-jour : la lumière du soleil souligne l'arrière des couches
  const rim = new PointLight(0xff5a1f, 60, 32, 1.6);
  const rimDir = sunDir(SUN_AZ, 0);
  rim.position.set(rimDir[0] * 9, PEAK + 3.5, rimDir[2] * 9);
  scene.add(rim);

  /* ── Le relief : 6 terrasses ── */
  await breathe();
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

  // Le paysage : sculpté une fois (hors du fil principal), puis seulement affiché
  const land = await makeLandscape({ peak: PEAK, isMobile });
  const terrainMat = land.material;
  const TU = terrainMat.uniforms;
  TU.uDpr.value = dpr;
  land.stars.material.uniforms.uDpr.value = dpr;
  scene.add(land.plain, land.terrain, land.stars);

  // des rapaces tournent haut dans le ciel, du côté du soleil, portés par l'air chaud
  const birdsAt = new Vector3(Math.sin(degToRad(SUN_AZ + 3)) * 180, PEAK + 52, Math.cos(degToRad(SUN_AZ + 3)) * 180);
  const birds = makeBirds({ center: birdsAt, count: isMobile ? 4 : 5 });
  scene.add(birds.mesh);
  const birdCol = new Color();
  const birdDark = new Color('#0b0503');

  // la vie du sol : herbes, arbres en couches, lucioles, et une volée d'oiseaux posée dans une clairière
  await breathe();
  // Les arbres ne bouchent jamais la vue : ni sur le trajet de la caméra, ni entre elle et le sommet,
  // ni (sur grand écran) derrière le texte et les boutons du plan d'ouverture.
  const poses = [];
  {
    const path = SHOTS.filter((sh) => !sh.footer).map((sh) => ({
      az: isMobile ? sh.maz ?? sh.az : sh.az,
      el: isMobile ? sh.mel ?? sh.el : sh.el,
      dist: isMobile ? sh.dist * 1.6 : sh.dist,
    }));
    for (let i = 0; i < path.length; i++) {
      const a = path[i];
      const b = path[Math.min(i + 1, path.length - 1)];
      for (let k = 0; k < 6; k++) {
        const t = k / 6;
        for (const sway of [-12, -6, 0, 6, 12]) {
          const az = degToRad(lerp(a.az, b.az, t) + sway);
          const el = degToRad(lerp(a.el, b.el, t));
          const d = lerp(a.dist, b.dist, t);
          const v = new Vector3(d * Math.cos(el) * Math.sin(az), PEAK + 1.1 + d * Math.sin(el), d * Math.cos(el) * Math.cos(az));
          v.y = Math.max(v.y, land.ground(v.x, v.z) + 3.2);
          poses.push(v);
        }
      }
    }
  }
  const heroCam = new PerspectiveCamera(FOV, 1.6, 0.1, 900);
  heroCam.position.copy(poses[1]);
  heroCam.lookAt(0, PEAK + 1.1, 0);
  heroCam.setViewOffset(1600, 1000, -SHOTS[0].sx * 1600, SHOTS[0].sy * 1000, 1600, 1000);
  heroCam.updateMatrixWorld();
  const probe = new Vector3();
  const keepClear = (x, y, z, h, r) => {
    for (const P of poses) {
      const dx = x - P.x;
      const dz = z - P.z;
      const dd = Math.hypot(dx, dz);
      if (dd < r + 7 && y + h > P.y - 3) return true;
      // un arbre proche ne se dresse jamais devant la montagne (il peut cadrer l'image sur les bords)
      if (dd < 0.55 * Math.hypot(P.x, P.z) && y + h > P.y - 14) {
        const cos = (dx * -P.x + dz * -P.z) / (dd * Math.hypot(P.x, P.z) + 1e-6);
        if (cos > Math.cos(degToRad(30))) return true;
      }
      // le regard vers le sommet passe-t-il dans la couronne ?
      const sx = -P.x;
      const sz = -P.z;
      const u = clamp((dx * sx + dz * sz) / (sx * sx + sz * sz), 0, 1);
      const qy = P.y + (PEAK + 2 - P.y) * u;
      if (Math.hypot(P.x + sx * u - x, P.z + sz * u - z) < r + 1.5 && qy < y + h && qy > y) return true;
    }
    if (isMobile) return false;
    for (const f of [0.1, 0.5, 1]) {
      probe.set(x, y + h * f, z);
      if (probe.distanceTo(heroCam.position) > 110) continue;
      probe.project(heroCam);
      if (probe.z < 1 && probe.x < 0.32 && probe.y < -0.25) return true;
    }
    return false;
  };
  // premier plan du plan d'ouverture : à une trentaine de mètres devant la caméra
  const closeUp = poses[2].clone().multiplyScalar(0.62);
  const life = await makeLife({ land, peak: PEAK, isMobile, uniforms: TU, keepClear, close: [closeUp] });
  life.setDpr(dpr);
  scene.add(life.group);
  const flock = makeFlock({ land, trees: life.trees, count: isMobile ? 8 : 12, isMobile, uniforms: TU });
  scene.add(flock.mesh);
  // la lumière dans la brume : rayons volumétriques, poussières dans les rayons
  const rays = await makeLight({ land, trees: life.trees, size: 340, isMobile, uniforms: TU });
  rays.setDpr(dpr);
  scene.add(rays.sky, rays.motes);
  let volOn = 1;
  const VOL_BOOST = +(location.search.match(/[?&]rays=([\d.]+)/)?.[1] || 1);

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
  await breathe();
  const word = new Group();
  word.position.copy(WORD_POS);
  const wordGeo = wordGeometry(isMobile ? 16 : 28);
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
        const frac = Math.min(0.94, svgW / W);
        const t = Math.tan(degToRad(FOV / 2));
        shot.dist = WORD_W / (frac * 2 * t * (W / H));
        const svg = el.querySelector('svg');
        const sr = svg ? svg.getBoundingClientRect() : rect;
        // sans la translation de l'animation d'apparition du SVG
        const ty = svg ? new DOMMatrix(getComputedStyle(svg).transform).m42 : 0;
        const cy = sr.top - ty + scrollY - max + sr.height / 2;
        shot.sy = 0.5 - cy / H;
        shot.msy = shot.sy;
        shot.top = top;
      }
      if (isMobile) {
        shot.dist = s.footer ? shot.dist : s.dist * 1.6;
        shot.sx = s.msx ?? 0;
        shot.sy = shot.msy ?? shot.sy;
        shot.el = s.mel ?? s.el;
        shot.az = s.maz ?? s.az;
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
      pointer.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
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
    ({ w: W, h: H } = viewport());
    if (!shared) renderer.setSize(W, H, false);
    if (!canvas.classList.contains('world--static')) fitCanvas(canvas, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    computeAnchors();
  };
  onViewportResize(resize);
  // la longueur de la page peut changer avec la hauteur visible : on recale les plans (sans toucher à la toile)
  let anchorsQueued = false;
  window.addEventListener('resize', () => {
    if (anchorsQueued) return;
    anchorsQueued = true;
    requestAnimationFrame(() => {
      anchorsQueued = false;
      computeAnchors();
    });
  });
  ScrollTrigger.addEventListener('refresh', computeAnchors);
  resize();

  /* ── Boucle ── */
  let intro = reducedMotion || shared ? 1 : 0;
  let time = 0;
  let running = true;
  const tgt = new Vector3();
  const markerTarget = new Vector3();
  const markerPos = new Vector3(0, 1, 0);
  const corner = new Vector3();
  const dotTarget = new Vector3();
  let lastBg = '';
  let lastLine = '';
  const hsl = { h: 0, s: 0, l: 0 };
  // l'heure du jour : palettes du palier en cours, fondues en douceur
  const HOR_C = HORIZON.map((h) => new Color(h));
  const SUN_C = SUN_COL.map((h) => new Color(h));
  const horTarget = new Color();
  const sunTarget = new Color();
  const light = { el: LIGHT_EL[0], sky: SKY_EL[0], glow: GLOW[0], int: SUN_INT[0], amb: AMB[0], haze: 1 };
  const dir3 = [0, 0, 0];
  // le ciel du fond est peint avec la même caméra (voir terrain.js)
  const sky = { amount: 1, right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], tan: [1, 1], off: [0, 0], sun: [0, 0, -1], sunCol: [1, 0.4, 0.1], hor: [0.02, 0.005, 0.002], glow: 1, disc: 1 };
  state.sky = sky;
  const fogTarget = new Color('#0a0a0c');
  const lineTarget = new Color('#ff5a1f');
  const hitPoint = new Vector3();
  let lastAz = cur.az;
  let speed = 0;
  let floorS = null;
  // point du relief sous la souris (marche le long du rayon, puis dichotomie)
  const hitGround = (ray, out) => {
    const o = ray.origin;
    const d = ray.direction;
    let prev = 0;
    let t = 0.5;
    for (let i = 0; i < 220 && t < 420; i++) {
      const h = o.y + d.y * t - land.ground(o.x + d.x * t, o.z + d.z * t);
      if (h < 0) {
        let a = prev;
        let b = t;
        for (let k = 0; k < 7; k++) {
          const mid = (a + b) / 2;
          if (o.y + d.y * mid - land.ground(o.x + d.x * mid, o.z + d.z * mid) < 0) b = mid;
          else a = mid;
        }
        out.set(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
        return true;
      }
      prev = t;
      t += Math.max(0.35, h * 0.45);
    }
    return false;
  };
  const hitXZ = new Vector2();
  const mouseXZ = new Vector2(999, 999);
  let bump = 0;
  let bumpTarget = 0;
  let lastMove = 0;
  window.addEventListener('pointermove', () => (lastMove = time), { passive: true });
  let touchedNow = false;
  let scrollVel = 0;
  let lastScroll = scrollY;

  // un clic (ou un toucher) sur le paysage : une onde de vent part du point touché,
  // les lucioles s'éparpillent, les oiseaux proches s'envolent
  const clickPt = new Vector3();
  // gauche/droite d'un point de la scène à l'écran (pour placer le son)
  const panV = new Vector3();
  const panOf = (p) => (p ? clamp(panV.copy(p).project(camera).x, -1, 1) : 0);
  const clickNdc = new Vector2();
  window.addEventListener('click', (e) => {
    if (!state.worldLive || reducedMotion || cur.word > 0.5 || intro < 1) return;
    if (e.target.closest?.('a, button, input, textarea, select, label, summary, form, [role="button"], [contenteditable]')) return;
    if (String(window.getSelection?.() || '')) return;
    clickNdc.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
    raycaster.setFromCamera(clickNdc, camera);
    if (!hitGround(raycaster.ray, clickPt)) return;
    life.burst(clickPt);
    if (flock.startle(camera, clickPt, 26)) state.sfx?.flutter(panOf(flock.spot));
    state.sfx?.gust(clickNdc.x);
  });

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
    smoothPointer.lerp(pointer, 1 - Math.exp(-dt * (isMobile ? 1.1 : 2.5)));
    const pAz = isMobile ? 3 : 5;
    const pEl = isMobile ? 1.2 : 3;

    // intro : vue de dessus (la carte, le logo au centre) → plongée vers la vallée
    const ie = ease(intro);
    // la caméra respire (lent balancement) sans jamais perdre la composition du plan
    const az = lerp(0, cur.az + smoothPointer.x * pAz, ie) + (reducedMotion ? 0 : Math.sin(time * 0.055) * (isMobile ? 3 : 6) * (1 - cur.word));
    const el = lerp(89, cur.el + smoothPointer.y * pEl, ie);
    const dist = lerp(isMobile ? 120 : 70, cur.dist, ie);
    const sx = lerp(0, cur.sx, ie);
    const sy = lerp(0, cur.sy, ie);

    // vitesse de défilement : le champ s'ouvre et la caméra s'incline, comme un drone en vol
    const azVel = dt > 0 ? (cur.az - lastAz) / dt : 0;
    lastAz = cur.az;
    if (!reducedMotion && !isMobile) speed += (clamp(azVel / 80, -1, 1) - speed) * (1 - Math.exp(-dt * 3));
    const calm = 1 - cur.word;

    // la cible glisse du relief vers le mot du pied de page
    tgt.set(0, PEAK + 1.1, 0).lerp(WORD_POS, cur.word);
    const azr = degToRad(az);
    const elr = degToRad(el);
    camera.position.set(
      tgt.x + dist * Math.cos(elr) * Math.sin(azr),
      tgt.y + dist * Math.sin(elr),
      tgt.z + dist * Math.cos(elr) * Math.cos(azr)
    );
    // le relief est solide : la caméra glisse au-dessus du sol (en douceur, sans suivre chaque bosse)
    const floor = land.ground(camera.position.x, camera.position.z) + 3.2;
    floorS = floorS === null || dt === 0 ? floor : floorS + (floor - floorS) * (1 - Math.exp(-dt * 2));
    const minY = Math.max(floor - 1.5, floorS);
    if (camera.position.y < minY) camera.position.y = minY;
    camera.lookAt(tgt);
    camera.rotateZ(-speed * 0.05 * calm);
    camera.fov = FOV + Math.abs(speed) * 7 * calm;
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    camera.updateMatrixWorld();
    const me = camera.matrixWorld.elements;
    sky.right[0] = me[0]; sky.right[1] = me[1]; sky.right[2] = me[2];
    sky.up[0] = me[4]; sky.up[1] = me[5]; sky.up[2] = me[6];
    sky.fwd[0] = -me[8]; sky.fwd[1] = -me[9]; sky.fwd[2] = -me[10];
    sky.tan[1] = Math.tan(degToRad(camera.fov / 2));
    sky.tan[0] = sky.tan[1] * camera.aspect;
    sky.off[0] = sx;
    sky.off[1] = sy;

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
      if (hitGround(raycaster.ray, hitPoint)) {
        mouseXZ.lerp(hitXZ.set(hitPoint.x, hitPoint.z), 1 - Math.exp(-dt * 8));
        TU.uLampPos.value.lerp(hitPoint, 1 - Math.exp(-dt * 10));
        bumpTarget = 1;
      } else bumpTarget = 0;
      if (time - lastMove > 2.5) bumpTarget = 0;
    } else bumpTarget = 0;
    // la main frôle le sol : sillage dans l'herbe, arbres poussés, oiseaux dérangés
    touchedNow = bumpTarget === 1;
    if (touchedNow) {
      life.touch(hitPoint, dt);
      if (flock.startle(camera, hitPoint, 9)) state.sfx?.flutter(panOf(flock.spot));
    }
    bump += (bumpTarget - bump) * (1 - Math.exp(-dt * 3));
    terrainMat.uniforms.uMouse.value.copy(mouseXZ);
    terrainMat.uniforms.uBump.value = 0;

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
    if (state.bgHex !== lastBg || state.lineHex !== lastLine) {
      lastBg = state.bgHex;
      lastLine = state.lineHex;
      fogTarget.set(state.bgHex);
      lineTarget.set(state.lineHex);
    }
    const kc = reducedMotion ? 1 : 1 - Math.exp(-dt * 2.5);
    TU.uBase.value.lerp(fogTarget, kc);
    TU.uLine.value.lerp(lineTarget, kc);

    // heure du jour : l'aube au départ, le plein jour au sommet, la nuit au pied de page
    const lv = clamp(state.skyLevel, 0, 7);
    const l0 = Math.floor(lv);
    const l1 = Math.min(7, l0 + 1);
    horTarget.copy(HOR_C[l0]).lerp(HOR_C[l1], lv - l0);
    sunTarget.copy(SUN_C[l0]).lerp(SUN_C[l1], lv - l0);
    TU.uHorizon.value.lerp(horTarget, kc);
    TU.uSunCol.value.lerp(sunTarget, kc);
    light.el += (at(LIGHT_EL, lv) - light.el) * kc;
    light.sky += (at(SKY_EL, lv) - light.sky) * kc;
    light.glow += (at(GLOW, lv) - light.glow) * kc;
    light.int += (at(SUN_INT, lv) - light.int) * kc;
    light.amb += (at(AMB, lv) - light.amb) * kc;
    sunDir(SUN_AZ, light.el, dir3);
    TU.uSunDir.value.fromArray(dir3);
    sunDir(SUN_AZ, light.sky, sky.sun);
    TU.uSkySun.value.fromArray(sky.sun);
    TU.uShMix.value = clamp((light.el - LOW_EL) / (HIGH_EL - LOW_EL), 0, 1);
    TU.uGlow.value = light.glow;
    TU.uSunInt.value = light.int;
    TU.uAmb.value = light.amb;
    light.haze += (at(HAZE, lv) - light.haze) * kc;
    TU.uHaze.value = light.haze;
    // exposition : un replat au soleil garde la valeur de la couleur du palier
    // exposition : comme un photographe, on expose pour la lumière du moment (soleil + ciel)
    const hc = TU.uHorizon.value;
    const sc = TU.uSunCol.value;
    const bc = TU.uBase.value;
    const ambLum = (0.2126 * (hc.r * 1.2 + sc.r * 0.12 + bc.r * 0.2) + 0.7152 * (hc.g * 1.2 + sc.g * 0.12 + bc.g * 0.2) + 0.0722 * (hc.b * 1.2 + sc.b * 0.12 + bc.b * 0.2)) * light.amb * 1.7;
    TU.uExpo.value = clamp(0.62 / (light.int * Math.max(0.08, Math.sin(degToRad(light.el))) * 0.7 + ambLum), 0.4, 2.6);
    TU.uTime.value = time;
    sky.glow = light.glow;
    // le disque n'apparaît qu'une fois la caméra posée (il ne traverse jamais le titre pendant la plongée)
    sky.disc = smoothstep(intro, 0.82, 1);
    TU.uSunCol.value.toArray(sky.sunCol);
    TU.uHorizon.value.toArray(sky.hor);
    scene.fog.color.copy(TU.uHorizon.value);
    rim.color.copy(TU.uSunCol.value);

    // étoiles : seulement quand le ciel est sombre ; elles scintillent
    const night = 1 - Math.min(1, TU.uBase.value.getHSL(hsl).l * 6);
    // la lampe de la souris : vive la nuit, discrète en plein jour
    TU.uLamp.value = bump * (0.35 + 0.65 * night);
    // de nuit, la lampe suffit ; de jour, le relief se soulève sous la souris
    TU.uBump.value = 0;
    // les oiseaux : silhouettes sombres, adoucies par la distance (perspective atmosphérique)
    birds.update(time);
    birdCol.copy(birdDark).lerp(TU.uHorizon.value, 0.12 + 0.35 * (1 - night));
    birds.setColor(birdCol, 0.9);
    const su = land.stars.material.uniforms;
    su.uOpacity.value = 0.85 * night;
    su.uTime.value = time;
    land.stars.visible = night > 0.02;

    // le vent : une brise qui respire, plus forte en altitude, en rafale quand on défile vite
    const sv = dt > 0 ? Math.min(1, Math.abs(scrollY - lastScroll) / dt / 2400) : 0;
    lastScroll = scrollY;
    scrollVel += (sv - scrollVel) * (1 - Math.exp(-dt * 3));
    const wind = 0.3 + 0.12 * Math.sin(time * 0.13) + 0.25 * clamp(lv / 6, 0, 1) + scrollVel * 0.9;
    life.update({ dt, time, camera, wind, night, reduced: reducedMotion });
    flock.update({ dt, time, camera, color: birdCol, ready: intro >= 1 && cur.word < 0.1 });
    rays.update({ dt, time, camera, intensity: at(VOL, lv) * smoothstep(intro, 0.5, 1) * volOn * (1 - cur.word) * VOL_BOOST, shMix: TU.uShMix.value, wind });
    state.rustle = life.rustle;
    state.rustlePan = smoothPointer.x;
    state.wind = wind;
  };

  // Qualité adaptative : si les images ralentissent durablement, on baisse la
  // résolution (puis les ombres) — une seule fois par cran, sans jamais remonter :
  // pas d'allers-retours, donc pas d'à-coups.
  let acc = 0;
  let frames = 0;
  let warm = 0;
  let slow = 0;
  // essai sans adaptation (adresse + « ?hq ») : qualité maximale quoi qu'il arrive
  const fixedQuality = /[?&]hq\b/.test(location.search);
  const adapt = (dtMs) => {
    if (fixedQuality) return;
    if ((warm += dtMs) < 2500) return; // on laisse la scène s'installer
    acc += dtMs;
    frames++;
    if (acc < 1500) return;
    const avg = acc / frames;
    acc = frames = 0;
    slow = avg > 24 ? slow + 1 : 0;
    if (slow < 2) return;
    slow = 0;
    if (dpr > minDpr) {
      dpr = Math.max(minDpr, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      TU.uDpr.value = dpr;
      land.stars.material.uniforms.uDpr.value = dpr;
      life.setDpr(dpr);
      rays.setDpr(dpr);
    } else if (renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      scene.traverse((o) => o.material && (o.material.needsUpdate = true));
    } else if (volOn) volOn = 0;
    else life.lower();
  };

  // une seule horloge pour tout le site : la caméra suit le défilement image par image
  const root = document.documentElement;
  const narrow = window.matchMedia('(max-width: 959px)');
  let hiddenFor = 0;
  // compteur de test (adresse + « ?fps ») : fluidité réelle, résolution de rendu, carte graphique
  let meter = null;
  let mFrames = 0;
  let mTime = 0;
  let mWorst = 0;
  if (!shared && /[?&]fps\b/.test(location.search)) {
    meter = document.createElement('div');
    meter.setAttribute('aria-hidden', 'true');
    meter.style.cssText =
      'position:fixed;left:12px;bottom:12px;z-index:99999;padding:8px 12px;border-radius:10px;background:rgba(10,10,12,.82);color:#f4f1ec;font:500 12px/1.5 ui-monospace,monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(meter);
  }
  const meterTick = (dtMs) => {
    mFrames++;
    mTime += dtMs;
    mWorst = Math.max(mWorst, dtMs);
    if (mTime < 1000) return;
    const fps = Math.round((mFrames * 1000) / mTime);
    meter.textContent = `${fps} images/s · pire image ${Math.round(mWorst)} ms\nrendu ${dpr.toFixed(2)}x · ombres ${renderer.shadowMap.enabled ? 'oui' : 'non'}\n${gpu.replace(/ANGLE \(|\)$/g, '').slice(0, 64) || 'carte graphique inconnue'}`;
    mFrames = mTime = mWorst = 0;
  };

  const tick = (_t, dtMs) => {
    if (!running) return;
    if (meter) meterTick(dtMs);
    const dt = Math.min(dtMs / 1000, 0.1);
    // sur petit écran, la 3D s'efface entre l'ouverture et le pied de page : on cesse alors de la dessiner
    const hide = narrow.matches && root.dataset.at !== '0' && !root.classList.contains('world-word');
    hiddenFor = hide ? hiddenFor + dt : 0;
    const paused = hiddenFor > 1;
    update(dt);
    if (paused) {
      // le fond reprend la main (il ne se redessine qu'au défilement)
      if (state.worldLive) state.worldLive = false;
      return;
    }
    if (!state.worldLive) state.worldLive = true;
    adapt(dtMs);
    // moteur partagé : le paysage retrouve sa propre résolution (le hero a peut-être la sienne)
    if (renderer.getPixelRatio() !== dpr) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
    }
    renderer.render(scene, camera);
    rays.render(renderer, camera);
    state.drawBackdrop?.();
  };

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    state.worldLive = running && !reducedMotion;
  });

  if (reducedMotion) {
    // 3D figée : une image du plan d'ouverture, re-rendue au redimensionnement
    canvas.classList.add('world--static');
    const still = () => {
      Object.assign(cur, { az: isMobile ? 17 : 24, el: isMobile ? -3 : -13, dist: isMobile ? 141 : 88, sx: isMobile ? 0 : 0.22, sy: isMobile ? -0.16 : 0.04 });
      update(0);
      renderer.render(scene, camera);
      state.drawBackdrop?.();
    };
    still();
    onViewportResize(() => {
      resize();
      still();
    });
  } else {
    // les matériaux sont compilés avant la première image (sinon la 1re image fige l'écran)
    update(0);
    try {
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } catch {
      /* compilation à la volée */
    }
    await breathe();
    if (!shared) {
      state.worldLive = true;
      gsap.ticker.add(tick);
    }
  }

  if (/[?&]debug\b/.test(location.search)) window.__world = { renderer, scene, camera, life, flock, land, rays, TU };
  // le grain de pellicule : une petite texture de bruit, dessinée ici (rien à télécharger)
  try {
    const g = document.createElement('canvas');
    g.width = g.height = 160;
    const gc = g.getContext('2d');
    const img = gc.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 120;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    gc.putImageData(img, 0, 0);
    document.documentElement.style.setProperty('--grain', `url(${g.toDataURL()})`);
  } catch {
    /* pas de grain */
  }
  document.documentElement.classList.add('has-world');
  return { scene, camera, tick };
}
