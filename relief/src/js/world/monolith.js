/**
 * LE MONOLITHE — le logo Relief, dressé au milieu de la clairière.
 *
 * Six dalles posées l'une devant l'autre (la plus grande au fond, la crème
 * devant), toutes alignées sur le coin haut-gauche, comme dans le logo : vu
 * de face, c'est la marque ; de biais, une sculpture en couches.
 *  - Céramique satinée pour les deux dalles du fond, résine translucide pour
 *    les trois du milieu, laque crème devant.
 *  - Le soleil se lève derrière : la résine s'allume à contre-jour (une
 *    lumière qui la traverse, calculée sans passe de transmission coûteuse),
 *    et l'aube se reflète dans le vernis.
 *  - À l'ouverture, les dalles arrivent une à une et s'assemblent.
 */
import { AdditiveBlending, Color, DoubleSide, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Shape, ShapeGeometry, Vector3 } from 'three';
import { H0 } from './config.js';

const { clamp } = MathUtils;
export const S = 2.1; // échelle du logo : plus haut que les épicéas
const U = 0.01 * S;
const HALF = 3.075 * S;
const DEPTH = 0.46 * S;
const BEVEL = 0.075 * S;
const T = DEPTH + BEVEL * 2;
const GAP = 0.07 * S;
const COLORS = ['#5A1C07', '#9A3510', '#D9481A', '#FF5A1F', '#FFB08A', '#F4F1EC'];
/** Le monolithe tourne un peu son flanc vers la caméra : on voit l'épaisseur des dalles et la lumière entre elles. */
export const MONO_YAW = -0.46;
/** Profondeur totale de la pile (avant-arrière). */
export const STACK = 6 * T + 5 * GAP;
/** Boîte englobante (pour l'ombre portée sur le sol). */
export const BOX = { min: new Vector3(-HALF, H0, -STACK / 2), max: new Vector3(HALF, H0 + HALF * 2, STACK / 2) };

function roundedSquare(size, r) {
  const s = new Shape();
  const h = size / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.absarc(h - r, -h + r, r, -Math.PI / 2, 0, false);
  s.lineTo(h, h - r);
  s.absarc(h - r, h - r, r, 0, Math.PI / 2, false);
  s.lineTo(-h + r, h);
  s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-h, -h + r);
  s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const easeOut3 = (t) => 1 - Math.pow(1 - t, 3);

