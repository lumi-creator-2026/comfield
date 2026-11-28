'use client';

import { Caustics } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Product } from '@/data/products';
import { clamp01, coffretSlot, easeInOut, homePosition } from '@/lib/layout';
import { runtime, type BottlePhysics } from '@/lib/runtime';
import { useExperience, type Quality } from '@/lib/store';
import { BottleModel } from './BottleModel';
import { bottleDims } from './bottles/geometry';
import type { LiquidUniforms } from './materials';
import { lightPool, softShadow } from './textures';

const TAU = Math.PI * 2;
const MAX_TILT = THREE.MathUtils.degToRad(25);
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = THREE.MathUtils.damp;

interface Props {
  product: Product;
  quality: Quality;
  reducedMotion: boolean;
  caustics?: boolean;
  /** Les caustiques ne sont recalculées que tant que le flacon est à l'écran (hero). */
  causticsLive?: boolean;
}

/**
 * Flacon interactif : rotation libre au doigt / à la souris (360° Y, ±25° X),
 * inertie physique puis retour par ressort amorti, élévation et lumière au
 * survol, liquide qui oscille selon la vitesse, lévitation au repos.
 */
export function Bottle({ product, quality, reducedMotion, caustics = false, causticsLive = true }: Props) {
  const root = useRef<THREE.Group>(null!);
  const floatG = useRef<THREE.Group>(null!);
  const tiltG = useRef<THREE.Group>(null!);
  const spinG = useRef<THREE.Group>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const pool = useRef<THREE.Mesh>(null);
  const liquid = useRef<LiquidUniforms | null>(null);
  const materials = useRef<THREE.Material[] | null>(null);
  const extra = useRef({ spin: 0, lift: 0, tilt: 0, focus: 0, phase: Math.random() * TAU, time: 0 });
  const dims = bottleDims(product.typeFlacon);
  const slot = coffretSlot(product.slug);

  const physics = useMemo<BottlePhysics>(
    () => ({ rotY: 0, rotX: 0, velY: 0, velX: 0, grabbed: false, hover: 0, slosh: 0, sloshVel: 0, lastInteraction: 0 }),
    [],
  );

  useEffect(() => {
    runtime.bottles.set(product.slug, { slug: product.slug, group: root.current, physics });
    return () => {
      runtime.bottles.delete(product.slug);
    };
  }, [product.slug, physics]);

  const onLiquid = useCallback((u: LiquidUniforms) => {
    liquid.current = u;
    materials.current = null; // matériaux recréés (changement de qualité)
  }, []);

  const shadowMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, opacity: 0.8 }),
    [],
  );
  useEffect(() => () => shadowMat.dispose(), [shadowMat]);

  // La lumière qui traverse le jus dépose une flaque colorée sur le marbre (flacons de verre seulement).
  const glassBottle = product.typeFlacon !== 'sospiro';
  const poolMat = useMemo(() => {
    const c = new THREE.Color(product.couleurJus);
    const hsl = { h: 0, s: 0, l: 0 };
    c.getHSL(hsl);
    c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1), Math.max(0.45, Math.min(0.62, hsl.l + 0.25)));
    return new THREE.MeshBasicMaterial({
      map: lightPool(),
      color: c,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, [product.couleurJus]);
  useEffect(() => () => poolMat.dispose(), [poolMat]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const now = performance.now();
    const ui = useExperience.getState();
    const isActive = ui.activeSlug === product.slug;
    const isHovered = ui.hoveredSlug === product.slug;
    const isFocus = ui.focusSlug === product.slug;
    const x = extra.current;
    x.time += dt;

    /* ── position dans le monde : colonne, carrousel ou coffret ── */
    let yaw = homePosition(product.slug, runtime.ringAngle, tmp);
    const span = 1 - 14 * 0.03;
    const g = easeInOut(clamp01((runtime.gather - slot.order * 0.03) / span));
    if (g > 0) {
      tmp2.copy(slot.pos);
      tmp.lerp(tmp2, g);
      tmp.y += Math.sin(g * Math.PI) * 5.2; // arc au-dessus de la caméra : une pluie de flacons
      yaw = wrapAngle(yaw) * (1 - g);
    }
    root.current.position.copy(tmp);
    root.current.rotation.y = yaw;
    root.current.scale.setScalar(1 - 0.12 * g);

    /* ── physique de rotation ── */
    const p = physics;
    const sinceTouch = now - p.lastInteraction;
    if (!p.grabbed) {
      const holdBeforeSpring = isActive ? 2600 : 500;
      if (Math.abs(p.velY) > 0.9 || sinceTouch < holdBeforeSpring) {
        // élan : le flacon continue, freiné par un frottement visqueux
        p.rotY += p.velY * dt;
        p.velY *= Math.exp(-1.4 * dt);
      } else {
        // ressort amorti vers la face avant la plus proche
        const target = Math.round(p.rotY / TAU) * TAU;
        const acc = -10 * (p.rotY - target) - 5.2 * p.velY;
        p.velY += acc * dt;
        p.rotY += p.velY * dt;
      }
      const accX = -16 * p.rotX - 6.5 * p.velX;
      p.velX += accX * dt;
      p.rotX = THREE.MathUtils.clamp(p.rotX + p.velX * dt, -MAX_TILT, MAX_TILT);
    }

    /* ── rotation lente du hero et micro-rotation au repos ── */
    const idle = !p.grabbed && sinceTouch > 1500 && !isActive;
    const heroSpin = product.slug === 'dafwa' && runtime.heroAmount > 0.5 && idle && !reducedMotion;
    if (heroSpin) x.spin += dt * 0.32;
    else x.spin = damp(x.spin, Math.round(x.spin / TAU) * TAU, 2, dt);
    const wobble = idle && !reducedMotion ? Math.sin(x.time * 0.35 + x.phase) * 0.16 : 0;
    spinG.current.rotation.y = p.rotY + x.spin + wobble;
    tiltG.current.rotation.x = p.rotX;

    /* ── lévitation, élévation au survol ── */
    p.hover = damp(p.hover, isHovered || p.grabbed ? 1 : 0, 6, dt);
    x.focus = damp(x.focus, isFocus || isActive ? 1 : 0, 3, dt);
    const liftTarget = isActive ? 0.08 : p.hover * 0.15 + x.focus * 0.03;
    x.lift = damp(x.lift, liftTarget, 4, dt);
    const bob = reducedMotion ? 0 : Math.sin(x.time * 1.1 + x.phase) * 0.03;
    floatG.current.position.y = x.lift + bob;
    floatG.current.rotation.z = reducedMotion ? 0 : Math.sin(x.time * 0.7 + x.phase) * 0.015;
    shadowMat.opacity = THREE.MathUtils.clamp(0.85 - (x.lift + bob) * 2.6, 0.25, 0.85);
    shadow.current.scale.setScalar(1 + (x.lift + bob) * 0.8);
    if (pool.current) {
      // la flaque reste du côté opposé à la lumière principale (repère monde)
      const yawW = root.current.rotation.y;
      const ox = 0.32;
      const oz = -0.46;
      pool.current.position.set(ox * Math.cos(-yawW) + oz * Math.sin(-yawW), 0.006, -ox * Math.sin(-yawW) + oz * Math.cos(-yawW));
      pool.current.rotation.z = -yawW;
      poolMat.opacity = (0.5 + p.slosh * 0.25 + p.hover * 0.15) * THREE.MathUtils.clamp(1 - (x.lift + bob) * 2, 0.4, 1);
    }

    /* ── lumière : le flacon mis en avant capte davantage l'environnement ── */
    if (!materials.current) {
      const list: THREE.Material[] = [];
      spinG.current.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach((mm) => {
          if (mm.userData.baseEnv !== undefined && !list.includes(mm)) list.push(mm);
        });
      });
      materials.current = list;
    }
    const boost = 0.82 + x.focus * 0.28 + p.hover * 0.45;
    for (const m of materials.current) {
      (m as THREE.MeshStandardMaterial).envMapIntensity = m.userData.baseEnv * boost;
    }

    /* ── liquide : vague pilotée par la vitesse de rotation ── */
    const u = liquid.current;
    if (u) {
      const sloshTarget = Math.min(1, Math.abs(p.velY) * 0.22 + Math.abs(p.velX) * 0.4 + (p.grabbed ? 0.25 : 0) + p.hover * 0.18);
      // oscillateur amorti : le liquide « déborde » puis se calme
      p.sloshVel += ((sloshTarget - p.slosh) * 40 - p.sloshVel * 5) * dt;
      p.slosh = Math.max(0, p.slosh + p.sloshVel * dt);
      u.uSlosh.value = p.slosh;
      u.uTime.value += dt * (1 + p.slosh * 1.6);
      x.tilt = damp(x.tilt, Math.tan(p.rotX), 5, dt);
      const psi = spinG.current.rotation.y;
      u.uTilt.value.set(-Math.sin(psi) * x.tilt * 0.9, Math.cos(psi) * x.tilt * 0.9);
    }
  });

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    useExperience.getState().setHovered(product.slug);
    useExperience.getState().setCursorLabel('Tourner ↻');
  };
  const onOut = () => {
    const s = useExperience.getState();
    if (s.hoveredSlug === product.slug) s.setHovered(null);
    s.setCursorLabel(null);
  };
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    runtime.grabbedSlug = product.slug;
    physics.grabbed = true;
    physics.lastInteraction = performance.now();
    try {
      navigator.vibrate?.(8);
    } catch {
      /* non supporté */
    }
  };
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (runtime.dragDistance > 8) return;
    const s = useExperience.getState();
    if (s.activeSlug !== product.slug) s.openProduct(product.slug);
  };

  const model = <BottleModel product={product} quality={quality} onLiquid={onLiquid} />;

  return (
    <group ref={root} name={`bottle-${product.slug}`}>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} position={[0, 0.004, 0]} material={shadowMat} renderOrder={1}>
        <planeGeometry args={[dims.w * 1.7, dims.d * 2.6]} />
      </mesh>
      {glassBottle && (
        <mesh ref={pool} rotation-x={-Math.PI / 2} material={poolMat} renderOrder={2}>
          <planeGeometry args={[dims.w * 1.5, dims.w * 1.9]} />
        </mesh>
      )}
      <group ref={floatG}>
        <group ref={tiltG} position={[0, dims.h * 0.42, 0]}>
          <group ref={spinG} position={[0, -dims.h * 0.42, 0]}>
            {caustics ? (
              <Caustics
                frames={causticsLive ? Infinity : 0}
                causticsOnly={false}
                backside={false}
                color={product.couleurJus}
                lightSource={[2.5, 5, 3]}
                worldRadius={0.35}
                ior={1.15}
                intensity={0.025}
                resolution={512}
              >
                {model}
              </Caustics>
            ) : (
              model
            )}
          </group>
        </group>
        <mesh
          position={[0, dims.h / 2, 0]}
          onPointerOver={onOver}
          onPointerOut={onOut}
          onPointerDown={onDown}
          onClick={onClick}
        >
          <boxGeometry args={[dims.w * 1.1, dims.h * 1.04, dims.d * 1.4]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
