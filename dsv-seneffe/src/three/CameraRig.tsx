import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { INTRO_FROM, createSample, mood, sampleShots } from './director';
import { live, useExperience } from '../state/store';
import { FLOW_ANCHORS } from './layout';

const tmpDir = new THREE.Vector3();

/**
 * Drives the camera from the director timeline (scroll), the intro fly-in,
 * hover focus on flow steps, pointer parallax and portrait framing.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const sample = useMemo(createSample, []);
  const pos = useRef(new THREE.Vector3().copy(INTRO_FROM.pos));
  const target = useRef(new THREE.Vector3().copy(INTRO_FROM.target));
  const focusW = useRef(0);
  const focusPos = useRef(new THREE.Vector3());
  const focusTarget = useRef(new THREE.Vector3());
  const fov = useRef(36);
  const first = useRef(true);
  const shift = useRef({ x: 0, y: 0 });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const { focusStep, reducedMotion, introDone } = useExperience.getState();
    sampleShots(live.f, sample);
    Object.assign(mood, sample.mood);

    const desiredPos = sample.pos.clone();
    const desiredTarget = sample.target.clone();

    // Portrait framing: exterior shots pull back so the site stays in frame.
    const aspect = size.width / size.height;
    let fovBoost = 0;
    if (aspect < 1.25) {
      const k = Math.min(Math.pow(1.25 / aspect, 0.85), 2.4);
      tmpDir.subVectors(desiredPos, desiredTarget);
      tmpDir.multiplyScalar(THREE.MathUtils.lerp(1, k, mood.zoomable));
      desiredPos.copy(desiredTarget).add(tmpDir);
      fovBoost = (1 - mood.zoomable) * Math.min((1.25 - aspect) * 22, 18);
    }

    // Hover focus on a flow step (Operations scene only).
    const wantFocus = focusStep !== null && mood.flow > 0.6;
    if (focusStep !== null) {
      const a = FLOW_ANCHORS[focusStep];
      focusTarget.current.set(a[0], a[1], a[2]);
      focusPos.current.set(a[0] - 18, a[1] + 34, a[2] + 46);
    }
    focusW.current = THREE.MathUtils.damp(focusW.current, wantFocus ? 1 : 0, 3, dt);
    if (focusW.current > 0.001) {
      desiredPos.lerp(focusPos.current, focusW.current * 0.85);
      desiredTarget.lerp(focusTarget.current, focusW.current * 0.85);
    }

    // Intro fly-in from far away towards the first shot.
    if (!introDone || live.intro < 1) {
      const t = 1 - Math.pow(1 - live.intro, 3);
      desiredPos.lerpVectors(INTRO_FROM.pos, desiredPos, t);
      desiredTarget.lerpVectors(INTRO_FROM.target, desiredTarget, t);
    }

    // Subtle pointer parallax, proportional to shot distance.
    if (!reducedMotion) {
      const d = desiredPos.distanceTo(desiredTarget);
      desiredPos.x += live.pointer.x * d * 0.018;
      desiredPos.y += live.pointer.y * d * 0.01;
    }

    // Remounted after a quality change: snap instead of flying in again.
    if (first.current) {
      first.current = false;
      if (introDone) {
        pos.current.copy(desiredPos);
        target.current.copy(desiredTarget);
      }
    }
    const lambda = reducedMotion ? 30 : 4.2;
    pos.current.x = THREE.MathUtils.damp(pos.current.x, desiredPos.x, lambda, dt);
    pos.current.y = THREE.MathUtils.damp(pos.current.y, desiredPos.y, lambda, dt);
    pos.current.z = THREE.MathUtils.damp(pos.current.z, desiredPos.z, lambda, dt);
    target.current.x = THREE.MathUtils.damp(target.current.x, desiredTarget.x, lambda, dt);
    target.current.y = THREE.MathUtils.damp(target.current.y, desiredTarget.y, lambda, dt);
    target.current.z = THREE.MathUtils.damp(target.current.z, desiredTarget.z, lambda, dt);

    camera.position.copy(pos.current);
    camera.lookAt(target.current);

    // Lens shift: on wide screens the subject moves beside the copy; on
    // portrait screens the copy sits at the bottom, so the subject moves up.
    const portrait = aspect < 1;
    const sx = portrait ? 0 : mood.shiftX * Math.min(1, (aspect - 1) * 1.5);
    const sy = portrait ? 0.16 * mood.zoomable : mood.shiftY;
    shift.current.x = THREE.MathUtils.damp(shift.current.x, sx, lambda, dt);
    shift.current.y = THREE.MathUtils.damp(shift.current.y, sy, lambda, dt);
    camera.setViewOffset(size.width, size.height, -shift.current.x * size.width, shift.current.y * size.height, size.width, size.height);

    // Depth range follows altitude (site metres ↔ continental kilometres).
    const dist = pos.current.distanceTo(target.current);
    fov.current = THREE.MathUtils.damp(fov.current, mood.fov + fovBoost, lambda, dt);
    const near = THREE.MathUtils.clamp(dist * 0.004, 0.08, 40);
    const far = Math.max(2500, dist * 4);
    if (Math.abs(camera.near - near) > 0.01 || Math.abs(camera.far - far) > 1 || Math.abs(camera.fov - fov.current) > 0.01) {
      camera.near = near;
      camera.far = far;
      camera.fov = fov.current;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
