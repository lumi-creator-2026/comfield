'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { runtime } from '@/lib/runtime';
import type { Quality } from '@/lib/store';

/**
 * Post-production cinéma : bloom léger sur les reflets dorés, profondeur de
 * champ subtile (le flacon au centre net, les autres légèrement flous), SMAA
 * et tone mapping ACES. Allégée automatiquement selon la qualité.
 */
export function Effects({ quality }: { quality: Quality }) {
  const gl = useThree((s) => s.gl);
  const dof = useRef<DepthOfFieldEffect>(null);

  useEffect(() => {
    // Le tone mapping est appliqué en fin de chaîne par l'effet ACES.
    gl.toneMapping = quality === 'low' ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    return () => {
      gl.toneMapping = THREE.ACESFilmicToneMapping;
    };
  }, [gl, quality]);

  useFrame(() => {
    const f = runtime.focusPoint;
    if (dof.current?.target) dof.current.target.set(f.x, f.y, f.z);
  });

  if (quality === 'low') return null;

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom intensity={0.4} luminanceThreshold={0.9} luminanceSmoothing={0.15} mipmapBlur radius={0.7} />
      {quality === 'high' && (
        <DepthOfField ref={dof} target={[0, 0.7, 0]} worldFocusRange={2.2} focalLength={0.05} bokehScale={2.4} />
      )}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}
