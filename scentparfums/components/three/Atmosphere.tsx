'use client';

import { Environment, Lightformer } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { runtime } from '@/lib/runtime';
import { useExperience } from '@/lib/store';
import { notRefracted } from './Glass';

const IVORY = new THREE.Color('#ece3d4');
const AMBER = new THREE.Color('#e2c9a2');
const KEY_WARM = new THREE.Color('#ffd9a0');
const KEY_AMBER = new THREE.Color('#ffb860');

/**
 * Lumière du Palais : studio chaud construit en Lightformers (aucun HDRI
 * externe à télécharger), key light dorée, rim light froide qui détache les
 * silhouettes, et un projecteur qui suit le flacon mis en avant.
 */
export function Atmosphere() {
  const scene = useThree((s) => s.scene);
  const key = useRef<THREE.DirectionalLight>(null!);
  const rim = useRef<THREE.DirectionalLight>(null!);
  const spot = useRef<THREE.SpotLight>(null!);
  const spotTarget = useMemo(() => new THREE.Object3D(), []);
  const bg = useMemo(() => IVORY.clone(), []);
  const fog = useMemo(() => new THREE.Fog(IVORY.clone(), 14, 42), []);

  useEffect(() => {
    scene.background = bg;
    scene.fog = fog;
    scene.add(spotTarget);
    return () => {
      scene.remove(spotTarget);
      scene.fog = null;
      scene.background = null;
    };
  }, [scene, bg, fog, spotTarget]);

  useFrame((_, dt) => {
    const a = runtime.amber;
    bg.copy(IVORY).lerp(AMBER, a);
    fog.color.copy(bg);
    key.current.color.copy(KEY_WARM).lerp(KEY_AMBER, a);
    key.current.intensity = THREE.MathUtils.lerp(2.4, 1.7, a);
    rim.current.intensity = THREE.MathUtils.lerp(1.8, 1.1, a);

    // le projecteur suit le flacon survolé, actif ou au centre
    const ui = useExperience.getState();
    const slug = ui.activeSlug ?? ui.hoveredSlug ?? ui.focusSlug;
    const b = runtime.bottles.get(slug);
    if (b) {
      b.group.getWorldPosition(spotTarget.position);
      spotTarget.position.y += 0.7;
      const k = 1 - Math.exp(-4 * dt);
      spot.current.position.lerp(
        new THREE.Vector3(spotTarget.position.x - 1.2, spotTarget.position.y + 4.2, spotTarget.position.z + 2.6),
        k,
      );
      const boost = ui.hoveredSlug || ui.activeSlug ? 1 : 0.55;
      spot.current.intensity = THREE.MathUtils.damp(spot.current.intensity, 38 * boost * (1 + a * 0.4), 3, dt);
    }
  });

  return (
    <>
      <ambientLight intensity={0.28} color="#fff1dc" />
      <hemisphereLight args={['#fff4e0', '#b59a72', 0.35]} />
      <directionalLight ref={key} position={[-5, 7, 6]} intensity={2.4} color="#ffd9a0" />
      <directionalLight ref={rim} position={[4, 3, -7]} intensity={1.8} color="#b8d2ff" />
      <spotLight
        ref={spot}
        target={spotTarget}
        position={[-1, 4, 3]}
        angle={0.42}
        penumbra={0.9}
        decay={1.6}
        distance={14}
        intensity={20}
        color="#ffe2b0"
      />
      <Environment resolution={256} frames={1} environmentIntensity={1}>
        <color attach="background" args={['#1b140c']} />
        <Lightformer form="rect" intensity={3} color="#fff1d6" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={4} color="#ffd8a0" position={[-5, 1.5, 2]} rotation-y={Math.PI / 2} scale={[1.2, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#ffe9c9" position={[-4.5, 1, -2]} rotation-y={Math.PI / 2} scale={[0.5, 6, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#d9e6ff" position={[5, 1.5, -1]} rotation-y={-Math.PI / 2} scale={[0.8, 6, 1]} />
        <Lightformer form="rect" intensity={2.2} color="#fff6e8" position={[-2.6, 1, 5]} scale={[0.7, 6, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#fff6e8" position={[2.6, 1, 5]} scale={[0.5, 6, 1]} />
        <Lightformer form="ring" intensity={2.5} color="#ffcf80" position={[2, 3, -6]} scale={2.5} />
        <Lightformer form="rect" intensity={0.8} color="#c9a24b" position={[0, -3, 0]} rotation-x={-Math.PI / 2} scale={[12, 12, 1]} />
      </Environment>
    </>
  );
}

/** Poussière dorée en suspension, qui accompagne la caméra. */
export function GoldDust({ count = 520, reducedMotion }: { count?: number; reducedMotion: boolean }) {
  const ref = useRef<THREE.Points>(null!);
  const dpr = useThree((s) => s.viewport.dpr);
  const { geo, mat } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uOffset: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uDpr; uniform vec3 uOffset;
        attribute float aSeed; varying float vAlpha;
        void main() {
          vec3 box = vec3(9.0, 5.0, 9.0);
          vec3 p = position + vec3(sin(uTime * 0.2 + aSeed * 40.0) * 0.25, uTime * (0.04 + aSeed * 0.05), cos(uTime * 0.17 + aSeed * 30.0) * 0.25);
          p = mod(p - uOffset + box * 0.5, box) - box * 0.5 + uOffset;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 20.0);
          vAlpha = tw * smoothstep(14.0, 2.0, -mv.z) * smoothstep(0.2, 1.2, -mv.z);
          gl_PointSize = (2.0 + aSeed * 5.0) * uDpr * (6.0 / -mv.z);
        }`,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(1.0, 0.82, 0.48) * 1.6, a * vAlpha * 0.7);
        }`,
    });
    return { geo, mat };
  }, [count]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame((state, dt) => {
    if (!reducedMotion) mat.uniforms.uTime.value += dt;
    mat.uniforms.uDpr.value = dpr;
    // le nuage est « infini » : il se replie autour du point visé par la caméra
    const f = runtime.focusPoint;
    mat.uniforms.uOffset.value.set(f.x, f.y, f.z);
  });
  return (
    <points
      ref={(p) => {
        ref.current = p as THREE.Points;
        notRefracted(p);
      }}
      geometry={geo}
      material={mat}
      frustumCulled={false}
    />
  );
}
