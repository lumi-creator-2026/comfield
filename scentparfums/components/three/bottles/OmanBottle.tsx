'use client';

import { useEffect } from 'react';
import * as THREE from 'three';
import { createGlass, createGold, createLacquer, createLiquid } from '../materials';
import { omanEngraving, omanPrint, omanWindow } from '../textures';
import { GlassMesh, onSurface } from '../Glass';
import { chamferedRectPts, lathe, liquidBox, loft, type Profile } from './geometry';
import type { BottleModelProps } from './types';
import { useDisposable } from './useDisposable';

/** Bouchon noir laqué évasé (plus large en haut), à pans. */
const CAP_150: Profile = [
  [0, 0],
  [0.1, 0],
  [0.112, 0.02],
  [0.118, 0.045],
  [0.205, 0.28],
  [0.232, 0.3],
  [0.24, 0.318],
  [0.228, 0.335],
  [0, 0.34],
];
const CAP_100: Profile = [
  [0, 0],
  [0.15, 0],
  [0.158, 0.02],
  [0.226, 0.235],
  [0.25, 0.25],
  [0.256, 0.266],
  [0.24, 0.28],
  [0, 0.284],
];

/**
 * Oman Luxury, d'après les flacons réels :
 *  - 150 ml (Dafwa, Nashwa, Ragba, Sukna, Ulfa) : haute colonne de verre aux
 *    arêtes adoucies, épaules taillées en pointe de diamant, nom imprimé or,
 *    « OMAN LUXURY » à la base, grand bouchon noir laqué évasé.
 *  - 100 ml (Wanderlust, Paramour, Caden, Belfiore) : flacon trapu à épaules
 *    marquées, fenêtre en creux, nom imprimé noir, collerette dorée.
 */
export function OmanBottle({ product, quality, onLiquid }: BottleModelProps) {
  const tall = product.typeFlacon === 'oman-150';
  const W = tall ? 0.56 : 0.66;
  const D = tall ? 0.4 : 0.46;
  const C = tall ? 0.035 : 0.07;
  const bodyTop = tall ? 1.2 : 0.7;
  const shoulderTop = tall ? 1.31 : 0.84;
  const liqBase = tall ? 0.1 : 0.15;
  const liqTop = tall ? 1.17 : 0.68;

  const r = useDisposable(() => {
    const sec = chamferedRectPts(W, D, C);
    const neckS: [number, number] = tall ? [0.36, 0.46] : [0.36, 0.48];
    const rings: [number, number, number][] = tall
      ? [
          [0, 0.985, 0.98],
          [0.015, 1, 1],
          [bodyTop, 1, 1],
          [shoulderTop, neckS[0], neckS[1]],
        ]
      : [
          [0, 0.95, 0.94],
          [0.03, 1, 1],
          [bodyTop, 1, 1],
          [bodyTop + 0.05, 0.92, 0.92],
          [shoulderTop, neckS[0], neckS[1]],
        ];
    const inset = tall ? 0.05 : 0.09;
    const liquid = createLiquid(product.couleurJus, liqTop, [W / 2 - inset, D / 2 - inset], false, quality, D - 2 * inset);
    const glass = createGlass(product, quality);
    glass.flatShading = true;
    return {
      body: loft(sec, rings),
      liquidGeo: liquidBox(W - 2 * inset, D - 2 * inset, liqBase, liqTop),
      cap: lathe(tall ? CAP_150 : CAP_100, 12, Math.PI / 12),
      glass,
      gold: createGold({ roughness: 0.18 }),
      lacquer: (() => {
        const m = createLacquer('#090807', 0.1);
        m.flatShading = true;
        return m;
      })(),
      liquidMat: liquid.material,
      uniforms: liquid.uniforms as unknown as Record<string, unknown>,
      nameMat: new THREE.MeshStandardMaterial({
        map: omanPrint(product.nom, tall ? 'gold' : 'black'),
        transparent: true,
        alphaTest: 0.25,
        metalness: tall ? 0.7 : 0,
        roughness: 0.35,
      }),
      engraveMat: new THREE.MeshStandardMaterial({
        map: omanEngraving(tall && ['sukna', 'ulfa', 'dafwa'].includes(product.slug) ? 'gold' : 'frost'),
        transparent: true,
        depthWrite: false,
        roughness: 0.8,
      }),
      windowMat: new THREE.MeshBasicMaterial({ map: omanWindow(), transparent: true, depthWrite: false, opacity: 0.45 }),
    };
  }, [product.slug, quality]);

  useEffect(() => {
    onLiquid?.(r.uniforms as never);
  }, [r, onLiquid]);

  const front = D / 2 + 0.002;
  const neckY = shoulderTop;

  return (
    <group>
      <GlassMesh geometry={r.body} fallback={r.glass} refract={quality === 'high'} flatShading />
      <mesh geometry={r.liquidGeo} material={r.liquidMat} />

      {/* impressions sur le verre */}
      <group ref={onSurface}>
      <mesh position={[0, tall ? 0.86 : 0.37, front]} material={r.nameMat}>
        <planeGeometry args={[tall ? 0.44 : 0.52, tall ? 0.11 : 0.13]} />
      </mesh>
      <mesh position={[0, tall ? 0.07 : 0.085, front]} material={r.engraveMat}>
        <planeGeometry args={[tall ? 0.46 : 0.52, tall ? 0.072 : 0.08]} />
      </mesh>
      {!tall && (
        <mesh position={[0, 0.5, front + 0.001]} material={r.windowMat}>
          <planeGeometry args={[0.46, 0.2]} />
        </mesh>
      )}

      </group>

      {/* col */}
      <GlassMesh position={[0, neckY + 0.025, 0]} fallback={r.glass} refract={quality === 'high'}>
        <cylinderGeometry args={[0.085, 0.095, 0.05, 24]} />
      </GlassMesh>
      {!tall && (
        // collerette dorée en losange, caractéristique des 100 ml
        <mesh ref={onSurface} position={[0, neckY + 0.012, 0]} rotation={[0, Math.PI / 4, 0]} material={r.gold}>
          <cylinderGeometry args={[0.24, 0.24, 0.016, 4]} />
        </mesh>
      )}

      <group ref={onSurface} position={[0, neckY + (tall ? 0.03 : 0.024), 0]}>
        <mesh geometry={r.cap} material={r.lacquer} />
      </group>
    </group>
  );
}
