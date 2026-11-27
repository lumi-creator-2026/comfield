import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mood } from './director';
import { FlowTube, arcPoints, makeFlowMaterial, useFlowTime } from './FlowLine';
import {
  BULK,
  BUILDING as B,
  CONVEYOR_ZONE,
  DOCKS,
  FLOOR_Y,
  FLOW_ANCHORS,
  OFFICE,
  PEOPLE_FOCUS,
  PREP,
  RACKS,
  ROAD_Z,
} from './layout';
import { useExperience } from '../state/store';
import { sim } from './simState';
import { LAMP_POSITIONS } from './Building';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const damp = THREE.MathUtils.damp;

/* ---------------- Operations: the 6-step flow ("living system") -------- */

const BEAM = [V(0, 0, 0), V(0, 5, 0), V(0, 10, 0)];

function StationMarker({ index, pos }: { index: number; pos: [number, number, number] }) {
  const ring = useRef<THREE.Mesh>(null!);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#5ad1e6', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const beamMat = useMemo(() => {
    const m = makeFlowMaterial('#5ad1e6');
    m.uniforms.uDensity.value = 1;
    return m;
  }, []);
  const glow = useRef(0);
  useFrame(({ clock }, dt) => {
    const focus = useExperience.getState().focusStep;
    const target = focus === null ? 0.55 : focus === index ? 1 : 0.12;
    glow.current = damp(glow.current, target, 5, dt);
    const o = mood.flow * glow.current;
    ringMat.opacity = o;
    beamMat.uniforms.uOpacity.value = o * 0.8;
    beamMat.uniforms.uTime.value = clock.elapsedTime;
    const s = 1 + glow.current * 1.5 + Math.sin(clock.elapsedTime * 2 + index) * 0.08;
    ring.current.scale.setScalar(s * 3);
    ring.current.visible = beamMat.visible = mood.flow > 0.01;
  });
  return (
    <group position={pos}>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.08} material={ringMat}>
        <ringGeometry args={[0.82, 1, 48]} />
      </mesh>
      <FlowTube points={BEAM} material={beamMat} radius={0.1} segments={8} />
    </group>
  );
}

function FlowPath() {
  const mat = useMemo(() => {
    const m = makeFlowMaterial('#5ad1e6');
    m.uniforms.uDensity.value = 14;
    return m;
  }, []);
  const points = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    FLOW_ANCHORS.forEach((a, i) => {
      const p = V(a[0], a[1] + 0.6, a[2]);
      if (i > 0) {
        const prev = FLOW_ANCHORS[i - 1];
        pts.push(V((prev[0] + a[0]) / 2, Math.max(prev[1], a[1]) + 4, (prev[2] + a[2]) / 2));
      }
      pts.push(p);
    });
    return pts;
  }, []);
  useFlowTime([mat]);
  useFrame(() => {
    mat.uniforms.uOpacity.value = mood.flow * 0.9;
    mat.uniforms.uReveal.value = Math.min(1, mood.flow * 1.4);
    mat.visible = mood.flow > 0.01;
  });
  return <FlowTube points={points} material={mat} radius={0.35} segments={260} />;
}

export function LogisticsFlow3D() {
  return (
    <group>
      <FlowPath />
      {FLOW_ANCHORS.map((p, i) => (
        <StationMarker key={i} index={i} pos={p} />
      ))}
    </group>
  );
}

/* --------------------------- Command center --------------------------- */

const ZONE_BOXES = [
  { x: [RACKS.minX, RACKS.maxX], z: [RACKS.minZ, RACKS.maxZ], h: 11.5 },
  { x: [BULK.minX, BULK.maxX], z: [BULK.minZ, BULK.maxZ], h: 2 },
  { x: [PREP.minX, PREP.maxX], z: [PREP.minZ, PREP.maxZ], h: 1 },
  { x: [CONVEYOR_ZONE.minX, CONVEYOR_ZONE.maxX], z: [CONVEYOR_ZONE.minZ, CONVEYOR_ZONE.maxZ], h: 1.6 },
];

function useModeWeight(key: string) {
  const w = useRef(0);
  useFrame((_, dt) => {
    const active = useExperience.getState().mode === key;
    w.current = damp(w.current, active ? 1 : 0, 4, dt);
  });
  return w;
}

