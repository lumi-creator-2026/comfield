import { forwardRef, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { ANIMATED_DOCKS, BUILDING as B, DOCKS, STATIC_DOCKED } from './layout';
import { M } from './materials';
import { sim } from './simState';
import { useExperience } from '../state/store';

/**
 * Tractor-trailer built from primitives.
 * Local frame: origin at the trailer's rear, on the ground; forward = +Z.
 */
const TRAILER_LEN = 13.6;
const TRUCK_LEN = 18.6;
const MID = TRUCK_LEN / 2;
const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.55, 18).rotateZ(Math.PI / 2);
const hubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.57, 12).rotateZ(Math.PI / 2);

function Wheel({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0.52, z]} userData={{ wheel: true }}>
      <mesh geometry={wheelGeo} material={M.tyre} castShadow />
      <mesh geometry={hubGeo} material={M.chrome} />
    </group>
  );
}

function Trailer() {
  return (
    <group>
      <mesh material={M.truckWhite} position={[0, 2.625, TRAILER_LEN / 2]} scale={[2.55, 2.75, TRAILER_LEN]} castShadow receiveShadow>
        <boxGeometry />
      </mesh>
      {/* stripe */}
      <mesh material={M.dsvBlue} position={[0, 1.55, TRAILER_LEN / 2 + 0.2]} scale={[2.58, 0.28, TRAILER_LEN - 0.6]}>
        <boxGeometry />
      </mesh>
      {/* rear frame + doors seam */}
      <mesh material={M.truckDark} position={[0, 2.625, -0.03]} scale={[2.6, 2.8, 0.08]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.truckWhite} position={[0, 2.6, -0.06]} scale={[2.4, 2.6, 0.04]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.taillight} position={[-1.05, 1.1, -0.08]} scale={[0.3, 0.12, 0.05]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.taillight} position={[1.05, 1.1, -0.08]} scale={[0.3, 0.12, 0.05]}>
        <boxGeometry />
      </mesh>
      {/* chassis + skirts */}
      <mesh material={M.truckDark} position={[0, 1.05, TRAILER_LEN / 2]} scale={[1.2, 0.35, TRAILER_LEN - 0.4]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.truckDark} position={[0, 0.95, 7.5]} scale={[2.5, 0.55, 5.6]}>
        <boxGeometry />
      </mesh>
      {[1.4, 2.75, 4.1].map((z) => (
        <group key={z}>
          <Wheel x={-0.95} z={z} />
          <Wheel x={0.95} z={z} />
        </group>
      ))}
      {/* landing legs */}
      <mesh material={M.truckDark} position={[-0.9, 0.6, 11]} scale={[0.12, 1.1, 0.12]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.truckDark} position={[0.9, 0.6, 11]} scale={[0.12, 1.1, 0.12]}>
        <boxGeometry />
      </mesh>
    </group>
  );
}

function Tractor() {
  return (
    <group position={[0, 0, 0]}>
      <mesh material={M.truckDark} position={[0, 0.95, 15]} scale={[1.1, 0.4, 7]} castShadow>
        <boxGeometry />
      </mesh>
      <RoundedBox args={[2.5, 2.95, 2.3]} radius={0.18} smoothness={3} position={[0, 2.75, 17.3]} material={M.truckCab} castShadow />
      {/* aero roof */}
      <RoundedBox args={[2.45, 0.7, 1.9]} radius={0.15} smoothness={2} position={[0, 4.5, 17.1]} material={M.truckCab} castShadow />
      {/* windscreen + grille */}
      <mesh material={M.glass} position={[0, 3.45, 18.46]} scale={[2.25, 1.05, 0.04]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.truckDark} position={[0, 1.95, 18.46]} scale={[1.7, 1.1, 0.04]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.truckDark} position={[0, 0.95, 18.5]} scale={[2.5, 0.45, 0.25]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.headlight} position={[-0.95, 1.3, 18.52]} scale={[0.4, 0.14, 0.05]}>
        <boxGeometry />
      </mesh>
      <mesh material={M.headlight} position={[0.95, 1.3, 18.52]} scale={[0.4, 0.14, 0.05]}>
        <boxGeometry />
      </mesh>
      {/* fuel tank */}
      <mesh material={M.chrome} position={[-1.05, 0.95, 15.3]} scale={[0.5, 0.55, 1.4]}>
        <boxGeometry />
      </mesh>
      {[13.3, 14.6, 17.5].map((z) => (
        <group key={z}>
          <Wheel x={-1.0} z={z} />
          <Wheel x={1.0} z={z} />
        </group>
      ))}
    </group>
  );
}

export const TruckModel = forwardRef<THREE.Group, ThreeElements['group']>(function TruckModel(props, ref) {
  return (
    <group ref={ref} {...props}>
      <Trailer />
      <Tractor />
    </group>
  );
});

export function TrailerOnly(props: ThreeElements['group']) {
  return (
    <group {...props}>
      <Trailer />
    </group>
  );
}

