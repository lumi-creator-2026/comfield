/**
 * Génération du paysage (calcul pur, sans DOM ni WebGL) — exécutée dans un
 * Web Worker pour ne jamais bloquer l'animation.
 *
 * Produit, pour chaque sommet de la grille : l'altitude (terrasses douces),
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

/**
 * Calcul découpé en étapes (générateur) : le worker l'exécute d'une traite ;
 * sans worker, le fil principal l'exécute par tranches de quelques
 * millisecondes, sans jamais figer l'animation.
 */
export function* buildLandscape({ N, size, peak, suns }) {
  const STEP = peak / 6;
  const row = N + 1;
  const count = row * row;
  const half = size / 2;
  const cell = size / N;

  const heightAt = (x, z) => {
    const r0 = Math.hypot(x, z);
    const k = sstep(6, 24, r0);
    const wx = (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 34 * k;
    const wz = (fbm(x * 0.03 + 11.3, z * 0.03 - 7.1, 3) - 0.5) * 34 * k;
    const px = x + wx;
    const pz = z + wz;
    let h = peak * dome(Math.hypot(px * 0.92, pz * 1.08 + 6) / 48);
    h += (ridged(px * 0.03, pz * 0.03) - 0.32) * 6.5 * sstep(9, 20, r0) * (1 - sstep(38, 62, r0));
    for (const [cx, cz, rad, amp] of RANGES) {
      h = smax(h, amp * dome(Math.hypot(px - cx, pz - cz) / rad), 4);
    }
    h += (fbm(x * 0.05, z * 0.05, 3) - 0.45) * 2.2 * sstep(10, 30, r0);
    h += (peak - h) * sstep(7.5, 4.4, r0);
    h *= 1 - sstep(size * 0.36, size * 0.48, Math.max(Math.abs(x), Math.abs(z)));
    return Math.max(h, 0);
  };
  // des strates naturelles : leurs lignes ondulent, leur marche varie, et le sommet reste exact
  const terrace = (h, x, z) => {
    const o = (fbm(x * 0.022 + 3.3, z * 0.022 - 1.7, 2) - 0.5) * 0.7;
    const s = h / STEP + o;
    const kk = Math.floor(s);
    const q = (kk + sstep(0.2, 0.8, s - kk) - o) * STEP;
    const k = (0.45 + 0.3 * fbm(x * 0.04 - 5.1, z * 0.04 + 8.3, 2)) * sstep(6, 11, Math.hypot(x, z));
    return h + (q - h) * k;
  };

  const y = new Float32Array(count);
  const raw = new Float32Array(count);
  for (let j = 0; j <= N; j++) {
    const z = -half + j * cell;
    for (let i = 0; i <= N; i++) {
      const x = -half + i * cell;
      const h = heightAt(x, z);
      raw[j * row + i] = h;
      y[j * row + i] = terrace(h, x, z);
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
