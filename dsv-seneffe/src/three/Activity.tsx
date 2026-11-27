import { forwardRef, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { BULK, CONVEYOR_ZONE as CZN, DOCKS, ANIMATED_DOCKS, FLOOR_Y, PEOPLE_FOCUS, RACKS, mainAisleX } from './layout';
import { M } from './materials';
import { sim } from './simState';
import { useExperience } from '../state/store';
import { InstancedBoxes, type BoxItem } from './Instanced';

const Y = FLOOR_Y;
const box = new THREE.BoxGeometry(1, 1, 1);

function B({ m, p, s }: { m: THREE.Material; p: [number, number, number]; s: [number, number, number] }) {
  return <mesh geometry={box} material={m} position={p} scale={s} castShadow />;
}

/* ------------------------------- people ------------------------------- */

const torsoGeo = new THREE.CapsuleGeometry(0.2, 0.42, 4, 10);
const headGeo = new THREE.SphereGeometry(0.115, 14, 10);
const legGeo = new THREE.CapsuleGeometry(0.075, 0.68, 3, 8);

export const Person = forwardRef<THREE.Group, ThreeElements['group']>(function Person(props, ref) {
  return (
    <group ref={ref} {...props}>
      <mesh geometry={legGeo} material={M.workwear} position={[-0.09, 0.45, 0]} />
      <mesh geometry={legGeo} material={M.workwear} position={[0.09, 0.45, 0]} />
      <mesh geometry={torsoGeo} material={M.hiVis} position={[0, 1.13, 0]} scale={[1, 1, 0.72]} castShadow />
      <mesh geometry={headGeo} material={M.skin} position={[0, 1.62, 0]} />
    </group>
  );
});

interface Walker {
  a: [number, number];
  b: [number, number];
  speed: number;
  phase: number;
}

function People({ count }: { count: number }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const walkers = useMemo<Walker[]>(() => {
    const [px, , pz] = PEOPLE_FOCUS;
    const list: Walker[] = [
      // preparation teams at the packing tables (tables at z = pz)
      { a: [px - 12, pz - 1.4], b: [px - 12, pz - 1.4], speed: 0, phase: 0 },
      { a: [px - 7, pz - 1.4], b: [px - 7, pz - 1.4], speed: 0, phase: 1 },
      { a: [px - 2, pz - 1.4], b: [px - 2, pz - 1.4], speed: 0, phase: 2 },
      { a: [px + 3, pz - 1.4], b: [px + 3, pz - 1.4], speed: 0, phase: 3 },
      { a: [px + 8, pz - 1.4], b: [px + 8, pz - 1.4], speed: 0, phase: 4 },
      { a: [px - 4.5, pz + 1.4], b: [px - 4.5, pz + 1.4], speed: 0, phase: 5 },
      { a: [px - 14, pz + 3.2], b: [px + 8, pz + 3.2], speed: 0.9, phase: 0.2 },
      { a: [px + 10, pz + 3.8], b: [px - 6, pz + 3.8], speed: 1.1, phase: 0.6 },
      { a: [px + 16, pz - 4], b: [px + 16, pz + 4], speed: 0.8, phase: 0.1 },
      // docks
      { a: [DOCKS[ANIMATED_DOCKS[0]] + 2.5, 41], b: [DOCKS[ANIMATED_DOCKS[0]] + 2.5, 35], speed: 0.7, phase: 0.3 },
      { a: [DOCKS[ANIMATED_DOCKS[1]] - 2.5, 41], b: [DOCKS[ANIMATED_DOCKS[1]] - 8, 36], speed: 0.8, phase: 0.8 },
      // bulk storage
      { a: [BULK.minX + 3, BULK.maxZ + 2], b: [BULK.maxX - 4, BULK.maxZ + 2], speed: 1, phase: 0.5 },
      // conveyor operators
      { a: [50, 21], b: [50, 21], speed: 0, phase: 6 },
      { a: [62, 27], b: [62, 27], speed: 0, phase: 7 },
    ];
    return list.slice(0, count);
  }, [count]);

  useFrame(({ clock }) => {
    const reduced = useExperience.getState().reducedMotion;
    const t = reduced ? 0 : clock.elapsedTime;
    sim.people.length = walkers.length;
    walkers.forEach((w, i) => {
      const g = refs.current[i];
      if (!g) return;
      let x = w.a[0];
      let z = w.a[1];
      if (w.speed > 0) {
        const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
        const period = (len / w.speed) * 2;
        const u = ((t / period + w.phase) % 1) * 2;
        const k = u < 1 ? u : 2 - u;
        x = THREE.MathUtils.lerp(w.a[0], w.b[0], k);
        z = THREE.MathUtils.lerp(w.a[1], w.b[1], k);
        g.rotation.y = Math.atan2(w.b[0] - w.a[0], w.b[1] - w.a[1]) + (u < 1 ? 0 : Math.PI);
        g.position.y = Y + Math.abs(Math.sin(t * 7 + i)) * 0.03;
      } else {
        g.rotation.y = (w.a[1] < PEOPLE_FOCUS[2] ? Math.PI : 0) + Math.sin(t * 0.5 + w.phase) * 0.35;
        g.position.y = Y;
      }
      g.position.x = x;
      g.position.z = z;
      sim.people[i] = { x, z };
    });
  });

  return (
    <group>
      {walkers.map((_, i) => (
        <Person key={i} ref={(el) => {
          refs.current[i] = el;
        }} />
      ))}
    </group>
  );
}

/* ------------------------------ forklifts ----------------------------- */

const Counterbalance = forwardRef<THREE.Group, { carry: React.RefObject<THREE.Group | null>; forks: React.RefObject<THREE.Group | null> }>(
  function Counterbalance({ carry, forks }, ref) {
    return (
      <group ref={ref}>
        <B m={M.forkliftYellow} p={[0, 0.7, -0.2]} s={[1.15, 0.8, 1.9]} />
        <B m={M.forkliftDark} p={[0, 0.85, -1.15]} s={[1.1, 0.9, 0.4]} />
        <B m={M.forkliftDark} p={[0, 0.3, 0]} s={[1.2, 0.3, 2.4]} />
        {/* overhead guard */}
        {[
          [-0.5, 0.35],
          [0.5, 0.35],
          [-0.5, -0.8],
          [0.5, -0.8],
        ].map(([x, z], i) => (
          <B key={i} m={M.forkliftDark} p={[x, 1.6, z]} s={[0.06, 1.3, 0.06]} />
        ))}
        <B m={M.forkliftDark} p={[0, 2.25, -0.22]} s={[1.08, 0.06, 1.25]} />
        <mesh position={[0, 2.33, -0.7]} material={M.beacon}>
          <sphereGeometry args={[0.07, 10, 8]} />
        </mesh>
        {/* mast */}
        <B m={M.forkliftDark} p={[-0.35, 1.3, 0.9]} s={[0.1, 2.4, 0.12]} />
        <B m={M.forkliftDark} p={[0.35, 1.3, 0.9]} s={[0.1, 2.4, 0.12]} />
        <group ref={forks}>
          <B m={M.forkliftDark} p={[0, 0.5, 1.0]} s={[0.95, 0.5, 0.06]} />
          <B m={M.forkliftDark} p={[-0.28, 0.28, 1.55]} s={[0.1, 0.05, 1.1]} />
          <B m={M.forkliftDark} p={[0.28, 0.28, 1.55]} s={[0.1, 0.05, 1.1]} />
          <group ref={carry}>
            <B m={M.pallet} p={[0, 0.38, 1.6]} s={[1.0, 0.14, 1.15]} />
            <B m={M.loadWrap} p={[0, 0.95, 1.6]} s={[0.98, 1.0, 1.1]} />
          </group>
        </group>
        {/* wheels */}
        {[
          [-0.55, 0.65],
          [0.55, 0.65],
          [-0.55, -0.85],
          [0.55, -0.85],
        ].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.28, z]} rotation-z={Math.PI / 2} material={M.tyre}>
            <cylinderGeometry args={[0.28, 0.28, 0.22, 14]} />
          </mesh>
        ))}
        <Person position={[0, 0.45, -0.35]} scale={0.95} />
      </group>
    );
  },
);

