import * as THREE from 'three';
import { ENTRY_X, FLOOR_Y, PEOPLE_FOCUS, mainAisleX } from './layout';
import { project } from '../data/network';

/**
 * The "director": a timeline of camera shots and scene moods indexed by the
 * continuous scene coordinate `f` (0 = Overview, 1 = Operations, ...).
 * Whole numbers correspond to SCENES in data/content.ts; fractional entries
 * are waypoints used for transitions (e.g. passing through the dock door).
 */

export interface Mood {
  /** Roof opacity — 0 gives an architectural cut-away. */
  roof: number;
  fogDensity: number;
  background: string;
  /** Hemisphere/ambient fill. */
  ambient: number;
  /** Key light. */
  sun: number;
  /** Interior LED lighting 0..1 (lights "switch on"). */
  interior: number;
  /** Europe map visibility. */
  map: number;
  /** Flow path (How it works). */
  flow: number;
  /** Command center overlays. */
  command: number;
  /** People convergence lines. */
  people: number;
  /** 1 = distance may grow on portrait screens (exterior shots). */
  zoomable: number;
  fov: number;
  /** Lens shift (fraction of the viewport) so the subject clears the copy. */
  shiftX: number;
  shiftY: number;
}

export interface Shot extends Mood {
  at: number;
  pos: [number, number, number];
  target: [number, number, number];
  /** Ease into this shot (section stop) vs pass through (waypoint). */
  hold: boolean;
}

const NIGHT = '#06080b';
const LIGHT = '#e6eaee';
const AX = mainAisleX();

const base: Mood = {
  roof: 1,
  fogDensity: 0.0022,
  background: NIGHT,
  ambient: 0.45,
  sun: 1.3,
  interior: 0.3,
  map: 0,
  flow: 0,
  command: 0,
  people: 0,
  zoomable: 1,
  fov: 36,
  shiftX: 0.16,
  shiftY: 0,
};

const [mapCx] = project(10.5, 50.5);

export const SHOTS: Shot[] = [
  // 0 — Overview: aerial three-quarter view of the site at night
  { ...base, at: 0, hold: true, shiftX: 0.2, shiftY: 0.1, pos: [-200, 105, 230], target: [0, 0, 18] },
  { ...base, at: 0.55, hold: false, pos: [-150, 60, 175], target: [-10, 4, 30] },
  // 1 — Operations: cut-away, the whole flow readable from above
  { ...base, at: 1, hold: true, roof: 0, interior: 0.9, flow: 1, ambient: 0.6, shiftX: 0.22, pos: [-30, 150, 175], target: [-8, 0, 8] },
  // 2 — Data: slow orbit, model recedes behind dashboards
  { ...base, at: 2, hold: true, roof: 0, interior: 0.7, ambient: 0.45, shiftX: 0.12, shiftY: 0.1, fogDensity: 0.0032, pos: [175, 95, 150], target: [-20, 0, 0] },
  // → approach the entry dock, roof back on
  { ...base, at: 2.55, hold: false, shiftX: 0, shiftY: 0, roof: 1, interior: 0.8, zoomable: 0, fov: 42, pos: [ENTRY_X + 6, 7, 86], target: [ENTRY_X, 3, 40] },
  { ...base, at: 2.82, hold: false, shiftX: 0, shiftY: 0, roof: 1, interior: 1, zoomable: 0, fov: 48, pos: [ENTRY_X, FLOOR_Y + 1.9, 47.5], target: [ENTRY_X, FLOOR_Y + 1.8, 20] },
  // 3 — Warehouse: inside, looking down the main aisle
  { ...base, at: 3, hold: true, shiftX: 0.08, shiftY: 0, roof: 1, interior: 1, ambient: 0.7, sun: 0.4, fogDensity: 0.009, background: '#1a1d22', zoomable: 0, fov: 50, pos: [AX, FLOOR_Y + 2.2, 24], target: [AX, FLOOR_Y + 5, -30] },
  { ...base, at: 3.5, hold: false, shiftX: 0, shiftY: 0, roof: 1, interior: 1, ambient: 0.7, sun: 0.4, fogDensity: 0.008, background: '#1a1d22', zoomable: 0, fov: 52, pos: [AX + 1, FLOOR_Y + 3.2, 19], target: [AX - 26, FLOOR_Y + 1.8, 22] },
  // 4 — People: preparation zone, teams at the centre
  { ...base, at: 4, hold: true, shiftX: -0.2, shiftY: 0, roof: 1, interior: 1, people: 1, ambient: 0.75, sun: 0.4, fogDensity: 0.007, background: '#1a1d22', zoomable: 0, fov: 46, pos: [PEOPLE_FOCUS[0] + 16, FLOOR_Y + 6.5, PEOPLE_FOCUS[2] + 12], target: [PEOPLE_FOCUS[0], FLOOR_Y + 1, PEOPLE_FOCUS[2]] },
  // 5 — Technology / command center: rise through the roof to a plan view
  { ...base, at: 5, hold: true, shiftX: 0.22, shiftY: 0, roof: 0, interior: 0.9, command: 1, ambient: 0.55, fogDensity: 0.0012, pos: [10, 215, 95], target: [0, 0, 2] },
  // 6 — Sustainability: bright, calm daylight
  { ...base, at: 6, hold: true, shiftX: 0.26, shiftY: 0.1, roof: 1, interior: 0.2, ambient: 1.1, sun: 2.2, fogDensity: 0.0016, background: LIGHT, pos: [235, 140, -190], target: [0, 0, 0] },
  // 7 — Seneffe: zoom out until the site is a point on the map of Europe
  { ...base, at: 7, hold: true, shiftX: -0.14, shiftY: 0, roof: 1, interior: 0.4, map: 1, fogDensity: 0, ambient: 0.5, pos: [mapCx, 5200, 2300], target: [mapCx, 0, -120] },
  // 8 — Contact: back to a minimal aerial view of the site
  { ...base, at: 8, hold: true, shiftX: 0.14, shiftY: 0.14, roof: 1, interior: 0.5, fogDensity: 0.0018, pos: [40, 360, 230], target: [0, 0, 6] },
];

