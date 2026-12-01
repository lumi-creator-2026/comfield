/**
 * Scène 3D du hero — chargée en différé (import dynamique) pour ne pas
 * peser sur le premier affichage.
 *
 * Trois fenêtres de navigateur en verre empilées en profondeur (la plus proche
 * en blanc cassé : « Votre marque, ici. »), deux anneaux orbitaux, une sphère
 * orange qui flotte. Suit la souris (ou le gyroscope sur mobile), recule et se
 * déploie en éventail au défilement.
 */
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  ExtrudeGeometry,
  Shape,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  InstancedMesh,
  Object3D,
  CanvasTexture,
  SRGBColorSpace,
  NeutralToneMapping,
  PMREMGenerator,
  AmbientLight,
  DirectionalLight,
  PointLight,
  PCFShadowMap,
  MathUtils,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const ORANGE = '#FF5A1F';
const CREAM = '#F4F1EC';
const INK = '#0A0A0C';

function roundedRect(w, h, r) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Interface de navigateur dessinée sur un canvas (texture). */
function browserTexture({ front, width = 1024, height = 690 }) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const ink = front ? INK : CREAM;
  const soft = front ? 'rgba(10,10,12,0.10)' : 'rgba(244,241,236,0.16)';

  // barre de titre
  ctx.fillStyle = soft;
  ctx.fillRect(0, 74, width, 2);
  [ORANGE, '#FFB08A', front ? 'rgba(10,10,12,0.22)' : 'rgba(244,241,236,0.35)'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(46 + i * 34, 38, 10, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = soft;
  roundRectPath(ctx, 190, 20, width - 380, 36, 18);
  ctx.fill();

  if (front) {
    // mini-icône relief en haut à gauche du contenu
    const pal = ['#5A1C07', '#9A3510', '#D9481A', ORANGE, '#FFB08A', INK];
    pal.forEach((col, i) => {
      const s = 64 - i * 9;
      ctx.fillStyle = col;
      roundRectPath(ctx, 70, 120, s, s, s * 0.28);
      ctx.fill();
    });
    ctx.fillStyle = INK;
    ctx.font = '800 86px Syne, "Arial Black", sans-serif';
    ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-3px';
    ctx.fillText('Votre marque,', 64, 320);
    ctx.fillStyle = ORANGE;
    ctx.fillText('ici.', 64, 412);
    // lignes de texte
    ctx.fillStyle = 'rgba(10,10,12,0.14)';
    roundRectPath(ctx, 66, 490, 520, 16, 8);
    ctx.fill();
    roundRectPath(ctx, 66, 520, 380, 16, 8);
    ctx.fill();
    // bouton
    ctx.fillStyle = '#7A2A0C';
    roundRectPath(ctx, 72, 578, 250, 64, 32);
    ctx.fill();
    ctx.fillStyle = ORANGE;
    roundRectPath(ctx, 66, 572, 250, 64, 32);
    ctx.fill();
    // bloc visuel à droite : couches empilées
    ['#5A1C07', '#9A3510', '#D9481A', ORANGE].forEach((col, i) => {
      ctx.fillStyle = col;
      roundRectPath(ctx, 700 - i * 26, 470 - i * 26, 230, 170, 34);
      ctx.fill();
    });
  } else {
    ctx.fillStyle = soft;
    roundRectPath(ctx, 66, 140, 420, 56, 14);
    ctx.fill();
    roundRectPath(ctx, 66, 230, 600, 18, 9);
    ctx.fill();
    roundRectPath(ctx, 66, 266, 480, 18, 9);
    ctx.fill();
    roundRectPath(ctx, 66, 340, 280, 260, 22);
    ctx.fill();
    roundRectPath(ctx, 374, 340, 280, 260, 22);
    ctx.fill();
    roundRectPath(ctx, 682, 340, 280, 260, 22);
    ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export async function initHero3D(stage, { reducedMotion, isMobile, ScrollTrigger }) {
  const canvas = stage.querySelector('[data-canvas]');
  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
  } catch {
    return null; // pas de WebGL : le repli statique reste affiché
  }

  // Rendu logiciel (pas de carte graphique) : la 3D serait saccadée → on garde le repli statique.
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu) && !new URLSearchParams(location.search).has('3d')) {
    renderer.dispose();
    return null;
  }

  // La police du titre doit être prête pour la texture « Votre marque, ici. »
  try {
    await Promise.race([document.fonts.load('800 86px Syne'), new Promise((r) => setTimeout(r, 1500))]);
  } catch {
    /* on dessine avec la police de secours */
  }

  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  if (!isMobile) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
  }

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0, 10);

  // Lumières
  scene.add(new AmbientLight(0xffffff, 0.35));
  const key = new DirectionalLight(0xfff1e6, 2.4);
  key.position.set(-3.5, 4.5, 6);
  if (!isMobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -4;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 20;
    key.shadow.radius = 6;
    key.shadow.bias = -0.0008;
  }
  scene.add(key);
  const rim = new PointLight(0xff5a1f, 26, 12, 2);
  rim.position.set(2.6, -1.6, 1.8);
  scene.add(rim);

  // ── Fenêtres de navigateur ─────────────────────────────
  const W = 2.7;
  const H = 1.82;
  const D = 0.05;
  const bevel = 0.025;
  const shape = roundedRect(W, H, 0.16);
  const frameGeo = new ExtrudeGeometry(shape, {
    depth: D,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: isMobile ? 2 : 5,
    curveSegments: isMobile ? 6 : 14,
  });
  frameGeo.center();
  const screenGeo = new PlaneGeometry(W - 0.02, H - 0.02);
  const faceZ = D / 2 + bevel + 0.003;

  const glass = isMobile
    ? new MeshPhysicalMaterial({
        color: 0xfff1ea,
        roughness: 0.2,
        metalness: 0,
        transparent: true,
        opacity: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.15,
      })
    : new MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.16,
        metalness: 0,
        transmission: 1,
        thickness: 0.35,
        ior: 1.45,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        attenuationColor: 0xffd4c0,
        attenuationDistance: 1.6,
        specularIntensity: 1,
      });
  const solid = new MeshPhysicalMaterial({
    color: CREAM,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  });

  const stack = new Group();
  const windows = [];
  const layout = [
    // [x, y, z] — la pile monte vers le haut-droite en s'éloignant (comme les courbes de niveau)
    [0, 0, 0],
    [0.42, 0.34, -0.75],
    [0.84, 0.68, -1.5],
  ];
  layout.forEach(([x, y, z], i) => {
    const g = new Group();
    const front = i === 0;
    const frame = new Mesh(frameGeo, front ? solid : glass);
    frame.castShadow = !isMobile;
    frame.receiveShadow = !isMobile;
    const screen = new Mesh(
      screenGeo,
      new MeshBasicMaterial({
        map: browserTexture({ front }),
        transparent: true,
        opacity: front ? 1 : 0.9,
        toneMapped: false,
        depthWrite: front,
      })
    );
    screen.position.z = faceZ;
    g.add(frame, screen);
    g.position.set(x, y, z);
    g.userData.base = { x, y, z };
    g.renderOrder = 3 - i;
    stack.add(g);
    windows.push(g);
  });

  // ── Anneaux orbitaux ─────────────────────────────────
  const orbit = new Group();
  orbit.position.set(0.42, 0.3, -0.75);
  const dotCount = isMobile ? 72 : 120;
  const dots = new InstancedMesh(new SphereGeometry(0.02, 8, 6), new MeshBasicMaterial({ color: ORANGE, toneMapped: false }), dotCount);
  const tmp = new Object3D();
  const R1 = 2.45;
  for (let i = 0; i < dotCount; i++) {
    const a = (i / dotCount) * Math.PI * 2;
    tmp.position.set(Math.cos(a) * R1, Math.sin(a) * R1, 0);
    tmp.updateMatrix();
    dots.setMatrixAt(i, tmp.matrix);
  }
  const ringA = new Group();
  ringA.add(dots);
  ringA.rotation.set(1.18, 0.32, 0);
  const ringB = new Mesh(
    new TorusGeometry(2.95, 0.0045, 6, isMobile ? 120 : 220),
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, toneMapped: false })
  );
  ringB.rotation.set(1.42, -0.42, 0.2);
  orbit.add(ringA, ringB);

  // ── Sphère orange ───────────────────────────────────
  const sphere = new Mesh(
    new SphereGeometry(0.34, isMobile ? 32 : 64, isMobile ? 24 : 48),
    new MeshPhysicalMaterial({
      color: 0xff5a1f,
      roughness: 0.32,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      emissive: 0xc2300a,
      emissiveIntensity: 0.55,
      toneMapped: false, // garde l'orange signal exact, sans délavage
    })
  );
  sphere.castShadow = !isMobile;
  sphere.position.set(1.75, -0.95, 0.75);

  const root = new Group();
  root.add(stack, orbit, sphere);
  const BASE_RY = -0.42;
  const BASE_RX = 0.1;
  root.rotation.set(BASE_RX, BASE_RY, 0);
  scene.add(root);

  // ── Dimensionnement ─────────────────────────────────
  let baseZ = 10;
  const fit = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const needW = 6.6;
    const needH = 5.4;
    baseZ = Math.max(needH / 2 / t, needW / 2 / (t * camera.aspect));
    camera.updateProjectionMatrix();
  };

  // ── Entrées : souris / gyroscope / défilement ───────
  const target = { x: 0, y: 0 };
  const current = { x: 0, y: 0 };
  let progress = 0;
  let gyro = false;
  let idle = isMobile; // balancement automatique si pas de gyroscope

  if (!reducedMotion) {
    if (!isMobile) {
      window.addEventListener(
        'pointermove',
        (e) => {
          target.x = (e.clientX / innerWidth) * 2 - 1;
          target.y = (e.clientY / innerHeight) * 2 - 1;
        },
        { passive: true }
      );
    } else {
      const onOrient = (e) => {
        if (e.gamma == null) return;
        gyro = true;
        idle = false;
        target.x = MathUtils.clamp(e.gamma / 25, -1, 1);
        target.y = MathUtils.clamp((e.beta - 45) / 25, -1, 1);
      };
      const listen = () => window.addEventListener('deviceorientation', onOrient, { passive: true });
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === 'function') {
        // iOS : l'autorisation doit être demandée lors d'un geste de l'utilisateur
        const ask = () => {
          DOE.requestPermission()
            .then((state) => state === 'granted' && listen())
            .catch(() => {}); // refus : on garde le balancement automatique
        };
        window.addEventListener('touchend', ask, { once: true, passive: true });
      } else if (DOE) {
        listen();
      }
    }

    ScrollTrigger.create({
      trigger: stage.closest('[data-hero]'),
      start: 'top top',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        progress = self.progress;
        canvas.style.opacity = String(1 - MathUtils.smoothstep(progress, 0.55, 0.95));
      },
    });
  }

  // ── Boucle de rendu (en pause hors écran) ────────────
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let time = 0;

  const update = (dt) => {
    time += dt;
    const k = 1 - Math.pow(1 - 0.06, dt * 60); // amortissement
    if (idle) {
      target.x = Math.sin(time * 0.5) * 0.45;
      target.y = Math.cos(time * 0.37) * 0.3;
    }
    current.x += (target.x - current.x) * k;
    current.y += (target.y - current.y) * k;

    const p = progress;
    root.rotation.y = BASE_RY + current.x * 0.32 - p * 0.35;
    root.rotation.x = BASE_RX + current.y * 0.18 + p * 0.12;

    // parallaxe entre les couches + éventail au défilement
    windows.forEach((g, i) => {
      const b = g.userData.base;
      const spread = i - 1; // -1, 0, 1
      g.position.x = b.x - current.x * 0.08 * i + p * spread * 1.5;
      g.position.y = b.y + current.y * 0.06 * i - p * i * 0.25;
      g.position.z = b.z - p * i * 0.6;
      g.rotation.y = p * spread * -0.55;
      g.rotation.z = p * spread * 0.22;
    });

    ringA.rotation.z += dt * 0.12;
    ringB.rotation.z -= dt * 0.05;
    sphere.position.y = -0.95 + Math.sin(time * 1.3) * 0.14;
    sphere.position.x = 1.75 + Math.cos(time * 0.9) * 0.05 + p * 1.2;

    camera.position.z = baseZ + p * 4.2;
    camera.position.y = p * 0.6;
    camera.lookAt(0.3, 0.2 - p * 0.2, -0.6);
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!visible) return;
    update(dt);
    renderer.render(scene, camera);
  };

  const ro = new ResizeObserver(fit);
  ro.observe(stage);
  fit();

  if (reducedMotion) {
    // 3D figée : une seule image, re-rendue seulement au redimensionnement
    update(0);
    renderer.render(scene, camera);
    new ResizeObserver(() => {
      fit();
      renderer.render(scene, camera);
    }).observe(stage);
  } else {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && !document.hidden;
      last = performance.now();
    }).observe(stage);
    document.addEventListener('visibilitychange', () => {
      visible = !document.hidden;
      last = performance.now();
    });
    raf = requestAnimationFrame(loop);
  }

  stage.classList.add('is-3d');
  return {
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    },
    get gyro() {
      return gyro;
    },
  };
}
