import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { mood } from './director';
import { M } from './materials';

const NIGHT_GROUND = new THREE.Color('#15181c');
const DAY_GROUND = new THREE.Color('#c4c9ce');
const NIGHT_GRASS = new THREE.Color('#1a221e');
const DAY_GRASS = new THREE.Color('#aab5ab');
const NIGHT_TREE = new THREE.Color('#26332b');
const DAY_TREE = new THREE.Color('#9aa69c');

const _bg = new THREE.Color();
/** 0 at night / interior moods, 1 in the bright sustainability mood (from background luminance). */
export const dayFactor = () => {
  _bg.set(mood.background);
  const l = 0.2126 * _bg.r + 0.7152 * _bg.g + 0.0722 * _bg.b;
  return THREE.MathUtils.clamp((l - 0.15) / 0.6, 0, 1);
};

/** Fog, background, lights and the ground plane — all driven by the mood. */
export function Atmosphere({ shadows }: { shadows: boolean }) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const fill = useRef<THREE.DirectionalLight>(null!);
  const groundMat = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.55, '#fff');
    g.addColorStop(1, '#000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.MeshStandardMaterial({
      color: NIGHT_GROUND.clone(),
      roughness: 1,
      transparent: true,
      alphaMap: new THREE.CanvasTexture(c),
      depthWrite: false,
    });
  }, []);

  const fog = useMemo(() => new THREE.FogExp2('#06080b', 0.002), []);
  const bg = useMemo(() => new THREE.Color('#06080b'), []);
  scene.fog = fog;
  scene.background = bg;

  useFrame(() => {
    bg.set(mood.background);
    fog.color.copy(bg);
    fog.density = mood.fogDensity;
    const day = dayFactor();
    hemi.current.intensity = mood.ambient;
    // Interior LEDs read neutral-white; exterior night reads cool.
    const inside = mood.interior * mood.roof * (1 - day);
    hemi.current.color.setRGB(0.75 + day * 0.25 + inside * 0.25, 0.82 + day * 0.18 + inside * 0.16, 1 - inside * 0.04);
    hemi.current.groundColor.setRGB(0.12 + day * 0.5, 0.13 + day * 0.5, 0.15 + day * 0.5);
    sun.current.intensity = mood.sun;
    sun.current.color.setRGB(0.78 + day * 0.22, 0.85 + day * 0.12, 1 - day * 0.04);
    fill.current.intensity = 0.25 + day * 0.4;
    gl.toneMappingExposure = 1 + day * 0.15;
    groundMat.color.copy(NIGHT_GROUND).lerp(DAY_GROUND, day);
    groundMat.opacity = 1 - mood.map * 0.92;
    M.grass.color.copy(NIGHT_GRASS).lerp(DAY_GRASS, day);
    M.tree.color.copy(NIGHT_TREE).lerp(DAY_TREE, day);
    M.officeGlow.emissiveIntensity = 0.45 * (1 - day * 0.8);
  });

  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfdcff', '#1c1f24', 0.35]} />
      <directionalLight
        ref={sun}
        position={[-120, 160, 90]}
        intensity={1.2}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-camera-left={-140}
        shadow-camera-right={140}
        shadow-camera-top={140}
        shadow-camera-bottom={-140}
        shadow-camera-near={10}
        shadow-camera-far={500}
      />
      <directionalLight ref={fill} position={[160, 60, -120]} intensity={0.25} color="#9fb6ff" />
      {/* Procedural studio environment for reflections — no network fetch. */}
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 8, -6]} scale={[14, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-8, 3, 4]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} color="#cfe1ff" />
        <Lightformer form="rect" intensity={0.9} position={[8, 3, 4]} rotation-y={-Math.PI / 2} scale={[10, 2, 1]} />
        <Lightformer form="circle" intensity={0.35} position={[0, -4, 0]} rotation-x={Math.PI / 2} scale={8} color="#8a9099" />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} material={groundMat} receiveShadow>
        <planeGeometry args={[2400, 2400]} />
      </mesh>
    </>
  );
}
