/**
 * LE MONDE RELIEF — une seule scène 3D, fixe derrière tout le site.
 *
 * Le logo devient un paysage : les 6 couches de l'icône sont des terrasses en
 * volume, posées sur une carte topographique animée. La caméra survole ce
 * paysage au fil du défilement (un plan par section), le relief s'écarte,
 * se reconstruit couche par couche pendant la Méthode, puis la caméra vole
 * jusqu'au mot « relief » sculpté en 3D au pied de page, où la sphère orange
 * qui orbitait depuis le début vient se poser comme point du « i ».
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
  MeshBasicMaterial,
  ShaderMaterial,
  ShadowMaterial,
  ExtrudeGeometry,
  Shape,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  LineCurve3,
  CatmullRomCurve3,
  InstancedMesh,
  Object3D,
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
  DoubleSide,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { state } from './state.js';

const PALETTE = ['#5A1C07', '#9A3510', '#D9481A', '#FF5A1F', '#FFB08A', '#F4F1EC'];
const DARK = new Color('#0A0A0C');
const LIGHT = new Color('#F4F1EC');
const U = 0.01; // 1 unité du logo (viewBox) = 0,01 unité 3D
const SLAB_H = 0.42; // épaisseur d'une terrasse
const HALF = 3.075; // demi-côté de la plus grande couche
const WORD_POS = new Vector3(0, 2.3, -44); // le mot « relief » du pied de page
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

/* ───────────────────── Carte topographique (shader) ───────────────────── */

const groundMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uLight: { value: 0 },
      uFocus: { value: new Vector2() },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uLight, uOpacity;
      uniform vec2 uFocus;
      varying vec3 vW;
      float height(vec2 p) {
        float w = sin(p.x * 0.16 + uTime * 0.05) * cos(p.y * 0.14 - uTime * 0.04) * 1.3
                + sin((p.x + p.y) * 0.07 + uTime * 0.02) * 1.8
                + cos(length(p - vec2(-12.0, -26.0)) * 0.22 - uTime * 0.08) * 0.9;
        float bump = 7.0 * exp(-dot(p, p) / 70.0);                       // le relief
        float word = 4.0 * exp(-dot(p - vec2(0.0, -44.0), p - vec2(0.0, -44.0)) / 120.0); // le mot
        return w + bump + word;
      }
      float iso(float f, float k) {
        float g = abs(fract(f - 0.5) - 0.5) / (fwidth(f) * k);
        return 1.0 - min(g, 1.0);
      }
      void main() {
        float f = height(vW.xz) * 1.25;
        float minor = iso(f, 1.1);
        float major = iso(f / 5.0, 1.6);
        float fade = smoothstep(46.0, 4.0, distance(vW.xz, uFocus));
        vec3 dark = mix(vec3(1.0, 0.35, 0.12), vec3(0.48, 0.16, 0.05), uLight);
        vec3 col = mix(dark, mix(vec3(1.0, 0.55, 0.3), vec3(0.35, 0.11, 0.03), uLight), major);
        float a = (minor * 0.16 + major * 0.34) * fade * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col, a);
      }`,
  });

/* ───────────────────────── Plans de caméra ───────────────────────── */
/*
 * Un plan par section : orbite (az, el, dist), cible, décalage du sujet à
 * l'écran (sx, sy en fraction de l'écran), écartement des couches, etc.
 * m* = variantes mobile.
 */
const SHOTS = [
  { sel: '[data-hero]', az: 36, el: 27, dist: 19, sx: 0.27, sy: 0.0, msy: -0.3, spread: 0 },
  { sel: '.marquee', az: 62, el: 20, dist: 17, sx: 0.27, sy: 0.02, msy: -0.26, spread: 0.55 },
  { sel: '.manifesto', az: 104, el: 16, dist: 16.5, sx: 0.3, sy: -0.04, msy: -0.32, spread: 1.25 },
  { sel: '#services', az: 160, el: 52, dist: 38, sx: 0.4, sy: 0.36, msy: -0.36, spread: 0.6 },
  { sel: '#methode', az: 214, el: 30, dist: 14.5, sx: 0.27, sy: -0.02, msy: -0.25, spread: 0, build: true },
  { sel: '#realisations', az: 262, el: 24, dist: 32, sx: 0.34, sy: 0.3, msy: -0.36, spread: 0 },
  { sel: '#offres', az: 320, el: 42, dist: 42, sx: 0.41, sy: 0.38, msy: -0.36, spread: 0.3 },
  { sel: '#contact', az: 360, el: 86, dist: 38, sx: 0.41, sy: 0.36, msx: 0, msy: -0.36, spread: 0 },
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
  scene.fog = new Fog(DARK.clone(), 26, 70);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  const camera = new PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 200);

  // Lumières
  scene.add(new HemisphereLight(0xfff3ea, 0x2a0f05, 0.9));
  const key = new DirectionalLight(0xfff1e6, 2.6);
  key.position.set(7, 13, 9);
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
  rim.position.set(-7, 4, -6);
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
  scene.add(relief);

  // Ombres portées au sol
  if (!isMobile) {
    const shadowPlane = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.35 }));
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.002;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
  }

  // Carte topographique
  const ground = new Mesh(new PlaneGeometry(180, 180), groundMaterial());
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.renderOrder = -1;
  scene.add(ground);

  // Poussière en suspension
  const dustCount = isMobile ? 260 : 700;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 60;
    dustPos[i * 3 + 1] = Math.random() * 14;
    dustPos[i * 3 + 2] = Math.random() * -80 + 25;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(dustPos, 3));
  const dust = new Points(
    dustGeo,
    new PointsMaterial({ color: 0xff7a45, size: 0.06, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true })
  );
  scene.add(dust);

  // Anneau orbital en pointillés + sphère orange (le point du « i »)
  const ring = new Group();
  ring.position.set(0, 1.3, 0);
  ring.rotation.set(1.22, 0, 0.28);
  const ringDots = isMobile ? 80 : 140;
  const R_RING = 4.9;
  const dotsMesh = new InstancedMesh(
    new SphereGeometry(0.028, 6, 4),
    new MeshBasicMaterial({ color: 0xff5a1f, toneMapped: false, transparent: true }),
    ringDots
  );
  const tmp = new Object3D();
  for (let i = 0; i < ringDots; i++) {
    const a = (i / ringDots) * Math.PI * 2;
    tmp.position.set(Math.cos(a) * R_RING, Math.sin(a) * R_RING, 0);
    tmp.updateMatrix();
    dotsMesh.setMatrixAt(i, tmp.matrix);
  }
  ring.add(dotsMesh);
  scene.add(ring);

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
  const method = { top: 0, bottom: 0 };
  const computeAnchors = () => {
    anchors.length = 0;
    const mEl = document.querySelector('#methode');
    if (mEl) {
      const r = mEl.getBoundingClientRect();
      method.top = r.top + scrollY;
      method.bottom = r.bottom + scrollY;
    }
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
        shot.dist = s.footer ? shot.dist : s.dist * 1.7;
        shot.sx = s.msx ?? 0;
        shot.sy = shot.msy ?? shot.sy;
      }
      anchors.push({ y: Math.min(y, max), shot });
    });
    anchors.sort((a, b) => a.y - b.y);
  };

  const target = {};
  const cur = {
    az: 36, el: 27, dist: 19, sx: 0.27, sy: 0, spread: 0, build: 1, word: 0, light: 0,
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
    // la section Méthode est claire : le fond passe au blanc cassé
    const mTop = method.top - y;
    const mBottom = method.bottom - y;
    target.light = method.bottom ? clamp(Math.min((innerHeight * 0.6 - mTop) / (innerHeight * 0.25), (mBottom - innerHeight * 0.4) / (innerHeight * 0.25)), 0, 1) : 0;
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
  let lightClass = false;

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
  const ringWorld = new Vector3();
  const dotTarget = new Vector3();
  const bg = new Color();
  let lastLight = -1;

  const update = (dt) => {
    time += dt;
    if (!reducedMotion) {
      direct();
      intro = Math.min(1, intro + dt / 2.6);
    } else {
      Object.assign(target, cur);
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.4);
    for (const key of [...KEYS, 'light']) cur[key] += (target[key] - cur[key]) * k;
    smoothPointer.lerp(pointer, 1 - Math.exp(-dt * 2.5));

    // intro : vue de dessus (le logo, à plat) → le relief sort de l'écran
    const ie = ease(intro);
    const az = lerp(0, cur.az + smoothPointer.x * 6, ie) + (reducedMotion ? 0 : time * 0.6 * (1 - cur.word));
    const el = lerp(89, cur.el + smoothPointer.y * 4, ie);
    const dist = lerp(isMobile ? 30 : 24, cur.dist, ie);
    const sx = lerp(0, cur.sx, ie);
    const sy = lerp(0, cur.sy, ie);

    // la cible glisse du relief vers le mot du pied de page
    tgt.set(0, 1.1, 0).lerp(WORD_POS, cur.word);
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
    relief.position.y = -cur.word * 2;
    relief.visible = ring.visible = cur.word < 0.97;
    word.visible = cur.word > 0.02;

    // anneau et sphère
    ring.rotation.z += dt * 0.08;
    dotsMesh.material.opacity = 1 - cur.word;
    const a = time * 0.45;
    ringWorld.set(Math.cos(a) * R_RING, Math.sin(a) * R_RING, 0);
    ring.localToWorld(ringWorld);
    word.localToWorld(dotTarget.copy(iDotLocal));
    const w = smoothstep(cur.word, 0.15, 1);
    dot.position.lerpVectors(ringWorld, dotTarget, w);
    dot.position.y += Math.sin(Math.PI * w) * 5 + (w > 0.98 ? 0 : Math.sin(time * 1.4) * 0.12 * (1 - w));

    // le mot : il monte du sol et ses couches s'écartent
    word.position.y = WORD_POS.y - (1 - smoothstep(cur.word, 0.4, 1)) * 7;
    word.rotation.y = smoothPointer.x * 0.25 * cur.word;
    word.rotation.x = -smoothPointer.y * 0.12 * cur.word;
    const depth = (state.giantHover ? 1.6 : 1) * smoothstep(cur.word, 0.6, 1);
    wordLayers.forEach((m) => {
      const i = m.userData.i;
      m.position.set(i * 0.11 * depth, -i * 0.11 * depth, -i * 0.22 * depth);
    });

    // sol, poussière, fond
    const g = ground.material.uniforms;
    g.uTime.value = time;
    g.uLight.value = cur.light;
    g.uFocus.value.set(tgt.x, tgt.z);
    dust.rotation.y = time * 0.01;
    dust.position.y = Math.sin(time * 0.2) * 0.3;
    dust.material.color.setHex(cur.light > 0.5 ? 0x9a3510 : 0xff7a45);
    if (Math.abs(cur.light - lastLight) > 0.002) {
      lastLight = cur.light;
      bg.copy(DARK).lerp(LIGHT, cur.light);
      scene.fog.color.copy(bg);
      backdrop.style.backgroundColor = `#${bg.getHexString()}`;
      if ((cur.light > 0.5) !== lightClass) {
        lightClass = cur.light > 0.5;
        document.documentElement.classList.toggle('world-light', lightClass);
      }
    }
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
      Object.assign(cur, { az: 36, el: 27, dist: isMobile ? 29 : 19, sx: isMobile ? 0 : 0.27, sy: isMobile ? -0.24 : 0 });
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
