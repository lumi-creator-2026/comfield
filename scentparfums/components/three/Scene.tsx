'use client';

import { PerformanceMonitor, Preload } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { products } from '@/data/products';
import { materialTier, useExperience, type Quality } from '@/lib/store';
import { Atmosphere, GoldDust } from './Atmosphere';
import { Bottle } from './Bottle';
import { CameraRig } from './CameraRig';
import { Colonnade, GoldenPalms, LightShafts, Orchids, Pedestals } from './Decor';
import { Effects } from './Effects';
import { GlassBuffer } from './Glass';

const ORDER: Quality[] = ['low', 'medium', 'high', 'ultra'];

/**
 * Précompile tous les shaders (en parallèle quand le GPU le permet) pendant
 * le loader : aucune saccade quand une nouvelle section entre à l'écran.
 * Signale ensuite que la scène est prête.
 */
function ReadySignal() {
  const frames = useRef(0);
  const compiled = useRef(false);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let alive = true;
    // deux images d'attente : les textures et matériaux procéduraux sont alors en place
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        gl.compileAsync(scene, camera)
          .catch(() => gl.compile(scene, camera))
          .finally(() => {
            if (alive) compiled.current = true;
          });
      }),
    );
    return () => {
      alive = false;
      cancelAnimationFrame(id);
    };
  }, [gl, scene, camera]);
  useFrame(() => {
    if (!compiled.current) return;
    frames.current++;
    if (frames.current === 3) useExperience.getState().setSceneReady(true);
  });
  return null;
}

function World() {
  const quality = useExperience((s) => s.quality);
  const heroActive = useExperience((s) => s.heroActive);
  const mq = materialTier(quality);
  const reducedMotion = useExperience((s) => s.reducedMotion);
  const isMobile = useExperience((s) => s.isMobile);
  return (
    <>
      <CameraRig />
      <Atmosphere />
      <Pedestals quality={mq} />
      <Colonnade quality={mq} />
      <LightShafts />
      <GoldenPalms />
      <Orchids />
      <GoldDust reducedMotion={reducedMotion} count={isMobile ? 260 : 520} />
      <GlassBuffer enabled={mq === 'high'}>
        {products.map((p) => (
          <Bottle
            key={p.slug}
            product={p}
            quality={mq}
            reducedMotion={reducedMotion}
            caustics={p.slug === 'dafwa' && quality === 'ultra' && !isMobile}
            causticsLive={heroActive}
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
  // sur mobile, le panier couvre tout l'écran : inutile de rendre la scène derrière
  const cartCovers = useExperience((s) => s.cartOpen && s.isMobile);

  const dprCap = useExperience((s) => s.dprCap);
  const step = (dir: 1 | -1) => {
    const s = useExperience.getState();
    // pas de verdict pendant le chargement et la compilation des shaders
    if (!s.loaded || performance.now() - s.loadedAt < 4000) return;
    const i = ORDER.indexOf(s.quality);
    const max = ORDER.indexOf(s.maxQuality);
    const next = ORDER[Math.max(0, Math.min(max, i + dir))];
    if (next !== s.quality) s.setQuality(next);
  };

  return (
    <Canvas
      className="!fixed inset-0"
      style={{ touchAction: activeSlug ? 'none' : 'pan-y', position: 'fixed' }}
      dpr={[1, dprCap]}
      frameloop={paused || cartCovers ? 'never' : 'always'}
      // sans post-production (mobile), l'antialiasing matériel est quasi gratuit sur les GPU mobiles
      gl={{ antialias: isMobile, alpha: false, stencil: false, powerPreference: 'high-performance' }}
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
        onFallback={() => {
          // dernier recours : seulement si même le palier léger ne tient pas
          const s = useExperience.getState();
          s.setQuality('low');
          s.setDprCap(Math.min(s.dprCap, s.isMobile ? 1.5 : 1.35));
        }}
      />
      <Suspense fallback={null}>
        <World />
        <Preload all />
        <ReadySignal />
      </Suspense>
    </Canvas>
  );
}
