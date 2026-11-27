import * as THREE from 'three';

/**
 * Shared materials and procedural textures. Created once and reused
 * everywhere so the renderer can batch state changes.
 * Interior palette follows the reference photos of the site:
 * blue rack uprights, orange beams, yellow safety, light concrete floor.
 */

export const COLORS = {
  dsvBlue: '#002664',
  dsvBlueLight: '#2f6fe0',
  cyan: '#5ad1e6',
  night: '#06080b',
  light: '#e9edf1',
  rackBlue: '#2a52d6',
  rackOrange: '#f0561c',
  safetyYellow: '#f2c218',
  hiVis: '#ff6a1a',
  sprinklerRed: '#b8261c',
  concrete: '#cdd0d2',
  cladding: '#d9dde1',
  asphalt: '#1a1d21',
};

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/** Vertical-rib sandwich panel cladding. */
const claddingTex = canvasTexture(256, 64, (ctx) => {
  ctx.fillStyle = '#e4e7ea';
  ctx.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, 0, 2, 64);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(x + 2, 0, 1, 64);
  }
});
claddingTex.wrapS = claddingTex.wrapT = THREE.RepeatWrapping;

/** Polished concrete with soft mottling. */
const concreteTex = canvasTexture(512, 512, (ctx) => {
  ctx.fillStyle = '#d2d5d7';
  ctx.fillRect(0, 0, 512, 512);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1400; i++) {
    const g = 190 + r() * 40;
    ctx.fillStyle = `rgba(${g},${g + 2},${g + 4},0.05)`;
    ctx.beginPath();
    ctx.arc(r() * 512, r() * 512, 6 + r() * 40, 0, Math.PI * 2);
    ctx.fill();
  }
  // saw-cut joints
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 512, 512);
}, [20, 11]);

