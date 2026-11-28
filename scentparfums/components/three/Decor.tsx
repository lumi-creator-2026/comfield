'use client';

import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  COFFRET_CENTER,
  COFFRET_STEP_X,
  COFFRET_TIERS,
  RING_CENTER,
  RING_RADIUS,
  RING_STEP,
  ROW_A_Z,
  ROW_B_Z,
  ring,
  rowA,
  rowAX,
  rowB,
  rowBX,
} from '@/lib/layout';
import { runtime } from '@/lib/runtime';
import type { Quality } from '@/lib/store';
import { createGold, createMarble, createMarbleLite } from './materials';

/** Marbre procédural (bureau) ou précalculé (mobile / appareils modestes). */
const lite = (q: Quality) => q === 'low' || q === 'medium';
import { lightShaft } from './textures';
import { notRefracted } from './Glass';

export const FLOOR_Y = -3.4;

/* ───────────────────────────── Colonnes ───────────────────────────── */

function Column({ marble, position, height = -FLOOR_Y }: { marble: THREE.Material; position: [number, number, number]; height?: number }) {
  return (
    <group position={position}>
      <RoundedBox args={[1.22, 0.14, 1.22]} radius={0.025} smoothness={3} position={[0, -0.07, 0]} material={marble} />
      <RoundedBox args={[1.06, 0.07, 1.06]} radius={0.02} smoothness={2} position={[0, -0.175, 0]} material={marble} />
      <mesh position={[0, -0.21 - (height - 0.42) / 2, 0]} material={marble}>
        <cylinderGeometry args={[0.46, 0.48, height - 0.42, 48, 1, true]} />
      </mesh>
      <RoundedBox args={[1.18, 0.2, 1.18]} radius={0.02} smoothness={2} position={[0, -height + 0.1, 0]} material={marble} />
    </group>
  );
}

/** Colonnes des deux rangées et du carrousel (ce dernier tourne avec les flacons). */
export function Pedestals({ quality }: { quality: Quality }) {
  const marble = useMemo(() => (lite(quality) ? createMarbleLite({ repeat: [1, 1] }) : createMarble({ octaves: 5 })), [quality]);
  useEffect(() => () => marble.dispose(), [marble]);
  const ringGroup = useRef<THREE.Group>(null!);
  useFrame(() => {
    ringGroup.current.rotation.y = runtime.ringAngle;
  });
  return (
    <group>
      {rowA.map((p, i) => (
        <Column key={p.slug} marble={marble} position={[rowAX(i), 0, ROW_A_Z]} />
      ))}
      {rowB.map((p, i) => (
        <Column key={p.slug} marble={marble} position={[rowBX(i), 0, ROW_B_Z]} />
      ))}
      <group ref={ringGroup} position={[RING_CENTER.x, 0, RING_CENTER.z]}>
        {ring.map((p, i) => {
          const a = i * RING_STEP;
          return <Column key={p.slug} marble={marble} position={[Math.sin(a) * RING_RADIUS, 0, Math.cos(a) * RING_RADIUS]} />;
        })}
      </group>
      <CoffretSteps marble={marble} />
      <Floor quality={quality} />
    </group>
  );
}

/** Gradins de marbre de la composition finale. */
function CoffretSteps({ marble }: { marble: THREE.Material }) {
  const width = COFFRET_STEP_X * 5 + 0.6;
  return (
    <group position={[COFFRET_CENTER.x, 0, COFFRET_CENTER.z]}>
      {COFFRET_TIERS.map((t, i) => {
        const h = t.y - FLOOR_Y;
        return (
          <RoundedBox
            key={i}
            args={[width - i * 0.0, h, 1.1]}
            radius={0.03}
            smoothness={3}
            position={[0, t.y - h / 2, t.z]}
            material={marble}
          />
        );
      })}
      <mesh position={[0, 2.2, -2.7]} material={marble}>
        <boxGeometry args={[width + 2.4, 11, 0.3]} />
      </mesh>
    </group>
  );
}

function Floor({ quality }: { quality: Quality }) {
  const mat = useMemo(
    () => (lite(quality) ? createMarbleLite({ repeat: [16, 16], tone: '#f6f1ea' }) : createMarble({ scale: 0.6, seed: 3, polish: 1, octaves: 4, tone: '#efe8dc' })),
    [quality],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[5, FLOOR_Y, -14]} material={mat}>
      <planeGeometry args={[90, 90]} />
    </mesh>
  );
}

/* ───────────────────────────── Architecture ───────────────────────────── */

