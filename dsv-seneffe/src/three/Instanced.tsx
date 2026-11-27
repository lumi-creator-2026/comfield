import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

export interface BoxItem {
  p: [number, number, number];
  s: [number, number, number];
  ry?: number;
  rx?: number;
  rz?: number;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);

const _o = new THREE.Object3D();

/** One draw call for many static boxes (or cylinders). */
export function InstancedBoxes({
  items,
  material,
  castShadow = false,
  receiveShadow = false,
  shape = 'box',
  geometry,
}: {
  items: BoxItem[];
  material: THREE.Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  shape?: 'box' | 'cylinder';
  geometry?: THREE.BufferGeometry;
}) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geo = useMemo(() => geometry ?? (shape === 'box' ? unitBox : unitCyl), [geometry, shape]);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      _o.position.set(...it.p);
      _o.scale.set(...it.s);
      _o.rotation.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0);
      _o.updateMatrix();
      m.setMatrixAt(i, _o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh
      key={items.length}
      ref={ref}
      args={[geo, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

/** Box geometry whose UVs repeat every `tile` metres on its main faces. */
export function tiledBox(w: number, h: number, d: number, tile = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}
