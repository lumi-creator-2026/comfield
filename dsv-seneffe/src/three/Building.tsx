import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BUILDING as B, DOCKS, DOOR, FLOOR_Y, OFFICE } from './layout';
import { FACADE_MATERIALS, M, ROOF_MATERIALS, setOpacity } from './materials';
import { InstancedBoxes, tiledBox, type BoxItem } from './Instanced';
import { mood } from './director';
import { sim } from './simState';

const W = B.maxX - B.minX;
const D = B.maxZ - B.minZ;
const CX = (B.minX + B.maxX) / 2;
const CZ = (B.minZ + B.maxZ) / 2;

export const LAMP_POSITIONS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let x = B.minX + 6; x < B.maxX - 3; x += 8) for (let z = B.minZ + 5; z < B.maxZ - 2; z += 7.5) out.push([x, B.height - 1.3, z]);
  return out;
})();

function Wall({ x, z, len, h, y = 0, ry = 0, mat }: { x: number; z: number; len: number; h: number; y?: number; ry?: number; mat: THREE.Material }) {
  const geo = useMemo(() => tiledBox(len, h, B.wall, 4), [len, h]);
  return <mesh geometry={geo} material={mat} position={[x, y + h / 2, z]} rotation-y={ry} castShadow receiveShadow />;
}

/** Front façade with dock openings, built from piers and lintels. */
function FrontFacade() {
  const z = B.maxZ;
  const top = FLOOR_Y + DOOR.height;
  const piers = useMemo(() => {
    const edges = [B.minX, ...DOCKS.flatMap((x) => [x - DOOR.width / 2, x + DOOR.width / 2]), B.maxX];
    const out: { x: number; len: number }[] = [];
    for (let i = 0; i < edges.length; i += 2) out.push({ x: (edges[i] + edges[i + 1]) / 2, len: edges[i + 1] - edges[i] });
    return out;
  }, []);
  return (
    <group>
      <Wall x={CX} z={z} len={W} h={FLOOR_Y} mat={M.plinthFront} />
      {piers.map((p, i) => (
        <Wall key={i} x={p.x} z={z} len={p.len} h={DOOR.height} y={FLOOR_Y} mat={M.claddingFront} />
      ))}
      <Wall x={CX} z={z} len={W} h={B.height - top} y={top} mat={M.claddingFront} />
      {/* Wordmark panel (placeholder brand asset) */}
      <mesh position={[-34, B.height - 3.2, z + B.wall / 2 + 0.06]} material={M.signPanel}>
        <planeGeometry args={[14, 3.5]} />
      </mesh>
    </group>
  );
}

function Dock({ x, index }: { x: number; index: number }) {
  const door = useRef<THREE.Mesh>(null!);
  const lamp = useRef<THREE.MeshStandardMaterial>(null!);
  const z = B.maxZ;
  useFrame(() => {
    const o = sim.doors[index];
    const h = DOOR.height * (1 - o * 0.9);
    door.current.scale.y = h;
    door.current.position.y = FLOOR_Y + DOOR.height - h / 2;
    lamp.current.emissive.setRGB(o > 0.95 ? 0.1 : 1, o > 0.95 ? 1 : 0.25, 0.15);
  });
  return (
    <group position={[x, 0, z]}>
      {/* sectional door */}
      <mesh ref={door} material={M.door} position={[0, FLOOR_Y + DOOR.height / 2, -0.05]} scale={[DOOR.width, DOOR.height, 0.12]}>
        <boxGeometry />
      </mesh>
      {/* dock shelter */}
      <mesh material={M.shelter} position={[-DOOR.width / 2 - 0.25, FLOOR_Y + DOOR.height / 2 + 0.2, 0.55]} scale={[0.5, DOOR.height + 0.8, 0.9]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.shelter} position={[DOOR.width / 2 + 0.25, FLOOR_Y + DOOR.height / 2 + 0.2, 0.55]} scale={[0.5, DOOR.height + 0.8, 0.9]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.shelter} position={[0, FLOOR_Y + DOOR.height + 0.45, 0.55]} scale={[DOOR.width + 1, 0.9, 0.9]}>
        <boxGeometry />
      </mesh>
      {/* leveler lip + bumpers */}
      <mesh material={M.doorFrame} position={[0, FLOOR_Y - 0.06, 0.3]} scale={[2.2, 0.12, 0.6]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.bumper} position={[-1.15, FLOOR_Y - 0.5, 0.35]} scale={[0.25, 0.45, 0.35]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.bumper} position={[1.15, FLOOR_Y - 0.5, 0.35]} scale={[0.25, 0.45, 0.35]}>
        <boxGeometry />
      </mesh>
      {/* status light */}
      <mesh position={[DOOR.width / 2 + 0.9, FLOOR_Y + 1.6, 0.25]}>
        <boxGeometry args={[0.18, 0.18, 0.1]} />
        <meshStandardMaterial ref={lamp} color="#111" emissive="#ff4020" emissiveIntensity={2.2} />
      </mesh>
      {/* wall pack light */}
      <mesh material={M.floodHead} position={[0, B.height - 4.4, 0.3]} scale={[0.7, 0.14, 0.4]}>
        <boxGeometry />
      </mesh>
    </group>
  );
}

