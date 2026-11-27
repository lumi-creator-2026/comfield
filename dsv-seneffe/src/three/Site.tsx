import { useMemo } from 'react';
import * as THREE from 'three';
import { BUILDING as B, DOCKS, ROAD_Z, YARD } from './layout';
import { M } from './materials';
import { InstancedBoxes, type BoxItem } from './Instanced';
import { TrailerOnly } from './Trucks';

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Yard, road, markings, lighting poles, landscaping and car park. */
export function Site({ detail }: { detail: number }) {
  const markings = useMemo<BoxItem[]>(() => {
    const out: BoxItem[] = [];
    // dock guide lines
    DOCKS.forEach((x) => {
      out.push({ p: [x - 1.9, 0.02, B.maxZ + 11], s: [0.15, 0.02, 20] });
      out.push({ p: [x + 1.9, 0.02, B.maxZ + 11], s: [0.15, 0.02, 20] });
    });
    // road centre dashes
    for (let x = -1200; x < 1200; x += 9) out.push({ p: [x, 0.03, ROAD_Z], s: [4.5, 0.02, 0.18] });
    // road edges
    out.push({ p: [0, 0.03, ROAD_Z - 5.6], s: [2400, 0.02, 0.16] });
    out.push({ p: [0, 0.03, ROAD_Z + 5.6], s: [2400, 0.02, 0.16] });
    // car park bays (east side)
    for (let z = -38; z <= 36; z += 2.7) out.push({ p: [96, 0.02, z], s: [5, 0.02, 0.1] });
    return out;
  }, []);

  const poles = useMemo(() => {
    const p: BoxItem[] = [];
    const heads: BoxItem[] = [];
    for (let x = YARD.minX + 10; x <= YARD.maxX - 10; x += 30) {
      p.push({ p: [x, 6, YARD.maxZ + 1], s: [0.25, 12, 0.25] });
      heads.push({ p: [x, 12, YARD.maxZ - 0.2], s: [1.2, 0.2, 0.7] });
    }
    for (let z = -30; z <= 30; z += 30) {
      p.push({ p: [108, 5, z], s: [0.22, 10, 0.22] });
      heads.push({ p: [107.5, 10, z], s: [0.8, 0.18, 0.6] });
    }
    return { p, heads };
  }, []);

  const trees = useMemo(() => {
    const r = rng(5);
    const crowns: BoxItem[] = [];
    const n = Math.round(90 * detail);
    for (let i = 0; i < n; i++) {
      const side = r();
      let x: number;
      let z: number;
      if (side < 0.45) {
        x = -300 + r() * 600;
        z = ROAD_Z + 12 + r() * 30;
      } else if (side < 0.7) {
        x = B.minX - 20 - r() * 40;
        z = -80 + r() * 160;
      } else {
        x = -150 + r() * 300;
        z = B.minZ - 20 - r() * 50;
      }
      const h = 6 + r() * 6;
      crowns.push({ p: [x, h / 2 + 1.2, z], s: [h * 0.5, h, h * 0.5] });
    }
    return crowns;
  }, [detail]);

  const fence = useMemo<BoxItem[]>(() => {
    const out: BoxItem[] = [];
    for (let x = YARD.minX; x <= YARD.maxX; x += 3) {
      if (Math.abs(x - 100) < 9 || Math.abs(x + 92) < 9) continue; // gates
      out.push({ p: [x, 1.1, YARD.maxZ + 2], s: [0.06, 2.2, 0.06] });
    }
    out.push({ p: [0, 2.15, YARD.maxZ + 2], s: [YARD.maxX - YARD.minX, 0.05, 0.05] });
    return out;
  }, []);

  const cars = useMemo(() => {
    const r = rng(11);
    const bodies: BoxItem[] = [];
    const roofs: BoxItem[] = [];
    for (let z = -36.5; z <= 35; z += 2.7) {
      if (r() < 0.45) continue;
      bodies.push({ p: [96 + (r() - 0.5) * 0.3, 0.7, z], s: [4.4, 0.9, 1.8] });
      roofs.push({ p: [96.3, 1.35, z], s: [2.3, 0.6, 1.6] });
    }
    return { bodies, roofs };
  }, []);

  const carMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5c636c', roughness: 0.35, metalness: 0.6 }), []);
  const treeGeo = useMemo(() => new THREE.ConeGeometry(0.5, 1, 7), []);

  return (
    <group>
      {/* yard */}
      <mesh material={M.yardConcrete} rotation-x={-Math.PI / 2} position={[0, 0.005, (YARD.minZ + YARD.maxZ) / 2 + 2]} receiveShadow>
        <planeGeometry args={[YARD.maxX - YARD.minX, YARD.maxZ - YARD.minZ + 4]} />
      </mesh>
      {/* access roads and car park */}
      <mesh material={M.asphalt} rotation-x={-Math.PI / 2} position={[0, 0.008, ROAD_Z]} receiveShadow>
        <planeGeometry args={[2400, 11.5]} />
      </mesh>
      <mesh material={M.asphalt} rotation-x={-Math.PI / 2} position={[100, 0.006, (YARD.maxZ + ROAD_Z) / 2]}>
        <planeGeometry args={[16, ROAD_Z - YARD.maxZ + 2]} />
      </mesh>
      <mesh material={M.asphalt} rotation-x={-Math.PI / 2} position={[-92, 0.006, (YARD.maxZ + ROAD_Z) / 2]}>
        <planeGeometry args={[16, ROAD_Z - YARD.maxZ + 2]} />
      </mesh>
      <mesh material={M.yardConcrete} rotation-x={-Math.PI / 2} position={[96, 0.004, 0]} receiveShadow>
        <planeGeometry args={[22, 90]} />
      </mesh>
      {/* grass apron */}
      <mesh material={M.grass} rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
        <planeGeometry args={[340, 300]} />
      </mesh>
      <InstancedBoxes items={markings} material={M.lineWhite} />
      <InstancedBoxes items={poles.p} material={M.pole} shape="cylinder" />
      <InstancedBoxes items={poles.heads} material={M.floodHead} />
      <InstancedBoxes items={trees} material={M.tree} geometry={treeGeo} castShadow={detail > 0.6} />
      <InstancedBoxes items={fence} material={M.fence} />
      <InstancedBoxes items={cars.bodies} material={carMat} castShadow={detail > 0.6} />
      <InstancedBoxes items={cars.roofs} material={M.glass} />
      {/* detached trailers waiting in the yard */}
      {[-104, -99, -94].map((x) => (
        <TrailerOnly key={x} position={[x, 0, 62]} rotation={[0, 0, 0]} />
      ))}
    </group>
  );
}
