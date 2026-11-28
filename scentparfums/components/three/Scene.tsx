'use client';

import { AdaptiveDpr, PerformanceMonitor, Preload } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { products } from '@/data/products';
import { useExperience, type Quality } from '@/lib/store';
import { Atmosphere, GoldDust } from './Atmosphere';
import { Bottle } from './Bottle';
import { CameraRig } from './CameraRig';
import { Colonnade, GoldenPalms, LightShafts, Orchids, Pedestals } from './Decor';
import { Effects } from './Effects';
import { GlassBuffer } from './Glass';

const ORDER: Quality[] = ['low', 'medium', 'high'];

/** Signale au loader que la scène est compilée et a rendu ses premières images. */
function ReadySignal() {
  const frames = useRef(0);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    try {
      gl.compile(scene, camera);
    } catch {
      /* compilation à la volée */
    }
  }, [gl, scene, camera]);
  useFrame(() => {
    frames.current++;
    if (frames.current === 3) useExperience.getState().setSceneReady(true);
  });
  return null;
}

function World() {
  const quality = useExperience((s) => s.quality);
  const reducedMotion = useExperience((s) => s.reducedMotion);
  const isMobile = useExperience((s) => s.isMobile);
  return (
    <>
      <CameraRig />
      <Atmosphere />
      <Pedestals quality={quality} />
      {quality !== 'low' && <Colonnade quality={quality} />}
      <LightShafts />
      <GoldenPalms />
      <Orchids />
      <GoldDust reducedMotion={reducedMotion} count={isMobile ? 260 : 520} />
      <GlassBuffer scale={0.75}>
        {products.map((p) => (
          <Bottle
            key={p.slug}
            product={p}
            quality={quality}
            reducedMotion={reducedMotion}
            caustics={p.slug === 'dafwa' && quality === 'high' && !isMobile}
          />
        ))}
      </GlassBuffer>
      <Effects quality={quality} />
    </>
  );
}

/**
 * Canvas unique et persistant : toute la galerie vit dans un seul monde,
 * la caméra s'y déplace au fil du scroll.
 */
export default function Scene() {
  const isMobile = useExperience((s) => s.isMobile);
  const paused = useExperience((s) => s.paused);
  const activeSlug = useExperience((s) => s.activeSlug);

  const step = (dir: 1 | -1) => {
    const s = useExperience.getState();
    const i = ORDER.indexOf(s.quality);
    const max = ORDER.indexOf(s.maxQuality);
    const next = ORDER[Math.max(0, Math.min(max, i + dir))];
    if (next !== s.quality) s.setQuality(next);
  };

  return (
    <Canvas
      className="!fixed inset-0"
      style={{ touchAction: activeSlug ? 'none' : 'pan-y', position: 'fixed' }}
      dpr={[1, isMobile ? 1.5 : 2]}
      frameloop={paused ? 'never' : 'always'}
      gl={{ antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' }}
      camera={{ fov: 32, near: 0.1, far: 120, position: [0, 1, 5] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      aria-hidden
    >
      <PerformanceMonitor
        bounds={(fps) => (fps > 90 ? [50, 90] : [45, 58])}
        flipflops={4}
        onDecline={() => step(-1)}
        onIncline={() => step(1)}
        onFallback={() => useExperience.getState().setQuality('low')}
      />
      <AdaptiveDpr pixelated={false} />
      <Suspense fallback={null}>
        <World />
        <Preload all />
        <ReadySignal />
      </Suspense>
    </Canvas>
  );
}