function WarehouseZones() {
  const w = useModeWeight('warehouse');
  const fill = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2f6fe0', transparent: true, opacity: 0, depthWrite: false }), []);
  const line = useMemo(() => new THREE.LineBasicMaterial({ color: '#7fb0ff', transparent: true, opacity: 0 }), []);
  const g = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const o = mood.command * w.current;
    fill.opacity = o * (0.16 + Math.sin(clock.elapsedTime * 1.4) * 0.04);
    line.opacity = o * 0.9;
    g.current.visible = o > 0.01;
  });
  return (
    <group ref={g}>
      {ZONE_BOXES.map((z, i) => {
        const w = z.x[1] - z.x[0];
        const d = z.z[1] - z.z[0];
        const geo = new THREE.BoxGeometry(w, z.h, d);
        return (
          <group key={i} position={[(z.x[0] + z.x[1]) / 2, FLOOR_Y + z.h / 2 + 0.05, (z.z[0] + z.z[1]) / 2]}>
            <mesh geometry={geo} material={fill} />
            <lineSegments material={line}>
              <edgesGeometry args={[geo]} />
            </lineSegments>
          </group>
        );
      })}
    </group>
  );
}

function TransportLines() {
  const w = useModeWeight('transport');
  const mats = useMemo(() => [makeFlowMaterial('#5ad1e6'), makeFlowMaterial('#7fb0ff')], []);
  const lines = useMemo(() => {
    const out: { pts: THREE.Vector3[]; m: number }[] = [];
    DOCKS.forEach((x, i) => {
      const a = V(x, 0.4, B.maxZ + 2);
      const mid = V(x + (i % 2 ? -10 : 10), 0.4, 80);
      const road = V(i < 6 ? -92 : 100, 0.4, ROAD_Z - 2);
      const far = V(i < 6 ? -500 : 500, 0.4, ROAD_Z - 2);
      out.push({ pts: [a, mid, road, far], m: i % 2 });
    });
    return out;
  }, []);
  useFlowTime(mats);
  useFrame(() => {
    const o = mood.command * w.current;
    mats.forEach((m) => {
      m.uniforms.uOpacity.value = o;
      m.visible = o > 0.01;
    });
  });
  return (
    <group>
      {lines.map((l, i) => (
        <FlowTube key={i} points={l.pts} material={mats[l.m]} radius={0.3} />
      ))}
    </group>
  );
}