/** Reach truck with tall yellow mast (as on site photos). */
const ReachTruck = forwardRef<THREE.Group, { forks: React.RefObject<THREE.Group | null> }>(function ReachTruck({ forks }, ref) {
  return (
    <group ref={ref}>
      <B m={M.forkliftDark} p={[0, 0.35, -0.4]} s={[1.2, 0.5, 1.5]} />
      <B m={M.forkliftYellow} p={[0, 0.95, -0.75]} s={[1.15, 1.2, 0.9]} />
      <B m={M.forkliftDark} p={[0, 1.75, -0.75]} s={[1.0, 0.4, 0.8]} />
      <B m={M.forkliftYellow} p={[-0.48, 0.15, 0.6]} s={[0.15, 0.22, 1.6]} />
      <B m={M.forkliftYellow} p={[0.48, 0.15, 0.6]} s={[0.15, 0.22, 1.6]} />
      {/* tall mast */}
      <B m={M.forkliftYellow} p={[-0.38, 3.2, 0.1]} s={[0.16, 6.3, 0.22]} />
      <B m={M.forkliftYellow} p={[0.38, 3.2, 0.1]} s={[0.16, 6.3, 0.22]} />
      <B m={M.forkliftDark} p={[0, 6.3, 0.1]} s={[0.9, 0.12, 0.2]} />
      <group ref={forks}>
        <B m={M.forkliftDark} p={[0, 0.5, 0.35]} s={[0.9, 0.6, 0.06]} />
        <B m={M.forkliftDark} p={[-0.25, 0.25, 0.9]} s={[0.1, 0.05, 1.1]} />
        <B m={M.forkliftDark} p={[0.25, 0.25, 0.9]} s={[0.1, 0.05, 1.1]} />
        <B m={M.pallet} p={[0, 0.35, 0.95]} s={[1.0, 0.14, 1.15]} />
        <B m={M.bigBag} p={[0, 0.98, 0.95]} s={[1.0, 1.1, 1.05]} />
      </group>
      <mesh position={[0, 2.0, -1.1]} material={M.beacon}>
        <sphereGeometry args={[0.06, 10, 8]} />
      </mesh>
      <Person position={[0, 0.3, -0.9]} scale={0.95} />
    </group>
  );
});

