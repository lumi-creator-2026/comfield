import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Luminous animated line along a curve: a thin tube with travelling
 * pulses. Used for the logistics flow, transport lines, people
 * convergence and the Europe network.
 */
export function makeFlowMaterial(color = '#5ad1e6') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
      uSpeed: { value: 0.25 },
      uDensity: { value: 6 },
      uReveal: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity, uSpeed, uDensity, uReveal;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        if (vUv.x > uReveal) discard;
        float pulse = fract(vUv.x * uDensity - uTime * uSpeed);
        float head = smoothstep(0.0, 0.85, pulse) * smoothstep(1.0, 0.9, pulse);
        float a = (0.28 + head * 1.4) * uOpacity;
        gl_FragColor = vec4(uColor * (0.6 + head), a);
      }`,
  });
}

export function useFlowTime(materials: THREE.ShaderMaterial[]) {
  useFrame((_, dt) => {
    for (const m of materials) m.uniforms.uTime.value += Math.min(dt, 0.1);
  });
}

export function FlowTube({
  points,
  material,
  radius = 0.25,
  segments = 120,
}: {
  points: THREE.Vector3[];
  material: THREE.ShaderMaterial;
  radius?: number;
  segments?: number;
}) {
  const geo = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    return new THREE.TubeGeometry(c, segments, radius, 6, false);
  }, [points, radius, segments]);
  return <mesh geometry={geo} material={material} frustumCulled={false} renderOrder={10} />;
}

/** Points of a raised arc between two ground positions. */
export function arcPoints(a: THREE.Vector3, b: THREE.Vector3, height: number, n = 24) {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = a.clone().lerp(b, t);
    p.y += Math.sin(t * Math.PI) * height;
    out.push(p);
  }
  return out;
}
