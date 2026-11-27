import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import dots from '../data/europe-dots.json';
import { DESTINATIONS, ORIGIN, project } from '../data/network';
import { mood } from './director';
import { FlowTube, arcPoints, makeFlowMaterial, useFlowTime } from './FlowLine';

const Y = -1.5;

/** Minimal dot-matrix map of Europe with animated connections from Seneffe. */
export function EuropeMap() {
  const group = useRef<THREE.Group>(null!);
  const dotsRef = useRef<THREE.InstancedMesh>(null!);
  const pulse = useRef<THREE.Mesh>(null!);
  const label = useRef<HTMLDivElement>(null!);
  const dotMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#4a5d7c', transparent: true, depthWrite: false }), []);
  const nodeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#9fe8f5', transparent: true, depthWrite: false }), []);
  const pulseMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#5ad1e6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const arcMat = useMemo(() => {
    const m = makeFlowMaterial('#5ad1e6');
    m.uniforms.uDensity.value = 2.2;
    m.uniforms.uSpeed.value = 0.35;
    return m;
  }, []);
  const geo = useMemo(() => new THREE.CircleGeometry(12, 10).rotateX(-Math.PI / 2), []);
  const positions = useMemo(() => (dots as [number, number][]).map(([lon, lat]) => project(lon, lat)), []);

  const arcs = useMemo(() => {
    const o = new THREE.Vector3(0, Y, 0);
    return DESTINATIONS.map((d) => {
      const [x, z] = project(d.lon, d.lat);
      const b = new THREE.Vector3(x, Y, z);
      return { pts: arcPoints(o, b, o.distanceTo(b) * 0.22, 48), end: b };
    });
  }, []);

  useFlowTime([arcMat]);
  useFrame(({ clock }) => {
    const m = mood.map;
    group.current.visible = m > 0.01;
    dotMat.opacity = m * 0.85;
    nodeMat.opacity = m;
    arcMat.uniforms.uOpacity.value = m;
    // connections appear progressively
    arcMat.uniforms.uReveal.value = THREE.MathUtils.smoothstep(m, 0.55, 1);
    const k = (clock.elapsedTime * 0.35) % 1;
    pulse.current.scale.setScalar(30 + k * 260);
    pulseMat.opacity = m * (1 - k) * 0.6;
    if (label.current) label.current.style.opacity = String(THREE.MathUtils.smoothstep(m, 0.6, 1));
  });

  return (
    <group ref={group}>
      <instancedMesh
        ref={(mesh) => {
          if (!mesh) return;
          dotsRef.current = mesh;
          const o = new THREE.Object3D();
          positions.forEach(([x, z], i) => {
            o.position.set(x, Y, z);
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
        }}
        args={[geo, dotMat, positions.length]}
        frustumCulled={false}
      />
      {arcs.map((a, i) => (
        <group key={i}>
          <FlowTube points={a.pts} material={arcMat} radius={5} segments={64} />
          <mesh position={a.end} material={nodeMat} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[18, 26, 32]} />
          </mesh>
        </group>
      ))}
      <mesh ref={pulse} position={[0, Y + 0.5, 0]} rotation-x={-Math.PI / 2} material={pulseMat}>
        <ringGeometry args={[0.9, 1, 64]} />
      </mesh>
      <mesh position={[0, Y + 0.6, 0]} rotation-x={-Math.PI / 2} material={nodeMat}>
        <circleGeometry args={[22, 32]} />
      </mesh>
      <Html position={[0, 120, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={label} className="map-label">
          <span>{ORIGIN.label}</span>
          <small>
            {ORIGIN.lat.toFixed(2)}°N · {ORIGIN.lon.toFixed(2)}°E
          </small>
        </div>
      </Html>
    </group>
  );
}