/** Starting pose of the intro fly-in. */
export const INTRO_FROM = { pos: new THREE.Vector3(-900, 420, 1150), target: new THREE.Vector3(0, 0, 0) };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ca = new THREE.Color();
const cb = new THREE.Color();

export interface Sample {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  mood: Mood;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Sample the timeline at `f`. Positions are interpolated as
 * target + offset where the offset length is blended in log space, so a
 * transition from 30 m to 5 km feels like a continuous, even zoom.
 */
export function sampleShots(f: number, out: Sample) {
  const last = SHOTS[SHOTS.length - 1];
  if (f <= SHOTS[0].at) return assign(SHOTS[0], SHOTS[0], 0, out);
  if (f >= last.at) return assign(last, last, 0, out);
  let i = 0;
  while (i < SHOTS.length - 2 && SHOTS[i + 1].at <= f) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const raw = (f - a.at) / (b.at - a.at);
  let t: number;
  if (a.hold && b.hold) t = easeInOut(raw);
  else if (a.hold) t = easeIn(raw) * 0.5 + raw * 0.5;
  else if (b.hold) t = easeOut(raw) * 0.5 + raw * 0.5;
  else t = raw;
  return assign(a, b, t, out);
}

function assign(a: Shot, b: Shot, t: number, out: Sample) {
  out.target.set(lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t));
  _a.set(a.pos[0] - a.target[0], a.pos[1] - a.target[1], a.pos[2] - a.target[2]);
  _b.set(b.pos[0] - b.target[0], b.pos[1] - b.target[1], b.pos[2] - b.target[2]);
  const la = _a.length();
  const lb = _b.length();
  const len = Math.exp(lerp(Math.log(la), Math.log(lb), t));
  _a.normalize().lerp(_b.normalize(), t).normalize().multiplyScalar(len);
  out.pos.copy(out.target).add(_a);

  const m = out.mood;
  m.roof = lerp(a.roof, b.roof, t);
  m.fogDensity = lerp(a.fogDensity, b.fogDensity, t);
  ca.set(a.background);
  cb.set(b.background);
  m.background = '#' + ca.lerp(cb, t).getHexString();
  m.ambient = lerp(a.ambient, b.ambient, t);
  m.sun = lerp(a.sun, b.sun, t);
  m.interior = lerp(a.interior, b.interior, t);
  m.map = lerp(a.map, b.map, t);
  m.flow = lerp(a.flow, b.flow, t);
  m.command = lerp(a.command, b.command, t);
  m.people = lerp(a.people, b.people, t);
  m.zoomable = lerp(a.zoomable, b.zoomable, t);
  m.fov = lerp(a.fov, b.fov, t);
  m.shiftX = lerp(a.shiftX, b.shiftX, t);
  m.shiftY = lerp(a.shiftY, b.shiftY, t);
  return out;
}

export function createSample(): Sample {
  return { pos: new THREE.Vector3(), target: new THREE.Vector3(), mood: { ...base } };
}

/** Current mood, shared with every scene component (read in useFrame). */
export const mood: Mood = { ...base };
