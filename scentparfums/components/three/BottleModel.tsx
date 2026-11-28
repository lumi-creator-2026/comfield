'use client';

import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { NaxosBottle } from './bottles/NaxosBottle';
import { OmanBottle } from './bottles/OmanBottle';
import { SospiroBottle } from './bottles/SospiroBottle';
import { SquareBottle } from './bottles/SquareBottle';
import type { BottleModelProps } from './bottles/types';

const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
const BASIS_PATH = 'https://cdn.jsdelivr.net/gh/pmndrs/drei-assets@master/basis/';
let ktx2: KTX2Loader | null = null;

/**
 * Point d'entrée unique d'un flacon.
 * - Si `product.modele` est renseigné → charge le .glb (Draco, Meshopt, KTX2).
 * - Sinon → flacon procédural fidèle à sa forme.
 * Le reste de l'application (gestes, physique, lumière) ne change pas.
 */
export function BottleModel(props: BottleModelProps) {
  if (props.product.modele) return <GlbBottle {...props} url={props.product.modele} />;
  switch (props.product.typeFlacon) {
    case 'oman-150':
    case 'oman-100':
      return <OmanBottle {...props} />;
    case 'sospiro':
      return <SospiroBottle {...props} />;
    case 'naxos':
      return <NaxosBottle {...props} />;
    case 'matiere-premiere':
    case 'rosendo-mateu':
      return <SquareBottle {...props} />;
  }
}

/**
 * Convention .glb : base du flacon à y = 0, axe vertical Y, face avant vers +Z,
 * hauteur ≈ 1,2 à 1,7 unité. Gestes, inertie, lévitation et lumière
 * s'appliquent tels quels ; seule l'animation du liquide reste procédurale.
 */
function GlbBottle({ url, product }: BottleModelProps & { url: string }) {
  const gl = useThree((s) => s.gl);
  const gltf = useGLTF(url, DRACO_PATH, true, (loader) => {
    if (!ktx2) ktx2 = new KTX2Loader().setTranscoderPath(BASIS_PATH).detectSupport(gl);
    (loader as unknown as GLTFLoader).setKTX2Loader(ktx2);
  });
  const scene = useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std.envMapIntensity !== undefined) std.userData.baseEnv = std.envMapIntensity;
        });
      }
    });
    s.name = product.slug;
    return s;
  }, [gltf.scene, product.slug]);
  return <primitive object={scene} />;
}
