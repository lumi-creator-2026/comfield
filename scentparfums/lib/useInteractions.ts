'use client';

import { useGesture } from '@use-gesture/react';
import { useEffect } from 'react';
import { impulse, runtime } from './runtime';
import { useExperience } from './store';
import { clamp, degToRad } from './stops';

const MAX_TILT = degToRad(25);

/**
 * Gestes globaux sur la scène (le Canvas est sous le DOM, qui laisse passer
 * les pointeurs) :
 *  - glisser un flacon → rotation 360° Y / ±25° X avec élan à la sortie
 *  - glisser à vide → swipe entre les flacons ou rotation du carrousel
 *  - pincer / molette sur la fiche produit → zoom borné
 * Plus le clavier, la parallaxe (curseur, gyroscope iOS/Android).
 */
export function useInteractions() {
  useGesture(
    {
      onDrag: ({ first, last, delta: [dx, dy], movement: [mx, my], velocity: [vx, vy], direction: [dirX, dirY], event, cancel, pinching }) => {
        if (pinching) return cancel();
        if (first && !(event.target instanceof HTMLCanvasElement)) return cancel();
        runtime.dragDistance = Math.hypot(mx, my);
        const ui = useExperience.getState();
        const touch = (event as PointerEvent).pointerType === 'touch';
        const slug = runtime.grabbedSlug;
        if (slug) {
          const b = runtime.bottles.get(slug);
          if (!b) return;
          const p = b.physics;
          p.grabbed = !last;
          p.lastInteraction = performance.now();
          p.rotY += dx * 0.012;
          if (!touch || ui.activeSlug) p.rotX = clamp(p.rotX + dy * 0.006, -MAX_TILT, MAX_TILT);
          // vitesse px/ms → rad/s
          p.velY = dirX * vx * 12;
          p.velX = !touch || ui.activeSlug ? dirY * vy * 6 : 0;
          if (last) runtime.grabbedSlug = null;
          return;
        }
        if (ui.activeSlug) return;
        const nav = runtime.navigator;
        if (!nav) return;
        if (nav.dragEmpty) {
          if (Math.abs(mx) > Math.abs(my) || runtime.carouselDragging) nav.dragEmpty(dx, last, dirX * vx);
          return;
        }
        if (last && Math.abs(mx) > 50 && Math.abs(mx) > Math.abs(my) * 1.3) nav.go(mx < 0 ? 1 : -1);
      },
      onPinch: ({ delta: [ds], event }) => {
        if (!useExperience.getState().activeSlug) return;
        event.preventDefault?.();
        runtime.zoomTarget = clamp(runtime.zoomTarget * (1 - ds * 0.9), 0.55, 1.4);
      },
      onWheel: ({ delta: [, dy], event }) => {
        if (!useExperience.getState().activeSlug) return;
        if (!(event.target instanceof HTMLCanvasElement)) return;
        runtime.zoomTarget = clamp(runtime.zoomTarget * (1 + dy * 0.0012), 0.55, 1.4);
      },
    },
    {
      target: typeof window !== 'undefined' ? window : undefined,
      drag: { filterTaps: true, pointer: { capture: false } },
      pinch: { pinchOnWheel: false },
      eventOptions: { passive: false },
    },
  );

  useEffect(() => {
    // Chaque nouvel appui repart de zéro ; le flacon touché se déclare ensuite (R3F).
    const down = (e: PointerEvent) => {
      runtime.grabbedSlug = null;
      runtime.dragDistance = 0;
      runtime.pointerDownAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const up = () => {
      runtime.bottles.forEach((b) => (b.physics.grabbed = false));
      runtime.carouselDragging = false;
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // Parallaxe au curseur
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      runtime.parallaxTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      runtime.parallaxTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });

    // Gyroscope (permission requise sur iOS, au premier toucher)
    const orient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      runtime.parallaxTarget.x = clamp(e.gamma / 25, -1, 1);
      runtime.parallaxTarget.y = clamp((e.beta - 50) / 25, -1, 1);
    };
    let gyroAsked = false;
    const askGyro = async () => {
      if (gyroAsked) return;
      gyroAsked = true;
      const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> } | undefined;
      try {
        if (DOE?.requestPermission) {
          if ((await DOE.requestPermission()) !== 'granted') return;
        }
        window.addEventListener('deviceorientation', orient, { passive: true });
      } catch {
        /* refusé ou indisponible : la parallaxe reste au repos */
      }
    };
    const firstTouch = () => {
      if (!useExperience.getState().reducedMotion) void askGyro();
    };
    window.addEventListener('touchend', firstTouch, { once: true, passive: true });

    // Clavier : flèches pour tourner le flacon actif, Entrée pour ouvrir, Échap pour fermer
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const ui = useExperience.getState();
      const slug = ui.activeSlug ?? ui.focusSlug;
      switch (e.key) {
        case 'ArrowLeft':
          impulse(slug, -3.2);
          break;
        case 'ArrowRight':
          impulse(slug, 3.2);
          break;
        case 'ArrowUp':
          if (ui.activeSlug) {
            e.preventDefault();
            impulse(slug, 0, -2.2);
          }
          break;
        case 'ArrowDown':
          if (ui.activeSlug) {
            e.preventDefault();
            impulse(slug, 0, 2.2);
          }
          break;
        case 'Enter':
          if (!ui.activeSlug && !ui.cartOpen && (target === document.body || target.id === 'contenu')) ui.openProduct(ui.focusSlug);
          break;
        case 'Escape':
          if (ui.cartOpen) ui.setCartOpen(false);
          else if (ui.activeSlug) ui.closeProduct();
          break;
        case '+':
        case '=':
          if (ui.activeSlug) runtime.zoomTarget = Math.max(0.55, runtime.zoomTarget * 0.85);
          break;
        case '-':
          if (ui.activeSlug) runtime.zoomTarget = Math.min(1.4, runtime.zoomTarget * 1.15);
          break;
      }
    };
    window.addEventListener('keydown', key);

    return () => {
      window.removeEventListener('pointerdown', down, { capture: true });
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('deviceorientation', orient);
      window.removeEventListener('touchend', firstTouch);
      window.removeEventListener('keydown', key);
    };
  }, []);
}