export function makeMonolith({ isMobile, sunView, sunCol }) {
  const group = new Group();
  // la pile tient debout : le bas de la grande dalle touche le sol
  group.position.set(0, H0 + HALF, 0);
  group.rotation.y = MONO_YAW;

  const backlight = { value: 1 };
  const slabs = COLORS.map((hex, k) => {
    const size = (615 - 82 * k) * U;
    const r = (175 - 21 * k) * U;
    const geo = new ExtrudeGeometry(roundedSquare(size, r), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelOffset: -BEVEL,
      bevelSegments: isMobile ? 3 : 5,
      curveSegments: isMobile ? 12 : 24,
    });
    // coin haut-gauche commun ; la dalle occupe [z, z + T]
    geo.translate(-HALF + size / 2, HALF - size / 2, BEVEL);
    geo.computeVertexNormals();
    const col = new Color(hex);
    let material;
    if (k < 2) {
      material = new MeshPhysicalMaterial({
        color: col,
        roughness: 0.55,
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
        sheen: 0.15,
        sheenRoughness: 0.6,
        sheenColor: col.clone().lerp(new Color('#ffffff'), 0.2),
        envMapIntensity: 0.8,
      });
    } else if (k < 5) {
      material = new MeshPhysicalMaterial({
        color: col,
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        specularIntensity: 1,
        emissive: col,
        emissiveIntensity: 0.04,
        envMapIntensity: 1.2,
      });
      // la lumière du soleil traverse la résine : plus fort quand on le regarde à travers elle
      material.onBeforeCompile = (sh) => {
        sh.uniforms.uSunView = sunView;
        sh.uniforms.uSunCol = sunCol;
        sh.uniforms.uBack = backlight;
        sh.fragmentShader = sh.fragmentShader
          .replace(
            'void main() {',
            'uniform vec3 uSunView;\nuniform vec3 uSunCol;\nuniform float uBack;\nvoid main() {'
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            {
              vec3 vdir = normalize(-vViewPosition);
              float through = pow(max(dot(vdir, uSunView), 0.0), 3.0);
              float rim = pow(1.0 - abs(dot(normalize(vNormal), -vdir)), 2.0);
              totalEmissiveRadiance += diffuseColor.rgb * uSunCol * uBack * (through * ${k === 4 ? '0.55' : '0.9'} + rim * 0.5 * through);
            }`
          );
      };
    } else {
      material = new MeshPhysicalMaterial({ color: col, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 1.25 });
    }
    const mesh = new Mesh(geo, material);
    mesh.castShadow = !isMobile;
    mesh.receiveShadow = !isMobile;
    const z = -STACK / 2 + k * (T + GAP);
    mesh.position.z = z;
    // d'où vient chaque dalle à l'ouverture : de haut, de côté, en tournoyant légèrement
    const a = (k / 6) * Math.PI * 2 + 0.6;
    mesh.userData = {
      k,
      z,
      from: new Vector3(Math.cos(a) * 3.5, 9 + k * 1.4, Math.sin(a) * 2.5 - 3),
      spin: new Vector3((k % 2 ? 1 : -1) * 0.5, (k % 3) * 0.35 - 0.35, (k % 2 ? -1 : 1) * 0.4),
      t: 1,
    };
    group.add(mesh);
    return mesh;
  });

  /*
   * Entre deux dalles, une lame de lumière : elle déborde à peine de la dalle
   * de devant (à droite et en bas, le coin haut-gauche reste net) et dessine
   * chaque couche d'un fil orange. Elle respire, et s'embrase quand le sol se fend.
   */
  const glow = { value: 0.7 };
  const glowMats = [];
  slabs.forEach((m, k) => {
    if (k === 0) return;
    const size = (615 - 82 * k) * U;
    const r = (175 - 21 * k) * U;
    const margin = 0.06 * S;
    const g = new ShapeGeometry(roundedSquare(size + margin, r + margin * 0.5), isMobile ? 10 : 20);
    g.translate(-HALF + (size + margin) / 2, HALF - (size + margin) / 2, -GAP * 0.5);
    const mat = new MeshBasicMaterial({
      color: new Color(2.4, 0.7, 0.18),
      transparent: true,
      opacity: 0.8,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
      fog: false,
    });
    const sheet = new Mesh(g, mat);
    sheet.renderOrder = 2;
    m.add(sheet);
    glowMats.push(mat);
  });
  const setGlow = (v, time) => {
    const pulse = 0.85 + 0.15 * Math.sin(time * 1.3);
    glowMats.forEach((mat, i) => (mat.opacity = Math.min(1, v * pulse * (0.75 + i * 0.06))));
  };

  /**
   * Assemblage (0 → 1) : chaque dalle tombe et se pose à son tour, du fond
   * vers l'avant ; le dernier contact fait trembler la pile.
   */
  let assembled = 1;
  const assemble = (t) => {
    assembled = t;
    slabs.forEach((m, k) => {
      const d = m.userData;
      const local = clamp((t - k * 0.11) / 0.42, 0, 1);
      const e = easeOut3(local);
      // un léger rebond à l'atterrissage
      const bounce = local > 0.82 ? Math.sin(((local - 0.82) / 0.18) * Math.PI) * 0.06 * (1 - k * 0.08) : 0;
      m.position.set(d.from.x * (1 - e), d.from.y * (1 - e) + bounce, d.z + (d.from.z - d.z) * (1 - e));
      m.rotation.set(d.spin.x * (1 - e) * 2.2, d.spin.y * (1 - e) * 2.2, d.spin.z * (1 - e) * 2.2);
      m.visible = local > 0.001;
    });
  };
  assemble(1);

  /** Après la fracture : le monolithe flotte au-dessus du vide, et ses dalles s'écartent un peu. */
  const float = (b, time) => {
    const lift = b * (1.1 + Math.sin(time * 0.9) * 0.12);
    group.position.y = H0 + HALF + lift;
    group.rotation.z = Math.sin(time * 0.5) * 0.012 * b;
    group.rotation.x = Math.sin(time * 0.37 + 1) * 0.01 * b;
    if (assembled >= 1) slabs.forEach((m) => (m.position.z = m.userData.z * (1 + b * 0.35)));
  };

  return { group, slabs, assemble, float, backlight, glow, setGlow, HALF, STACK };
}
