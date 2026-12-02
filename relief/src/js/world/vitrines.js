/**
 * LES RÉALISATIONS — des vitrines creusées dans la roche de la quatrième strate.
 *
 * Chaque projet est une niche taillée dans la paroi : un cadre de pierre, un
 * liseré de lumière, l'affiche du site au fond, comme derrière une vitre.
 * La section s'épingle ; le défilement fait longer la paroi à la caméra, qui
 * marque un temps devant chaque vitrine (la légende du projet s'affiche en
 * bas à gauche).
 *
 *  - Arrivée : l'affiche se dépose par colonnes de pixels.
 *  - Survol : la vitrine s'allume, l'affiche se bombe comme du verre liquide
 *    autour du curseur et l'aperçu vidéo s'y fond ; la lumière déborde sur la roche.
 *  - Clic : la caméra plonge dans l'affiche jusqu'à ce qu'elle remplisse
 *    l'écran, puis le projet s'ouvre. La dernière niche (« Votre projet »)
 *    mène au formulaire.
 *  - Le HTML garde les liens, le texte et le clavier (Tab amène la caméra
 *    devant la vitrine, Entrée y plonge).
 */
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Raycaster,
  SRGBColorSpace,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Texture,
  Vector2,
  Vector3,
  VideoTexture,
} from 'three';
import { H0 } from './config.js';
import { K, WORK, workR } from './strata.js';
import { $, $$, finePointer } from '../env.js';

const { smoothstep } = MathUtils;
export const WORK_DEPTH = WORK.d; // m : la salle des réalisations
const PW = WORK.pw; // affiche (16:10)
const PH = WORK.ph;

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