/** Grands piliers de la galerie, visibles dans les plans larges. */
export function Colonnade({ quality }: { quality: Quality }) {
  const marble = useMemo(() => (lite(quality) ? createMarbleLite({ repeat: [1, 3] }) : createMarble({ seed: 7, scale: 0.7, octaves: 4 })), [quality]);
  const gold = useMemo(() => createGold({ roughness: 0.3 }), []);
  useEffect(
    () => () => {
      marble.dispose();
      gold.dispose();
    },
    [marble, gold],
  );
  const pillars: [number, number][] = [];
  for (let i = -1; i <= 4; i++) {
    pillars.push([i * 3.2 + 0.4, -11]);
    pillars.push([i * 3.2 + 0.4, -23.5]);
  }
  pillars.push([-6, -4], [16.5, -4], [-6, -17], [16.5, -17]);
  return (
    <group>
      {pillars.map(([x, z], i) => (
        <group key={i} position={[x, FLOOR_Y, z]}>
          <mesh position={[0, 7, 0]} material={marble}>
            <cylinderGeometry args={[0.62, 0.66, 14, 40, 1, true]} />
          </mesh>
          <mesh position={[0, 0.25, 0]} material={marble}>
            <boxGeometry args={[1.6, 0.5, 1.6]} />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation-x={Math.PI / 2} material={gold}>
            <torusGeometry args={[0.66, 0.035, 10, 48]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Rais de lumière dorée de fin d'après-midi (plans additifs). */
export function LightShafts() {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: lightShaft(),
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    [],
  );
  const group = useRef<THREE.Group>(null!);
  useFrame((s) => {
    mat.opacity = 0.11 + Math.sin(s.clock.elapsedTime * 0.25) * 0.03 + runtime.amber * 0.05;
  });
  useEffect(() => () => mat.dispose(), [mat]);
  const shafts: [number, number, number, number][] = [
    [-2.2, 3, -3.5, 1.6],
    [3.5, 3.5, -5, 2.2],
    [8.2, 3.2, -4, 1.4],
    [12, 3.4, -9, 2],
    [4.5, 3.4, -14, 2.4],
    [6.5, 3.6, -27, 2.6],
  ];
  return (
    <group
      ref={(g) => {
        group.current = g!;
        notRefracted(g);
      }}
    >
      {shafts.map(([x, y, z, w], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0.25, -0.42]} material={mat} renderOrder={5}>
          <planeGeometry args={[w, 12]} />
        </mesh>
      ))}
    </group>
  );
}

/* ───────────────────────────── Végétal précieux ───────────────────────────── */

/** Feuille de palmier en laiton doré : folioles fines le long d'une nervure courbe. */
function palmLeafGeometry(length = 2.4, leaflets = 34) {
  const spine = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.55, length * 0.12),
    new THREE.Vector3(0, length, -length * 0.25),
  );
  const pos: number[] = [];
  const idx: number[] = [];
  let v = 0;
  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };
  for (let i = 2; i < leaflets; i++) {
    const t = i / leaflets;
    const p = spine.getPoint(t);
    const tan = spine.getTangent(t);
    const len = Math.sin(t * Math.PI) * 0.9 + 0.12;
    const w = 0.035 * (1 - t * 0.5);
    for (const side of [-1, 1]) {
      const dir = new THREE.Vector3(side, -0.55, 0.15).normalize();
      const tip = p.clone().addScaledVector(dir, len).addScaledVector(tan, 0.2 * len);
      const mid = p.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.05 * len, 0.06 * len));
      const off = tan.clone().multiplyScalar(w);
      pushQuad(p.clone().sub(off), p.clone().add(off), mid.clone().add(off), mid.clone().sub(off));
      pushQuad(mid.clone().sub(off), mid.clone().add(off), tip, tip);
    }
  }
  // nervure
  for (let i = 0; i < 24; i++) {
    const a = spine.getPoint(i / 24);
    const b = spine.getPoint((i + 1) / 24);
    const o = new THREE.Vector3(0.012, 0, 0);
    pushQuad(a.clone().sub(o), a.clone().add(o), b.clone().add(o), b.clone().sub(o));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function GoldenPalms() {
  const geo = useMemo(() => palmLeafGeometry(), []);
  const mat = useMemo(() => {
    const m = createGold({ roughness: 0.32, color: '#d6b25a' });
    m.side = THREE.DoubleSide;
    return m;
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const group = useRef<THREE.Group>(null!);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    group.current.children.forEach((c, i) => {
      c.rotation.z = (c.userData.rz as number) + Math.sin(t * 0.4 + i) * 0.025;
    });
  });
  const leaves: { p: [number, number, number]; r: [number, number, number]; s: number }[] = [
    { p: [-1.9, -1.6, -1.6], r: [0.1, 0.8, 0.5], s: 1.3 },
    { p: [-2.3, -1.2, -0.6], r: [0.3, 1.2, 0.85], s: 1 },
    { p: [12.4, -1.5, -1.4], r: [0.1, -0.9, -0.5], s: 1.3 },
    { p: [12.8, -1.1, -0.4], r: [0.2, -1.3, -0.8], s: 1 },
    { p: [-0.9, -1.4, -8.6], r: [0.1, 0.9, 0.55], s: 1.2 },
    { p: [11.2, -1.4, -8.6], r: [0.1, -0.9, -0.55], s: 1.2 },
    { p: [0.8, -1.8, -31.8], r: [0, 0.8, 0.6], s: 1.6 },
    { p: [9.6, -1.8, -31.8], r: [0, -0.8, -0.6], s: 1.6 },
  ];
  return (
    <group ref={group}>
      {leaves.map((l, i) => (
        <mesh key={i} geometry={geo} material={mat} position={l.p} rotation={l.r} scale={l.s} userData={{ rz: l.r[2] }} />
      ))}
    </group>
  );
}

/** Tige d'orchidées blanches (Phalaenopsis) : sépales, pétales, labelle rosé. */
function OrchidSpray({ position, rotation = [0, 0, 0], scale = 1, flowers = 6 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number; flowers?: number }) {
  const { stem, curve, petal, lip, mats } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, 1.2, 0.05),
      new THREE.Vector3(0.35, 2.1, 0.1),
      new THREE.Vector3(0.95, 2.5, 0.12),
      new THREE.Vector3(1.6, 2.35, 0.08),
    ]);
    const petal = new THREE.SphereGeometry(0.5, 20, 12);
    petal.scale(0.22, 0.13, 0.03);
    const lip = new THREE.SphereGeometry(0.5, 16, 10);
    lip.scale(0.09, 0.11, 0.06);
    return {
      curve,
      stem: new THREE.TubeGeometry(curve, 48, 0.016, 6, false),
      petal,
      lip,
      mats: {
        stem: new THREE.MeshStandardMaterial({ color: '#4d5a2c', roughness: 0.6 }),
        petal: new THREE.MeshPhysicalMaterial({ color: '#fbf8f4', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#fff4ea'), sheenRoughness: 0.4, emissive: new THREE.Color('#2a2420') }),
        lip: new THREE.MeshPhysicalMaterial({ color: '#f1c7c9', roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ffe0e4') }),
        heart: new THREE.MeshStandardMaterial({ color: '#e8c25c', roughness: 0.4 }),
      },
    };
  }, []);
  useEffect(
    () => () => {
      stem.dispose();
      petal.dispose();
      lip.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    },
    [stem, petal, lip, mats],
  );
  const blooms = useMemo(
    () =>
      Array.from({ length: flowers }).map((_, i) => {
        const t = 0.45 + (i / flowers) * 0.55;
        const p = curve.getPoint(t);
        const s = 1 - i * 0.07;
        return { p, s, rz: Math.sin(i * 2.1) * 0.4 };
      }),
    [curve, flowers],
  );
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={stem} material={mats.stem} />
      {blooms.map((b, i) => (
        <group key={i} position={[b.p.x, b.p.y - 0.12, b.p.z + 0.08]} rotation={[0.15, 0, b.rz]} scale={b.s}>
          {/* 3 sépales */}
          {[Math.PI / 2, Math.PI / 2 + 2.2, Math.PI / 2 - 2.2].map((a, k) => (
            <mesh key={`s${k}`} geometry={petal} material={mats.petal} position={[Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0]} rotation={[0, 0, a]} scale={[0.85, 0.75, 1]} />
          ))}
          {/* 2 pétales larges */}
          {[0.25, Math.PI - 0.25].map((a, k) => (
            <mesh key={`p${k}`} geometry={petal} material={mats.petal} position={[Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.012]} rotation={[0, 0, a]} scale={[1, 1.55, 1]} />
          ))}
          <mesh geometry={lip} material={mats.lip} position={[0, -0.05, 0.03]} />
          <mesh material={mats.heart} position={[0, 0.02, 0.035]}>
            <sphereGeometry args={[0.02, 10, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Orchids() {
  return (
    <group>
      <OrchidSpray position={[-1.7, -2.4, -1.2]} rotation={[0, 0.2, 0.1]} scale={0.95} />
      <OrchidSpray position={[1.75, -2.6, -1.6]} rotation={[0, Math.PI - 0.3, -0.05]} scale={0.85} flowers={5} />
      <OrchidSpray position={[11.9, -2.4, -0.8]} rotation={[0, Math.PI, 0]} scale={0.9} />
      <OrchidSpray position={[2.2, -2.6, -29.6]} rotation={[0, 0.3, 0]} scale={1.1} flowers={7} />
      <OrchidSpray position={[8.4, -2.6, -29.4]} rotation={[0, Math.PI - 0.3, 0]} scale={1.05} />
    </group>
  );
}
