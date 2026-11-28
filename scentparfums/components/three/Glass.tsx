'use client';

import { MeshTransmissionMaterial, useFBO } from '@react-three/drei';
import { useFrame, useThree, type ThreeElements } from '@react-three/fiber';
import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { GLASS_MTM } from './materials';

/**
 * Verre réfractant partagé (qualité haute).
 *
 * Une seule passe supplémentaire par image : la scène est rendue sans les
 * coques de verre dans une texture commune, que tous les flacons réfractent
 * (MeshTransmissionMaterial). Le verre « voit » ainsi le liquide qu'il
 * contient, avec épaisseur, aberration chromatique et flou anisotrope —
 * ce que la transmission native de three.js ne permet pas.
 */

interface GlassCtx {
  texture: THREE.Texture;
  register: (m: THREE.Object3D) => void;
  unregister: (m: THREE.Object3D) => void;
}
const Ctx = createContext<GlassCtx | null>(null);

/**
 * Calque des éléments posés SUR le verre (impressions, bouchons, bagues) :
 * visibles à l'écran mais exclus de la texture réfractée, sinon le verre en
 * montrerait un double décalé.
 */
export const SURFACE_LAYER = 2;

/** Place un objet et ses descendants sur le calque « surface ». */
export function onSurface(o: THREE.Object3D | null) {
  o?.traverse((c) => c.layers.set(SURFACE_LAYER));
}

export function GlassBuffer({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  // réfraction nette : pleine définition jusqu'à 1,5× (au-delà, l'œil ne distingue plus dans un verre)
  const density = Math.min(dpr, 1.5);
  // désactivé (mobile) : texture minuscule, aucune passe supplémentaire
  const fbo = useFBO(enabled ? Math.max(2, Math.round(size.width * density)) : 1, enabled ? Math.max(2, Math.round(size.height * density)) : 1, {
    type: THREE.HalfFloatType,
    samples: 0,
  });
  const meshes = useRef(new Set<THREE.Object3D>());
  const register = useCallback((m: THREE.Object3D) => void meshes.current.add(m), []);
  const unregister = useCallback((m: THREE.Object3D) => void meshes.current.delete(m), []);

  // priorité 0, après la caméra et les flacons : la texture est à jour avant le rendu final
  useFrame(({ gl, scene, camera }) => {
    camera.layers.enable(SURFACE_LAYER);
    if (meshes.current.size === 0) return;
    meshes.current.forEach((m) => (m.visible = false));
    camera.layers.disable(SURFACE_LAYER);
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(fbo);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    camera.layers.enable(SURFACE_LAYER);
    meshes.current.forEach((m) => (m.visible = true));
  });

  const value = useMemo(() => ({ texture: fbo.texture, register, unregister }), [fbo, register, unregister]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

type MeshProps = Omit<ThreeElements['mesh'], 'material'> & {
  /** Matériau de repli (qualité moyenne/basse, ou hors d'un GlassBuffer). */
  fallback: THREE.Material;
  refract: boolean;
  flatShading?: boolean;
  frosted?: boolean;
  tint?: string;
};

/** Objets décoratifs non réfractés (poussière, rais de lumière) : allège la passe de verre. */
export function notRefracted(o: THREE.Object3D | null) {
  o?.traverse((c) => c.layers.set(SURFACE_LAYER));
}

export function GlassMesh({ fallback, refract, flatShading, frosted, tint, ...props }: MeshProps) {
  const ctx = useContext(Ctx);
  const ref = useCallback(
    (m: THREE.Mesh | null) => {
      if (!ctx) return;
      if (m) ctx.register(m);
      return () => {
        if (m) ctx.unregister(m);
      };
    },
    [ctx],
  );
  if (!ctx || !refract) return <mesh {...props} material={fallback} />;
  return (
    <mesh {...props} ref={ref}>
      <MeshTransmissionMaterial
        {...GLASS_MTM}
        buffer={ctx.texture}
        resolution={1}
        backsideResolution={1}
        flatShading={flatShading}
        roughness={frosted ? 0.2 : GLASS_MTM.roughness}
        anisotropicBlur={frosted ? 0.18 : GLASS_MTM.anisotropicBlur}
        samples={frosted ? 10 : GLASS_MTM.samples}
        sheen={frosted ? 0.45 : 0}
        sheenColor="#ffffff"
        sheenRoughness={0.45}
        attenuationColor={tint ?? GLASS_MTM.attenuationColor}
        attenuationDistance={frosted ? 1.4 : GLASS_MTM.attenuationDistance}
        color={frosted ? '#fbf8f0' : GLASS_MTM.color}
      />
    </mesh>
  );
}
