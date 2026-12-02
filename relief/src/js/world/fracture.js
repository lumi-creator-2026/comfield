/**
 * LA FRACTURE — le sol se fend autour du monolithe, puis tombe dans le puits.
 *
 *  - Les éclats sont les cellules de Voronoï du bouchon (germes communs avec
 *    le sol, config.js), découpées par son bord irrégulier. Leur dessus porte
 *    exactement la matière du sol (même shader, position « au repos ») : au
 *    moment de la rupture, rien ne saute. Leurs flancs sont de la terre puis
 *    de la roche, en lits.
 *  - Tout est fonction de la progression du défilement (b, 0 → 1) : on peut
 *    remonter, les éclats remontent. Aucun état caché.
 *  - Sous le bouchon : le puits, une paroi de strates qui descend vers une
 *    lueur orange (le noyau, tout au fond).
 *  - Poussière de roche soulevée par la chute (de grandes bouffées douces,
 *    éclairées à contre-jour) et graviers qui tombent dans le vide.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Points,
  PointLight,
  ShaderMaterial,
  Vector3,
} from 'three';
import { H0, plugR } from './config.js';

const { clamp, smoothstep } = MathUtils;
const sstep = (a, b, x) => smoothstep(x, a, b);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Découpe d'un polygone convexe par le demi-plan des points plus proches de a que de b. */
function clipHalf(poly, a, b) {
  const mx = (a[0] + b[0]) / 2;
  const mz = (a[1] + b[1]) / 2;
  const nx = b[0] - a[0];
  const nz = b[1] - a[1];
  const side = (p) => (p[0] - mx) * nx + (p[1] - mz) * nz; // < 0 : côté a
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const sp = side(p);
    const sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

/**
 * Cellule de Voronoï du germe i, intersectée avec le bouchon (non convexe,
 * mais étoilé autour du centre) : on découpe un grand carré par les
 * bissectrices, puis on remplace la partie hors du bouchon par son bord.
 */
function cell(seeds, i) {
  let poly = [
    [-30, -30],
    [30, -30],
    [30, 30],
    [-30, 30],
  ];
  for (let j = 0; j < seeds.length; j++) if (j !== i) poly = clipHalf(poly, seeds[i], seeds[j]);
  // échantillonne le contour finement, puis ramène chaque point dans le bouchon
  const dense = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.ceil(L / 0.35));
    for (let s = 0; s < n; s++) dense.push([p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n]);
  }
  const out = dense.map(([x, z]) => {
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const R = plugR(a);
    return r > R ? [(x / r) * R, (z / r) * R] : [x, z];
  });
  // retire les doublons consécutifs (les points ramenés sur le bord se superposent)
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02;
  });
}

