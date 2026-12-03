/**
 * Génération du paysage (calcul pur, sans DOM ni WebGL) — exécutée dans un
 * Web Worker pour ne jamais bloquer l'animation.
 *
 * Produit, pour chaque sommet de la grille : l'altitude,
 * l'altitude brute, l'occlusion (creux assombris) et l'ensoleillement
 * (ombres portées du soleil, douces, précalculées une fois).
 */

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
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const dome = (t) => (t >= 1 ? 0 : Math.pow(1 - sstep(0, 1, t), 1.3));
const smax = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

// le soleil se lève derrière le monolithe : direction (horizontale) du lever
const SA = (174 * Math.PI) / 180;
const SX = Math.sin(SA);
const SZ = Math.cos(SA);
/** Un point donné le long du lever (a) et de côté (l). */
const along = (a, l) => [a * SX - l * SZ, a * SZ + l * SX];
// crêtes boisées à l'horizon : [le long du lever, de côté, rayon, hauteur]
const RANGES = [
  [118, -46, 44, 19],
  [132, 28, 52, 23],
  [104, 92, 40, 15],
  [96, -112, 40, 16],
  [58, -128, 34, 11],
  [62, 126, 32, 10],
  [-112, 52, 48, 13],
  [-96, -76, 40, 12],
].map(([a, l, r, h]) => [...along(a, l), r, h]);

/**
 * Calcul découpé en étapes (générateur) : le worker l'exécute d'une traite ;
 * sans worker, le fil principal l'exécute par tranches de quelques
 * millisecondes, sans jamais figer l'animation.
 */
export function* buildLandscape({ N, size, h0, suns }) {
  const row = N + 1;
  const count = row * row;
  const half = size / 2;
  const cell = size / N;

  /*
   * La surface : de longues collines douces, une vallée qui s'ouvre vers le
   * soleil (la brume s'y couche), des crêtes boisées à l'horizon, et au
   * centre la clairière du monolithe, un replat à peine bombé.
   */
  const heightAt = (x, z) => {
    const r0 = Math.hypot(x, z);
    const wx = (fbm(x * 0.025, z * 0.025, 3) - 0.5) * 26;
    const wz = (fbm(x * 0.025 + 11.3, z * 0.025 - 7.1, 3) - 0.5) * 26;
    const px = x + wx;
    const pz = z + wz;
    let h = 3.2 + (fbm(px * 0.013, pz * 0.013, 4) - 0.45) * 15;
    h += (ridged(px * 0.028, pz * 0.028) - 0.3) * 4.5;
    // la vallée vers le soleil, derrière le monolithe
    const a = x * SX + z * SZ;
    const l = -x * SZ + z * SX;
    h -= 6.5 * Math.exp(-((l / 48) ** 2)) * sstep(16, 48, a) * (1 - sstep(92, 128, a));
    for (const [cx, cz, rad, amp] of RANGES) h = smax(h, amp * dome(Math.hypot(px - cx, pz - cz) / rad), 5);
    // la clairière : un replat, légèrement bombé
    const flat = 1 - sstep(12, 32, r0);
    h += (h0 + 0.35 * (1 - r0 / 32) + (fbm(x * 0.09, z * 0.09, 2) - 0.5) * 0.45 - h) * flat;
    h *= 1 - sstep(size * 0.38, size * 0.49, Math.max(Math.abs(x), Math.abs(z)));
    return Math.max(h, 0);
  };

  const y = new Float32Array(count);
  const raw = new Float32Array(count);
  for (let j = 0; j <= N; j++) {
    const z = -half + j * cell;
    for (let i = 0; i <= N; i++) {
      const x = -half + i * cell;
      const h = heightAt(x, z);
      raw[j * row + i] = h;
      y[j * row + i] = h;
    }
    if (j % 8 === 0) yield;
  }

  // altitude interpolée sur la grille
  const sample = (x, z) => {
    const gx = (x + half) / cell;
    const gz = (z + half) / cell;
    if (gx < 0 || gz < 0 || gx >= N || gz >= N) return -1;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = y[j * row + i];
    const b = y[j * row + i + 1];
    const c = y[(j + 1) * row + i];
    const d = y[(j + 1) * row + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };

  // occlusion : les creux (plus bas que leurs voisins) s'assombrissent
  const occ = new Float32Array(count);
  const R = 3;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      let sum = 0;
      let n = 0;
      for (let dj = -R; dj <= R; dj += R) {
        for (let di = -R; di <= R; di += R) {
          const ii = Math.min(N, Math.max(0, i + di));
          const jj = Math.min(N, Math.max(0, j + dj));
          sum += y[jj * row + ii];
          n++;
        }
      }
      const id = j * row + i;
      occ[id] = Math.min(1, Math.max(0, 0.78 + (y[id] - sum / n) * 0.35));
    }
    if (j % 48 === 0) yield;
  }

  // ensoleillement : on remonte vers le soleil ; une crête sur le trajet porte son ombre
  // (pénombre douce, plus large avec la distance, comme une vraie ombre de montagne)
  const shadows = [];
  for (const sun of suns) {
    const sxz = Math.hypot(sun[0], sun[2]);
    const dx = sun[0] / sxz;
    const dz = sun[2] / sxz;
    const slope = sun[1] / sxz;
    const shadow = new Float32Array(count);
    for (let j = 0; j <= N; j++) {
      const z = -half + j * cell;
      for (let i = 0; i <= N; i++) {
        const x = -half + i * cell;
        const id = j * row + i;
        const h0 = y[id] + 0.15;
        let res = 1;
        let t = 0.7;
        for (let s = 0; s < 60; s++) {
          const hs = sample(x + dx * t, z + dz * t);
          if (hs < 0) break;
          const d = h0 + slope * t - hs;
          res = Math.min(res, (15 * d) / t);
          if (res < -0.1) break;
          t *= 1.09;
        }
        shadow[id] = sstep(0, 1, Math.max(0, res));
      }
      if (j % 6 === 0) yield;
    }
    shadows.push(shadow);
  }

  return { y, raw, occ, shadowLo: shadows[0], shadowHi: shadows[1] || shadows[0] };
}

/** Exécution d'une traite (dans le worker). */
export function generateLandscape(opts) {
  const it = buildLandscape(opts);
  for (;;) {
    const s = it.next();
    if (s.done) return s.value;
  }
}