/* ----------------------------- animation ----------------------------- */

const DOCKED_MID_Z = B.maxZ + 0.75 + MID;
const LANE_Z = 105.5;

function curve(points: [number, number][]) {
  return new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
}

interface Phase {
  kind: 'forward' | 'reverse' | 'docked' | 'hidden';
  dur: number;
  path?: THREE.CatmullRomCurve3;
  door?: 'open' | 'close' | 'hold';
}

function buildPlan(doorX: number): Phase[] {
  const F = curve([
    [600, LANE_Z],
    [150, LANE_Z],
    [108, 101],
    [98, 92],
    [70, 86],
    [doorX + 18, 85],
    [doorX - 20, 85],
  ]);
  const R = curve([
    [doorX - 20, 85],
    [doorX - 8, 83],
    [doorX - 1.5, 74],
    [doorX, 64],
    [doorX, DOCKED_MID_Z],
  ]);
  const E = curve([
    [doorX, DOCKED_MID_Z],
    [doorX, 72],
    [doorX - 12, 90],
    [doorX - 40, 93],
    [-84, 94],
    [-95, 101],
    [-120, LANE_Z],
    [-600, LANE_Z],
  ]);
  return [
    { kind: 'forward', dur: 24, path: F },
    { kind: 'docked', dur: 1.2, path: F },
    { kind: 'reverse', dur: 9, path: R },
    { kind: 'docked', dur: 2.2, path: R, door: 'open' },
    { kind: 'docked', dur: 12, path: R, door: 'hold' },
    { kind: 'docked', dur: 2.2, path: R, door: 'close' },
    { kind: 'forward', dur: 22, path: E },
    { kind: 'hidden', dur: 6 },
  ];
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();

function AnimatedTruck({ dockIndex, offset }: { dockIndex: number; offset: number }) {
  const ref = useRef<THREE.Group>(null!);
  const plan = useMemo(() => buildPlan(DOCKS[dockIndex]), [dockIndex]);
  const total = useMemo(() => plan.reduce((a, p) => a + p.dur, 0), [plan]);
  const wheels = useRef<THREE.Object3D[]>([]);
  const lastPos = useRef(new THREE.Vector3());
  const clock = useRef(offset);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!wheels.current.length) g.traverse((o) => o.userData.wheel && wheels.current.push(o));
    const reduced = useExperience.getState().reducedMotion;
    clock.current += reduced ? 0 : Math.min(dt, 0.1);
    let t = reduced ? plan.slice(0, 4).reduce((a, p) => a + p.dur, 0) + 1 : clock.current % total;

    let phase = plan[0];
    for (const p of plan) {
      if (t < p.dur) {
        phase = p;
        break;
      }
      t -= p.dur;
    }
    const k = t / phase.dur;
    g.visible = phase.kind !== 'hidden';
    if (!g.visible || !phase.path) return;

    let u: number;
    let reverse = false;
    if (phase.kind === 'forward') {
      // cruise in, decelerate at the end (or accelerate out)
      u = phase.path === plan[0].path ? 1 - Math.pow(1 - k, 2.2) : Math.pow(k, 1.6);
    } else if (phase.kind === 'reverse') {
      u = smooth(k);
      reverse = true;
    } else {
      u = 1;
      reverse = phase.path !== plan[0].path;
    }
    phase.path.getPointAt(u, _p);
    phase.path.getTangentAt(Math.min(Math.max(u, 0.001), 0.999), _t);
    if (reverse) _t.negate();
    const heading = Math.atan2(_t.x, _t.z);
    g.rotation.y = heading;
    g.position.set(_p.x - Math.sin(heading) * MID, 0, _p.z - Math.cos(heading) * MID);

    const moved = g.position.distanceTo(lastPos.current);
    lastPos.current.copy(g.position);
    if (moved < 3) wheels.current.forEach((w) => (w.rotation.x += (reverse ? -moved : moved) / 0.52));

    if (phase.door === 'open') sim.doors[dockIndex] = smooth(k);
    else if (phase.door === 'hold') sim.doors[dockIndex] = 1;
    else if (phase.door === 'close') sim.doors[dockIndex] = 1 - smooth(k);
    else if (phase.kind !== 'docked') sim.doors[dockIndex] = 0;
  });

  return <TruckModel ref={ref} />;
}

/** Docked fleet + two trucks performing the full arrive / dock / depart loop. */
export function Trucks({ animated = true }: { animated?: boolean }) {
  return (
    <group>
      {STATIC_DOCKED.map((i) => (
        <TruckModel key={i} position={[DOCKS[i], 0, B.maxZ + 0.75]} />
      ))}
      {animated && (
        <>
          <AnimatedTruck dockIndex={ANIMATED_DOCKS[0]} offset={14} />
          <AnimatedTruck dockIndex={ANIMATED_DOCKS[1]} offset={52} />
        </>
      )}
    </group>
  );
}