const POSTER_VERT = /* glsl */ `
uniform float uHover;
uniform vec2 uMouse;
uniform float uTime;
uniform float uOpen;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  // au survol, l'affiche se bombe comme du verre liquide autour du curseur
  vec2 d = (uv - uMouse) * vec2(1.6, 1.0);
  float dist = length(d);
  float bulge = sin(uv.x * 3.14159) * sin(uv.y * 3.14159);
  p.z += (bulge * 0.16 + exp(-dist * dist * 9.0) * 0.22 + sin(dist * 22.0 - uTime * 6.0) * exp(-dist * 4.0) * 0.025) * uHover * (1.0 - uOpen);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const POSTER_FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform sampler2D uVid;
uniform vec2 uImg;
uniform vec2 uVidRes;
uniform vec2 uMouse;
uniform float uMix;
uniform float uHover;
uniform float uActive;
uniform float uReveal;
uniform float uOpen;
uniform float uTime;
uniform float uHasTex;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
// cadrage « cover », calé en haut (comme object-position: top center)
vec2 cover(vec2 uv, vec2 img) {
  float rb = ${(PW / PH).toFixed(4)};
  float ri = img.x / img.y;
  vec2 s = rb > ri ? vec2(1.0, ri / rb) : vec2(rb / ri, 1.0);
  return vec2((1.0 - s.x) * 0.5, 1.0 - s.y) + uv * s;
}
void main() {
  vec2 uv = vUv;
  // arrivée : chaque colonne de pixels tombe en place
  float cols = 48.0;
  float col = floor(vUv.x * cols);
  float n = hash(col + 1.0);
  float t = clamp(uReveal * 1.7 - n * 0.55 - (1.0 - vUv.y) * 0.15, 0.0, 1.0);
  float fall = pow(1.0 - t, 3.0);
  uv.y += fall * (0.35 + n * 0.5);
  // survol : une onde autour du curseur, et la loupe du verre
  vec2 d = (vUv - uMouse) * vec2(1.6, 1.0);
  float dist = length(d);
  vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);
  uv += dir / vec2(1.6, 1.0) * sin(dist * 30.0 - uTime * 5.5) * exp(-dist * 3.2) * 0.0035 * uHover;
  uv -= d / vec2(1.6, 1.0) * 0.035 * uHover * exp(-dist * dist * 5.0);
  // la plongée : une onde part du centre
  float ring = uOpen * 1.6;
  float band = exp(-pow((dist - ring) * 6.0, 2.0)) * sin(uOpen * 3.14159);
  uv -= dir * band * 0.04;
  float px = mix(1.0, 22.0, fall);
  if (px > 1.5) {
    vec2 grid = vec2(720.0, 450.0) / px;
    uv = (floor(uv * grid) + 0.5) / grid;
  }
  uv = clamp(uv, 0.0, 1.0);
  vec3 c = vec3(0.03, 0.02, 0.02);
  if (uHasTex > 0.5) c = texture2D(uTex, cover(uv, uImg)).rgb;
  if (uMix > 0.001) c = mix(c, texture2D(uVid, cover(uv, uVidRes)).rgb, uMix);
  // avant son arrivée, la vitrine n'est pas un écran éteint : un verre fumé, une lueur derrière
  vec2 dc = (vUv - vec2(0.5, 0.55)) * vec2(1.6, 1.0);
  vec3 dormant = vec3(0.06, 0.028, 0.018) * (0.75 + 0.5 * vUv.y) + vec3(1.0, 0.48, 0.22) * exp(-dot(dc, dc) * 3.2) * 0.11;
  c = mix(dormant / mix(0.42, 0.95, uActive), c, smoothstep(0.0, 0.3, t));
  // derrière une vitre : un peu éteinte au repos, allumée quand on la regarde, éclatante au survol
  c *= mix(0.42, 0.95, uActive) + uHover * 0.22;
  // le reflet de la vitre : une lame de lumière en biais
  float sheen = smoothstep(0.12, 0.0, abs(vUv.x - vUv.y * 0.55 - 0.15 - uHover * 0.25)) * 0.06;
  c += vec3(1.0, 0.8, 0.65) * sheen * (0.4 + uActive);
  // le reflet de la lampe sur la vitre, là où est la souris
  c += vec3(1.0, 0.86, 0.72) * exp(-dist * dist * 38.0) * 0.22 * uHover;
  // les bords de l'affiche s'assombrissent dans la niche
  float ex = min(vUv.x, 1.0 - vUv.x) * ${(PW / PH).toFixed(3)};
  float ey = min(vUv.y, 1.0 - vUv.y);
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.12, min(ex, ey)) * (1.0 - uOpen) + uOpen);
  c += vec3(1.0, 0.75, 0.55) * band * 0.25;
  // (les colonnes pas encore tombées montrent le verre fumé, jamais du noir)
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

export function makeVitrines({ uniforms: TU, strata, gsap, ScrollTrigger, onRelease }) {
  const section = $('[data-work]');
  const cards = section ? $$('.project', section) : [];
  if (!section || !cards.length) return null;
  const root = document.documentElement;
  const N = cards.length;
  const group = new Group();
  const y = H0 - WORK_DEPTH * K;
  // le long de la paroi : la première vitrine est là où la caméra regarde en arrivant
  const A0 = WORK.a0;
  const STEP = WORK.step;
  const ang = (i) => A0 + i * STEP;
  // le nu de la paroi (sans la niche)
  const Rw = workR();
  const wallPoint = (a, out) => out.set(Math.cos(a) * Rw, y, Math.sin(a) * Rw);

  /* ── Matières communes ── */
  const frameGeo = (() => {
    const outer = roundedRect(PW + 1.6, PH + 1.5, 0.75);
    outer.holes.push(roundedRect(PW + 0.2, PH + 0.2, 0.22));
    const g = new ExtrudeGeometry(outer, { depth: 1.15, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -1.15);
    return g;
  })();
  // le cadre est taillé dans la même roche que la paroi (même matière : il fait corps avec elle)
  const frameMat = strata.rockMaterial || new MeshStandardMaterial({ color: '#2a160d', roughness: 0.84, metalness: 0 });
  const stripGeo = (() => {
    const s = roundedRect(PW + 0.2, PH + 0.2, 0.22);
    s.holes.push(roundedRect(PW - 0.02, PH - 0.02, 0.12));
    return new ShapeGeometry(s, 8);
  })();
  const posterGeo = new PlaneGeometry(PW, PH, 36, 24);

  const vitrines = cards.map((card, i) => {
    const a = ang(i);
    const W = wallPoint(a, new Vector3());
    const n = new Vector3(Math.cos(a), 0, Math.sin(a)); // vers l'extérieur
    // +z regarde vers l'axe du puits : le cadre déborde de 0,9 devant la paroi, l'affiche est au fond de la niche
    const g = new Group();
    g.position.copy(W);
    g.lookAt(new Vector3(0, y, 0));
    const frame = new Mesh(frameGeo, frameMat);
    frame.position.z = 0.78;
    g.add(frame);
    const stripMat = new MeshBasicMaterial({ color: new Color(2.2, 0.62, 0.16), transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide });
    const strip = new Mesh(stripGeo, stripMat);
    strip.position.z = -0.62;
    g.add(strip);
    const u = {
      uTex: { value: null },
      uVid: { value: null },
      uImg: { value: new Vector2(16, 10) },
      uVidRes: { value: new Vector2(16, 10) },
      uMouse: { value: new Vector2(0.5, 0.5) },
      uMix: { value: 0 },
      uHover: { value: 0 },
      uActive: { value: 0 },
      uReveal: { value: 0 },
      uOpen: { value: 0 },
      uTime: TU.uTime,
      uHasTex: { value: 0 },
    };
    const poster = new Mesh(posterGeo, new ShaderMaterial({ uniforms: u, vertexShader: POSTER_VERT, fragmentShader: POSTER_FRAG, toneMapped: false }));
    poster.position.z = -0.72;
    poster.userData.i = i;
    g.add(poster);
    group.add(g);

    const cta = card.classList.contains('project--cta');
    const href = card.getAttribute('href');
    // la plaque gravée sous la niche : le numéro et le nom
    const pc = document.createElement('canvas');
    pc.width = 1024;
    pc.height = 128;
    const px = pc.getContext('2d');
    px.font = '500 46px "JetBrains Mono", ui-monospace, monospace';
    if ('letterSpacing' in px) px.letterSpacing = '10px';
    px.fillStyle = '#ffb08a';
    const label = `${String(i + 1).padStart(2, '0')} — ${(card.querySelector('.project__title')?.textContent || '').trim().toUpperCase()}`;
    px.fillText(label, 8, 80);
    const ptex = new CanvasTexture(pc);
    ptex.colorSpace = SRGBColorSpace;
    const plaqueMat = new MeshBasicMaterial({ map: ptex, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false });
    const plaque = new Mesh(new PlaneGeometry(4.4, 0.55), plaqueMat);
    plaque.position.set(-PW / 2 + 1.75, -PH / 2 - 1.45, 0.3);
    g.add(plaque);
    const v = { card, g, poster, strip, stripMat, plaqueMat, u, a, W, n, cta, href, hover: 0, active: 0, revealed: false, video: null, vtex: null };
    if (card.dataset.poster) {
      const img = new Image();
      img.decoding = 'async';
      img.src = card.dataset.poster;
      img
        .decode()
        .then(() => {
          const tex = new Texture(img);
          tex.colorSpace = SRGBColorSpace;
          tex.needsUpdate = true;
          u.uTex.value = tex;
          u.uImg.value.set(img.naturalWidth, img.naturalHeight);
          u.uHasTex.value = 1;
        })
        .catch(() => {});
    } else {
      // la dernière niche : votre projet (une affiche dessinée)
      const c = document.createElement('canvas');
      c.width = 1440;
      c.height = 900;
      const x = c.getContext('2d');
      const grd = x.createRadialGradient(1080, 1100, 80, 1080, 1100, 1200);
      grd.addColorStop(0, '#5a1c07');
      grd.addColorStop(1, '#0a0a0c');
      x.fillStyle = grd;
      x.fillRect(0, 0, 1440, 900);
      x.strokeStyle = 'rgba(255, 90, 31, 0.22)';
      for (let r = 60; r < 1600; r += 46) {
        x.beginPath();
        x.arc(1080, 1100, r, 0, Math.PI * 2);
        x.stroke();
      }
      x.fillStyle = '#f4f1ec';
      x.font = "800 118px Syne, 'Arial Black', sans-serif";
      x.fillText('Le prochain,', 110, 380);
      x.fillText("c'est le vôtre.", 110, 510);
      x.fillStyle = '#ff5a1f';
      x.font = '500 40px "JetBrains Mono", ui-monospace, monospace';
      x.fillText('LANCER MON PROJET  →', 116, 640);
      const tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      u.uTex.value = tex;
      u.uImg.value.set(1440, 900);
      u.uHasTex.value = 1;
    }
    return v;
  });

  // la lumière des vitrines déborde sur la roche (et une vraie lumière pour le cadre de pierre)
  const spill = new PointLight('#ff8a4a', 0, 22, 1.5);
  group.add(spill);
  strata.uniforms.uVit.value.forEach((v4) => v4.set(0, -999, 0, 0));

  /* ── La section s'épingle : la caméra longe la paroi ── */
  onRelease?.();
  root.classList.add('has-vitrines');
  let progress = 0;
  const st = ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${Math.round(innerHeight * (N - 1) * 0.95)}`,
    pin: $('.work__pin', section),
    scrub: true,
    anticipatePin: 1,
    onUpdate: (s) => (progress = s.progress),
  });
  let current = -1;
  const setCurrent = (i) => {
    if (i === current) return;
    current = i;
    cards.forEach((c, k) => c.classList.toggle('is-current', k === i));
  };
  setCurrent(0);
  // au clavier : le lien qui reçoit le focus amène la caméra devant sa vitrine
  cards.forEach((c, i) =>
    c.addEventListener('focus', () => {
      if (st.end <= st.start) return;
      window.scrollTo(0, st.start + ((st.end - st.start) * i) / (N - 1));
    })
  );

  /* ── Survol (rayon depuis la souris) et plongée ── */
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  let hovered = -1;
  let pointerIn = false;
  window.addEventListener(
    'pointermove',
    (e) => {
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      pointerIn = e.pointerType === 'mouse';
    },
    { passive: true }
  );

  const plunge = { t: 0, i: -1, active: false };
  const plungePos = new Vector3();
  const plungeLook = new Vector3();
  const reset = () => {
    plunge.t = 0;
    plunge.i = -1;
    plunge.active = false;
    vitrines.forEach((v) => (v.u.uOpen.value = 0));
    root.classList.remove('is-opening');
  };
  window.addEventListener('pageshow', (e) => e.persisted && reset());
  const go = (i, fov) =>
    new Promise((done) => {
      const v = vitrines[i];
      plunge.i = i;
      plunge.active = true;
      // assez près pour que l'affiche remplisse l'écran
      const d = (PH / 2 / Math.tan(MathUtils.degToRad(fov) / 2)) * 0.86;
      plungeLook.copy(v.poster.getWorldPosition(new Vector3()));
      plungePos.copy(plungeLook).addScaledVector(v.n, -d);
      root.classList.add('is-opening');
      gsap.to(plunge, { t: 1, duration: 1.25, ease: 'expo.inOut', onComplete: done });
      gsap.to(v.u.uOpen, { value: 1, duration: 1.25, ease: 'power2.inOut' });
    });

  let getFov = () => 50;
  const activate = (i, e) => {
    const v = vitrines[i];
    if (!v) return;
    if (v.cta) {
      e?.preventDefault();
      document.querySelector('#contact')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0)) return;
    e?.preventDefault();
    go(i, getFov()).then(() => (location.href = v.href));
  };
  // un clic sur la vitrine survolée (n'importe où dans la section), ou sur le lien du projet
  let lastCam = null;
  const tapNdc = new Vector2();
  section.addEventListener(
    'click',
    (e) => {
      const link = e.target.closest('.project');
      if (link) return activate(cards.indexOf(link), e);
      if (e.target.closest('a, button')) return;
      // au doigt (pas de survol) : la vitrine sous le point touché
      let i = hovered;
      if (i < 0 && lastCam && weight > 0.6) {
        tapNdc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        raycaster.setFromCamera(tapNdc, lastCam);
        const hit = raycaster.intersectObjects(vitrines.map((v) => v.poster), false)[0];
        if (hit) i = hit.object.userData.i;
      }
      if (i >= 0) activate(i, e);
    },
    true
  );
  // au doigt, on ne survole pas : on touche
  if (!finePointer) {
    const aside = $('.work__aside', section);
    if (aside) aside.textContent = 'Des concepts imaginés et développés au studio. Touchez une vitrine pour y entrer.';
  }

  /* ── Une image ── */
  const tmp = new Vector3();
  let weight = 0;
  const update = ({ dt, camera, lampOn }) => {
    lastCam = camera;
    // la salle est-elle à l'écran ? (avant, pendant, juste après l'épinglage)
    const H = innerHeight;
    const sy = scrollY;
    weight = plunge.active ? 1 : Math.min(smoothstep(sy, st.start - H * 0.9, st.start), 1 - smoothstep(sy, st.end, st.end + H * 0.9));
    group.visible = weight > 0.001 || plunge.active;
    if (!group.visible) {
      strata.uniforms.uVit.value.forEach((v4) => (v4.w = 0));
      spill.intensity = 0;
      if (hovered >= 0) root.classList.remove('world-view');
      hovered = -1;
      return;
    }
    const f = progress * (N - 1);
    const fr0 = f - Math.floor(f);
    const gliding = f < N - 1 - 1e-3 && fr0 > 0.24 && fr0 < 0.76;
    setCurrent(gliding ? -1 : Math.round(f));

    // survol
    let h = -1;
    if (pointerIn && lampOn && weight > 0.6 && !plunge.active) {
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(vitrines.map((v) => v.poster), false)[0];
      if (hit) {
        h = hit.object.userData.i;
        vitrines[h].u.uMouse.value.lerp(hit.uv, 1 - Math.exp(-dt * 12));
      }
    }
    if (h !== hovered) {
      hovered = h;
      root.classList.toggle('world-view', h >= 0);
    }

    let best = 0;
    vitrines.forEach((v, i) => {
      const near = 1 - smoothstep(Math.abs(f - i), 0.35, 0.9);
      v.active += (near - v.active) * (1 - Math.exp(-dt * 4));
      v.hover += ((i === hovered ? 1 : 0) - v.hover) * (1 - Math.exp(-dt * 6));
      v.u.uActive.value = v.active;
      v.u.uHover.value = v.hover;
      // première visite : l'affiche se dépose
      if (!v.revealed && v.active > 0.5) {
        v.revealed = true;
        gsap.to(v.u.uReveal, { value: 1, duration: 1.6, ease: 'power3.out' });
      }
      v.stripMat.opacity = 0.18 + v.active * 0.45 + v.hover * 0.6;
      v.plaqueMat.opacity = 0.22 + v.active * 0.6;
      // l'aperçu vidéo, au survol
      if (v.hover > 0.5 && v.card.dataset.video && !v.video) {
        const vid = document.createElement('video');
        Object.assign(vid, { src: v.card.dataset.video, muted: true, loop: true, playsInline: true });
        vid.setAttribute('aria-hidden', 'true');
        v.video = vid;
        v.vtex = new VideoTexture(vid);
        v.vtex.colorSpace = SRGBColorSpace;
        v.u.uVid.value = v.vtex;
      }
      if (v.video) {
        if (i === hovered && v.video.paused) v.video.play().catch(() => {});
        if (i !== hovered && !v.video.paused && v.hover < 0.05) v.video.pause();
        if (v.video.videoWidth) v.u.uVidRes.value.set(v.video.videoWidth, v.video.videoHeight);
        v.u.uMix.value += ((i === hovered && v.video.readyState >= 2 ? 1 : 0) - v.u.uMix.value) * (1 - Math.exp(-dt * 5));
      }
      // la lumière de la vitrine sur la roche
      v.poster.getWorldPosition(tmp);
      strata.uniforms.uVit.value[i]?.set(tmp.x, tmp.y, tmp.z, (0.25 + v.active * 0.9 + v.hover * 1.4) * weight);
      if (v.active > vitrines[best].active) best = i;
    });
    const bv = vitrines[best];
    bv.poster.getWorldPosition(spill.position).addScaledVector(bv.n, -3);
    spill.intensity = (12 + bv.hover * 30) * weight;
  };

  /** La pose de la caméra dans la salle (devant la vitrine en cours), et la plongée. */
  const pose = (outPos, outLook, mobile) => {
    const f = progress * (N - 1);
    const i0 = Math.min(N - 2, Math.floor(f));
    const fr = f - i0;
    // un temps devant chaque vitrine, puis le glissement vers la suivante
    const e = smoothstep(fr, 0.22, 0.78);
    const a = ang(i0 + e);
    wallPoint(a, tmp);
    const n = new Vector3(Math.cos(a), 0, Math.sin(a));
    const dist = mobile ? 17 : 12.5;
    outPos.copy(tmp).addScaledVector(n, -dist);
    outPos.y += 0.3;
    outLook.copy(tmp).addScaledVector(n, 0.7);
    // la vitrine un peu sous le milieu de l'écran : le titre et son texte restent dégagés
    outLook.y += 0.9;
    if (plunge.active) {
      const t = plunge.t;
      outPos.lerp(plungePos, t);
      outLook.lerp(plungeLook, t);
    }
    return { moving: Math.min(fr, 1 - fr) > 0.22 ? 1 : 0 };
  };

  return {
    group,
    update,
    pose,
    get weight() {
      return weight;
    },
    get plunging() {
      return plunge.active ? plunge.t : 0;
    },
    setFov(fn) {
      getFov = fn;
    },
  };
}