function LoopForklift({ points, speed, offset }: { points: [number, number][]; speed: number; offset: number }) {
  const ref = useRef<THREE.Group>(null!);
  const carry = useRef<THREE.Group>(null);
  const forks = useRef<THREE.Group>(null);
  const path = useMemo(
    () => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, Y, z)), true, 'centripetal'),
    [points],
  );
  const len = useMemo(() => path.getLength(), [path]);
  const p = useMemo(() => new THREE.Vector3(), []);
  const tg = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const reduced = useExperience.getState().reducedMotion;
    const t = reduced ? offset * 10 : clock.elapsedTime;
    const u = ((t * speed) / len + offset) % 1;
    path.getPointAt(u, p);
    path.getTangentAt(u, tg);
    ref.current.position.copy(p);
    ref.current.rotation.y = Math.atan2(tg.x, tg.z);
    if (carry.current) carry.current.visible = u < 0.5;
    if (forks.current) forks.current.position.y = 0.1 + Math.max(0, Math.sin(u * Math.PI * 4)) * 0.15;
  });
  return <Counterbalance ref={ref} carry={carry} forks={forks} />;
}

function AisleReachTruck({ x }: { x: number }) {
  const ref = useRef<THREE.Group>(null!);
  const forks = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const reduced = useExperience.getState().reducedMotion;
    const t = reduced ? 4 : clock.elapsedTime;
    const cycle = 26;
    const k = (t % cycle) / cycle;
    // drive in (0-.3), lift (.3-.5), lower (.5-.7), drive out (.7-1)
    const zIn = 9;
    const zOut = -22;
    let z = zIn;
    let lift = 0;
    if (k < 0.3) z = THREE.MathUtils.lerp(zIn, zOut, THREE.MathUtils.smoothstep(k, 0, 0.3));
    else if (k < 0.7) {
      z = zOut;
      lift = Math.sin(((k - 0.3) / 0.4) * Math.PI);
    } else z = THREE.MathUtils.lerp(zOut, zIn, THREE.MathUtils.smoothstep(k, 0.7, 1));
    ref.current.position.set(x, Y, z);
    ref.current.rotation.y = k < 0.5 ? Math.PI : 0;
    if (forks.current) forks.current.position.y = lift * 4.6;
  });
  return <ReachTruck ref={ref} forks={forks} />;
}

/* ------------------------------ conveyors ----------------------------- */

const CONVEYOR_PATH: [number, number][] = [
  [CZN.minX + 3, 18],
  [CZN.maxX - 4, 18],
  [CZN.maxX - 4, 31],
  [CZN.minX + 3, 31],
];

