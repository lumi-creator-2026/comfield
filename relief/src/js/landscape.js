/**
 * LE PAYSAGE — sculpté une seule fois au chargement, puis presque gratuit à afficher.
 *
 * Une montagne principale à sommet en plateau (où trône le logo), des chaînes
 * lointaines qui s'estompent en plans successifs, des contours organiques
 * (déformation par bruit), des terrasses douces, un ombrage lisse et une
 * occlusion qui assombrit les creux. Le shader ajoute les courbes de niveau
 * (anti-crénelées, effacées avec la distance), la brume de vallée et la
 * couleur du palier en cours.
 */
import {
  BufferAttribute,
  Color,
  Mesh,
  PlaneGeometry,
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  PointsMaterial,
  ShaderMaterial,
  AdditiveBlending,
  Vector2,
} from 'three';

/* ── bruit déterministe (identique d'un chargement à l'autre) ── */
const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(x, y, oct) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < oct; i++) {
    v += a * noise(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.3;
    a *= 0.5;
  }
  return v;
}
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// profil en dôme arrondi : sommet doux, pied qui s'évase (aucune pointe)
const dome = (t) => (t >= 1 ? 0 : Math.pow(1 - sstep(0, 1, t), 1.3));
// union douce (pas d'arête vive où deux reliefs se rejoignent)
const smax = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

// chaînes lointaines : [x, z, rayon, hauteur]
const RANGES = [
  [-100, -64, 50, 20],
  [72, -116, 54, 22],
  [-134, 18, 42, 16],
  [126, -26, 46, 18],
  [-30, -150, 50, 17],
  [62, 74, 26, 7],
  [-58, 64, 24, 6],
];
// arêtes : bruit « crêté » (les pentes se creusent en contreforts et ravines)
const ridged = (x, y) => {
  let v = 0;
  let a = 0.55;
  for (let i = 0; i < 2; i++) {
    const n = 1 - Math.abs(noise(x, y) * 2 - 1);
    v += a * n * n;
    x = x * 2.1 + 5.2;
    y = y * 2.1 - 3.7;
    a *= 0.5;
  }
  return v;
};

