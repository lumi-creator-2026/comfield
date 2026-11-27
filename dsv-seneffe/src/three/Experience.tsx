import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { AdaptiveDpr, PerformanceMonitor } from '@react-three/drei';
import { EffectComposer, Bloom, N8AO, Vignette, SMAA } from '@react-three/postprocessing';
import * as THREE from 'three';
import { CameraRig } from './CameraRig';
import { Atmosphere } from './Atmosphere';
import { Building } from './Building';
import { Site } from './Site';
import { Trucks } from './Trucks';
import { Warehouse3D } from './Warehouse3D';
import { Activity } from './Activity';
import { CommandOverlays, LogisticsFlow3D, PeopleConvergence } from './Overlays';
import { EuropeMap } from './EuropeMap';
import { LightShafts, Particles } from './Ambience';
import { mood } from './director';
import { M } from './materials';
import { effectiveQuality, useExperience, type Quality } from '../state/store';

const SITE_FADE = [M.grass, M.yardConcrete, M.asphalt];
SITE_FADE.forEach((m) => (m.transparent = true));

/** Exterior site fades out as the camera climbs to continental scale. */
function SiteLayer({ detail }: { detail: number }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(() => {
    const o = 1 - THREE.MathUtils.smoothstep(mood.map, 0.15, 0.6);
    SITE_FADE.forEach((m) => {
      m.opacity = o;
      m.depthWrite = o > 0.98;
    });
    g.current.visible = o > 0.02;
  });
  return (
    <group ref={g}>
      <Site detail={detail} />
    </group>
  );
}

const SETTINGS: Record<Quality, { dpr: [number, number]; detail: number; shadows: boolean; post: boolean; ao: boolean; particles: number }> = {
  high: { dpr: [1, 1.75], detail: 1, shadows: true, post: true, ao: true, particles: 1400 },
  medium: { dpr: [1, 1.4], detail: 0.8, shadows: true, post: true, ao: false, particles: 700 },
  low: { dpr: [0.8, 1.15], detail: 0.4, shadows: false, post: false, ao: false, particles: 200 },
};

function Effects({ ao }: { ao: boolean }) {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <>{ao && <N8AO halfRes aoRadius={2.2} intensity={2.2} distanceFalloff={0.6} quality="performance" />}</>
      <Bloom mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.55} radius={0.6} />
      <SMAA />
      <Vignette eskil={false} offset={0.28} darkness={0.55} />
    </EffectComposer>
  );
}

export function Experience() {
  const quality = useExperience((s) => effectiveQuality(s));
  const reducedMotion = useExperience((s) => s.reducedMotion);
  const setQuality = useExperience((s) => s.setQuality);
  const q = SETTINGS[quality];
  // The shadow map type is fixed at context creation; later tier changes
  // only switch the light's castShadow (no GL context rebuild, no flash).
  const [initialShadows] = useState(q.shadows);
  const glOptions = useMemo(
    () => ({ antialias: !q.post, powerPreference: 'high-performance' as const, stencil: false, alpha: false }),
    [q.post],
  );

  return (
    <Canvas
      className="webgl"
      dpr={q.dpr}
      shadows={initialShadows ? 'soft' : false}
      gl={glOptions}
      camera={{ fov: 36, near: 0.1, far: 4000, position: [-900, 420, 1150] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
      aria-hidden="true"
    >
      <PerformanceMonitor
        flipflops={2}
        onDecline={() => {
          const cur = useExperience.getState().quality;
          if (cur === 'high') setQuality('medium');
          else if (cur === 'medium') setQuality('low');
        }}
      />
      <AdaptiveDpr pixelated={false} />
      <CameraRig />
      <Atmosphere shadows={q.shadows} />
      <Suspense fallback={null}>
        <Building />
        <SiteLayer detail={q.detail} />
        <Trucks />
        <Warehouse3D detail={q.detail} />
        <Activity detail={q.detail} />
        <LogisticsFlow3D />
        <CommandOverlays />
        <PeopleConvergence />
        <EuropeMap />
        {q.detail > 0.5 && <LightShafts />}
        {!reducedMotion && <Particles count={q.particles} />}
      </Suspense>
      {q.post && <Effects ao={q.ao} />}
    </Canvas>
  );
}