function Conveyors({ count }: { count: number }) {
  const items = useRef<THREE.InstancedMesh>(null!);
  const { segments, total, frame } = useMemo(() => {
    const segs: { a: THREE.Vector2; b: THREE.Vector2; len: number; start: number }[] = [];
    let acc = 0;
    for (let i = 0; i < CONVEYOR_PATH.length - 1; i++) {
      const a = new THREE.Vector2(...CONVEYOR_PATH[i]);
      const b = new THREE.Vector2(...CONVEYOR_PATH[i + 1]);
      const len = a.distanceTo(b);
      segs.push({ a, b, len, start: acc });
      acc += len;
    }
    const frame: BoxItem[] = [];
    const legs: BoxItem[] = [];
    segs.forEach(({ a, b, len }) => {
      const cx = (a.x + b.x) / 2;
      const cz = (a.y + b.y) / 2;
      const alongX = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
      frame.push({ p: [cx, Y + 0.85, cz], s: alongX ? [len + 0.9, 0.12, 0.9] : [0.9, 0.12, len + 0.9] });
      frame.push({ p: [cx + (alongX ? 0 : 0.5), Y + 0.98, cz + (alongX ? 0.5 : 0)], s: alongX ? [len + 0.9, 0.1, 0.05] : [0.05, 0.1, len + 0.9] });
      frame.push({ p: [cx - (alongX ? 0 : 0.5), Y + 0.98, cz - (alongX ? 0.5 : 0)], s: alongX ? [len + 0.9, 0.1, 0.05] : [0.05, 0.1, len + 0.9] });
      for (let d = 0; d <= len; d += 2.5) {
        const t = d / len;
        legs.push({ p: [a.x + (b.x - a.x) * t, Y + 0.4, a.y + (b.y - a.y) * t], s: [0.7, 0.8, 0.08] });
      }
    });
    return { segments: segs, total: acc, frame: [...frame, ...legs] };
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const sizes = useMemo(() => Array.from({ length: count }, (_, i) => 0.45 + ((i * 37) % 10) / 30), [count]);

  useFrame(({ clock }) => {
    const reduced = useExperience.getState().reducedMotion;
    const t = reduced ? 0 : clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let d = (t * 1.1 + (i / count) * total) % total;
      const s = segments.find((sg) => d >= sg.start && d < sg.start + sg.len) ?? segments[0];
      d -= s.start;
      const k = d / s.len;
      const sz = sizes[i];
      o.position.set(s.a.x + (s.b.x - s.a.x) * k, Y + 0.91 + sz * 0.35, s.a.y + (s.b.y - s.a.y) * k);
      o.scale.set(sz, sz * 0.7, sz * 0.8);
      o.rotation.y = Math.abs(s.b.x - s.a.x) > 0.1 ? 0 : Math.PI / 2;
      o.updateMatrix();
      items.current.setMatrixAt(i, o.matrix);
    }
    items.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <InstancedBoxes items={frame} material={M.truckDark} />
      <instancedMesh ref={items} args={[box, M.load, count]} castShadow frustumCulled={false} />
      {/* scanning arch */}
      <group position={[(CZN.minX + CZN.maxX) / 2, Y, 18]}>
        <B m={M.mullion} p={[0, 1.3, -0.7]} s={[0.12, 2.6, 0.12]} />
        <B m={M.mullion} p={[0, 1.3, 0.7]} s={[0.12, 2.6, 0.12]} />
        <B m={M.mullion} p={[0, 2.6, 0]} s={[0.3, 0.2, 1.55]} />
        <mesh position={[0, 2.48, 0]} scale={[0.2, 0.04, 1.3]} geometry={box}>
          <meshStandardMaterial color="#000" emissive="#5ad1e6" emissiveIntensity={2.5} />
        </mesh>
      </group>
    </group>
  );
}

/** Everything that moves inside: forklifts, reach trucks, conveyors, people. */
export function Activity({ detail }: { detail: number }) {
  const aisles = useMemo(() => {
    const ax = mainAisleX();
    const pitch = RACKS.rowDepth * 2 + RACKS.flue + RACKS.aisle;
    return detail > 0.5 ? [ax - pitch, ax + pitch * 3, ax - pitch * 5] : [ax - pitch];
  }, [detail]);
  return (
    <group>
      <LoopForklift points={[[-66, 19], [10, 19], [24, 26], [10, 31.8], [-40, 31.8], [-66, 28]]} speed={3.2} offset={0} />
      <LoopForklift points={[[38.5, -36], [38.5, 8], [46, 10], [60, 8], [74, 9], [74, 6], [46, 6], [41, -36]]} speed={2.6} offset={0.4} />
      {detail > 0.5 && <LoopForklift points={[[-70, 13.4], [28, 13.4], [29, 14.5], [-70, 14.6]]} speed={2.8} offset={0.7} />}
      {aisles.map((x) => (
        <AisleReachTruck key={x} x={x} />
      ))}
      <Conveyors count={detail > 0.5 ? 44 : 22} />
      <People count={detail > 0.5 ? 14 : 9} />
    </group>
  );
}
