/**
 * LE HERO — le logo devient un objet, photographié comme en studio.
 *
 * Six dalles épaisses aux bords biseautés, empilées avec un léger écart et
 * alignées sur un même coin, comme dans le logo :
 *  - en bas, deux dalles de céramique mate satinée ;
 *  - au milieu, trois dalles de résine translucide (la lumière les traverse,
 *    se teinte d'orange et révèle les couches du dessous) ;
 *  - au sommet, une dalle crème laquée.
 * Lumière de studio (RoomEnvironment, une lumière principale chaude, un
 * contre-jour orange), ombres de contact douces, puis un post-traitement
 * très léger : tonalité AgX, halo discret, profondeur de champ, grain de
 * pellicule et vignettage. Une photo produit, pas un jeu vidéo.
 *
 * Le curseur incline l'objet (ressort amorti) et déplace un peu la lumière.
 * Au défilement, les dalles se séparent (vue éclatée), puis la caméra plonge
 * à travers les couches : c'est la descente.
 */
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HalfFloatType,
  HemisphereLight,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshPhysicalMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderMaterial,
  Shape,
  SRGBColorSpace,
  SphereGeometry,
  BackSide,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';
import {
  BlendFunction,
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { viewport, onViewportResize, fitCanvas } from './env.js';

const { clamp, lerp, smoothstep, degToRad } = MathUtils;
const U = 0.01; // 1 unité du logo (viewBox) = 0,01 unité 3D
const HALF = 3.075; // demi-côté de la plus grande dalle
const DEPTH = 0.46; // épaisseur du corps d'une dalle
const BEVEL = 0.075; // biseau (haut et bas)
const T = DEPTH + BEVEL * 2; // épaisseur totale
const GAP = 0.07; // l'écart entre deux dalles, comme dans le logo
const COLORS = ['#5A1C07', '#9A3510', '#D9481A', '#FF5A1F', '#FFB08A', '#F4F1EC'];
const PIVOT = new Vector3(-0.85, 1.9, -0.85); // centre de masse visuel de la pile
// la colonne où toutes les dalles se superposent (le coin commun) : la caméra y plonge
const SHAFT = new Vector3(-2.05, 0, -2.05);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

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

/**
 * Crée le hero dans le moteur partagé. Chaque étape de préparation est
 * signalée au gestionnaire de chargement (le pourcentage du préchargement
 * est réel). Renvoie l'interface que la scène (stage.js) appelle à chaque image.
 */
export async function createHero({ renderer, isMobile, reducedMotion, manager, gsap, ScrollTrigger, onCover }) {
  const step = async (name, fn) => {
    manager?.itemStart(name);
    const out = await fn();
    manager?.itemEnd(name);
    await breathe();
    return out;
  };

  let { w: W, h: H } = viewport();
  const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
  const minDpr = isMobile ? 1 : 1.25;
  let dpr = maxDpr;

  const scene = new Scene();
  const baseFov = isMobile ? 30 : 24;
  const camera = new PerspectiveCamera(baseFov, W / H, 0.05, 200);

  /* ── Studio : environnement, fond, lumières ── */
  await step('studio', () => {
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.035).texture;
    scene.environmentIntensity = 0.5;
    scene.environmentRotation.set(0, degToRad(-35), 0);
    room.dispose();
    pmrem.dispose();
  });

  // fond sans couture (papier de studio) : noir chaud, une lueur orange derrière l'objet
  const backdrop = new Mesh(
    new SphereGeometry(80, 48, 24),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      uniforms: {
        uBase: { value: new Color('#0a0a0c') },
        uFloor: { value: new Color('#100c0b') },
        uGlow: { value: new Color('#3d1407') },
        uGlowDir: { value: new Vector3(0.55, 0.32, -0.77).normalize() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uBase;
        uniform vec3 uFloor;
        uniform vec3 uGlow;
        uniform vec3 uGlowDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(uFloor, uBase, smoothstep(-0.35, 0.25, d.y));
          float g = max(dot(d, uGlowDir), 0.0);
          col += uGlow * (pow(g, 5.0) * 0.9 + pow(g, 22.0) * 0.6);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  const key = new DirectionalLight('#ffe8d4', 1.75);
  const keyBase = new Vector3(-7, 11, 8);
  key.position.copy(keyBase);
  key.target.position.copy(PIVOT);
  scene.add(key, key.target);
  if (!isMobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 2, far: 30 });
  }
  // contre-jour orange : il dessine les arêtes et traverse la résine
  const rim = new DirectionalLight('#ff6626', 3.4);
  rim.position.set(7, 5, -9);
  rim.target.position.copy(PIVOT);
  scene.add(rim, rim.target);
  scene.add(new HemisphereLight('#fff2e6', '#1a0b05', 0.18));

  /* ── Les six dalles ── */
  const pivot = new Group();
  pivot.position.copy(PIVOT);
  scene.add(pivot);
  const slabs = await step('dalles', () =>
    COLORS.map((hex, k) => {
      const size = (615 - 82 * k) * U;
      const r = (175 - 21 * k) * U;
      const geo = new ExtrudeGeometry(roundedSquare(size, r), {
        depth: DEPTH,
        bevelEnabled: true,
        bevelThickness: BEVEL,
        bevelSize: BEVEL,
        bevelOffset: -BEVEL,
        bevelSegments: isMobile ? 3 : 6,
        curveSegments: isMobile ? 14 : 30,
      });
      geo.rotateX(-Math.PI / 2);
      // toutes les dalles partagent le coin arrière gauche, comme dans le logo
      geo.translate(-HALF + size / 2 - PIVOT.x, BEVEL, -HALF + size / 2 - PIVOT.z);
      geo.computeVertexNormals();
      let material;
      if (k < 2) {
        // céramique mate satinée
        material = new MeshPhysicalMaterial({
          color: hex,
          roughness: 0.6,
          metalness: 0,
          clearcoat: 0.2,
          clearcoatRoughness: 0.5,
          sheen: 0.1,
          sheenRoughness: 0.6,
          sheenColor: new Color(hex).lerp(new Color('#ffffff'), 0.2),
          envMapIntensity: 0.6,
        });
      } else if (k < 5) {
        // résine translucide : la lumière la traverse et prend sa couleur
        const deep = new Color(hex);
        material = new MeshPhysicalMaterial({
          color: deep,
          metalness: 0,
          roughness: 0.2,
          transmission: k === 4 ? 0.62 : 0.74,
          thickness: T * 1.2,
          ior: 1.45,
          attenuationColor: deep,
          attenuationDistance: 1.1,
          emissive: deep,
          emissiveIntensity: 0.07,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
          specularIntensity: 1,
          dispersion: isMobile ? 0 : 0.12,
        });
      } else {
        // crème laquée
        material = new MeshPhysicalMaterial({ color: hex, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
      }
      const mesh = new Mesh(geo, material);
      mesh.castShadow = !isMobile && (k < 2 || k === 5);
      mesh.receiveShadow = !isMobile;
      mesh.userData = { k, base: k * (T + GAP) - PIVOT.y, drop: 0 };
      mesh.position.y = mesh.userData.base;
      pivot.add(mesh);
      return mesh;
    })
  );

  /* ── Le nom de chaque couche, imprimé sur sa face : en plongeant, on lit les chapitres du site ── */
  // index = dalle (0 = la plus basse) ; on les traverse du haut vers le bas, dans l'ordre de la page
  const NAMES = ['Contact', 'Offres', 'Réalisations', 'Méthode', 'Services', 'Manifeste'];
  const INK = ['#ffb08a', '#f4f1ec', '#f4f1ec', '#f4f1ec', '#5a1c07', '#3a170a'];
  const labelMats = [];
  await step('couches', async () => {
    try {
      await Promise.all([document.fonts.load('800 140px Syne'), document.fonts.load('500 40px "JetBrains Mono"')]);
    } catch {
      /* polices de repli */
    }
    const aniso = renderer.capabilities.getMaxAnisotropy();
    slabs.forEach((m, k) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 512;
      const g = c.getContext('2d');
      g.fillStyle = INK[k];
      g.textAlign = 'center';
      let size = 150;
      const font = (px) => `800 ${px}px Syne, 'Arial Black', sans-serif`;
      g.font = font(size);
      while (g.measureText(NAMES[k]).width > 900 && size > 60) g.font = font((size -= 6));
      g.fillText(NAMES[k], 512, 290);
      g.font = '500 38px "JetBrains Mono", ui-monospace, monospace';
      if ('letterSpacing' in g) g.letterSpacing = '9px';
      g.globalAlpha = 0.72;
      g.fillText(`COUCHE ${6 - k} / 6`, 512, 390);
      const tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = aniso;
      const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 });
      const label = new Mesh(new PlaneGeometry(1.75, 0.875), mat);
      label.rotation.x = -Math.PI / 2;
      // posée sur la face, au-dessus de la colonne où passe la caméra
      label.position.set(SHAFT.x - PIVOT.x, T + 0.004, SHAFT.z - PIVOT.z);
      label.renderOrder = 3;
      m.add(label);
      labelMats.push(mat);
    });
  });

  /* ── Ombre de contact (vue de dessous, floutée) ── */
  const contact = await step('ombres', () => {
    const size = 11;
    const res = isMobile ? 256 : 512;
    const group = new Group();
    group.position.set(PIVOT.x + 0.4, -0.004, PIVOT.z + 0.4);
    const rt = new WebGLRenderTarget(res, res);
    const rtBlur = new WebGLRenderTarget(res, res);
    rt.texture.generateMipmaps = rtBlur.texture.generateMipmaps = false;
    const planeGeo = new PlaneGeometry(size, size).rotateX(Math.PI / 2);
    const plane = new Mesh(planeGeo, new MeshBasicMaterial({ map: rt.texture, transparent: true, opacity: 0.85, depthWrite: false }));
    plane.renderOrder = 1;
    plane.scale.y = -1;
    group.add(plane);
    const blurPlane = new Mesh(planeGeo);
    blurPlane.visible = false;
    group.add(blurPlane);
    const cam = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, 9);
    cam.rotation.x = Math.PI / 2;
    group.add(cam);
    const depthMat = new MeshDepthMaterial();
    depthMat.userData.darkness = { value: 1.25 };
    depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = depthMat.userData.darkness;
      shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );'
      )}`;
    };
    depthMat.depthTest = depthMat.depthWrite = false;
    const hBlur = new ShaderMaterial(HorizontalBlurShader);
    const vBlur = new ShaderMaterial(VerticalBlurShader);
    hBlur.depthTest = vBlur.depthTest = false;
    const blur = (amount) => {
      blurPlane.visible = true;
      blurPlane.material = hBlur;
      hBlur.uniforms.tDiffuse.value = rt.texture;
      hBlur.uniforms.h.value = amount / 256;
      renderer.setRenderTarget(rtBlur);
      renderer.render(blurPlane, cam);
      blurPlane.material = vBlur;
      vBlur.uniforms.tDiffuse.value = rtBlur.texture;
      vBlur.uniforms.v.value = amount / 256;
      renderer.setRenderTarget(rt);
      renderer.render(blurPlane, cam);
      blurPlane.visible = false;
    };
    scene.add(group);
    return {
      plane,
      render(height) {
        // plus l'objet s'élève, plus l'ombre s'étale et pâlit
        plane.material.opacity = 0.85 * (1 - smoothstep(height, 0, 6)) + 0.08;
        backdrop.visible = false;
        plane.visible = false;
        const shadowWas = renderer.shadowMap.enabled;
        renderer.shadowMap.enabled = false;
        scene.overrideMaterial = depthMat;
        renderer.setRenderTarget(rt);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(scene, cam);
        scene.overrideMaterial = null;
        blur(2.6 + height * 0.6);
        blur(1.0 + height * 0.25);
        renderer.setRenderTarget(null);
        renderer.shadowMap.enabled = shadowWas;
        backdrop.visible = true;
        plane.visible = true;
      },
      dispose() {
        rt.dispose();
        rtBlur.dispose();
        planeGeo.dispose();
        plane.material.dispose();
        depthMat.dispose();
        hBlur.dispose();
        vBlur.dispose();
      },
    };
  });

  /* ── Post-traitement : une photo produit ── */
  const fx = await step('rendu', () => {
    const composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: isMobile ? 0 : 4 });
    composer.addPass(new RenderPass(scene, camera));
    const dof = isMobile ? null : new DepthOfFieldEffect(camera, { focusDistance: 20, focusRange: 7, bokehScale: 1.25, resolutionScale: 0.5 });
    const dofPass = dof ? new EffectPass(camera, dof) : null;
    if (dofPass) composer.addPass(dofPass);
    const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.05, luminanceSmoothing: 0.2, intensity: 0.32, radius: 0.7 });
    // essai : adresse + « ?tone=agx|aces|neutral »
    const pick = (location.search.match(/[?&]tone=(\w+)/) || [])[1];
    const mode = { agx: ToneMappingMode.AGX, aces: ToneMappingMode.ACES_FILMIC, neutral: ToneMappingMode.NEUTRAL }[pick] ?? ToneMappingMode.NEUTRAL;
    const tone = new ToneMappingEffect({ mode });
    const vignette = new VignetteEffect({ offset: 0.28, darkness: 0.62 });
    const grain = new NoiseEffect({ premultiply: false, blendFunction: BlendFunction.OVERLAY });
    grain.blendMode.opacity.value = isMobile ? 0.05 : 0.065;
    const pass = new EffectPass(camera, bloom, tone, vignette, grain);
    composer.addPass(pass);
    return { composer, dof, dofPass, bloom, pass };
  });

  /* ── Cadrage ── */
  const target = new Vector3();
  const look = new Vector3();
  const tmpV = new Vector3();
  const qA = new Quaternion();
  const qB = new Quaternion();
  const mLook = new Matrix4();
  const UP = new Vector3(0, 1, 0);
  // vu du dessus, le coin commun est en haut à gauche, comme dans le logo
const DIVE_UP = new Vector3(0, 0, -1);
  let fitDist = 20;
  let offX = 0;
  let offY = 0;
  const frame = () => {
    // l'objet (≈ 9 unités de large) occupe la moitié droite sur grand écran, presque toute la largeur sur téléphone
    const aspect = W / H;
    const vf = degToRad(baseFov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
    const portrait = aspect < 0.9;
    const share = portrait ? 0.78 : aspect < 1.3 ? 0.6 : 0.5;
    fitDist = Math.max(9.2 / (2 * Math.tan(hf / 2) * share), 9.5 / (2 * Math.tan(vf / 2) * (portrait ? 0.5 : 0.82)));
    offX = portrait ? 0 : aspect < 1.3 ? 0.14 : 0.23;
    offY = portrait ? -0.1 : 0.02;
  };

  const resize = () => {
    ({ w: W, h: H } = viewport());
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    frame();
    applySize();
  };
  const applySize = () => {
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    fx.composer.setSize(W, H, false);
  };

  /* ── Entrées : souris, gyroscope ── */
  const pointer = { x: 0, y: 0 };
  const tilt = { x: 0, y: 0, vx: 0, vy: 0 };
  const lightOff = { x: 0, y: 0 };
  const onMove = (e) => {
    pointer.x = (e.clientX / W) * 2 - 1;
    pointer.y = -(e.clientY / H) * 2 + 1;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  let onOrient = null;
  if (isMobile && !reducedMotion) {
    onOrient = (e) => {
      if (e.gamma == null) return;
      pointer.x = clamp(e.gamma / 25, -1, 1);
      pointer.y = clamp(-(e.beta - 50) / 25, -1, 1);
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

  /* ── La descente au défilement ── */
  let scroll = 0; // 0 → 1 sur la longueur épinglée du hero
  let pinEnd = 0;
  let st = null;
  if (!reducedMotion && ScrollTrigger) {
    // le texte du hero s'efface en montant au début de la descente (piloté par la même progression)
    const exit = gsap.to('[data-hero-exit]', { yPercent: -16, opacity: 0, ease: 'none', stagger: 0.05, paused: true });
    const PIN = isMobile ? 2 : 2.4;
    st = ScrollTrigger.create({
      trigger: '[data-hero]',
      start: 'top top',
      end: () => `+=${Math.round(H * PIN)}`,
      pin: true,
      pinSpacer: '[data-hero-pin]',
      scrub: true,
      onUpdate: (s) => {
        scroll = s.progress;
        exit.progress(clamp(s.progress / 0.2, 0, 1));
      },
      onRefresh: (s) => (pinEnd = s.end),
    });
    pinEnd = st.end;
  }

  /* ── Intro : les dalles tombent et s'empilent une à une ── */
  let introDone = reducedMotion;
  const intro = () =>
    new Promise((resolve) => {
      const tl = gsap.timeline({ onComplete: () => ((introDone = true), resolve()) });
      slabs.forEach((m, k) => {
        const d = m.userData;
        d.drop = 9 + k * 0.6;
        const at = k * 0.17;
        tl.to(d, { drop: 0, duration: 0.5 + k * 0.012, ease: 'power2.in' }, at)
          // un petit rebond, puis la dalle se pose
          .to(d, { drop: 0.13 - k * 0.012, duration: 0.11, ease: 'power2.out' }, '>')
          .to(d, { drop: 0, duration: 0.11, ease: 'power2.in' }, '>')
          .to(d, { drop: 0.025, duration: 0.06, ease: 'power1.out' }, '>')
          .to(d, { drop: 0, duration: 0.06, ease: 'power1.in' }, '>');
        // les dalles du dessous encaissent le choc
        slabs.slice(0, k).forEach((under, j) => {
          tl.to(under.userData, { squash: 0.035 * (1 - (k - j) * 0.18), duration: 0.05, ease: 'power2.out' }, at + 0.5)
            .to(under.userData, { squash: 0, duration: 0.22, ease: 'power2.out' }, '>');
        });
      });
    });
  slabs.forEach((m) => (m.userData.squash = 0));
  const placeAll = () => slabs.forEach((m) => (m.userData.drop = 0));
  if (!introDone) slabs.forEach((m, k) => (m.userData.drop = 9 + k * 0.6));

  /* ── Qualité adaptative : on allège tant que l'image dépasse ~18 ms ── */
  let acc = 0;
  let frames = 0;
  let warm = 0;
  let slow = 0;
  let level = 0;
  const adapt = (dtMs) => {
    if ((warm += dtMs) < 2000) return;
    acc += dtMs;
    frames++;
    if (acc < 1500) return;
    const avg = acc / frames;
    acc = frames = 0;
    slow = avg > 18.5 ? slow + 1 : 0;
    if (slow < 2) return;
    slow = 0;
    if (fx.dofPass && fx.dofPass.enabled) fx.dofPass.enabled = false;
    else if (dpr > minDpr) {
      dpr = Math.max(minDpr, dpr - 0.25);
      applySize();
    } else if (renderer.transmissionResolutionScale > 0.5) renderer.transmissionResolutionScale = 0.5;
    else if (key.castShadow) {
      key.castShadow = false;
    }
    level++;
  };

  /* ── Une image ── */
  let time = 0;
  const cover = { color: '#0a0a0c', alpha: 0 };
  const slabTop = [];
  const update = (dt) => {
    time += dt;
    /*
     * La descente, en quatre temps sur la longueur épinglée :
     *  0,00 → 0,30  vue éclatée (les dalles se séparent) ;
     *  0,30 → 0,42  la caméra monte au-dessus : le logo, vu du dessus ;
     *  0,42 → 0,93  la caméra plonge et traverse les couches une à une ;
     *  0,90 → 1,00  le noir, sous la dernière couche (la première strate apparaît dessous).
     */
    const p = reducedMotion ? 0 : scroll;
    const ex = easeInOut(smoothstep(p, 0.02, 0.3));
    const dv = smoothstep(p, 0.3, 1);

    // ressort amorti : l'objet suit le curseur avec du poids
    const k = 34;
    const c = 8.5;
    const live = reducedMotion ? 0 : 1 - ex * 0.7;
    tilt.vx += ((pointer.y * 0.16 * live - tilt.x) * k - tilt.vx * c) * dt;
    tilt.vy += ((pointer.x * 0.3 * live - tilt.y) * k - tilt.vy * c) * dt;
    tilt.x += tilt.vx * dt;
    tilt.y += tilt.vy * dt;
    pivot.rotation.set(tilt.x, tilt.y + Math.sin(time * 0.35) * 0.025 * live, 0);

    // la lumière suit un peu la souris
    lightOff.x += (pointer.x - lightOff.x) * (1 - Math.exp(-dt * 2.2));
    lightOff.y += (pointer.y - lightOff.y) * (1 - Math.exp(-dt * 2.2));
    key.position.set(keyBase.x + lightOff.x * 3.2, keyBase.y + lightOff.y * 2, keyBase.z);
    // pendant la traversée, la lumière se fait diffuse (pas de reflet ponctuel au milieu de chaque couche)
    const diffuse = reducedMotion ? 0 : smoothstep(scroll, 0.4, 0.5);
    key.intensity = 1.75 * (1 - diffuse * 0.75);
    rim.intensity = 3.4 * (1 - diffuse * 0.5);

    // pendant la traversée, les couches s'écartent encore : on a le temps de voir chacune passer
    const open = smoothstep(p, 0.36, 0.5);
    // les noms n'apparaissent qu'au moment de plonger (jamais sur la photo du hero)
    const named = smoothstep(p, 0.44, 0.52) * 0.94;
    for (const mat of labelMats) mat.opacity = named;
    slabs.forEach((m, i) => {
      const d = m.userData;
      const spread = ex * i * 1.05 + open * i * 0.35;
      m.position.y = d.base + d.drop + spread - (d.squash || 0);
      m.rotation.y = ex * (i - 2.5) * 0.045;
      slabTop[i] = PIVOT.y + m.position.y;
    });

    // la caméra : plan de studio → au-dessus de la pile éclatée → plongée dans la colonne commune
    const az = degToRad(40 + ex * 6);
    const el = degToRad(23 + ex * 24);
    const dist = fitDist * (1 - ex * 0.08);
    target.copy(PIVOT).setY(PIVOT.y - 0.3 + ex * 2.6);
    camera.position.set(target.x + dist * Math.cos(el) * Math.sin(az), target.y + dist * Math.sin(el), target.z + dist * Math.cos(el) * Math.cos(az));
    camera.up.copy(UP);
    camera.lookAt(target);
    let sx = offX * (1 - ex);
    let sy = offY * (1 - ex);
    let fovNow = baseFov;
    if (dv > 0) {
      // au-dessus de la pile, regard vers le bas (le logo entier), puis descente à travers chaque dalle
      qA.copy(camera.quaternion);
      const a = easeInOut(smoothstep(p, 0.3, 0.42));
      const yHigh = slabTop[5] + T + 17;
      const yIn = slabTop[5] + T + 1.4;
      const yBot = -0.45;
      // l'approche (rapide), puis la traversée à vitesse constante : chaque couche a son temps
      const reach = easeInOut(smoothstep(p, 0.42, 0.5));
      const cross = smoothstep(p, 0.5, 0.93);
      const y = cross > 0 ? lerp(yIn, yBot, cross) : lerp(yHigh, yIn, reach);
      const toShaft = smoothstep(p, 0.42, 0.5);
      tmpV.set(lerp(-0.4, SHAFT.x, toShaft), y, lerp(-0.4, SHAFT.z, toShaft));
      // le champ s'ouvre pour la traversée : on lit les bords et les écarts des couches
      fovNow = lerp(baseFov, 72, easeInOut(smoothstep(p, 0.44, 0.52)));
      camera.position.lerp(tmpV, a);
      look.set(tmpV.x, y - 10, tmpV.z);
      mLook.lookAt(tmpV, look, DIVE_UP);
      qB.setFromRotationMatrix(mLook);
      camera.quaternion.copy(qA).slerp(qB, a);
      sx *= 1 - a;
      sy *= 1 - a;
    }
    if (camera.fov !== fovNow) {
      camera.fov = fovNow;
      camera.updateProjectionMatrix();
    }
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    camera.updateMatrixWorld();

    // dans l'épaisseur d'une dalle : l'écran prend sa couleur ; sous la pile, le noir
    cover.alpha = 0;
    if (dv > 0) {
      const cy = camera.position.y;
      for (let i = 5; i >= 0; i--) {
        const b = slabTop[i];
        if (cy < b + T + 0.02 && cy > b - 0.02) {
          cover.color = COLORS[i];
          const depthIn = Math.min(cy - b, b + T - cy);
          cover.alpha = (i >= 2 && i <= 4 ? 0.82 : 1) * smoothstep(depthIn, -0.02, 0.08);
        }
      }
      const out = smoothstep(p, 0.9, 0.99);
      if (out > cover.alpha) {
        cover.color = '#0a0a0c';
        cover.alpha = out;
      }
    }

    // mise au point : sur la pile, puis sur la dalle qu'on approche
    if (fx.dof) {
      let fd = camera.position.distanceTo(target);
      if (dv > 0) {
        const below = slabTop.filter((t) => t + T < camera.position.y).pop();
        // le long du regard (incliné pendant la traversée), jusqu'à la surface de la couche suivante
        const dy = Math.max(0.3, -camera.getWorldDirection(tmpV).y);
        fd = below !== undefined ? Math.max(0.4, (camera.position.y - (below + T)) / dy) : 2;
      }
      fx.dof.cocMaterial.focusDistance = fd;
      fx.dof.cocMaterial.focusRange = dv > 0 ? 1.4 : 7;
    }
  };

  let lastCover = '';
  const pushCover = () => {
    const v = `${cover.color}|${cover.alpha.toFixed(3)}`;
    if (v === lastCover) return;
    lastCover = v;
    onCover?.(cover.color, cover.alpha);
  };

  const render = (dt) => {
    const lift = Math.max(0, slabs[0].position.y + PIVOT.y);
    contact.render(lift);
    if (renderer.getPixelRatio() !== dpr) applySize();
    fx.composer.render(dt);
  };

  // les matériaux sont compilés avant la première image (sinon elle fige l'écran)
  frame();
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

  const onResize = () => {
    resize();
    if (reducedMotion) {
      update(0);
      render(0);
    }
  };
  onViewportResize(onResize);
  fitCanvas(renderer.domElement, H);

  if (reducedMotion) {
    // image fixe : l'objet posé, sans animation
    placeAll();
    update(0);
    render(0);
  }

  return {
    intro,
    placeAll,
    /** Remet les dalles en l'air (pour rejouer l'entrée). */
    lift() {
      introDone = false;
      slabs.forEach((m, k) => (m.userData.drop = 9 + k * 0.6));
    },
    /** Le hero est-il à l'écran ? (sinon la scène peut dessiner la galerie) */
    active() {
      if (reducedMotion) return false;
      if (!st) return true;
      return scrollY < pinEnd - 2 && scroll < 0.995;
    },
    quality: () => `hero ${level ? `allégé ×${level}` : 'complet'}`,
    debug: () => ({ scroll, pinEnd, y: scrollY, cam: camera.position.toArray().map((v) => +v.toFixed(2)), tops: slabTop.map((v) => +v.toFixed(2)), cover: { ...cover } }),
    frame(dtMs) {
      const dt = Math.min(dtMs / 1000, 0.1);
      adapt(dtMs);
      update(dt);
      pushCover();
      render(dt);
    },
    /** La couverture de fin de plongée, pilotée aussi après le hero (la première strate apparaît dessous). */
    coverAfter(y) {
      if (!st) return;
      const fade = clamp((y - pinEnd) / (H * 0.45), 0, 1);
      if (y >= pinEnd - 2) onCover?.('#0a0a0c', 1 - fade);
    },
    get pinEnd() {
      return pinEnd;
    },
    dispose() {
      window.removeEventListener('pointermove', onMove);
      if (onOrient) removeEventListener('deviceorientation', onOrient);
      st?.kill();
      contact.dispose();
      fx.composer.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose?.();
      });
      scene.environment?.dispose();
    },
  };
}
