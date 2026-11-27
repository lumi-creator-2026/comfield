import { useMemo } from 'react';
import * as THREE from 'three';
import { BULK, COLUMNS, BUILDING as B, FLOOR_Y, PEOPLE_FOCUS, PREP, RACKS, rackRowCentres } from './layout';
import { M, SIGN_ATLAS } from './materials';
import { InstancedBoxes, type BoxItem } from './Instanced';

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Instanced plane that picks a cell of the sign atlas per instance. */
function SignInstances({ items }: { items: (BoxItem & { cell: number })[] }) {
  const { geo, mat } = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    const offsets = new Float32Array(items.length * 2);
    items.forEach((it, i) => {
      offsets[i * 2] = (it.cell % SIGN_ATLAS.cols) / SIGN_ATLAS.cols;
      offsets[i * 2 + 1] = 1 - (Math.floor(it.cell / SIGN_ATLAS.cols) + 1) / SIGN_ATLAS.rows;
    });
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 2));
    const m = M.sign.clone();
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aOffset;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vMapUv * vec2(${(1 / SIGN_ATLAS.cols).toFixed(4)}, ${(1 / SIGN_ATLAS.rows).toFixed(4)}) + aOffset;`);
    };
    return { geo: g, mat: m };
  }, [items]);
  return <InstancedBoxes items={items} material={mat} geometry={geo} />;
}

/** Soft, slightly bulging big-bag geometry (FIBC). */
function bigBagGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const bulge = 1 + 0.08 * (1 - Math.abs(v.y * 2)) * (1 - Math.abs(v.x * v.z) * 2);
    v.x *= bulge;
    v.z *= bulge;
    if (v.y > 0.45) v.y += 0.04 * (1 - Math.abs(v.x * 2)) * (1 - Math.abs(v.z * 2));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function Warehouse3D({ detail }: { detail: number }) {
  const data = useMemo(() => {
    const r = rng(42);
    const rows = rackRowCentres();
    const uprights: BoxItem[] = [];
    const braces: BoxItem[] = [];
    const beams: BoxItem[] = [];
    const decks: BoxItem[] = [];
    const pallets: BoxItem[] = [];
    const wraps: BoxItem[] = [];
    const cartons: BoxItem[] = [];
    const bags: BoxItem[] = [];
    const signs: (BoxItem & { cell: number })[] = [];
    const guards: BoxItem[] = [];
    const H = RACKS.levels * RACKS.levelHeight + 0.6;
    const bays = Math.floor((RACKS.maxZ - RACKS.minZ) / RACKS.bay);
    const z0 = RACKS.maxZ - bays * RACKS.bay;
    const fill = 0.62 + detail * 0.26;
    let signN = 0;

    rows.forEach((xc, rowIdx) => {
      [-1, 1].forEach((side) => {
        const rc = xc + side * (RACKS.flue / 2 + RACKS.rowDepth / 2);
        const aisleFace = rc + side * (RACKS.rowDepth / 2);
        for (let b = 0; b <= bays; b++) {
          const z = z0 + b * RACKS.bay;
          for (const dx of [-RACKS.rowDepth / 2, RACKS.rowDepth / 2]) {
            uprights.push({ p: [rc + dx, FLOOR_Y + H / 2, z], s: [0.09, H, 0.1] });
          }
          if (detail > 0.5) {
            for (let k = 0; k < 6; k++) {
              const y = FLOOR_Y + 0.4 + k * 1.75;
              braces.push({ p: [rc, y + 0.87, z], s: [0.035, Math.hypot(RACKS.rowDepth, 1.75), 0.035], rz: (k % 2 ? 1 : -1) * Math.atan2(RACKS.rowDepth, 1.75) });
            }
          }
          // floor protector at the aisle-facing upright
          guards.push({ p: [aisleFace, FLOOR_Y + 0.3, z], s: [0.22, 0.6, 0.22] });
          // location sign at level 2 on every other frame
          if (detail > 0.5 && b % 2 === 0) {
            signs.push({ p: [aisleFace + side * 0.07, FLOOR_Y + 2 * RACKS.levelHeight + 0.4, z], s: [0.42, 0.42, 1], ry: side * Math.PI / 2, cell: (signN++ + rowIdx * 7) % 64 });
          }
        }
        for (let b = 0; b < bays; b++) {
          const zc = z0 + b * RACKS.bay + RACKS.bay / 2;
          for (let l = 0; l < RACKS.levels; l++) {
            const y = FLOOR_Y + l * RACKS.levelHeight;
            if (l > 0) {
              for (const dx of [-RACKS.rowDepth / 2, RACKS.rowDepth / 2]) beams.push({ p: [rc + dx, y, zc], s: [0.07, 0.14, RACKS.bay - 0.1] });
              if (detail > 0.5 && l === RACKS.levels - 1) decks.push({ p: [rc, y + 0.08, zc], s: [RACKS.rowDepth, 0.02, RACKS.bay - 0.12] });
            }
            for (const pz of [-0.68, 0.68]) {
              if (r() > fill) continue;
              const base = y + (l > 0 ? 0.08 : 0);
              const zz = zc + pz;
              pallets.push({ p: [rc, base + 0.075, zz], s: [1.0, 0.15, 1.2] });
              const h = 0.9 + r() * 0.8;
              const kind = r();
              const target = kind < 0.42 ? wraps : kind < 0.82 ? cartons : bags;
              const w = target === bags ? 0.95 : 0.98;
              target.push({ p: [rc, base + 0.15 + h / 2, zz], s: [w, target === bags ? 1.2 : h, target === bags ? 1.05 : 1.12] });
            }
          }
        }
      });
      // yellow end-of-aisle barrier (as on site)
      const pair = RACKS.rowDepth * 2 + RACKS.flue;
      guards.push({ p: [xc, FLOOR_Y + 0.45, RACKS.maxZ + 0.45], s: [pair + 0.3, 0.32, 0.14] });
      guards.push({ p: [xc - pair / 2, FLOOR_Y + 0.35, RACKS.maxZ + 0.45], s: [0.16, 0.7, 0.16] });
      guards.push({ p: [xc + pair / 2, FLOOR_Y + 0.35, RACKS.maxZ + 0.45], s: [0.16, 0.7, 0.16] });
    });

    // Bulk storage: rows of big bags on wooden pallets
    const bulkBags: BoxItem[] = [];
    const bulkPallets: BoxItem[] = [];
    const rowStep = detail > 0.5 ? 3.0 : 4.2;
    for (let z = BULK.minZ + 1; z <= BULK.maxZ - 1; z += rowStep) {
      for (let x = BULK.minX + 1; x <= BULK.maxX - 1; x += 1.18) {
        if (r() < 0.08) continue;
        bulkPallets.push({ p: [x, FLOOR_Y + 0.075, z], s: [1.12, 0.15, 1.12] });
        bulkBags.push({ p: [x + (r() - 0.5) * 0.04, FLOOR_Y + 0.15 + 0.62, z + (r() - 0.5) * 0.06], s: [1.04, 1.24, 1.04], ry: (r() - 0.5) * 0.06 });
      }
    }

    // Preparation zone: staged pallets, empty pallet stacks, packing tables
    const staged: BoxItem[] = [];
    const stagedPallets: BoxItem[] = [];
    const emptyStacks: BoxItem[] = [];
    for (let lane = 0; lane < 9; lane++) {
      const x = PREP.minX + 10 + lane * 10.5;
      for (let k = 0; k < 3; k++) {
        if (r() < 0.3) continue;
        const z = PREP.maxZ - 1.5 - k * 1.4;
        stagedPallets.push({ p: [x, FLOOR_Y + 0.075, z], s: [1.2, 0.15, 1.0] });
        const h = 0.8 + r() * 0.9;
        staged.push({ p: [x, FLOOR_Y + 0.15 + h / 2, z], s: [1.15, h, 0.96] });
      }
      if (lane % 3 === 1) {
        for (let s = 0; s < 3; s++) emptyStacks.push({ p: [x + 2.4, FLOOR_Y + 0.6, PREP.maxZ - 4 - s * 1.5], s: [1.2, 1.2, 1.0] });
      }
    }
    const tables: BoxItem[] = [];
    for (let i = 0; i < 5; i++) tables.push({ p: [PEOPLE_FOCUS[0] - 12 + i * 5, FLOOR_Y + 0.45, PEOPLE_FOCUS[2]], s: [3.2, 0.9, 1.4] });

    // Floor markings (white aisles, yellow walkways)
    const white: BoxItem[] = [];
    const yellow: BoxItem[] = [];
    white.push({ p: [(RACKS.minX + RACKS.maxX) / 2, FLOOR_Y + 0.012, RACKS.maxZ + 1.4], s: [RACKS.maxX - RACKS.minX, 0.01, 0.12] });
    for (let x = PREP.minX; x < PREP.maxX; x += 3) white.push({ p: [x, FLOOR_Y + 0.012, 15.5], s: [1.6, 0.01, 0.12] });
    yellow.push({ p: [(PREP.minX + PREP.maxX) / 2, FLOOR_Y + 0.012, 20.2], s: [PREP.maxX - PREP.minX, 0.01, 0.1] });
    yellow.push({ p: [(PREP.minX + PREP.maxX) / 2, FLOOR_Y + 0.012, 21.6], s: [PREP.maxX - PREP.minX, 0.01, 0.1] });
    for (let lane = 0; lane < 9; lane++) {
      const x = PREP.minX + 10 + lane * 10.5;
      white.push({ p: [x - 0.9, FLOOR_Y + 0.012, PREP.maxZ - 2.8], s: [0.08, 0.01, 4.6] });
      white.push({ p: [x + 0.9, FLOOR_Y + 0.012, PREP.maxZ - 2.8], s: [0.08, 0.01, 4.6] });
    }
    for (let z = BULK.minZ + 2.5; z < BULK.maxZ; z += rowStep) white.push({ p: [(BULK.minX + BULK.maxX) / 2, FLOOR_Y + 0.012, z - 0.4], s: [BULK.maxX - BULK.minX, 0.01, 0.08] });
    yellow.push({ p: [37.2, FLOOR_Y + 0.012, 0], s: [0.1, 0.01, B.maxZ * 2 - 4] });

    // Concrete columns with black/yellow base protection; bollards
    const columns: BoxItem[] = COLUMNS.map(([x, z]) => ({ p: [x, B.height / 2, z], s: [0.6, B.height, 0.6] }));
    const colGuards: BoxItem[] = COLUMNS.map(([x, z]) => ({ p: [x, FLOOR_Y + 0.6, z], s: [0.78, 1.2, 0.78] }));
    const bollY: BoxItem[] = [];
    const bollB: BoxItem[] = [];
    for (let x = -70; x <= 30; x += 9) {
      bollY.push({ p: [x + 4.5, FLOOR_Y + 0.55, 43], s: [0.22, 1.1, 0.22] });
      bollB.push({ p: [x + 4.5, FLOOR_Y + 0.8, 43], s: [0.23, 0.22, 0.23] });
    }

    return { uprights, braces, beams, decks, pallets, wraps, cartons, bags, signs, guards, bulkBags, bulkPallets, staged, stagedPallets, emptyStacks, tables, white, yellow, columns, colGuards, bollY, bollB };
  }, [detail]);

  const bagGeo = useMemo(bigBagGeometry, []);
  const shadows = detail > 0.6;

  return (
    <group>
      <InstancedBoxes items={data.uprights} material={M.rackUpright} castShadow={shadows} />
      <InstancedBoxes items={data.braces} material={M.rackUpright} />
      <InstancedBoxes items={data.beams} material={M.rackBeam} castShadow={shadows} />
      <InstancedBoxes items={data.decks} material={M.deck} />
      <InstancedBoxes items={data.pallets} material={M.pallet} />
      <InstancedBoxes items={data.wraps} material={M.loadWrap} castShadow={shadows} />
      <InstancedBoxes items={data.cartons} material={M.load} castShadow={shadows} />
      <InstancedBoxes items={data.bags} material={M.bigBag} geometry={bagGeo} />
      <SignInstances items={data.signs} />
      <InstancedBoxes items={data.guards} material={M.safety} />
      <InstancedBoxes items={data.bulkPallets} material={M.pallet} />
      <InstancedBoxes items={data.bulkBags} material={M.bigBag} geometry={bagGeo} castShadow={shadows} />
      <InstancedBoxes items={data.stagedPallets} material={M.pallet} />
      <InstancedBoxes items={data.staged} material={M.loadWrap} castShadow={shadows} />
      <InstancedBoxes items={data.emptyStacks} material={M.pallet} />
      <InstancedBoxes items={data.tables} material={M.hvac} castShadow={shadows} />
      <InstancedBoxes items={data.white} material={M.lineWhite} />
      <InstancedBoxes items={data.yellow} material={M.lineYellow} />
      <InstancedBoxes items={data.columns} material={M.concreteColumn} castShadow={shadows} />
      <InstancedBoxes items={data.colGuards} material={M.safety} />
      <InstancedBoxes items={data.bollY} material={M.safety} shape="cylinder" />
      <InstancedBoxes items={data.bollB} material={M.bollardBlack} shape="cylinder" />
    </group>
  );
}
