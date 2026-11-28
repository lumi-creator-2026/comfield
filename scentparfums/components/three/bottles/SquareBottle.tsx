'use client';

import { useEffect } from 'react';
import * as THREE from 'three';
import { createGlass, createGold, createLacquer, createLiquid } from '../materials';
import { radicalRoseLabel, rosendoLabel } from '../textures';
import { chamferedRect, liquidBox, prism } from './geometry';
import type { BottleModelProps } from './types';
import { useDisposable } from './useDisposable';

/**
 * Flacons rectangulaires à verre épais :
 *  - Matière Première Radical Rose : minimaliste, bouchon noir mat, étiquette blanche
 *  - Rosendo Mateu Nº 5 : verre ambré, bouchon doré, étiquette crème « Nº 5 »
 */
export function SquareBottle({ product, quality, onLiquid }: BottleModelProps) {
  const rosendo = product.typeFlacon === 'rosendo-mateu';
  const W = rosendo ? 0.82 : 0.9;
  const D = rosendo ? 0.44 : 0.5;
  const C = rosendo ? 0.06 : 0.035;
  const H = 0.98;
  const B = 0.022;
  const top = H + 2 * B;
  const liqTop = rosendo ? 0.88 : 0.84;

  const r = useDisposable(() => {
    const liquid = createLiquid(product.couleurJus, liqTop, [(W - 0.2) / 2, (D - 0.18) / 2]);
    return {
      body: prism(chamferedRect(W, D, C), H, B),
      liquidGeo: liquidBox(W - 0.2, D - 0.18, 0.13, liqTop),
      glass: createGlass(product, quality),
      gold: createGold(),
      capMat: rosendo ? createGold({ roughness: 0.18 }) : createLacquer('#0d0c0b', 0.42),
      liquidMat: liquid.material,
      uniforms: liquid.uniforms as unknown as Record<string, unknown>,
      labelMat: new THREE.MeshPhysicalMaterial({
        map: rosendo ? rosendoLabel() : radicalRoseLabel(),
        roughness: rosendo ? 0.45 : 0.6,
        clearcoat: rosendo ? 0.6 : 0.2,
      }),
    };
  }, [product.slug, quality]);

  useEffect(() => {
    onLiquid?.(r.uniforms as never);
  }, [r, onLiquid]);

  const labelW = rosendo ? 0.5 : 0.56;
  const labelH = rosendo ? 0.55 : 0.48;

  return (
    <group>
      <mesh geometry={r.body} material={r.glass} />
      <mesh geometry={r.liquidGeo} material={r.liquidMat} />
      <mesh position={[0, 0.52, D / 2 + B + 0.003]} material={r.labelMat}>
        <planeGeometry args={[labelW, labelH]} />
      </mesh>
      <mesh position={[0, top + 0.018, 0]} material={r.gold}>
        <cylinderGeometry args={[0.12, 0.13, 0.036, 40]} />
      </mesh>
      {rosendo ? (
        <group position={[0, top + 0.036, 0]}>
          <mesh position={[0, 0.15, 0]} material={r.capMat}>
            <cylinderGeometry args={[0.165, 0.165, 0.3, 48]} />
          </mesh>
          {[0.03, 0.27].map((y) => (
            <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={r.gold}>
              <torusGeometry args={[0.166, 0.008, 8, 48]} />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh position={[0, top + 0.036 + 0.15, 0]} material={r.capMat}>
          <cylinderGeometry args={[0.2, 0.2, 0.3, 48]} />
        </mesh>
      )}
    </group>
  );
}
