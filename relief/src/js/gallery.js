/**
 * LES RÉALISATIONS EN WEBGL — même moteur et même boucle que le hero.
 *
 * Chaque affiche devient un plan dessiné derrière sa carte HTML, à
 * l'emplacement exact de celle-ci (le HTML garde le texte, les liens, le
 * clavier ; la toile ne fait que peindre). Derrière l'affiche, trois tranches
 * de la marque forment son relief.
 *
 *  - Arrivée : l'image tombe en place par colonnes de pixels, comme des
 *    sédiments qui se déposent, et se précise.
 *  - Défilement : le plan plie dans le sens du mouvement, les tranches
 *    traînent derrière lui ; la courbure dépend de la vitesse.
 *  - Survol : ondulation liquide autour du curseur, l'image le suit avec
 *    retard, l'aperçu vidéo se fond dans l'affiche.
 *  - Clic : l'affiche s'étend à tout l'écran (onde depuis le point de
 *    clic), puis le projet s'ouvre dans la même fenêtre.
 */
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, VideoTexture, Vector2, Vector3, LinearFilter } from 'three';
import { $, $$, viewport, onViewportResize } from './env.js';
import { EASE, DUR } from './motion.js';

const VERT = /* glsl */ `
uniform vec2 uVel;
uniform vec2 uSize;
uniform float uBend;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  // le centre traîne derrière les bords : le plan plie dans le sens du mouvement
  p.x -= sin(uv.y * 3.14159) * uVel.x * uBend / uSize.x;
  p.y += sin(uv.x * 3.14159) * uVel.y * uBend / uSize.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uTex;
uniform sampler2D uVid;
uniform vec2 uSize;
uniform vec2 uImg;
uniform vec2 uVidRes;
uniform vec2 uMouse;
uniform vec2 uShift;
uniform vec3 uColor;
uniform float uSolid;
uniform float uMix;
uniform float uHover;
uniform float uTime;
uniform float uReveal;
uniform float uRadius;
uniform float uOpen;
uniform float uAlpha;
uniform float uHasTex;
varying vec2 vUv;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// cadrage « cover », calé en haut (comme object-position: top center)
vec2 cover(vec2 uv, vec2 box, vec2 img) {
  float rb = box.x / box.y;
  float ri = img.x / img.y;
  vec2 s = rb > ri ? vec2(1.0, ri / rb) : vec2(rb / ri, 1.0);
  return vec2((1.0 - s.x) * 0.5, 1.0 - s.y) + uv * s;
}

void main() {
  vec2 asp = vec2(uSize.x / uSize.y, 1.0);

  // forme : rectangle aux coins arrondis, bord lissé au pixel
  vec2 p = (vUv - 0.5) * uSize;
  vec2 q = abs(p) - (uSize * 0.5 - uRadius);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float fw = max(fwidth(sd), 0.5);
  float shape = 1.0 - smoothstep(-fw, fw, sd);

  // arrivée : chaque colonne de pixels tombe en place à son tour
  float cols = floor(uSize.x / 22.0);
  float col = floor(vUv.x * cols);
  float n = hash(col + 1.0);
  float t = clamp(uReveal * 1.7 - n * 0.55 - (1.0 - vUv.y) * 0.15, 0.0, 1.0);
  float fall = pow(1.0 - t, 3.0);

  if (uSolid > 0.5) {
    // le relief n'apparaît qu'une fois l'image déposée
    gl_FragColor = vec4(uColor * shape, shape) * uAlpha * smoothstep(0.55, 0.95, uReveal);
    return;
  }

  vec2 uv = vUv;
  uv.y += fall * (0.35 + n * 0.5);

  // survol : onde liquide autour du curseur + légère loupe
  vec2 d = (vUv - uMouse) * asp;
  float dist = length(d);
  vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);
  float wave = sin(dist * 30.0 - uTime * 5.5) * exp(-dist * 3.2);
  uv += dir / asp * wave * 0.010 * uHover;
  uv -= d / asp * 0.07 * uHover * exp(-dist * dist * 5.0);

  // ouverture : une onde part du point de clic et balaie l'image
  float ring = uOpen * 1.9;
  float band = exp(-pow((dist - ring) * 7.0, 2.0)) * sin(uOpen * 3.14159);
  uv -= dir / asp * band * 0.05;

  // l'image glisse dans son cadre (suivi du curseur, traversée de l'écran)
  uv = 0.5 + (uv - 0.5) / 1.06 + uShift;

  // pendant l'arrivée, les pixels sont gros puis se précisent
  float px = mix(1.0, 26.0, fall);
  if (px > 1.5) {
    vec2 grid = uSize / px;
    uv = (floor(uv * grid) + 0.5) / grid;
  }

  vec3 col3 = vec3(0.04, 0.04, 0.05);
  if (uHasTex > 0.5) col3 = texture2D(uTex, cover(clamp(uv, 0.0, 1.0), uSize, uImg)).rgb;
  if (uMix > 0.001) {
    vec3 v = texture2D(uVid, cover(clamp(uv, 0.0, 1.0), uSize, uVidRes)).rgb;
    col3 = mix(col3, v, uMix);
  }
  // un reflet doux suit le curseur, l'onde d'ouverture brille un instant
  col3 += vec3(1.0, 0.86, 0.74) * (0.07 * uHover * exp(-dist * dist * 7.0) + band * 0.12);

  float a = shape * smoothstep(0.0, 0.35, t) * uAlpha;
  gl_FragColor = vec4(col3 * a, a);
}`;

