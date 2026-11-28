import * as THREE from 'three';
import { byCollection } from '@/data/products';
import { RING_STEP } from './stops';

export { RING_STEP, allSlugs, clamp01, dwell, stopIndex } from './stops';

/**
 * Plan du « Palais des Essences » (unités monde, 1 ≈ 12 cm).
 * Les flacons reposent à y = 0 sur le chapiteau de leur colonne.
 */

export const SPACING = 2.6;
export const ROW_A_Z = 0;
export const ROW_B_Z = -7;
export const RING_CENTER = new THREE.Vector3(5.2, 0, -17);
export const RING_RADIUS = 3.1;
export const COFFRET_CENTER = new THREE.Vector3(5.2, 0, -31);

export const rowA = byCollection('oman-150');
export const rowB = byCollection('oman-100');
export const ring = byCollection('maisons');

/** Ordre de la composition finale (reprend la mise en scène de la vitrine). */
const COFFRET_ROWS: string[][] = [
  ['dafwa', 'nashwa', 'ragba', 'sukna', 'ulfa'],
  ['wanderlust', 'paramour', 'caden', 'belfiore', 'sospiro-erba-pura-magica'],
  ['sospiro-accento-viola', 'xerjoff-naxos', 'matiere-premiere-radical-rose', 'sospiro-dolce-melodia', 'rosendo-mateu-n5'],
];
export const COFFRET_TIERS = [
  { y: 1.5, z: -1.9 },
  { y: 0.75, z: -0.85 },
  { y: 0, z: 0.2 },
];
export const COFFRET_STEP_X = 1.22;

const coffretMap = new Map<string, { pos: THREE.Vector3; order: number }>();
COFFRET_ROWS.forEach((row, r) =>
  row.forEach((slug, i) => {
    coffretMap.set(slug, {
      pos: new THREE.Vector3(
        COFFRET_CENTER.x + (i - 2) * COFFRET_STEP_X,
        COFFRET_CENTER.y + COFFRET_TIERS[r].y,
        COFFRET_CENTER.z + COFFRET_TIERS[r].z,
      ),
      order: r * 5 + i,
    });
  }),
);

export function coffretSlot(slug: string) {
  return coffretMap.get(slug)!;
}

export type Placement = { kind: 'rowA' | 'rowB' | 'ring'; index: number };

export const placements = new Map<string, Placement>();
rowA.forEach((p, i) => placements.set(p.slug, { kind: 'rowA', index: i }));
rowB.forEach((p, i) => placements.set(p.slug, { kind: 'rowB', index: i }));
ring.forEach((p, i) => placements.set(p.slug, { kind: 'ring', index: i }));

export const rowAX = (i: number) => i * SPACING;
export const rowBX = (i: number) => SPACING / 2 + i * SPACING;

/** Position « domicile » d'un flacon (sur sa colonne). Retourne aussi son orientation. */
export function homePosition(slug: string, ringAngle: number, out: THREE.Vector3): number {
  const pl = placements.get(slug)!;
  if (pl.kind === 'rowA') {
    out.set(rowAX(pl.index), 0, ROW_A_Z);
    return 0;
  }
  if (pl.kind === 'rowB') {
    out.set(rowBX(pl.index), 0, ROW_B_Z);
    return 0;
  }
  const a = ringAngle + pl.index * RING_STEP;
  out.set(RING_CENTER.x + Math.sin(a) * RING_RADIUS, 0, RING_CENTER.z + Math.cos(a) * RING_RADIUS);
  return a;
}


/* ───────────────────────────── Poses caméra ───────────────────────────── */

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

export const makePose = (): Pose => ({ pos: new THREE.Vector3(), target: new THREE.Vector3() });

/** Distance pour cadrer une boîte (demi-largeur, demi-hauteur) avec le fov vertical donné. */
export function fitDistance(halfW: number, halfH: number, fovDeg: number, aspect: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  return Math.max(halfH / t, halfW / (t * aspect));
}


export function lerpPose(a: Pose, b: Pose, t: number, lift = 0, out: Pose = a) {
  out.pos.lerpVectors(a.pos, b.pos, t);
  out.target.lerpVectors(a.target, b.target, t);
  if (lift) out.pos.y += Math.sin(t * Math.PI) * lift;
  return out;
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const expoOut = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
