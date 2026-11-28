'use client';

import * as THREE from 'three';
import { createGold, createVelvet } from '../materials';
import { sospiroCollar, sospiroMedallion } from '../textures';
import { lathe, profileRadius, twoPointCrown, type Profile } from './geometry';
import type { BottleModelProps } from './types';
import { useDisposable } from './useDisposable';

/** Silhouette réelle : base étroite, flancs qui s'évasent, larges épaules arrondies. */
const BODY: Profile = [
  [0, 0],
  [0.27, 0],
  [0.296, 0.012],
  [0.31, 0.05],
  [0.33, 0.3],
  [0.37, 0.62],
  [0.395, 0.8],
  [0.405, 0.87],
  [0.395, 0.93],
  [0.355, 0.99],
  [0.27, 1.04],
  [0.17, 1.065],
  [0.125, 1.07],
  [0, 1.07],
];
const DEPTH = 0.64;

/** Encre du nom sur le médaillon, accordée au velours. */
const INK: Record<string, string> = {
  'sospiro-erba-pura-magica': '#11698f',
  'sospiro-accento-viola': '#3a1a8c',
  'sospiro-dolce-melodia': '#3b2a12',
};

/**
 * Sospiro — flacon gainé de velours, médaillon ovale doré (monogramme et nom
 * en arc), bague « SOSPIRO » et bouchon doré à deux pointes.
 */
export function SospiroBottle({ product }: BottleModelProps) {
  const medalY = 0.6;
  const r = useDisposable(() => {
    const med = sospiroMedallion(product.nom, INK[product.slug] ?? '#3b2a12');
    return {
      body: lathe(BODY, 80),
      crown: twoPointCrown(0.135, 0.17, 0.2, 0.17),
      velvet: createVelvet(product.couleurVerre),
      gold: createGold({ roughness: 0.16, color: '#E2C068' }),
      crownGold: (() => {
        const m = createGold({ roughness: 0.14, color: '#E6C774' });
        m.side = THREE.DoubleSide;
        return m;
      })(),
      collar: new THREE.MeshStandardMaterial({ map: sospiroCollar(), metalness: 1, roughness: 0.22, envMapIntensity: 1.3 }),
      medal: new THREE.MeshStandardMaterial({
        map: med.map,
        bumpMap: med.bump,
        bumpScale: 2.5,
        metalness: 1,
        roughness: 0.18,
        envMapIntensity: 1.5,
      }),
    };
  }, [product.slug]);
  r.collar.userData.baseEnv = 1.3;
  r.medal.userData.baseEnv = 1.5;

  const medalZ = profileRadius(BODY, medalY);

  return (
    <group>
      <group scale={[1, 1, DEPTH]}>
        <mesh geometry={r.body} material={r.velvet} />
        {/* médaillon ovale (cercle étiré), légèrement bombé par son liseré */}
        <group position={[0, medalY, medalZ + 0.022]} rotation-x={0.15} scale={[1.42, 1, 1]}>
          <mesh material={r.medal}>
            <circleGeometry args={[0.15, 72]} />
          </mesh>
          <mesh material={r.gold} position={[0, 0, -0.006]}>
            <torusGeometry args={[0.15, 0.012, 10, 72]} />
          </mesh>
        </group>
      </group>
      {/* bague gravée */}
      <mesh position={[0, 1.115, 0]} material={r.collar}>
        <cylinderGeometry args={[0.135, 0.14, 0.09, 64, 1, true]} />
      </mesh>
      {/* bouchon à deux pointes */}
      <group position={[0, 1.16, 0]}>
        <mesh geometry={r.crown} material={r.crownGold} />
        <mesh position={[0, 0.08, 0]} material={r.gold}>
          <cylinderGeometry args={[0.11, 0.13, 0.16, 40]} />
        </mesh>
      </group>
    </group>
  );
}
