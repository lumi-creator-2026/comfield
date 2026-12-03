/**
 * LE VOYAGE — une seule scène, une seule caméra, un plan-séquence.
 *
 * La surface à l'aube (collines, forêts, brume, lumière rasante), le
 * monolithe Relief dressé dans sa clairière ; au défilement, le sol se fend
 * autour de lui et la caméra plonge sous la surface.
 *
 *  - Les 5 premières secondes : noir → lever de soleil accéléré → la caméra
 *    glisse vers le monolithe pendant que ses dalles s'assemblent → le titre
 *    → « Descendez ».
 *  - La caméra suit des courbes (CatmullRom) ; la progression du défilement
 *    est remodelée (accélérations, ralentis) ; la souris la décale un peu
 *    (parallaxe) et promène une lampe chaude sur le sol.
 *  - Post-traitement : rayons de soleil, profondeur de champ (ordinateur),
 *    bloom maîtrisé, aberration chromatique pendant les mouvements rapides,
 *    vignette, grain.
 *  - Qualité adaptative selon le temps d'image.
 */
import {
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Fog,
  HalfFloatType,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import {
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  GodRaysEffect,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { viewport, onViewportResize, fitCanvas } from '../env.js';
import { H0 } from './config.js';
import { SUN_AZ, LOW_EL, HIGH_EL, sunDir } from './sky.js';
import { makeLandscape } from './landscape.js';
import { makeLife } from './life.js';
import { makeLight } from './light.js';
import { makeBirds } from './birds.js';
import { makeSkyDome } from './skydome.js';
import { makeMonolith, BOX, MONO_YAW } from './monolith.js';
import { makeFracture } from './fracture.js';
import { makeStrata } from './strata.js';
import { makeVitrines } from './vitrines.js';
import { makeCore } from './core.js';
import { releaseWork } from '../sections.js';
import { state } from '../state.js';

const { clamp, smoothstep, degToRad } = MathUtils;
const ss = (x, a, b) => smoothstep(x, a, b);
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

/* ── L'aube : trois états (nuit, lever, matin doré), interpolés par « dawn » (0 → 2) ── */
const DAWN = {
  top: ['#050506', '#140a07', '#22110a'],
  horizon: ['#100806', '#8a3f1e', '#d9874f'],
  sun: ['#ff5a1f', '#ff8f4c', '#ffc18a'],
  base: ['#060607', '#0a0a0c', '#0a0a0c'],
  skyEl: [-4.2, 1.0, 4.8],
  lightEl: [1.2, 4.2, 7.4],
  glow: [0.5, 1.15, 1.45],
  sunInt: [0.5, 2.2, 2.8],
  amb: [0.42, 0.66, 0.72],
  haze: [1.2, 0.95, 0.72],
};
const pick = (arr, t) => {
  const i = Math.min(arr.length - 2, Math.floor(t));
  const f = clamp(t - i, 0, 1);
  return arr[i] + (arr[i + 1] - arr[i]) * f;
};
const COLS = Object.fromEntries(['top', 'horizon', 'sun', 'base'].map((k) => [k, DAWN[k].map((h) => new Color(h))]));
const pickC = (k, t, out) => {
  const arr = COLS[k];
  const i = Math.min(arr.length - 2, Math.floor(t));
  return out.copy(arr[i]).lerp(arr[i + 1], clamp(t - i, 0, 1));
};

export async function createJourney({ renderer, isMobile, reducedMotion, manager, gsap, ScrollTrigger, onCover }) {
  const step = async (name, fn) => {
    manager?.itemStart(name);
    const out = await fn();
    manager?.itemEnd(name);
    await breathe();
    return out;
  };

  let { w: W, h: H } = viewport();
  const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
  const minDpr = isMobile ? 1 : 1.1;
  let dpr = maxDpr;
  if (/[?&]hq\b/.test(location.search)) dpr = Math.min(window.devicePixelRatio || 1, 2);

  const scene = new Scene();
  scene.fog = new Fog(new Color('#120907'), 45, 330);
  const baseFov = isMobile ? 46 : 36;
  const camera = new PerspectiveCamera(baseFov, W / H, 0.1, 900);

  /* ── Le paysage (sculpté hors du fil principal) ── */
  const land = await step('paysage', () => makeLandscape({ isMobile }));
  const TU = land.material.uniforms;
  TU.uDpr.value = dpr;
  TU.uCloud.value = 0.45;
  TU.uFog.value = 270;
  land.stars.material.uniforms.uDpr.value = dpr;
  scene.add(land.plain, land.terrain, land.stars);

  const sky = makeSkyDome({ uniforms: TU });
  scene.add(sky.mesh);

  /* ── Cadrages : le plan d'ouverture et la plongée ── */
  // [progression, position, cible, champ, décalage horizontal de l'objectif]
  const REST = isMobile ? new Vector3(2, H0 + 3, 82) : new Vector3(6, H0 + 2.6, 56);
  const REST_LOOK = isMobile ? new Vector3(0, H0 + 9.5, 0) : new Vector3(0, H0 + 8.2, 0);
  const START = new Vector3(18, H0 + 9, 128);
  const START_LOOK = new Vector3(0, H0 + 9, 0);
  const KEYS = [
    [0, REST, REST_LOOK],
    [0.22, new Vector3(3, H0 + 6, isMobile ? 44 : 36), new Vector3(0, H0 + 5, 0)],
    [0.42, new Vector3(1.6, H0 + 15, isMobile ? 28 : 23), new Vector3(0, H0 + 1, 0)],
    [0.58, new Vector3(0.8, H0 + 20, 9), new Vector3(0, H0 - 8, -0.4)],
    [0.73, new Vector3(-4, H0 + 3, 6), new Vector3(-1.5, H0 - 14, 1)],
    [1, new Vector3(-1.3, H0 - 30, 1.6), new Vector3(0, H0 - 72, 0)],
  ];
  const posCurve = new CatmullRomCurve3(KEYS.map((k) => k[1]), false, 'centripetal', 0.5);
  const lookCurve = new CatmullRomCurve3(KEYS.map((k) => k[2]), false, 'centripetal', 0.5);
  // la position sur la courbe suit la progression de la page, avec ses ralentis
  const KP = KEYS.map((k) => k[0]);
  const curveAt = (p) => {
    let i = 0;
    while (i < KP.length - 2 && p > KP[i + 1]) i++;
    const f = clamp((p - KP[i]) / (KP[i + 1] - KP[i]), 0, 1);
    // chaque segment démarre et finit en douceur : la caméra pèse
    const e = f * f * (3 - 2 * f);
    return (i + e) / (KP.length - 1);
  };

  /* ── La vie : épicéas, herbe, lucioles ; jamais entre la caméra et le monolithe ── */
  const viewPts = [START, REST, ...KEYS.slice(1, 3).map((k) => k[1])];
  const vista = Math.atan2(REST.x, REST.z); // direction caméra → monolithe (de face)
  const keepClear = (x, y, z, h, r) => {
    if (Math.hypot(x, z) < 22 + r) return true;
    // vu depuis le plan d'ouverture, rien ne se dresse derrière le monolithe ni devant le soleil
    const ang = Math.atan2(x - REST.x, z - REST.z) - vista - Math.PI;
    const a = Math.atan2(Math.sin(ang), Math.cos(ang));
    const far = Math.hypot(x - REST.x, z - REST.z);
    if (far > 40 && far < 230 && a > -0.2 && a < 0.2) return true;
    for (const P of viewPts) {
      // le couloir de vue vers le monolithe
      const L = Math.hypot(P.x, P.z);
      const u = clamp((x * P.x + z * P.z) / (L * L), 0, 1.15);
      const dx = x - P.x * u;
      const dz = z - P.z * u;
      if (Math.hypot(dx, dz) < r + 3 + u * 3) return true;
    }
    return false;
  };
  const life = await step('vie', () =>
    makeLife({ land, peak: 80, isMobile, uniforms: TU, keepClear, close: [REST.clone().multiplyScalar(0.7)] })
  );
  life.setDpr(dpr);
  scene.add(life.group);
  const rays = await step('lumière', () => makeLight({ land, trees: life.trees, size: 340, isMobile, uniforms: TU }));
  rays.setDpr(dpr);
  scene.add(rays.sky, rays.motes);
  // des rapaces tournent haut, du côté du soleil
  const birdsAt = new Vector3(Math.sin(degToRad(SUN_AZ + 6)) * 150, H0 + 46, Math.cos(degToRad(SUN_AZ + 6)) * 150);
  const birds = makeBirds({ center: birdsAt, count: isMobile ? 3 : 5 });
  scene.add(birds.mesh);

  /* ── Lumières pour les objets (le sol a sa propre lumière, identique) ── */
  const sun = new DirectionalLight('#ffb07a', 2);
  scene.add(sun, sun.target);
  if (!isMobile) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 140 });
  }
  const hemi = new HemisphereLight('#ffd9c0', '#2a1208', 0.6);
  scene.add(hemi);


  /* ── Le monolithe ── */
  const sunView = { value: new Vector3() };
  const monolith = await step('monolithe', () => makeMonolith({ isMobile, sunView, sunCol: TU.uSunCol }));
  scene.add(monolith.group);
  TU.uMonoMin.value.copy(BOX.min);
  TU.uMonoMax.value.copy(BOX.max);
  TU.uMonoYaw.value = MONO_YAW;

  /* ── La fracture et le puits ── */
  const frac = await step('fracture', () => makeFracture({ land, isMobile, uniforms: TU }));
  scene.add(frac.group);

  /* ── Les strates : la coupe que l'on traverse sous la surface ── */
  const strata = await step('strates', () => makeStrata({ isMobile, uniforms: TU, renderer }));
  // le verre des cristaux : la paroi vue à travers, calculée à demi-résolution
  renderer.transmissionResolutionScale = 0.5;

  /* ── Les réalisations : des vitrines dans la roche ── */
  const vit = reducedMotion
    ? null
    : await step('vitrines', () => makeVitrines({ isMobile, uniforms: TU, strata, gsap, ScrollTrigger, onRelease: releaseWork }));
  if (vit) {
    scene.add(vit.group);
    vit.setFov(() => camera.fov);
  }
  const vPos = new Vector3();
  const vLook = new Vector3();

  /* ── Le noyau, et le mot « relief » du pied de page ── */
  const core = await step('noyau', () => makeCore({ isMobile, uniforms: TU, strata }));
  scene.add(core.group);
  const contactEl = document.querySelector('#contact');
  const giantEl = document.querySelector('.footer__giant .giant');
  const bPos = new Vector3();
  const aim = { x: 0, y: 0 };
  scene.add(strata.group);
  const surfaceParts = [land.terrain, land.plain, land.stars, life.group, rays.sky, rays.motes, birds.mesh, monolith.group];

  // le soleil, pour les rayons « de cinéma » (masqués par les silhouettes)
  const sunMesh = new Mesh(
    new SphereGeometry(14, 24, 12),
    new MeshBasicMaterial({ color: '#ffb07a', transparent: true, depthWrite: false, fog: false })
  );
  sunMesh.frustumCulled = false;
  scene.add(sunMesh);

  /* ── Lumière d'ambiance : l'aube réfléchie dans les objets ── */
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new Scene();
  envScene.add(sky.envMesh());
  let envRT = null;
  const bakeEnv = () => {
    envRT?.dispose();
    envRT = pmrem.fromScene(envScene, 0, 0.1, 10);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.9;
  };

  /* ── Post-traitement ── */
  const fx = await step('rendu', () => {
    const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: isMobile ? 0 : 2 });
    composer.addPass(new RenderPass(scene, camera));
    const godrays = new GodRaysEffect(camera, sunMesh, {
      resolutionScale: isMobile ? 0.35 : 0.5,
      density: 0.96,
      decay: 0.94,
      weight: 0.62,
      exposure: 0.62,
      samples: isMobile ? 40 : 60,
      clampMax: 1,
      blur: true,
    });
    const raysPass = new EffectPass(camera, godrays);
    composer.addPass(raysPass);
    const dof = isMobile ? null : new DepthOfFieldEffect(camera, { focusDistance: 22, focusRange: 14, bokehScale: 1.6, resolutionScale: 0.5 });
    const dofPass = dof ? new EffectPass(camera, dof) : null;
    if (dofPass) composer.addPass(dofPass);
    const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.92, luminanceSmoothing: 0.25, intensity: 0.5, radius: 0.72 });
    const ca = new ChromaticAberrationEffect({ offset: new Vector2(0, 0), radialModulation: true, modulationOffset: 0.25 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.66 });
    const grain = new NoiseEffect({ premultiply: false, blendFunction: BlendFunction.OVERLAY });
    grain.blendMode.opacity.value = isMobile ? 0.055 : 0.07;
    composer.addPass(new EffectPass(camera, bloom, ca, tone, vignette, grain));
    return { composer, godrays, raysPass, dof, dofPass, bloom, ca };
  });

  /* ── Dimensions ── */
  let shiftX = 0;
  let shiftY = 0;
  const frameShot = () => {
    const aspect = W / H;
    // sur grand écran, le titre est à gauche : le monolithe se range dans le tiers droit
    shiftX = aspect < 0.9 ? 0 : aspect < 1.3 ? 0.1 : 0.17;
    shiftY = aspect < 0.9 ? -0.06 : 0;
  };
  const applySize = () => {
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    fx.composer.setSize(W, H, false);
    TU.uDpr.value = dpr;
    life.setDpr(dpr);
    rays.setDpr(dpr);
  };
  const resize = () => {
    ({ w: W, h: H } = viewport());
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    frameShot();
    applySize();
  };
  frameShot();

  /* ── Entrées : souris (parallaxe, lampe), gyroscope ── */
  const pointer = new Vector2();
  const smoothP = new Vector2();
  let moved = false;
  const onMove = (e) => {
    pointer.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
    moved = true;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  let onOrient = null;
  if (isMobile && !reducedMotion) {
    onOrient = (e) => {
      if (e.gamma == null) return;
      pointer.set(clamp(e.gamma / 30, -1, 1), clamp(-(e.beta - 50) / 30, -1, 1));
    };
    addEventListener('deviceorientation', onOrient, { passive: true });
  }
  const raycaster = new Raycaster();
  const hit = new Vector3();
  const hitGround = (ray, out) => {
    const o = ray.origin;
    const d = ray.direction;
    let prev = 0;
    let t = 0.5;
    for (let i = 0; i < 160 && t < 260; i++) {
      const h = o.y + d.y * t - land.ground(o.x + d.x * t, o.z + d.z * t);
      if (h < 0) {
        let a = prev;
        let b = t;
        for (let k = 0; k < 6; k++) {
          const mid = (a + b) / 2;
          if (o.y + d.y * mid - land.ground(o.x + d.x * mid, o.z + d.z * mid) < 0) b = mid;
          else a = mid;
        }
        out.set(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
        return true;
      }
      prev = t;
      t += Math.max(0.3, h * 0.45);
    }
    return false;
  };

  /* ── Le défilement : la plongée, épinglée sous le hero ── */
  let scroll = 0;
  let pinEnd = 0;
  let st = null;
  if (!reducedMotion && ScrollTrigger) {
    const exit = gsap.to('[data-hero-exit]', { yPercent: -18, opacity: 0, ease: 'none', stagger: 0.04, paused: true });
    const PIN = isMobile ? 2.2 : 2.6;
    st = ScrollTrigger.create({
      trigger: '[data-hero]',
      start: 'top top',
      end: () => `+=${Math.round(H * PIN)}`,
      pin: true,
      pinSpacer: '[data-hero-pin]',
      scrub: true,
      onUpdate: (s) => {
        scroll = s.progress;
        exit.progress(clamp(s.progress / 0.16, 0, 1));
      },
      onRefresh: (s) => (pinEnd = s.end),
    });
    pinEnd = st.end;
  }

  /* ── L'ouverture : 0 → 1 (pilotée par intro()) ── */
  const intro = { dawn: 2, glide: 1, assemble: 1, cover: 0 };

  /* ── Qualité adaptative ── */
  let warm = 0;
  let acc = 0;
  let frames = 0;
  let slow = 0;
  let level = 0;
  const adapt = (dtMs) => {
    if ((warm += dtMs) < 2500) return;
    acc += dtMs;
    frames++;
    if (acc < 1500) return;
    const avg = acc / frames;
    acc = frames = 0;
    slow = avg > 18.5 ? slow + 1 : 0;
    if (slow < 2 || /[?&]hq\b/.test(location.search)) return;
    slow = 0;
    if (fx.dofPass?.enabled) fx.dofPass.enabled = false;
    else if (dpr > minDpr) {
      dpr = Math.max(minDpr, dpr - 0.25);
      applySize();
    } else if (life.lower()) {
      /* moins d'herbe */
    } else if (sun.castShadow) sun.castShadow = false;
    else if (fx.godrays.resolution.scale > 0.25) fx.godrays.resolution.scale = 0.25;
    else return;
    level++;
  };

  /* ── Une image ── */
  let time = 0;
  const camPos = new Vector3();
  const camLook = new Vector3();
  const dPos = new Vector3();
  const dLook = new Vector3();
  const prevPos = new Vector3();
  let speed = 0;
  const tmp = new Vector3();
  const right = new Vector3();
  const upV = new Vector3();
  const hor = new Color();
  const sunC = new Color();
  const topC = new Color();
  const baseC = new Color();
  const birdCol = new Color();
  const birdDark = new Color('#0b0503');
  const dir3 = [0, 0, 0];
  const sky3 = [0, 0, 0];
  let lastEnvDawn = -1;
  let lastCover = -1;
  let wasDeep = false;
  let lamp = 0;

  const update = (dt) => {
    time += dt;
    const p = reducedMotion ? 0 : scroll;

    /* lumière du jour */
    const dawn = intro.dawn;
    pickC('horizon', dawn, hor);
    pickC('sun', dawn, sunC);
    pickC('top', dawn, topC);
    pickC('base', dawn, baseC);
    TU.uHorizon.value.copy(hor);
    TU.uSunCol.value.copy(sunC);
    TU.uBase.value.copy(baseC);
    sky.uniforms.uTop.value.copy(topC);
    const lightEl = pick(DAWN.lightEl, dawn);
    const skyEl = pick(DAWN.skyEl, dawn);
    const sunInt = pick(DAWN.sunInt, dawn);
    const amb = pick(DAWN.amb, dawn);
    sunDir(SUN_AZ, lightEl, dir3);
    TU.uSunDir.value.fromArray(dir3);
    sunDir(SUN_AZ, skyEl, sky3);
    TU.uSkySun.value.fromArray(sky3);
    TU.uShMix.value = clamp((lightEl - LOW_EL) / (HIGH_EL - LOW_EL), 0, 1);
    TU.uGlow.value = pick(DAWN.glow, dawn);
    TU.uSunInt.value = sunInt;
    TU.uAmb.value = amb;
    TU.uHaze.value = pick(DAWN.haze, dawn);
    const hc = hor;
    const sc = sunC;
    const bc = baseC;
    const ambLum =
      (0.2126 * (hc.r * 1.2 + sc.r * 0.12 + bc.r * 0.2) + 0.7152 * (hc.g * 1.2 + sc.g * 0.12 + bc.g * 0.2) + 0.0722 * (hc.b * 1.2 + sc.b * 0.12 + bc.b * 0.2)) *
      amb *
      1.7;
    TU.uExpo.value = clamp(0.62 / (sunInt * Math.max(0.08, Math.sin(degToRad(lightEl))) * 0.7 + ambLum), 0.4, 2.6);
    TU.uTime.value = time;
    scene.fog.color.copy(hor);
    sky.uniforms.uDisc.value = ss(dawn, 0.4, 1);
    const night = 1 - ss(dawn, 0.2, 1.4);
    const su = land.stars.material.uniforms;
    su.uOpacity.value = 0.85 * night;
    su.uTime.value = time;
    land.stars.visible = night > 0.02;
    sun.color.copy(sunC);
    // sous terre, ni le soleil ni le ciel n'éclairent plus les objets
    const underground = ss(H0 - camera.position.y, 3, 18);
    sun.intensity = sunInt * 1.7 * (1 - underground);
    sun.position.set(dir3[0] * 60, H0 + dir3[1] * 60, dir3[2] * 60);
    sun.target.position.set(0, H0 + 6, 0);
    hemi.color.copy(hor).lerp(topC, 0.4).multiplyScalar(1.4);
    hemi.intensity = (0.55 + amb * 0.7) * (1 - underground * 0.9);
    // l'environnement des reflets suit l'aube (quelques fois, jamais à chaque image)
    if (Math.abs(dawn - lastEnvDawn) > 0.35 || (dawn === 2 && lastEnvDawn !== 2)) {
      lastEnvDawn = dawn;
      bakeEnv();
    }

    /* fracture */
    const crack = ss(p, 0.1, 0.4);
    const heat = ss(p, 0.18, 0.46);
    const b = clamp((p - 0.4) / 0.36, 0, 1);
    TU.uCrack.value = crack;
    TU.uBreakP.value = clamp((p - 0.4) / 0.36, 0, 1);
    TU.uHeat.value = heat;
    // (les derniers éclats finissent leur chute : au bas du plan, ils ont disparu dans le noir)
    frac.update({ b, fall: Math.max(0, (p - 0.4) / 0.3), crack, time, dpr, dt, camera });
    monolith.float(ss(p, 0.36, 0.7), time);

    /* caméra */
    // le plan d'ouverture : la caméra glisse vers le monolithe
    const g = intro.glide;
    const ge = 1 - Math.pow(1 - g, 3);
    posCurve.getPoint(curveAt(p), camPos);
    lookCurve.getPoint(curveAt(p), camLook);
    if (g < 1) {
      camPos.lerpVectors(START, camPos, ge);
      camLook.lerpVectors(START_LOOK, camLook, ge);
    }
    // sous la surface, la caméra suit le profondimètre : une salle par chapitre
    const depthM = reducedMotion ? 0 : Math.max(0, state.depth || 0);
    const into = reducedMotion ? 0 : ss(p, 0.7, 1);
    let chamber = 0;
    if (into > 0) {
      chamber = strata.pose(depthM, dPos, dLook);
      const e = into * into * (3 - 2 * into);
      camPos.lerp(dPos, e);
      camLook.lerp(dLook, e);
      chamber *= e;
    }
    // la salle des réalisations : la caméra longe la paroi, de vitrine en vitrine (et y plonge au clic)
    const vw = vit ? vit.weight : 0;
    if (vw > 0) {
      vit.pose(vPos, vLook, isMobile);
      const e = vw * vw * (3 - 2 * vw);
      camPos.lerp(vPos, e);
      camLook.lerp(vLook, e);
    }
    const plunging = vit ? vit.plunging : 0;
    // le fond : au formulaire puis au pied de page, la caméra s'approche du noyau et le regarde
    let bottom = 0;
    if (contactEl && into > 0 && !reducedMotion) {
      const start = contactEl.getBoundingClientRect().top + scrollY - H * 0.6;
      const end = document.documentElement.scrollHeight - H;
      bottom = clamp((scrollY - start) / Math.max(1, end - start), 0, 1);
    }
    // le cadrage du fond : un objectif décentré place le cœur dans l'image (sans pencher la caméra).
    // Au formulaire, il monte du bas de l'écran, à droite ; au pied de page, il se loge derrière le mot.
    const gR = bottom > 0 && giantEl ? giantEl.getBoundingClientRect() : null;
    const wordNY = gR ? 1 - ((gR.top + gR.height / 2) / H) * 2 : -3;
    const wF = ss(wordNY, -1.7, -0.15);
    const eB = ss(bottom, 0, 0.45);
    if (bottom > 0) {
      const th = 6.95 + bottom * 0.45;
      const r = (isMobile ? 21 : 19) - bottom * 1.5;
      bPos.set(Math.cos(th) * r, H0 - (118 + bottom * 8) * 1.25, Math.sin(th) * r);
      camPos.lerp(bPos, eB);
      camLook.lerp(core.center, eB);
      const cx = isMobile ? 0.05 : 0.4;
      const cy = isMobile ? -0.92 : -0.8;
      aim.x = cx + (0 - cx) * wF;
      aim.y = cy + (Math.min(wordNY * 0.95, isMobile ? 0.7 : 0.9) - cy) * wF;
    }
    // la main déplace un peu le point de vue (lourdement), surtout à la surface
    smoothP.lerp(pointer, 1 - Math.exp(-dt * (isMobile ? 1.2 : 2.2)));
    const surf = 1 - ss(p, 0.5, 0.75);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    upV.setFromMatrixColumn(camera.matrixWorld, 1);
    const par = reducedMotion ? 0 : (isMobile ? 0.35 : 0.7) * (0.4 + 0.6 * surf) + chamber * (isMobile ? 0.3 : 0.9);
    camera.position.addScaledVector(right, smoothP.x * par).addScaledVector(upV, smoothP.y * par * 0.45);
    // un tremblement de terre : grave, irrégulier, au moment où le sol cède
    const quake = reducedMotion ? 0 : ss(p, 0.16, 0.42) * (1 - ss(p, 0.55, 0.78));
    if (quake > 0) {
      const a = quake * (0.05 + 0.08 * ss(p, 0.36, 0.45));
      camera.position.x += (Math.sin(time * 31) + Math.sin(time * 17.3)) * a;
      camera.position.y += (Math.sin(time * 27.1) + Math.sin(time * 11.7)) * a * 0.8;
    }
    camera.lookAt(camLook);
    // un léger roulis dans la plongée, puis la respiration lente de la descente
    const roll = Math.sin(ss(p, 0.55, 1) * Math.PI) * 0.12 - smoothP.x * 0.012 * (surf + chamber) + into * Math.sin(depthM * 0.11) * 0.05;
    camera.rotateZ(roll);
    // le champ s'ouvre dans la plongée (sensation de vitesse)
    const fov = baseFov + ss(p, 0.55, 0.85) * (isMobile ? 14 : 20) - ss(p, 0.85, 1) * 6 + into * (1 - chamber) * 6;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    // l'objectif décalé du plan d'ouverture revient au centre pour la plongée ; dans les salles,
    // il se décale à nouveau : le texte à gauche, la paroi à regarder à droite
    const shift = Math.max(1 - ss(p, 0.05, 0.4), chamber * 0.85 * (1 - vw), vw * 0.75) * (1 - plunging);
    const ox = -shiftX * shift * W;
    const oy = shiftY * shift * H;
    camera.setViewOffset(W, H, ox + (-aim.x * 0.5 * W - ox) * eB, oy + (aim.y * 0.5 * H - oy) * eB, W, H);
    camera.updateMatrixWorld();

    // vitesse de la caméra : aberration chromatique pendant les mouvements rapides
    const v = dt > 0 ? prevPos.distanceTo(camera.position) / dt : 0;
    prevPos.copy(camera.position);
    speed += (Math.min(1, v / 40) - speed) * (1 - Math.exp(-dt * 6));
    const caAmt = reducedMotion ? 0 : speed * 0.0022 + quake * 0.0012 + Math.sin(plunging * Math.PI) * 0.004;
    // la plongée dans une vitrine finit dans un éclat de lumière
    fx.bloom.intensity = 0.5 + Math.sin(plunging * Math.PI) * 0.5 + ss(plunging, 0.82, 1) * 2.2;
    fx.ca.offset.set(caAmt, caAmt * 0.6);

    /* rayons, poussières, lampe */
    const below = camera.position.y < H0 + 0.5;
    const surface = 1 - ss(H0 + 1.5 - camera.position.y, 0, 6);
    sunMesh.position.copy(camera.position).addScaledVector(TU.uSkySun.value, 480);
    sunMesh.material.color.copy(sunC).multiplyScalar(0.9 + 0.6 * ss(dawn, 0.6, 1.6));
    sunMesh.visible = surface > 0.01 && TU.uSkySun.value.y > -0.03;
    fx.raysPass.enabled = sunMesh.visible;
    fx.godrays.godRaysMaterial.uniforms.weight.value = 0.62 * surface * ss(dawn, 0.5, 1.4);
    rays.update({ dt, time, camera, intensity: surface * ss(dawn, 0.4, 1.6), shMix: TU.uShMix.value, wind: 0.4 });
    sunView.value.copy(TU.uSunDir.value).transformDirection(camera.matrixWorldInverse);
    monolith.backlight.value = 0.4 + 0.6 * ss(dawn, 0.3, 1.5);
    // les lames de lumière entre les dalles : discrètes la nuit, vives quand le sol se fend
    monolith.setGlow((0.25 + 0.45 * ss(dawn, 0.6, 1.8)) * (1 + crack * 1.6) * (intro.assemble >= 1 ? 1 : 0.4), time);

    // la lampe : là où la souris touche le sol, une lumière chaude (discrète en plein jour)
    let lampTarget = 0;
    if (moved && !below && !reducedMotion) {
      raycaster.setFromCamera(smoothP, camera);
      if (hitGround(raycaster.ray, hit)) {
        TU.uLampPos.value.lerp(hit, 1 - Math.exp(-dt * 10));
        lampTarget = 1;
      }
    }
    lamp += (lampTarget - lamp) * (1 - Math.exp(-dt * 4));
    TU.uLamp.value = lamp * (0.3 + 0.7 * night) * surface;
    // sous terre : la lampe éclaire la paroi que la souris désigne
    const broken = p > 0.4;
    if (below || broken) raycaster.setFromCamera(smoothP, camera);
    strata.update({
      dt,
      camera,
      ray: below ? raycaster.ray : null,
      lampOn: moved && !reducedMotion,
      method: state.method ?? 0,
      dpr,
      speed,
      visible: broken || below,
    });
    vit?.update({ dt, camera, lampOn: moved && !reducedMotion });
    core.update({
      dt,
      time,
      camera,
      dpr,
      pointer: smoothP,
      wordRect: wF > 0 ? gR : null,
      visible: !reducedMotion,
    });
    // assez profond, la surface n'est plus visible : on ne la dessine plus
    const deep = camera.position.y < H0 - 16;
    if (deep !== wasDeep) {
      wasDeep = deep;
      surfaceParts.forEach((o) => (o.visible = !deep));
    }

    life.update({ dt, time, camera, wind: 0.4, night, reduced: reducedMotion });
    birds.update(time);
    birdCol.copy(birdDark).lerp(hor, 0.15 + 0.35 * (1 - night));
    birds.setColor(birdCol, 0.9 * surface);

    // mise au point : le monolithe, puis ce qu'on regarde dans le puits
    if (fx.dof) {
      const fd = below ? Math.max(4, camera.position.distanceTo(camLook) * (vw > 0.5 ? 1 : 0.85)) : camera.position.distanceTo(tmp.set(0, H0 + 7, 0));
      // au pied de page, le mot « relief » est net (le cœur, derrière, reste doux)
      fx.dof.cocMaterial.focusDistance = fd + (15.5 - fd) * wF;
      fx.dof.cocMaterial.focusRange = (below ? 14 : 16) + 8 * wF;
    }
    // ouverture au noir (seulement quand la valeur change)
    const cv = Math.round(intro.cover * 1000) / 1000;
    if (onCover && cv !== lastCover) onCover('#060607', (lastCover = cv));
  };

  const render = (dt) => {
    if (renderer.getPixelRatio() !== dpr) applySize();
    fx.composer.render(dt);
  };

  // tout est compilé et dessiné une fois avant la première image visible
  applySize();
  update(0);
  await step('shaders', async () => {
    try {
      if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } catch {
      /* compilation à la volée */
    }
  });
  await step('image', () => render(0));
  onViewportResize(resize);
  fitCanvas(renderer.domElement, H);

  /** Les 5 premières secondes. Renvoie une promesse ; on(t, fn) pour caler le texte. */
  const playIntro = ({ onTitle, onCue } = {}) =>
    new Promise((resolve) => {
      Object.assign(intro, { dawn: 0, glide: 0, assemble: 0, cover: 1 });
      monolith.assemble(0);
      const tl = gsap.timeline({ onComplete: resolve });
      tl.to(intro, { cover: 0, duration: 1.3, ease: 'power2.out' }, 0)
        .to(intro, { dawn: 2, duration: 3.9, ease: 'power2.inOut' }, 0.1)
        .to(intro, { glide: 1, duration: 4.6, ease: 'power2.out' }, 0)
        .to(intro, { assemble: 1, duration: 1.9, ease: 'none', onUpdate: () => monolith.assemble(intro.assemble) }, 1.35)
        .call(() => onTitle?.(), null, 2.85)
        .call(() => onCue?.(), null, 4.0);
    });

  const placeAll = () => {
    Object.assign(intro, { dawn: 2, glide: 1, assemble: 1, cover: 0 });
    monolith.assemble(1);
  };

  if (reducedMotion) {
    placeAll();
    update(0);
    render(0);
  }

  return {
    intro: playIntro,
    placeAll,
    /** Le monde est toujours là, derrière tout le site. */
    active: () => true,
    quality: () => `voyage ${level ? `allégé ×${level}` : 'complet'} · ${life.stats().trees} arbres`,
    debug: () => ({ scroll, pinEnd, y: scrollY, cam: camera.position.toArray().map((v) => +v.toFixed(2)), dpr, intro: { dawn: intro.dawn, glide: intro.glide, assemble: intro.assemble, cover: intro.cover } }),
    frame(dtMs) {
      const dt = Math.min(dtMs / 1000, 0.1);
      adapt(dtMs);
      update(dt);
      render(dt);
    },
    set(k, v) {
      intro[k] = v;
    },
    /** Tests (adresse + « ?debug ») : accès aux pièces du monde. */
    parts: () => ({ scene, sky, rays, life, fx, TU, monolith, frac, strata, sunMesh, camera }),
    get pinEnd() {
      return pinEnd;
    },
  };
}
