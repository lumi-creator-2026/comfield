'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { productsBySlug } from '@/data/products';
import {
  COFFRET_CENTER,
  RING_CENTER,
  RING_RADIUS,
  RING_STEP,
  ROW_A_Z,
  ROW_B_Z,
  clamp01,
  dwell,
  easeInOut,
  fitDistance,
  lerpPose,
  makePose,
  ring,
  rowA,
  rowAX,
  rowB,
  rowBX,
  stopIndex,
} from '@/lib/layout';
import { runtime } from '@/lib/runtime';
import { useExperience } from '@/lib/store';
import { bottleDims } from './bottles/geometry';

const v = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();


/**
 * Chorégraphie caméra : chaque section du scroll pose une « pose » cible ;
 * les poses se fondent les unes dans les autres (avec un arc au-dessus des
 * colonnes), puis la caméra glisse vers la cible avec un amorti lent.
 * À l'ouverture d'une fiche, la caméra plonge vers le flacon choisi.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const poses = useMemo(
    () => ({
      hero: makePose(),
      wide: makePose(),
      a: makePose(),
      b: makePose(),
      m: makePose(),
      c: makePose(),
      acc: makePose(),
      product: makePose(),
      current: makePose(),
    }),
    [],
  );
  const state = useRef({ product: 0, init: false, lastFocus: '' });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    runtime.camera = camera;
    runtime.project ??= (slug) => {
      const b = runtime.bottles.get(slug);
      if (!b) return null;
      b.group.getWorldPosition(v);
      v.y += bottleDims(productsBySlug[slug].typeFlacon).h * 0.5;
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
      return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
    };
    const ui = useExperience.getState();
    const aspect = size.width / Math.max(1, size.height);
    const mobile = aspect < 0.8;
    const fov = mobile ? 40 : 32;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const s = runtime.scroll;
    const bottleD = fitDistance(0.72, 1.08, fov, aspect) * (mobile ? 1.2 : 1);

    /* ── poses de chaque section ── */
    const heroD = mobile ? bottleD / 1.2 : bottleD * 1.12;
    // sur mobile, le flacon descend dans la moitié basse (titre en haut, carte en bas)
    const lift = mobile ? 0.42 : 0;
    poses.hero.pos.set(0, 0.95 + lift * 1.6, ROW_A_Z + heroD * (mobile ? 1.12 : 1));
    poses.hero.target.set(0, 0.74 + lift * 1.6, ROW_A_Z);

    const wideK = aspect < 1.2 ? Math.pow(1.6 / aspect, 0.7) : 1;
    poses.wide.target.set(5.2, -0.2, -6);
    poses.wide.pos.set(5.2, 4.4 + s.curtain.inner * 1.2, -6 + (17 - s.curtain.inner * 1.5) * wideK);

    const fA = dwell(stopIndex(s['oman-150'].inner, rowA.length));
    poses.a.pos.set(rowAX(0) + fA * (rowAX(1) - rowAX(0)), 0.92 - lift, ROW_A_Z + bottleD);
    poses.a.target.set(poses.a.pos.x, 0.74 - lift, ROW_A_Z);

    const fB = dwell(stopIndex(s['oman-100'].inner, rowB.length));
    poses.b.pos.set(rowBX(0) + fB * (rowBX(1) - rowBX(0)), 0.78 - lift, ROW_B_Z + bottleD * 0.92);
    poses.b.target.set(poses.b.pos.x, 0.58 - lift, ROW_B_Z);

    // carrousel : le scroll fait tourner la vitrine, le swipe y ajoute un décalage
    const fM = dwell(stopIndex(s.maisons.inner, ring.length));
    if (!runtime.carouselDragging) {
      runtime.carouselOffset += runtime.carouselVel * dt;
      runtime.carouselVel *= Math.exp(-3 * dt);
      if (Math.abs(runtime.carouselVel) < 0.3) {
        // aimantation douce sur l'emplacement le plus proche
        const snap = Math.round(runtime.carouselOffset / RING_STEP) * RING_STEP;
        runtime.carouselOffset = THREE.MathUtils.damp(runtime.carouselOffset, snap, 4, dt);
      }
    }
    runtime.ringAngle = -fM * RING_STEP + runtime.carouselOffset;
    const frontZ = RING_CENTER.z + RING_RADIUS;
    const mD = mobile ? bottleD : bottleD * 1.25;
    poses.m.pos.set(RING_CENTER.x, 1.05 - lift, frontZ + mD);
    poses.m.target.set(RING_CENTER.x, 0.7 - lift, frontZ);

    const cD = fitDistance(3.7, 2.5, fov, aspect);
    poses.c.pos.set(COFFRET_CENTER.x, 2.1 + 0.8 * (1 - s.coffret.inner), COFFRET_CENTER.z + cD + 1.2 * (1 - s.coffret.inner));
    poses.c.target.set(COFFRET_CENTER.x, 1.55, COFFRET_CENTER.z - 0.6);

    /* ── fondu séquentiel des poses ── */
    const acc = poses.acc;
    acc.pos.copy(poses.hero.pos);
    acc.target.copy(poses.hero.target);
    lerpPose(acc, poses.wide, easeInOut(s.curtain.enter), 0.6);
    lerpPose(acc, poses.a, easeInOut(s['oman-150'].enter), 0);
    lerpPose(acc, poses.b, easeInOut(s['oman-100'].enter), 2.4);
    lerpPose(acc, poses.m, easeInOut(s.maisons.enter), 2.6);
    lerpPose(acc, poses.c, easeInOut(s.coffret.enter), 3.2);

    /* ── variables d'ambiance pour le reste de la scène ── */
    runtime.heroAmount = 1 - clamp01(s.curtain.enter * 1.5);
    ui.setHeroActive(runtime.heroAmount > 0.5 && !ui.activeSlug);
    runtime.amber = clamp01(s['oman-100'].enter) * (1 - clamp01(s.maisons.enter));
    runtime.gather = clamp01(s.coffret.inner / 0.75);

    /* ── flacon mis en avant ── */
    let focus = 'dafwa';
    if (s.coffret.enter > 0.5) focus = 'dafwa';
    else if (s.maisons.enter > 0.5) {
      const idx = ((Math.round(-runtime.ringAngle / RING_STEP) % ring.length) + ring.length) % ring.length;
      focus = ring[idx].slug;
    } else if (s['oman-100'].enter > 0.5) focus = rowB[Math.round(fB)].slug;
    else if (s['oman-150'].enter > 0.5) focus = rowA[Math.round(fA)].slug;
    if (focus !== state.current.lastFocus) {
      state.current.lastFocus = focus;
      ui.setFocus(focus);
    }

    /* ── plongée vers la fiche produit ── */
    const active = ui.activeSlug ? runtime.bottles.get(ui.activeSlug) : null;
    // Captures automatisées (rendu logiciel très lent) : window.__SCENT_SNAP__ = true fige les transitions.
    const snap = typeof window !== 'undefined' && (window as unknown as { __SCENT_SNAP__?: boolean }).__SCENT_SNAP__ === true;
    state.current.product = snap ? (active ? 1 : 0) : THREE.MathUtils.damp(state.current.product, active ? 1 : 0, 2.4, dt);
    runtime.zoom = THREE.MathUtils.damp(runtime.zoom, runtime.zoomTarget, 6, dt);
    if (active) {
      const dims = bottleDims(productsBySlug[active.slug].typeFlacon);
      active.group.getWorldPosition(v);
      const yaw = active.group.rotation.y;
      const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
      let d: number;
      const center = v.clone();
      center.y += dims.h * 0.5 + 0.08;
      const p = poses.product;
      if (mobile) {
        d = fitDistance(0.62, (dims.h * 0.5) / 0.44, fov, aspect) * runtime.zoom;
        p.target.copy(center);
        p.target.y -= d * t * 0.52; // le flacon occupe la moitié haute (fiche en bas)
      } else {
        d = fitDistance(0.7, dims.h * 0.66, fov, aspect) * runtime.zoom;
        const panelFrac = Math.min(0.42, 460 / size.width);
        const shift = panelFrac * d * t * aspect; // décale le flacon vers la gauche
        right.set(Math.cos(yaw), 0, -Math.sin(yaw));
        p.target.copy(center).addScaledVector(right, shift);
      }
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      p.pos.copy(p.target).addScaledVector(fwd, d);
      p.pos.y += 0.12;
      runtime.focusPoint.x = center.x;
      runtime.focusPoint.y = center.y;
      runtime.focusPoint.z = center.z;
    } else {
      runtime.focusPoint.x = acc.target.x;
      runtime.focusPoint.y = acc.target.y;
      runtime.focusPoint.z = acc.target.z;
    }
    const k = easeInOut(clamp01(state.current.product));
    const cur = poses.current;
    cur.pos.copy(acc.pos).lerp(poses.product.pos, k);
    cur.target.copy(acc.target).lerp(poses.product.target, k);
    if (k > 0 && k < 1) {
      // la plongée s'élève au-dessus des colonnes quand le flacon est loin
      const travel = acc.pos.distanceTo(poses.product.pos);
      cur.pos.y += Math.sin(k * Math.PI) * Math.min(3, travel * 0.22);
    }

    /* ── parallaxe (curseur / gyroscope) ── */
    const pk = 1 - Math.exp(-3 * dt);
    runtime.parallax.x += (runtime.parallaxTarget.x - runtime.parallax.x) * pk;
    runtime.parallax.y += (runtime.parallaxTarget.y - runtime.parallax.y) * pk;
    const amp = ui.reducedMotion ? 0 : 1 - k * 0.7;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    cur.pos.addScaledVector(right, runtime.parallax.x * 0.22 * amp).addScaledVector(up, -runtime.parallax.y * 0.12 * amp);

    /* ── amorti final ── */
    if (!state.current.init) {
      camera.position.copy(cur.pos);
      camera.userData.look = cur.target.clone();
      state.current.init = true;
    }
    const look = camera.userData.look as THREE.Vector3;
    const lambda = snap ? 1e4 : ui.reducedMotion ? 10 : 3.2;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, cur.pos.x, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, cur.pos.y, lambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, cur.pos.z, lambda, dt);
    look.x = THREE.MathUtils.damp(look.x, cur.target.x, lambda, dt);
    look.y = THREE.MathUtils.damp(look.y, cur.target.y, lambda, dt);
    look.z = THREE.MathUtils.damp(look.z, cur.target.z, lambda, dt);
    camera.lookAt(look);
  });

  return null;
}