export function makeFracture({ land, isMobile, uniforms: TU }) {
  const group = new Group();
  const seeds = land.seeds.map((v) => [v.x, v.y]);
  const rnd = rng(77);

  /* ── Matières ── */
  // le dessus : la matière du sol, attachée à sa position d'origine
  const topMat = new ShaderMaterial({
    vertexShader: land.material.vertexShader,
    fragmentShader: land.material.fragmentShader,
    uniforms: land.material.uniforms,
    defines: { SHARD: 1 },
    toneMapped: false,
  });
  // les flancs : terre humide et racines en haut, roche litée dessous ; la chaleur du fond les rougit
  const sideMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });

  /* ── Les éclats ── */
  const shards = [];
  for (let i = 0; i < seeds.length; i++) {
    const poly = cell(seeds, i);
    if (poly.length < 3) continue;
    let cx = 0;
    let cz = 0;
    for (const [x, z] of poly) {
      cx += x;
      cz += z;
    }
    cx /= poly.length;
    cz /= poly.length;
    const cy = land.ground(cx, cz);
    const depth = 1.6 + rnd() * 1.6;

    // dessus : éventail depuis le centre, avec un anneau intermédiaire (suit les ondulations du sol)
    const pos = [];
    const rest = [];
    const nrm = [];
    const hgt = [];
    const occ = [];
    const shLo = [];
    const shHi = [];
    const sides = [];
    const sideCol = [];
    const addTop = (x, z) => {
      const y = land.ground(x, z);
      pos.push(x - cx, y - cy, z - cz);
      rest.push(x, y, z);
      const e = 0.5;
      const nx = (land.ground(x - e, z) - land.ground(x + e, z)) / (2 * e);
      const nz = (land.ground(x, z - e) - land.ground(x, z + e)) / (2 * e);
      const l = Math.hypot(nx, 1, nz);
      nrm.push(nx / l, 1 / l, nz / l);
      hgt.push(y);
      const [lo, hi, oc] = land.shadeAt(x, z);
      shLo.push(lo);
      shHi.push(hi);
      occ.push(oc);
    };
    const n = poly.length;
    addTop(cx, cz);
    for (const [x, z] of poly) addTop(cx + (x - cx) * 0.55, cz + (z - cz) * 0.55);
    for (const [x, z] of poly) addTop(x, z);
    const idx = [];
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      idx.push(0, 1 + k2, 1 + k);
      const a = 1 + k;
      const b = 1 + k2;
      const c = 1 + n + k;
      const d = 1 + n + k2;
      idx.push(a, b, c, b, d, c);
    }
    const top = new BufferGeometry();
    top.setAttribute('position', new Float32BufferAttribute(pos, 3));
    top.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    top.setAttribute('aRest', new Float32BufferAttribute(rest, 3));
    top.setAttribute('aHeight', new Float32BufferAttribute(hgt, 1));
    top.setAttribute('aOcc', new Float32BufferAttribute(occ, 1));
    top.setAttribute('aShLo', new Float32BufferAttribute(shLo, 1));
    top.setAttribute('aShHi', new Float32BufferAttribute(shHi, 1));
    top.setIndex(idx);

    // flancs et dessous : un bloc de terre et de roche, au fond irrégulier
    const soil = new Color('#3a2516');
    const rock = new Color('#6b4b36');
    const deep = new Color('#2a1a12');
    const tmpC = new Color();
    const bottomY = [];
    for (let k = 0; k < n; k++) bottomY.push(-depth * (0.75 + 0.5 * rnd()));
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      const [x1, z1] = poly[k];
      const [x2, z2] = poly[k2];
      const y1 = land.ground(x1, z1) - cy;
      const y2 = land.ground(x2, z2) - cy;
      const quad = [
        [x1 - cx, y1, z1 - cz],
        [x2 - cx, y2, z2 - cz],
        [x2 - cx, bottomY[k2], z2 - cz],
        [x1 - cx, bottomY[k], z1 - cz],
      ];
      // deux bandes : la terre (sous l'herbe), puis la roche
      const mid = (v, t) => [v[0], v[1] + (bottomY[0] - v[1]) * t, v[2]];
      const s1 = [quad[0], quad[1], mid(quad[1], 0.22), mid(quad[0], 0.22)];
      const s2 = [s1[3], s1[2], quad[2], quad[3]];
      for (const [face, c0, c1] of [
        [s1, soil, soil],
        [s2, rock, deep],
      ]) {
        const tri = [face[0], face[1], face[2], face[0], face[2], face[3]];
        tri.forEach((v, j) => {
          sides.push(...v);
          const t = j === 2 || j === 4 || j === 5 ? 1 : 0;
          tmpC.copy(c0).lerp(c1, t).multiplyScalar(0.85 + rnd() * 0.3);
          sideCol.push(tmpC.r, tmpC.g, tmpC.b);
        });
      }
    }
    // dessous (éventail)
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n;
      sides.push(0, -depth, 0, poly[k2][0] - cx, bottomY[k2], poly[k2][1] - cz, poly[k][0] - cx, bottomY[k], poly[k][1] - cz);
      for (let j = 0; j < 3; j++) sideCol.push(deep.r, deep.g, deep.b);
    }
    const sideGeo = new BufferGeometry();
    sideGeo.setAttribute('position', new Float32BufferAttribute(sides, 3));
    sideGeo.setAttribute('color', new Float32BufferAttribute(sideCol, 3));
    sideGeo.computeVertexNormals();

    const g = new Group();
    g.position.set(cx, cy, cz);
    const topMesh = new Mesh(top, topMat);
    const sideMesh = new Mesh(sideGeo, sideMat);
    sideMesh.castShadow = !isMobile;
    sideMesh.receiveShadow = !isMobile;
    g.add(topMesh, sideMesh);
    g.visible = false;
    group.add(g);
    const r = Math.hypot(cx, cz);
    shards.push({
      g,
      rest: new Vector3(cx, cy, cz),
      r,
      // les éclats proches du monolithe cèdent d'abord ; un peu de hasard
      delay: (r / 11) * 0.5 + rnd() * 0.12,
      fall: 0.8 + rnd() * 0.6,
      out: new Vector3(cx, 0, cz).normalize().multiplyScalar(-0.6 - rnd() * 1.2),
      axis: new Vector3(rnd() - 0.5, rnd() * 0.3, rnd() - 0.5).normalize(),
      spin: (rnd() - 0.5) * 5,
    });
  }

  // la chaleur du fond, sur la face cachée des éclats et le dessous du monolithe
  const heat = new PointLight('#ff5a1f', 0, 40, 1.4);
  heat.position.set(0, H0 - 6, 0);
  group.add(heat);

  /* ── Poussière soulevée (bouffées) et graviers qui tombent ── */
  const DUST = isMobile ? 70 : 160;
  const GRAVEL = isMobile ? 160 : 420;
  const N = DUST + GRAVEL;
  const pPos = new Float32Array(N * 3);
  const pData = new Float32Array(N * 4); // départ (x, z), seed, type
  const drnd = rng(5);
  for (let i = 0; i < N; i++) {
    const a = drnd() * Math.PI * 2;
    const dust = i < DUST;
    const r = dust ? plugR(a) * (0.35 + drnd() * 0.75) : plugR(a) * Math.sqrt(drnd());
    pData[i * 4] = Math.cos(a) * r;
    pData[i * 4 + 1] = Math.sin(a) * r;
    pData[i * 4 + 2] = drnd();
    pData[i * 4 + 3] = dust ? 1 : 0;
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pPos, 3));
  pGeo.setAttribute('aData', new BufferAttribute(pData, 4));
  const dustUniforms = {
    uB: { value: 0 },
    uTime: TU.uTime,
    uSunCol: TU.uSunCol,
    uSkySun: TU.uSkySun,
    uHorizon: TU.uHorizon,
    uDpr: { value: 1 },
    uH0: { value: H0 },
  };
  const dust = new Points(
    pGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: NormalBlending,
      toneMapped: false,
      uniforms: dustUniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aData;
        uniform float uB;
        uniform float uTime;
        uniform float uDpr;
        uniform float uH0;
        uniform vec3 uSkySun;
        varying float vA;
        varying float vType;
        varying float vBack;
        void main() {
          float seed = aData.z;
          float isDust = aData.w;
          vec2 o = aData.xy;
          // chaque grain part à son heure (les bords cèdent après le centre)
          float t0 = length(o) / 11.0 * 0.45 + seed * 0.12;
          float t = clamp((uB - t0) / (isDust > 0.5 ? 0.9 : 0.6), 0.0, 1.0);
          vec3 p;
          if (isDust > 0.5) {
            // une bouffée monte, s'étale, dérive et retombe lentement
            vec2 dir = normalize(o + vec2(0.001));
            float up = (1.0 - (1.0 - t) * (1.0 - t)) * (2.5 + seed * 3.5) - t * t * 2.0;
            vec2 xz = o + dir * t * (1.5 + seed * 3.0);
            xz += vec2(sin(uTime * 0.3 + seed * 20.0), cos(uTime * 0.23 + seed * 13.0)) * t * 0.8;
            p = vec3(xz.x, uH0 + 0.3 + up, xz.y);
            vA = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t)) * (0.12 + seed * 0.1);
            gl_PointSize = (120.0 + seed * 220.0) * (0.4 + t) * uDpr;
          } else {
            // les graviers tombent dans le vide
            float fall = t * t * (14.0 + seed * 20.0);
            p = vec3(o.x, uH0 - 0.2 - fall, o.y);
            vA = step(0.001, t) * (1.0 - smoothstep(0.7, 1.0, t));
            gl_PointSize = (2.0 + seed * 5.0) * uDpr;
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize *= clamp(14.0 / -mv.z, 0.05, 3.0);
          vType = isDust;
          vec3 toP = normalize(p - cameraPosition);
          vBack = pow(max(dot(toP, uSkySun), 0.0), 4.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunCol;
        uniform vec3 uHorizon;
        varying float vA;
        varying float vType;
        varying float vBack;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          if (vType > 0.5) {
            // poussière : ocre, translucide, illuminée quand on regarde vers le soleil
            float a = (1.0 - smoothstep(0.1, 1.0, d)) * vA;
            vec3 col = mix(vec3(0.16, 0.11, 0.08), uHorizon * 0.9, 0.5) + uSunCol * vBack * 1.4;
            gl_FragColor = vec4(col, a);
          } else {
            float a = (1.0 - smoothstep(0.55, 1.0, d)) * vA;
            gl_FragColor = vec4(vec3(0.06, 0.04, 0.03), a);
          }
          #include <colorspace_fragment>
        }`,
    })
  );
  dust.frustumCulled = false;
  dust.renderOrder = 5;
  dust.visible = false;
  group.add(dust);

  /**
   * b : progression de la rupture (0 → 1). Les éclats cèdent, basculent et
   * tombent ; la poussière monte ; le puits apparaît.
   */
  const update = ({ b, fall: bf = b, crack, time, dpr }) => {
    dustUniforms.uB.value = b;
    dustUniforms.uDpr.value = dpr;
    const broken = b > 0.001;
    TU.uBreak.value = broken ? 1 : 0;
    dust.visible = broken;
    heat.intensity = (crack * 18 + b * 40) * (isMobile ? 0.8 : 1);
    for (const s of shards) {
      s.g.visible = broken;
      if (!broken) continue;
      const t = clamp((bf - s.delay) / 0.55, 0, 1);
      // un frémissement avant de céder, puis la chute (accélérée), en basculant
      const pre = clamp(bf / Math.max(s.delay, 0.01), 0, 1);
      const shake = (1 - t) * pre * 0.04;
      const fall = t * t * 46 * s.fall;
      s.g.position.set(
        s.rest.x + s.out.x * t * 1.6 + Math.sin(time * 40 + s.r) * shake,
        s.rest.y - fall - t * 0.4 + Math.sin(time * 33 + s.r * 2) * shake,
        s.rest.z + s.out.z * t * 1.6
      );
      s.g.setRotationFromAxisAngle(s.axis, t * s.spin);
      s.g.visible = t < 0.999;
    }
  };

  return { group, shards, heat, update };
}

export { sstep };
