/**
 * LES RAPACES — quelques grands oiseaux qui tournent haut dans le ciel,
 * portés par l'air chaud, du côté du soleil.
 *
 * Chacun décrit son propre cercle (rayon, hauteur, vitesse), s'incline dans
 * le virage, plane longtemps et ne bat des ailes que par moments. Une seule
 * géométrie instanciée ; l'animation des ailes est faite par la carte graphique.
 */
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';

export function makeBirds({ center, count = 5 }) {
  // silhouette de rapace : corps fin, ailes longues et coudées, queue en éventail
  const P = [
    // corps + queue
    0, 0, 0.5, -0.08, 0, -0.32, 0.08, 0, -0.32,
    -0.08, 0, -0.32, -0.18, 0, -0.58, 0.18, 0, -0.58,
    -0.08, 0, -0.32, 0.18, 0, -0.58, 0.08, 0, -0.32,
    // aile gauche (bras, main)
    0, 0, 0.2, -0.62, 0, 0.1, 0, 0, -0.18,
    -0.62, 0, 0.1, -1.3, 0, -0.12, -0.55, 0, -0.18,
    // aile droite
    0, 0, 0.2, 0, 0, -0.18, 0.62, 0, 0.1,
    0.62, 0, 0.1, 0.55, 0, -0.18, 1.3, 0, -0.12,
  ];
  const W = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 0.5, 1, 0.45, 0, 0, 0.5, 0.5, 0.45, 1];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(P, 3));
  geo.setAttribute('aWing', new Float32BufferAttribute(W, 1));
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) phase[i] = (i * 0.618) % 1;
  geo.setAttribute('aPhase', new InstancedBufferAttribute(phase, 1));

  const material = new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new Color('#0b0503') }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aWing;
      attribute float aPhase;
      uniform float uTime;
      void main() {
        vec3 p = position;
        // un rapace plane : quelques battements de temps en temps, sinon les ailes en léger dièdre
        float cyc = mod(uTime * 0.32 + aPhase * 9.0, 9.0);
        float flapping = smoothstep(0.0, 0.3, cyc) * (1.0 - smoothstep(1.6, 2.1, cyc));
        float flap = sin(uTime * 6.5 + aPhase * 19.0) * flapping;
        p.y += aWing * (flap * 0.5 + 0.16 * (1.0 - flapping));
        p.x *= 1.0 - abs(flap) * 0.1 * aWing;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(uColor, uOpacity);
        #include <colorspace_fragment>
      }`,
  });

  const mesh = new InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  // chaque oiseau a son cercle : rayon, hauteur, vitesse, sens
  const birds = [];
  for (let i = 0; i < count; i++) {
    const k = i / Math.max(1, count - 1);
    birds.push({
      r: 22 + k * 30 + Math.sin(i * 3.1) * 5,
      h: Math.sin(i * 1.7) * 7 + k * 4,
      w: ((Math.PI * 2) / (34 + i * 7)) * (i % 3 === 2 ? -1 : 1),
      a0: i * 2.4,
      s: 2.4 + Math.sin(i * 2.9) * 0.4,
      ox: Math.sin(i * 4.1) * 10,
      oz: Math.cos(i * 4.1) * 10,
    });
  }

  const m = new Matrix4();
  const q = new Quaternion();
  const qb = new Quaternion();
  const pos = new Vector3();
  const fwd = new Vector3();
  const side = new Vector3();
  const up = new Vector3(0, 1, 0);
  const scl = new Vector3();
  const basis = new Matrix4();

  return {
    mesh,
    update(time) {
      material.uniforms.uTime.value = time;
      birds.forEach((b, i) => {
        const a = b.a0 + time * b.w;
        pos.set(
          center.x + b.ox + Math.sin(a) * b.r,
          center.y + b.h + Math.sin(time * 0.17 + i) * 1.5,
          center.z + b.oz + Math.cos(a) * b.r
        );
        // direction de vol = tangente du cercle ; inclinaison vers l'intérieur du virage
        const dir = Math.sign(b.w);
        fwd.set(Math.cos(a) * dir, 0, -Math.sin(a) * dir);
        side.crossVectors(up, fwd).normalize();
        basis.makeBasis(side, up, fwd);
        q.setFromRotationMatrix(basis);
        qb.setFromAxisAngle(fwd, 0.38 * dir);
        q.premultiply(qb);
        scl.setScalar(b.s);
        m.compose(pos, q, scl);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    setColor(c, opacity) {
      material.uniforms.uColor.value.copy(c);
      material.uniforms.uOpacity.value = opacity;
    },
  };
}
