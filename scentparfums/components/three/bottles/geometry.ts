import * as THREE from 'three';
import type { TypeFlacon } from '@/data/products';

/** Rectangle à angles biseautés (empreinte au sol du flacon). */
export function chamferedRect(w: number, d: number, c: number) {
  const x = w / 2;
  const y = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-x + c, -y);
  s.lineTo(x - c, -y);
  s.lineTo(x, -y + c);
  s.lineTo(x, y - c);
  s.lineTo(x - c, y);
  s.lineTo(-x + c, y);
  s.lineTo(-x, y - c);
  s.lineTo(-x, -y + c);
  s.closePath();
  return s;
}

/** Extrusion verticale (axe Y), base posée à y = 0, arêtes adoucies. */
export function prism(shape: THREE.Shape, height: number, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 1,
    steps: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  g.computeVertexNormals();
  return g;
}

/** Bloc de liquide subdivisé (la surface supérieure porte la vague). */
export function liquidBox(w: number, d: number, base: number, top: number) {
  const g = new THREE.BoxGeometry(w, top - base, d, 24, 1, 14);
  g.translate(0, (top + base) / 2, 0);
  return g;
}

export type Profile = [r: number, y: number][];

export function lathe(profile: Profile, segments: number, phiStart = 0) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    phiStart,
  );
  g.computeVertexNormals();
  return g;
}

/** Rayon d'un profil de révolution à la hauteur y (interpolation linéaire). */
export function profileRadius(profile: Profile, y: number) {
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i];
    const [r1, y1] = profile[i + 1];
    if ((y >= y0 && y <= y1) || (y <= y0 && y >= y1)) {
      if (y1 === y0) return Math.max(r0, r1);
      return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
    }
  }
  return profile[profile.length - 1][0];
}

/** Liquide de révolution à surface plane subdivisée. */
export function liquidLathe(profile: Profile, top: number, segments = 40) {
  const pts: Profile = [];
  for (const [r, y] of profile) if (y < top) pts.push([r, y]);
  const rTop = profileRadius(profile, top);
  pts.push([rTop, top]);
  for (let i = 5; i >= 0; i--) pts.push([(rTop * i) / 6, top]);
  return lathe(pts, segments);
}

/**
 * Bouchon Sospiro : corolle dorée évasée qui se termine en deux pointes.
 * Surface paramétrique (θ, v) dont la hauteur dépend de l'angle.
 */
export function twoPointCrown(r0: number, r1: number, h0: number, hp: number, seg = 72, rings = 14) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const v = j / rings;
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI * 2;
      const t = Math.abs(Math.sin(th));
      const peak = Math.pow(t, 7);
      const h = h0 + hp * peak;
      const r = r0 + (r1 - r0) * v * v + v * v * v * 0.05 * peak;
      pos.push(Math.sin(th) * r, v * h, Math.cos(th) * r);
      uv.push(i / seg, v);
    }
  }
  const row = seg + 1;
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Encombrement approximatif (zone de saisie, cadrage). */
export function bottleDims(type: TypeFlacon) {
  switch (type) {
    case 'oman-150':
      return { w: 0.62, h: 1.68, d: 0.42 };
    case 'oman-100':
      return { w: 0.7, h: 1.14, d: 0.5 };
    case 'sospiro':
      return { w: 0.84, h: 1.54, d: 0.54 };
    case 'naxos':
      return { w: 0.82, h: 1.62, d: 0.74 };
    case 'matiere-premiere':
      return { w: 0.94, h: 1.36, d: 0.54 };
    case 'rosendo-mateu':
      return { w: 0.86, h: 1.36, d: 0.5 };
  }
}

/* ─────────────────────────── Loft (section × profil) ─────────────────────────── */

export type Pt = [x: number, z: number];

export function chamferedRectPts(w: number, d: number, c: number): Pt[] {
  const x = w / 2;
  const z = d / 2;
  return [
    [x, -z + c], [x, z - c], [x - c, z], [-x + c, z],
    [-x, z - c], [-x, -z + c], [-x + c, -z], [x - c, -z],
  ];
}

/** Cercle cannelé (verre « côtelé » façon Xerjoff). */
export function flutedCirclePts(r: number, lobes: number, depth: number, seg = 96): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const rr = r * (1 - depth * (0.5 - 0.5 * Math.cos(a * lobes)));
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return pts;
}

/**
 * Extrude une section fermée le long d'anneaux { y, sx, sz } (facteurs
 * d'échelle). `smooth` partage les sommets (normales lissées) ; sinon chaque
 * face reste plane (arêtes vives du verre taillé).
 */
export function loft(section: Pt[], rings: [y: number, sx: number, sz: number][], opts: { smooth?: boolean; capTop?: boolean; capBottom?: boolean } = {}) {
  // ordre anti-horaire vu du dessus (normales vers l'extérieur)
  let area = 0;
  section.forEach(([x0, z0], i) => {
    const [x1, z1] = section[(i + 1) % section.length];
    area += x0 * z1 - x1 * z0;
  });
  const sec = area < 0 ? [...section].reverse() : section;
  const n = sec.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const P = (ring: number, i: number) => {
    const [y, sx, sz] = rings[ring];
    const [x, z] = sec[i % n];
    return [x * sx, y, z * sz];
  };
  if (opts.smooth) {
    for (let r = 0; r < rings.length; r++) for (let i = 0; i < n; i++) pos.push(...P(r, i));
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const a = r * n + i;
        const b = r * n + ((i + 1) % n);
        const c = (r + 1) * n + i;
        const d = (r + 1) * n + ((i + 1) % n);
        idx.push(a, c, b, b, c, d);
      }
  } else {
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < n; i++) pos.push(...P(r, i), ...P(r + 1, i), ...P(r, i + 1), ...P(r, i + 1), ...P(r + 1, i), ...P(r + 1, i + 1));
  }
  const g = new THREE.BufferGeometry();
  // couvercles (toujours à facettes planes)
  const caps: number[] = [];
  const last = rings.length - 1;
  for (let i = 0; i < n; i++) {
    if (opts.capBottom !== false) caps.push(0, rings[0][0], 0, ...P(0, i), ...P(0, i + 1));
    if (opts.capTop !== false) caps.push(0, rings[last][0], 0, ...P(last, i + 1), ...P(last, i));
  }
  if (opts.smooth) {
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const body = g;
    const capG = new THREE.BufferGeometry();
    capG.setAttribute('position', new THREE.Float32BufferAttribute(caps, 3));
    capG.computeVertexNormals();
    return mergeTwo(body, capG);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...caps], 3));
  g.computeVertexNormals();
  return g;
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const na = a.toNonIndexed();
  const pa = na.getAttribute('position').array as Float32Array;
  const qa = na.getAttribute('normal').array as Float32Array;
  const pb = b.getAttribute('position').array as Float32Array;
  const qb = b.getAttribute('normal').array as Float32Array;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pa, ...pb], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...qa, ...qb], 3));
  a.dispose();
  b.dispose();
  na.dispose();
  return g;
}
