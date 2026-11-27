import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mood } from './director';
import { BUILDING as B, FLOOR_Y } from './layout';
import { LAMP_POSITIONS } from './Building';

/** Soft fake volumetric shafts under the ceiling lights. */
export function LightShafts() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          varying float vH; varying vec3 vN; varying vec3 vV;
          void main(){
            vH = uv.y;
            vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.0);
            vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uOpacity; varying float vH; varying vec3 vN; varying vec3 vV;
          void main(){
            float rim = pow(abs(dot(vN, vV)), 1.6);
            float a = pow(vH, 2.2) * rim * uOpacity;
            gl_FragColor = vec4(vec3(1.0,0.98,0.94), a);
          }`,
      }),
    [],
  );
  const geo = useMemo(() => new THREE.CylinderGeometry(0.35, 2.6, B.height - FLOOR_Y - 1.4, 20, 1, true), []);
  const lamps = useMemo(() => LAMP_POSITIONS.filter((_, i) => i % 2 === 0), []);
  const ref = useRef<THREE.InstancedMesh>(null!);
  useFrame(() => {
    const o = mood.interior * mood.roof;
    mat.uniforms.uOpacity.value = o * 0.075;
    ref.current.visible = o > 0.05;
  });
  return (
    <instancedMesh
      ref={(m) => {
        if (!m) return;
        ref.current = m;
        const o = new THREE.Object3D();
        const h = B.height - FLOOR_Y - 1.4;
        lamps.forEach((p, i) => {
          o.position.set(p[0], FLOOR_Y + h / 2, p[2]);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.instanceMatrix.needsUpdate = true;
      }}
      args={[geo, mat, lamps.length]}
      renderOrder={5}
    />
  );
}

/** Fine dust particles — interior haze and a light outdoor drift. */
export function Particles({ count }: { count: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uScale: { value: 1 } },
        vertexShader: /* glsl */ `
          uniform float uTime; uniform float uScale; attribute float aSeed;
          varying float vSeed;
          void main(){
            vSeed = aSeed;
            vec3 p = position;
            p.y += sin(uTime * 0.15 + aSeed * 40.0) * 0.6;
            p.x += sin(uTime * 0.1 + aSeed * 13.0) * 0.8;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_PointSize = uScale * (6.0 + aSeed * 8.0) / -mv.z;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uOpacity; varying float vSeed;
          void main(){
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d) * uOpacity * (0.4 + vSeed * 0.6);
            gl_FragColor = vec4(vec3(1.0, 0.97, 0.92), a);
          }`,
      }),
    [],
  );
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = B.minX + Math.random() * (B.maxX - B.minX);
      p[i * 3 + 1] = FLOOR_Y + Math.random() * (B.height - FLOOR_Y - 1);
      p[i * 3 + 2] = B.minZ + Math.random() * (B.maxZ - B.minZ);
      s[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1));
    return g;
  }, [count]);
  useFrame(({ clock, size, viewport }) => {
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uOpacity.value = mood.interior * mood.roof * 0.55;
    mat.uniforms.uScale.value = (size.height * viewport.dpr) / 60;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
