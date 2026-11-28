'use client';

import { useEffect } from 'react';
import * as THREE from 'three';
import { createGold, createLiquid } from '../materials';
import { naxosMark, naxosPlaque } from '../textures';
import { GlassMesh, onSurface } from '../Glass';
import { flutedCirclePts, lathe, loft, profileRadius, type Profile } from './geometry';
import type { BottleModelProps } from './types';
import { useDisposable } from './useDisposable';

/** Profil (rayon, hauteur) : base resserrée, panse ample, épaules rondes. */
const PROFILE: Profile = [
  [0.25, 0],
  [0.275, 0.02],
  [0.29, 0.1],
  [0.34, 0.4],
  [0.385, 0.68],
  [0.395, 0.78],
  [0.375, 0.88],
  [0.31, 0.97],
  [0.2, 1.03],
  [0.12, 1.06],
];
const CAP: Profile = [
  [0, 0],
  [0.13, 0],
  [0.135, 0.02],
  [0.135, 0.17],
  [0.15, 0.19],
  [0.15, 0.23],
  [0.1, 0.33],
  [0.03, 0.48],
  [0, 0.5],
];
const DEPTH = 0.86;

/**
 * Xerjoff Naxos — verre cannelé et dépoli (blanc à la base, blond vers le
 * haut), plaque dorée frappée d'un « X », écusson 1861, col « XERJOFF » et
 * bouchon doré à pointe.
 */
export function NaxosBottle({ product, quality, onLiquid }: BottleModelProps) {
  const liqTop = 0.9;
  const r = useDisposable(() => {
    const flutes = flutedCirclePts(1, 14, 0.06, 112);
    const outer = loft(flutes, PROFILE.map(([rad, y]) => [y, rad, rad] as [number, number, number]), { smooth: true });
    const inner: Profile = PROFILE.filter(([, y]) => y > 0.2 && y < liqTop).map(([rad, y]) => [rad - 0.05, y]);
    const liquidRings: [number, number, number][] = [[0.22, 0.27, 0.27], ...inner.map(([rad, y]) => [y, rad, rad] as [number, number, number]), [liqTop, profileRadius(PROFILE, liqTop) - 0.05, profileRadius(PROFILE, liqTop) - 0.05]];
    const liquid = createLiquid(product.couleurJus, liqTop, [profileRadius(PROFILE, liqTop) - 0.05, 0], true, quality, 0.6);
    const plaque = naxosPlaque();
    const frosted =
      quality === 'low'
        ? new THREE.MeshPhysicalMaterial({ color: '#fbf8ef', roughness: 0.45, transparent: true, opacity: 0.55, clearcoat: 0.6, depthWrite: false })
        : new THREE.MeshPhysicalMaterial({
            // verre dépoli laiteux (le liquide transmissif reste visible au travers)
            color: '#fbf8f1',
            roughness: 0.5,
            transparent: true,
            opacity: 0.42,
            clearcoat: 1,
            clearcoatRoughness: 0.25,
            sheen: 0.4,
            sheenColor: new THREE.Color('#ffffff'),
            depthWrite: false,
          });
    frosted.userData.baseEnv = 1;
    return {
      body: outer,
      liquidGeo: loft(flutedCirclePts(1, 14, 0.05, 112), liquidRings, { smooth: true }),
      cap: lathe(CAP, 6, Math.PI / 6),
      frosted,
      goldFacet: createGold({ flat: true, roughness: 0.16, color: '#E3C16B' }),
      gold: createGold({ roughness: 0.18, color: '#E3C16B' }),
      liquidMat: liquid.material,
      uniforms: liquid.uniforms as unknown as Record<string, unknown>,
      plaqueMat: new THREE.MeshStandardMaterial({ map: plaque.map, bumpMap: plaque.bump, bumpScale: 2, metalness: 1, roughness: 0.2 }),
      markMat: new THREE.MeshStandardMaterial({ map: naxosMark(), transparent: true, alphaTest: 0.15, roughness: 0.5 }),
    };
  }, [product.slug, quality]);
  r.plaqueMat.userData.baseEnv = 1;

  useEffect(() => {
    onLiquid?.(r.uniforms as never);
  }, [r, onLiquid]);

  const front = (y: number) => profileRadius(PROFILE, y) * 0.945 + 0.006;

  return (
    <group>
      <group scale={[1, 1, DEPTH]}>
        <GlassMesh geometry={r.body} fallback={r.frosted} refract={quality === 'high'} frosted tint="#f4ead0" />
        <mesh geometry={r.liquidGeo} material={r.liquidMat} />
        <mesh ref={onSurface} position={[0, 0.56, front(0.56)]} rotation-x={-0.12} material={r.plaqueMat}>
          <planeGeometry args={[0.2, 0.27]} />
        </mesh>
        <mesh ref={onSurface} position={[0, 0.24, front(0.24)]} rotation-x={-0.1} material={r.markMat}>
          <planeGeometry args={[0.22, 0.11]} />
        </mesh>
      </group>
      {/* col XERJOFF */}
      <mesh position={[0, 1.09, 0]} material={r.gold}>
        <cylinderGeometry args={[0.115, 0.125, 0.07, 40]} />
      </mesh>
      <mesh position={[0, 1.13, 0]} rotation-x={Math.PI / 2} material={r.gold}>
        <torusGeometry args={[0.122, 0.012, 10, 40]} />
      </mesh>
      <group ref={onSurface} position={[0, 1.13, 0]}>
        <mesh geometry={r.cap} material={r.goldFacet} />
      </group>
    </group>
  );
}