function Office() {
  const w = OFFICE.maxX - OFFICE.minX;
  const d = OFFICE.maxZ - OFFICE.minZ;
  const cx = (OFFICE.minX + OFFICE.maxX) / 2;
  const cz = (OFFICE.minZ + OFFICE.maxZ) / 2;
  const glass = useMemo(() => {
    const g = M.glass.clone();
    g.transparent = true;
    g.opacity = 0.72;
    return g;
  }, []);
  const mullions = useMemo<BoxItem[]>(() => {
    const out: BoxItem[] = [];
    for (let x = OFFICE.minX + 1.5; x < OFFICE.maxX; x += 1.5) out.push({ p: [x, OFFICE.height / 2, OFFICE.maxZ + 0.02], s: [0.08, OFFICE.height, 0.12] });
    for (let z = OFFICE.minZ + 1.5; z < OFFICE.maxZ; z += 1.5) out.push({ p: [OFFICE.minX - 0.02, OFFICE.height / 2, z], s: [0.12, OFFICE.height, 0.08] });
    [0.3, OFFICE.height / 2, OFFICE.height - 0.2].forEach((y) => {
      out.push({ p: [cx, y, OFFICE.maxZ + 0.05], s: [w, 0.35, 0.2] });
      out.push({ p: [OFFICE.minX - 0.05, y, cz], s: [0.2, 0.35, d] });
    });
    return out;
  }, [cx, cz, w, d]);
  return (
    <group>
      <mesh material={M.officeGlow} position={[cx, OFFICE.height / 2, cz]} scale={[w - 0.6, OFFICE.height - 0.6, d - 0.6]}>
        <boxGeometry />
      </mesh>
      <mesh material={glass} position={[cx, OFFICE.height / 2, cz]} scale={[w, OFFICE.height, d]} castShadow>
        <boxGeometry />
      </mesh>
      <InstancedBoxes items={mullions} material={M.mullion} />
      <mesh material={M.claddingDark} position={[cx, OFFICE.height + 0.3, cz]} scale={[w + 0.6, 0.6, d + 0.6]} castShadow>
        <boxGeometry />
      </mesh>
      {/* entrance canopy */}
      <mesh material={M.claddingDark} position={[OFFICE.maxX - 7, 3.6, OFFICE.maxZ + 2]} scale={[8, 0.25, 4]} castShadow>
        <boxGeometry />
      </mesh>
    </group>
  );
}