export function makeLandscape({ peak, isMobile }) {
  const STEP = peak / 6;
  const SIZE = 340;
  const N = isMobile ? 220 : 420;

  const heightAt = (x, z) => {
    const r0 = Math.hypot(x, z);
    // contours organiques : le domaine est déformé, sauf au sommet
    const k = sstep(6, 24, r0);
    const wx = (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 34 * k;
    const wz = (fbm(x * 0.03 + 11.3, z * 0.03 - 7.1, 3) - 0.5) * 34 * k;
    const px = x + wx;
    const pz = z + wz;
    // montagne principale, un peu plus étirée vers l'arrière (silhouette asymétrique)
    let h = peak * dome(Math.hypot(px * 0.92, pz * 1.08 + 6) / 48);
    // contreforts et ravines sur les pentes (pas au sommet, pas dans la plaine)
    h += (ridged(px * 0.03, pz * 0.03) - 0.32) * 6.5 * sstep(9, 20, r0) * (1 - sstep(38, 62, r0));
    for (const [cx, cz, rad, amp] of RANGES) {
      h = smax(h, amp * dome(Math.hypot(px - cx, pz - cz) / rad), 4);
    }
    // ondulations de la plaine
    h += (fbm(x * 0.05, z * 0.05, 3) - 0.45) * 2.2 * sstep(10, 30, r0);
    // plateau du sommet, où trône le logo
    h += (peak - h) * sstep(7.5, 4.4, r0);
    // le terrain retombe doucement avant le bord (aucun mur visible)
    h *= 1 - sstep(SIZE * 0.36, SIZE * 0.48, Math.max(Math.abs(x), Math.abs(z)));
    return Math.max(h, 0);
  };
  // terrasses douces : on lit les couches sans dents de scie
  const terrace = (h) => {
    const s = h / STEP;
    const kk = Math.floor(s);
    const q = (kk + sstep(0.18, 0.82, s - kk)) * STEP;
    return h + (q - h) * 0.72;
  };

  /* ── géométrie ── */
  const geo = new PlaneGeometry(SIZE, SIZE, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const count = pos.count;
  const raw = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const h = heightAt(pos.getX(i), pos.getZ(i));
    raw[i] = h;
    pos.setY(i, terrace(h));
  }
  // occlusion : les creux (plus bas que leurs voisins) s'assombrissent
  const occ = new Float32Array(count);
  const row = N + 1;
  const R = 3;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const id = j * row + i;
      let sum = 0;
      let n = 0;
      for (let dj = -R; dj <= R; dj += R) {
        for (let di = -R; di <= R; di += R) {
          const ii = Math.min(N, Math.max(0, i + di));
          const jj = Math.min(N, Math.max(0, j + dj));
          sum += pos.getY(jj * row + ii);
          n++;
        }
      }
      occ[id] = Math.min(1, Math.max(0, 0.78 + (pos.getY(id) - sum / n) * 0.35));
    }
  }
  geo.setAttribute('aHeight', new BufferAttribute(raw, 1));
  geo.setAttribute('aOcc', new BufferAttribute(occ, 1));
  geo.computeVertexNormals();

  const material = new ShaderMaterial({
    toneMapped: false,
    uniforms: {
      uBase: { value: new Color('#0a0a0c') },
      uLine: { value: new Color('#ff5a1f') },
      uMouse: { value: new Vector2(999, 999) },
      uBump: { value: 0 },
      uDpr: { value: 1 },
      uFog: { value: 210 },
    },
    vertexShader: /* glsl */ `
      attribute float aHeight;
      attribute float aOcc;
      uniform vec2 uMouse;
      uniform float uBump;
      varying vec3 vW;
      varying vec3 vN;
      varying float vH;
      varying float vOcc;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        // le relief se soulève sous la souris (jamais sur le sommet)
        vec2 d = w.xz - uMouse;
        float g = exp(-dot(d, d) / 70.0) * smoothstep(8.0, 12.0, length(w.xz)) * uBump;
        float lift = g * ${(STEP * 1.6).toFixed(2)};
        w.y += lift;
        vec2 grad = -2.0 * d / 70.0 * lift;
        vN = normalize(normal - vec3(grad.x, 0.0, grad.y));
        vH = aHeight + lift;
        vOcc = aOcc;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uLine;
      uniform float uFog;
      uniform float uDpr;
      varying vec3 vW;
      varying vec3 vN;
      varying float vH;
      varying float vOcc;
      float iso(float f, float px) {
        float w = max(fwidth(f), 1e-4);
        float g = abs(fract(f - 0.5) - 0.5) / (w * px * uDpr);
        // au loin, les lignes se resserrent : on les efface au lieu de les laisser scintiller
        return (1.0 - min(g, 1.0)) * (1.0 - smoothstep(0.12, 0.45, w * uDpr));
      }
      void main() {
        vec3 n = normalize(vN);
        vec3 L = normalize(vec3(-0.5, 0.78, 0.38));
        float diff = clamp((dot(n, L) + 0.25) / 1.25, 0.0, 1.0);
        float alt = clamp(vW.y / ${peak.toFixed(1)}, 0.0, 1.0);
        vec3 col = mix(uBase, uLine, 0.05 + 0.09 * alt);
        col *= (0.5 + 0.62 * diff) * mix(0.68, 1.0, vOcc);
        float dist = distance(cameraPosition, vW);
        float fade = 1.0 - smoothstep(70.0, 190.0, dist);
        // lignes majeures : au milieu de chaque marche réelle du terrain (contour net,
        // jamais posées sur un replat) ; lignes fines : courbes intermédiaires discrètes
        float major = iso(vW.y / ${STEP.toFixed(2)} + 0.5, 1.3);
        float minor = iso(vW.y / ${(STEP / 2).toFixed(2)} + 0.25, 0.85);
        col = mix(col, uLine, (minor * 0.1 + major * 0.66) * fade);
        // brume de vallée : les creux lointains se perdent dans l'air
        float mist = (1.0 - smoothstep(0.0, 9.0, vW.y)) * smoothstep(40.0, 150.0, dist) * 0.55;
        col = mix(col, mix(uBase, uLine, 0.12), mist);
        // perspective atmosphérique : les plans lointains se fondent dans le ciel
        float fog = 1.0 - exp(-pow(dist / uFog, 2.2));
        gl_FragColor = vec4(mix(col, uBase, fog), 1.0);
        #include <colorspace_fragment>
      }`,
  });

  const terrain = new Mesh(geo, material);
  terrain.frustumCulled = false;

  // plaine jusqu'à l'horizon (même matière, hauteur nulle)
  const plainGeo = new PlaneGeometry(4000, 4000, 1, 1);
  plainGeo.rotateX(-Math.PI / 2);
  plainGeo.translate(0, -0.05, 0);
  plainGeo.setAttribute('aHeight', new BufferAttribute(new Float32Array(4), 1));
  plainGeo.setAttribute('aOcc', new BufferAttribute(new Float32Array([1, 1, 1, 1]), 1));
  const plain = new Mesh(plainGeo, material);
  plain.renderOrder = -1;

  /* ── halo derrière le sommet (lumière rasante, comme un soleil couchant) ── */
  const glow = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      uniforms: { uColor: { value: new Color('#ff5a1f') }, uAlpha: { value: 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAlpha; varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = pow(max(1.0 - d, 0.0), 2.6) * uAlpha;
          gl_FragColor = vec4(uColor * a, a);
          #include <colorspace_fragment>
        }`,
    })
  );
  glow.scale.setScalar(150);
  glow.renderOrder = -2;

  /* ── étoiles (visibles seulement la nuit, au départ) ── */
  const starCount = isMobile ? 260 : 700;
  const sp = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const th = hash(i, 1.3) * Math.PI * 2;
    const ph = 0.06 + hash(i, 7.7) * 0.9;
    const rr = 520;
    sp[i * 3] = Math.cos(th) * Math.cos(ph) * rr;
    sp[i * 3 + 1] = Math.sin(ph) * rr;
    sp[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * rr;
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new Float32BufferAttribute(sp, 3));
  const stars = new Points(
    starGeo,
    new PointsMaterial({ color: 0xf4f1ec, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, fog: false })
  );

  return { terrain, plain, material, glow, stars, heightAt, terrace };
}