/** Location signs — yellow plates with black numbers (atlas of 64). */
export const SIGN_ATLAS = { cols: 8, rows: 8 };
export const signTex = canvasTexture(512, 512, (ctx) => {
  const cw = 512 / SIGN_ATLAS.cols;
  for (let i = 0; i < SIGN_ATLAS.cols * SIGN_ATLAS.rows; i++) {
    const x = (i % SIGN_ATLAS.cols) * cw;
    const y = Math.floor(i / SIGN_ATLAS.cols) * cw;
    ctx.fillStyle = COLORS.safetyYellow;
    ctx.fillRect(x + 3, y + 3, cw - 6, cw - 6);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 6, y + 6, cw - 12, cw - 12);
    ctx.fillStyle = '#111';
    ctx.font = `700 ${cw * 0.5}px "Inter Tight Variable", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 10), x + cw / 2, y + cw / 2 + 2);
  }
});

/** Woven big-bag fabric. */
const bagTex = canvasTexture(128, 128, (ctx) => {
  ctx.fillStyle = '#f1f1ee';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.035)';
  for (let i = 0; i < 128; i += 3) {
    ctx.fillRect(i, 0, 1, 128);
    ctx.fillRect(0, i, 128, 1);
  }
});

/** Façade wordmark panel (placeholder — swap with official brand asset). */
export const signPanelTex = canvasTexture(1024, 256, (ctx) => {
  ctx.fillStyle = COLORS.dsvBlue;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 180px "Inter Tight Variable", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DSV', 512, 136);
});

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);

export const M = {
  cladding: std({ map: claddingTex, color: COLORS.cladding, roughness: 0.55, metalness: 0.15 }),
  claddingFront: std({ map: claddingTex, color: COLORS.cladding, roughness: 0.55, metalness: 0.15 }),
  plinthFront: std({ color: '#9aa0a6', roughness: 0.85 }),
  claddingDark: std({ color: '#2a2f36', roughness: 0.6, metalness: 0.3 }),
  plinth: std({ color: '#9aa0a6', roughness: 0.85 }),
  roof: std({ color: '#b9bec4', roughness: 0.8, metalness: 0.1 }),
  ceiling: std({ color: '#b9bdc2', roughness: 0.9, metalness: 0.1, emissive: '#2e3238', emissiveIntensity: 0.8 }),
  concrete: std({ map: concreteTex, color: '#ffffff', roughness: 0.32, metalness: 0.0, envMapIntensity: 0.6 }),
  concreteColumn: std({ color: '#c3c6c8', roughness: 0.8 }),
  asphalt: std({ color: COLORS.asphalt, roughness: 0.92 }),
  yardConcrete: std({ color: '#3a3e44', roughness: 0.9 }),
  lineWhite: std({ color: '#f2f2f0', roughness: 0.6 }),
  lineYellow: std({ color: COLORS.safetyYellow, roughness: 0.6 }),
  glass: std({ color: '#0f1c2e', roughness: 0.06, metalness: 0.9, envMapIntensity: 1.4 }),
  officeGlow: std({ color: '#1a1a1a', emissive: '#dfe8f5', emissiveIntensity: 0.45, roughness: 1 }),
  mullion: std({ color: '#2b3038', roughness: 0.4, metalness: 0.6 }),
  dsvBlue: std({ color: COLORS.dsvBlue, roughness: 0.45, metalness: 0.2 }),
  signPanel: std({ map: signPanelTex, roughness: 0.4, emissive: '#ffffff', emissiveMap: signPanelTex, emissiveIntensity: 0.35 }),
  door: std({ color: '#d6dadd', roughness: 0.5, metalness: 0.3 }),
  doorFrame: std({ color: '#3a4048', roughness: 0.5, metalness: 0.4 }),
  shelter: std({ color: '#1b1d20', roughness: 0.95 }),
  bumper: std({ color: '#111', roughness: 0.9 }),
  // Racking (photos: blue uprights, orange beams)
  rackUpright: std({ color: COLORS.rackBlue, roughness: 0.45, metalness: 0.35 }),
  rackBeam: std({ color: COLORS.rackOrange, roughness: 0.45, metalness: 0.3 }),
  deck: std({ color: '#9ea3a8', roughness: 0.6, metalness: 0.6, transparent: true, opacity: 0.55 }),
  safety: std({ color: COLORS.safetyYellow, roughness: 0.5, metalness: 0.2 }),
  bollardBlack: std({ color: '#141414', roughness: 0.6 }),
  sign: std({ map: signTex, roughness: 0.6 }),
  pallet: std({ color: '#b48a57', roughness: 0.9 }),
  load: std({ color: '#c9b79a', roughness: 0.85 }),
  loadWrap: std({ color: '#e8ebee', roughness: 0.35, metalness: 0.05 }),
  bigBag: std({ map: bagTex, color: '#ffffff', roughness: 0.95 }),
  sprinkler: std({ color: COLORS.sprinklerRed, roughness: 0.5, metalness: 0.4 }),
  ledLamp: std({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 2.2 }),
  // Vehicles
  truckWhite: std({ color: '#eef0f2', roughness: 0.35, metalness: 0.2 }),
  truckCab: std({ color: '#f4f5f6', roughness: 0.25, metalness: 0.35 }),
  truckDark: std({ color: '#1c1f24', roughness: 0.6, metalness: 0.4 }),
  chrome: std({ color: '#c8ccd0', roughness: 0.15, metalness: 1 }),
  tyre: std({ color: '#0d0e10', roughness: 0.95 }),
  headlight: std({ color: '#fff', emissive: '#f4f7ff', emissiveIntensity: 3 }),
  taillight: std({ color: '#300', emissive: '#ff2a1a', emissiveIntensity: 2 }),
  forkliftYellow: std({ color: COLORS.safetyYellow, roughness: 0.4, metalness: 0.25 }),
  forkliftDark: std({ color: '#17191c', roughness: 0.6, metalness: 0.4 }),
  beacon: std({ color: '#ff9d00', emissive: '#ff9d00', emissiveIntensity: 3 }),
  // People
  skin: std({ color: '#b98d72', roughness: 0.8 }),
  hiVis: std({ color: COLORS.hiVis, roughness: 0.6, emissive: COLORS.hiVis, emissiveIntensity: 0.08 }),
  workwear: std({ color: '#2a2f38', roughness: 0.9 }),
  // Exterior
  pole: std({ color: '#5a6068', roughness: 0.5, metalness: 0.6 }),
  floodHead: std({ color: '#fff', emissive: '#fff6e8', emissiveIntensity: 2.5 }),
  grass: std({ color: '#1d2621', roughness: 1 }),
  tree: std({ color: '#26332b', roughness: 1 }),
  fence: std({ color: '#4a5058', roughness: 0.6, metalness: 0.5 }),
  hvac: std({ color: '#a3a9af', roughness: 0.6, metalness: 0.4 }),
  skylight: std({ color: '#55606c', roughness: 0.1, metalness: 0.5, emissive: '#cfe3ff', emissiveIntensity: 0.12 }),
};

/** Materials that fade with the roof (cut-away views). */
export const ROOF_MATERIALS = [M.roof, M.ceiling, M.skylight, M.hvac, M.sprinkler];
ROOF_MATERIALS.forEach((m) => (m.transparent = true));

/** Front façade fades when the camera passes through it. */
export const FACADE_MATERIALS = [M.claddingFront, M.plinthFront, M.signPanel, M.door, M.doorFrame, M.shelter];
FACADE_MATERIALS.forEach((m) => (m.transparent = true));

export function setOpacity(mats: THREE.Material[], o: number) {
  for (const m of mats) {
    m.opacity = o;
    m.depthWrite = o > 0.98;
    m.visible = o > 0.01;
  }
}