function Roof() {
  const group = useRef<THREE.Group>(null!);
  const lampMat = useMemo(() => {
    const m = M.ledLamp.clone();
    m.transparent = true;
    return m;
  }, []);
  const skylights = useMemo<BoxItem[]>(() => {
    const out: BoxItem[] = [];
    for (let x = B.minX + 12; x < B.maxX - 8; x += 16) out.push({ p: [x, B.height + 0.4, CZ], s: [2.2, 0.5, D - 16] });
    return out;
  }, []);
  const hvac = useMemo<BoxItem[]>(
    () => [
      { p: [52, B.height + 1.1, -20], s: [6, 1.8, 3.5] },
      { p: [62, B.height + 1.1, -20], s: [6, 1.8, 3.5] },
      { p: [-58, B.height + 0.9, -30], s: [4, 1.4, 3] },
      { p: [-10, B.height + 0.9, -32], s: [4, 1.4, 3] },
    ],
    [],
  );
  const pipes = useMemo<BoxItem[]>(() => {
    const out: BoxItem[] = [];
    for (let z = B.minZ + 4; z < B.maxZ - 2; z += 6.5) out.push({ p: [CX, B.height - 0.9, z], s: [0.14, W - 1, 0.14], rz: Math.PI / 2 });
    out.push({ p: [CX, B.height - 0.7, CZ], s: [0.22, W - 1, 0.22], rz: Math.PI / 2 });
    return out;
  }, []);
  const lamps = useMemo<BoxItem[]>(() => LAMP_POSITIONS.map((p) => ({ p, s: [0.55, 0.12, 0.55] })), []);
  const ceilingGeo = useMemo(() => new THREE.PlaneGeometry(W - 0.4, D - 0.4).rotateX(Math.PI / 2), []);

  useFrame(() => {
    const r = mood.roof;
    setOpacity(ROOF_MATERIALS, r);
    group.current.visible = r > 0.01;
    lampMat.opacity = r;
    lampMat.emissiveIntensity = 0.2 + mood.interior * 2.4;
  });

  return (
    <group ref={group}>
      <mesh material={M.roof} position={[CX, B.height + 0.1, CZ]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.6, 0.35, D + 0.6]} />
      </mesh>
      <mesh geometry={ceilingGeo} material={M.ceiling} position={[CX, B.height - 0.2, CZ]} />
      <InstancedBoxes items={skylights} material={M.skylight} />
      <InstancedBoxes items={hvac} material={M.hvac} castShadow />
      <InstancedBoxes items={pipes} material={M.sprinkler} shape="cylinder" />
      <InstancedBoxes items={lamps} material={lampMat} shape="cylinder" />
    </group>
  );
}

/** Walls, floor slab, docks, office and roof. */
export function Building() {
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    // Front façade dissolves while the camera passes through it.
    const c = camera.position;
    const inX = c.x > B.minX && c.x < B.maxX;
    const dz = Math.abs(c.z - B.maxZ);
    const near = inX && c.y < B.height + 2 ? THREE.MathUtils.smoothstep(dz, 1.5, 9) : 1;
    setOpacity(FACADE_MATERIALS, 0.12 + near * 0.88);
  });
  return (
    <group>
      {/* slab + interior floor */}
      <mesh material={M.plinth} position={[CX, FLOOR_Y / 2 - 0.01, CZ]} scale={[W, FLOOR_Y, D]} receiveShadow>
        <boxGeometry />
      </mesh>
      <mesh material={M.concrete} rotation-x={-Math.PI / 2} position={[CX, FLOOR_Y + 0.001, CZ]} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* walls */}
      <Wall x={CX} z={B.minZ} len={W} h={B.height} mat={M.cladding} />
      <Wall x={B.minX} z={CZ} len={D} h={B.height} ry={Math.PI / 2} mat={M.cladding} />
      <Wall x={B.maxX} z={CZ} len={D} h={B.height} ry={Math.PI / 2} mat={M.cladding} />
      {/* blue top band */}
      <mesh material={M.dsvBlue} position={[CX, B.height - 0.5, B.minZ - 0.05]} scale={[W + 0.2, 1, 0.4]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.dsvBlue} position={[CX, B.height - 0.5, B.maxZ + 0.05]} scale={[W + 0.2, 1, 0.4]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.dsvBlue} position={[B.minX - 0.05, B.height - 0.5, CZ]} scale={[0.4, 1, D + 0.2]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.dsvBlue} position={[B.maxX + 0.05, B.height - 0.5, CZ]} scale={[0.4, 1, D + 0.2]}>
        <boxGeometry />
      </mesh>
      <FrontFacade />
      {DOCKS.map((x, i) => (
        <Dock key={i} x={x} index={i} />
      ))}
      <Office />
      <Roof />
    </group>
  );
}