// tranches du relief, de la plus proche à la plus profonde (couleurs de la marque)
const LAYERS = ['#d9481a', '#9a3510', '#5a1c07'];
const rgb = (hex) => new Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

export function createGallery({ renderer, gsap, isMobile }) {
  const section = $('[data-work]');
  const cards = $$('[data-project][data-poster]');
  if (!section || !cards.length) return null;
  const root = document.documentElement;

  let { w: W, h: H } = viewport();
  const scene = new Scene();
  const camera = new OrthographicCamera(0, W, 0, -H, -10, 10);
  const geo = new PlaneGeometry(1, 1, 24, 16);
  const time = { value: 0 };
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const makeMat = (solid, color) =>
    new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,
      uniforms: {
        uTex: { value: null },
        uVid: { value: null },
        uSize: { value: new Vector2(1, 1) },
        uImg: { value: new Vector2(16, 10) },
        uVidRes: { value: new Vector2(16, 10) },
        uMouse: { value: new Vector2(0.5, 0.5) },
        uShift: { value: new Vector2() },
        uVel: { value: new Vector2() },
        uBend: { value: isMobile ? 0.5 : 0.7 },
        uColor: { value: rgb(color || '#000000') },
        uSolid: { value: solid ? 1 : 0 },
        uMix: { value: 0 },
        uHover: { value: 0 },
        uTime: time,
        uReveal: { value: 0 },
        uRadius: { value: 18 },
        uOpen: { value: 0 },
        uAlpha: { value: 1 },
        uHasTex: { value: 0 },
      },
    });

  const items = cards.map((card, i) => {
    const media = $('.project__media', card);
    const layers = LAYERS.map((c, k) => {
      const m = new Mesh(geo, makeMat(true, c));
      m.renderOrder = i * 10 + (LAYERS.length - k);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    const plane = new Mesh(geo, makeMat(false));
    plane.renderOrder = i * 10 + 9;
    plane.frustumCulled = false;
    scene.add(plane);
    const u = plane.material.uniforms;

    // l'affiche (la même image que le HTML : déjà en cache)
    const img = new Image();
    img.decoding = 'async';
    img.src = card.dataset.poster;
    img
      .decode()
      .then(() => {
        const tex = new Texture(img);
        tex.minFilter = LinearFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        u.uTex.value = tex;
        u.uImg.value.set(img.naturalWidth, img.naturalHeight);
        u.uHasTex.value = 1;
      })
      .catch(() => {});

    return {
      card,
      media,
      plane,
      layers,
      u,
      rect: null,
      prev: null,
      vel: new Vector2(),
      hover: false,
      mouse: new Vector2(0.5, 0.5),
      follow: new Vector2(),
      depth: 8,
      revealed: false,
      vtex: null,
      gx: '',
    };
  });

  /* ── Survol : position du curseur dans l'affiche ── */
  items.forEach((it) => {
    const at = (e) => {
      const r = it.media.getBoundingClientRect();
      it.mouse.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
    };
    it.card.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      it.hover = true;
      at(e);
      it.u.uMouse.value.copy(it.mouse);
    });
    it.card.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && at(e));
    it.card.addEventListener('pointerleave', () => (it.hover = false));
  });

  /* ── Visible ou non : hors de l'écran, rien n'est calculé ni dessiné ── */
  let near = false;
  let drawn = false;
  new IntersectionObserver(([e]) => (near = e.isIntersecting), { rootMargin: '30% 0px' }).observe(section);

  const resize = () => {
    ({ w: W, h: H } = viewport());
    camera.right = W;
    camera.bottom = -H;
    camera.updateProjectionMatrix();
  };
  onViewportResize(resize);

  /* ── Ouverture plein écran ── */
  const opening = { it: null, t: 0, href: '' };
  const reset = () => {
    opening.it = null;
    opening.t = 0;
    root.classList.remove('is-opening');
    items.forEach((it) => {
      it.u.uOpen.value = 0;
      [it.plane, ...it.layers].forEach((m) => (m.material.uniforms.uAlpha.value = 1));
    });
  };
  window.addEventListener('pageshow', (e) => e.persisted && reset());

  const open = (it, x, y) =>
    new Promise((done) => {
      const r = it.media.getBoundingClientRect();
      it.u.uMouse.value.set((x - r.left) / r.width, 1 - (y - r.top) / r.height);
      opening.it = it;
      opening.t = 0;
      root.classList.add('is-opening');
      items.forEach((o) => {
        const mats = o === it ? it.layers.map((m) => m.material) : [o.plane, ...o.layers].map((m) => m.material);
        mats.forEach((m) => gsap.to(m.uniforms.uAlpha, { value: 0, duration: DUR.fast, ease: EASE.out }));
      });
      gsap.to(opening, { t: 1, duration: DUR.line, ease: EASE.inOut, onComplete: done });
    });

  section.addEventListener(
    'click',
    (e) => {
      const it = items.find((o) => o.card.contains(e.target));
      if (!it || !drawn || opening.it) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || it.card.target === '_blank') return;
      e.preventDefault();
      // au clavier (Entrée), l'onde part du centre de l'affiche
      const r = it.media.getBoundingClientRect();
      const kb = e.detail === 0;
      open(it, kb ? r.left + r.width / 2 : e.clientX, kb ? r.top + r.height / 2 : e.clientY).then(() => {
        location.href = it.card.href;
      });
    },
    true
  );

  /* ── Image ── */
  const lerpK = (k, dt) => 1 - Math.pow(1 - k, dt / 16.67);
  const place = (mesh, x, y, w, h) => {
    mesh.position.set(x + w / 2, -(y + h / 2), 0);
    mesh.scale.set(w, h, 1);
    mesh.material.uniforms.uSize.value.set(w, h);
  };

  const frame = (dtMs) => {
    const dt = Math.min(dtMs, 50);
    time.value += dt / 1000;
    const kF = lerpK(0.075, dt);
    const kH = lerpK(0.1, dt);
    const kV = lerpK(0.18, dt);

    // lectures d'abord (une seule mise en page par image), écritures ensuite
    items.forEach((it) => (it.rect = it.media.getBoundingClientRect()));

    items.forEach((it) => {
      const r = it.rect;
      const u = it.u;
      // vitesse à l'écran (px par image à 60 i/s), lissée
      if (it.prev) {
        const s = 16.67 / Math.max(dt, 1);
        const vx = Math.max(-60, Math.min(60, (r.left - it.prev.left) * s));
        const vy = Math.max(-60, Math.min(60, (r.top - it.prev.top) * s));
        it.vel.x += (vx - it.vel.x) * kV;
        it.vel.y += (vy - it.vel.y) * kV;
      }
      it.prev = { left: r.left, top: r.top };

      // première apparition à l'écran : l'image se dépose
      if (!it.revealed && r.top < H * 0.92 && r.bottom > 0 && r.left < W * 0.96 && r.right > 0) {
        it.revealed = true;
        gsap.to(u.uReveal, { value: 1, duration: DUR.slow * 1.3, ease: EASE.soft });
      }

      // survol : onde, retard du suivi, aperçu vidéo
      u.uHover.value += ((it.hover ? 1 : 0) - u.uHover.value) * kH;
      u.uMouse.value.lerp(it.mouse, kF);
      const fx = it.hover ? (it.mouse.x - 0.5) * 18 : 0;
      const fy = it.hover ? -(it.mouse.y - 0.5) * 12 : 0;
      it.follow.x += (fx - it.follow.x) * kF;
      it.follow.y += (fy - it.follow.y) * kF;
      const video = it.hover && it.card.classList.contains('is-playing') ? $('video', it.media) : null;
      if (video && !it.vtex) {
        it.vtex = new VideoTexture(video);
        u.uVid.value = it.vtex;
      }
      if (video && video.videoWidth) u.uVidRes.value.set(video.videoWidth, video.videoHeight);
      u.uMix.value += ((video && video.readyState >= 2 ? 1 : 0) - u.uMix.value) * kH;

      // l'image glisse dans son cadre : à l'opposé du suivi, et selon sa place à l'écran
      const cx = (r.left + r.width / 2) / W - 0.5;
      u.uShift.value.set(-cx * 0.045 - it.follow.x / r.width * 0.5, it.follow.y / r.height * 0.5);

      // relief : les tranches s'écartent au survol et traînent derrière le mouvement
      it.depth += ((it.hover ? 11 : 8) - it.depth) * kH;
      let x = r.left + it.follow.x - u.uHover.value * 4;
      let y = r.top + it.follow.y - u.uHover.value * 4;
      let w = r.width;
      let h = r.height;
      let radius = 18;
      if (opening.it === it) {
        const t = opening.t;
        x += (0 - x) * t;
        y += (0 - y) * t;
        w += (W - w) * t;
        h += (H - h) * t;
        radius *= 1 - t;
        u.uOpen.value = t;
      }
      u.uRadius.value = radius;
      u.uVel.value.copy(it.vel);
      place(it.plane, x, y, w, h);
      it.layers.forEach((m, k) => {
        // les tranches sortent de derrière l'affiche une fois qu'elle est posée
        const d = it.depth * (k + 1) * (0.25 + 0.75 * Math.min(1, Math.max(0, (u.uReveal.value - 0.5) / 0.5)));
        const tx = -it.vel.x * 0.3 * (k + 1);
        const ty = -it.vel.y * 0.3 * (k + 1);
        const mu = m.material.uniforms;
        place(m, r.left + d + tx, r.top + d + ty, r.width, r.height);
        mu.uRadius.value = 18;
        mu.uVel.value.copy(it.vel);
        mu.uReveal.value = u.uReveal.value;
      });

      // le badge « Concept » reste posé sur l'image qui bouge
      const gx = `${(it.follow.x - u.uHover.value * 4).toFixed(1)}px ${(it.follow.y - u.uHover.value * 4).toFixed(1)}px`;
      if (gx !== it.gx) it.media.style.setProperty('--g', (it.gx = gx));
    });

    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    const size = renderer.getSize(new Vector2());
    if (size.x !== W || size.y !== H) renderer.setSize(W, H, false);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
  };

  root.classList.add('has-gallery');

  return {
    /** La galerie est-elle (presque) à l'écran ? */
    active: () => near || !!opening.it,
    frame(dtMs) {
      drawn = true;
      frame(dtMs);
    },
    /** Hors de l'écran : la toile est vidée une fois. */
    rest() {
      if (!drawn) return;
      drawn = false;
      renderer.setRenderTarget(null);
      renderer.clear();
    },
  };
}
