'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode, type DepthOfFieldEffect } from 'postprocessing';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { runtime } from '@/lib/runtime';
import type { Quality } from '@/lib/store';

/**
 * Post-production cinéma : bloom léger sur les reflets dorés, profondeur de
 * champ subtile (le flacon au centre net, les autres légèrement flous), SMAA
 * occlusion ambiante (N8AO) et tone mapping Khronos PBR Neutral. Allégée automatiquement selon la qualité.
 */
export function Effects({ quality }: { quality: Quality }) {
  const gl = useThree((s) => s.gl);
  const dof = useRef<DepthOfFieldEffect>(null);

  useEffect(() => {
    // Le tone mapping (Khronos Neutral) est appliqué en fin de chaîne.
    gl.toneMapping = quality === 'low' ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    return () => {
      gl.toneMapping = THREE.NeutralToneMapping;
    };
  }, [gl, quality]);

  useFrame(() => {
    const f = runtime.focusPoint;
    if (dof.current?.target) dof.current.target.set(f.x, f.y, f.z);
  });

  if (quality === 'low') return null;

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      {quality === 'ultra' && <N8AO halfRes quality="performance" aoRadius={0.7} distanceFalloff={1.2} intensity={2.2} color="#3a2a18" />}
      <Bloom intensity={0.4} luminanceThreshold={0.9} luminanceSmoothing={0.15} mipmapBlur radius={0.7} />
      {quality === 'ultra' && (
        // profondeur de champ très douce : le flacon mis au point reste parfaitement net
        <DepthOfField ref={dof} target={[0, 0.7, 0]} worldFocusRange={3.4} focalLength={0.05} bokehScale={1.3} />
      )}
      {/* Khronos PBR Neutral : couleurs « produit » fidèles (l'ambre reste ambre) */}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      <SMAA />
    </EffectComposer>
  );
}