function PeopleRings() {
  const w = useModeWeight('people');
  const ref = useRef<THREE.InstancedMesh>(null!);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffb27a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const geo = useMemo(() => new THREE.RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const op = mood.command * w.current;
    mat.opacity = op;
    ref.current.visible = op > 0.01;
    if (!ref.current.visible) return;
    sim.people.forEach((p, i) => {
      o.position.set(p.x, FLOOR_Y + 0.06, p.z);
      o.scale.setScalar(1.6 + Math.sin(clock.elapsedTime * 3 + i) * 0.4);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.count = sim.people.length;
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, 32]} frustumCulled={false} />;
}

function TechLayer() {
  const w = useModeWeight('technology');
  const nodes = useMemo(() => {
    const out: THREE.Vector3[] = [];
    for (let x = RACKS.minX + 6; x < RACKS.maxX; x += 14) for (let z = RACKS.minZ + 6; z < RACKS.maxZ; z += 14) out.push(V(x, 12.5, z));
    for (let x = CONVEYOR_ZONE.minX + 4; x < CONVEYOR_ZONE.maxX; x += 10) out.push(V(x, 3, 24));
    DOCKS.forEach((x) => out.push(V(x, 5.5, B.maxZ - 1)));
    return out;
  }, []);
  const hub = V((OFFICE.minX + OFFICE.maxX) / 2, OFFICE.height + 2, (OFFICE.minZ + OFFICE.maxZ) / 2);
  const mat = useMemo(() => {
    const m = makeFlowMaterial('#5ad1e6');
    m.uniforms.uDensity.value = 2;
    m.uniforms.uSpeed.value = 0.6;
    return m;
  }, []);
  const dotMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#bff3ff', transparent: true }), []);
  const dotRef = useRef<THREE.InstancedMesh>(null!);
  const links = useMemo(() => nodes.map((n) => arcPoints(n, hub, 14 + n.distanceTo(hub) * 0.08, 20)), [nodes, hub]);
  useFlowTime([mat]);
  useFrame(() => {
    const o = mood.command * w.current;
    mat.uniforms.uOpacity.value = o * 0.7;
    mat.visible = o > 0.01;
    dotMat.opacity = o;
    dotRef.current.visible = o > 0.01;
  });
  const obj = useMemo(() => new THREE.Object3D(), []);
  return (
    <group>
      <instancedMesh
        ref={(m) => {
          if (!m) return;
          dotRef.current = m;
          nodes.forEach((n, i) => {
            obj.position.copy(n);
            obj.updateMatrix();
            m.setMatrixAt(i, obj.matrix);
          });
          m.instanceMatrix.needsUpdate = true;
        }}
        args={[new THREE.SphereGeometry(0.55, 12, 8), dotMat, nodes.length]}
        frustumCulled={false}
      />
      {links.map((pts, i) => (
        <FlowTube key={i} points={pts} material={mat} radius={0.12} segments={40} />
      ))}
    </group>
  );
}

function EfficiencyLayer() {
  const w = useModeWeight('sustainability');
  const g = useRef<THREE.Group>(null!);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: 0 }), []);
  const lampMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#e9fbff', transparent: true, opacity: 0 }), []);
  const grid = useMemo(() => {
    const pts: number[] = [];
    const y = B.height + 0.5;
    for (let x = B.minX; x <= B.maxX; x += 8) pts.push(x, y, B.minZ, x, y, B.maxZ);
    for (let z = B.minZ; z <= B.maxZ; z += 7.5) pts.push(B.minX, y, z, B.maxX, y, z);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);
  const lamps = useRef<THREE.InstancedMesh>(null!);
  const o3 = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const o = mood.command * w.current;
    g.current.visible = o > 0.01;
    lineMat.opacity = o * 0.35;
    lampMat.opacity = o * (0.55 + Math.sin(clock.elapsedTime * 1.5) * 0.2);
  });
  return (
    <group ref={g}>
      <lineSegments geometry={grid} material={lineMat} />
      <instancedMesh
        ref={(m) => {
          if (!m) return;
          lamps.current = m;
          LAMP_POSITIONS.forEach((p, i) => {
            o3.position.set(p[0], FLOOR_Y + 0.05, p[2]);
            o3.rotation.x = -Math.PI / 2;
            o3.updateMatrix();
            m.setMatrixAt(i, o3.matrix);
          });
          m.instanceMatrix.needsUpdate = true;
        }}
        args={[new THREE.CircleGeometry(1.6, 24), lampMat, LAMP_POSITIONS.length]}
        frustumCulled={false}
      />
    </group>
  );
}

export function CommandOverlays() {
  return (
    <group>
      <WarehouseZones />
      <TransportLines />
      <PeopleRings />
      <TechLayer />
      <EfficiencyLayer />
    </group>
  );
}

/* --------------------- People: flows converge on teams ------------------ */

export function PeopleConvergence() {
  const mat = useMemo(() => {
    const m = makeFlowMaterial('#ffb27a');
    m.uniforms.uDensity.value = 3;
    m.uniforms.uSpeed.value = 0.45;
    return m;
  }, []);
  const lines = useMemo(() => {
    const t = V(PEOPLE_FOCUS[0], FLOOR_Y + 1.2, PEOPLE_FOCUS[2]);
    const sources = [
      V(-60, FLOOR_Y + 6, 8),
      V(-25, FLOOR_Y + 8, 4),
      V(-10, FLOOR_Y + 3, 40),
      V(-70, FLOOR_Y + 3, 40),
      V(10, FLOOR_Y + 5, 20),
      V(-41, FLOOR_Y + 10, 10),
      V(-55, FLOOR_Y + 2, 36),
    ];
    return sources.map((s) => {
      const mid = s.clone().lerp(t, 0.5);
      mid.y += 3;
      return [s, mid, t.clone().add(V((s.x - t.x) * 0.03, 0, (s.z - t.z) * 0.03))];
    });
  }, []);
  useFlowTime([mat]);
  useFrame(() => {
    mat.uniforms.uOpacity.value = mood.people * 0.5;
    mat.uniforms.uReveal.value = mood.people;
    mat.visible = mood.people > 0.01;
  });
  return (
    <group>
      {lines.map((pts, i) => (
        <FlowTube key={i} points={pts} material={mat} radius={0.05} segments={60} />
      ))}
    </group>
  );
}
