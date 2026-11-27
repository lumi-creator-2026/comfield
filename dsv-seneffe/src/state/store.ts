import { create } from 'zustand';

export type Quality = 'high' | 'medium' | 'low';
export type OpsMode = 'warehouse' | 'transport' | 'people' | 'technology' | 'sustainability';

interface ExperienceState {
  /** Intro overlay finished, scroll unlocked. */
  introDone: boolean;
  /** Index of the scene currently in view (see SCENES). */
  activeScene: number;
  /** Hovered/focused step of the "How it works" flow, or null. */
  focusStep: number | null;
  /** Selected mode in the command center. */
  mode: OpsMode;
  /** Render quality tier (auto-detected, can be lowered at runtime). */
  quality: Quality;
  /** User forced the light "performance mode". */
  performanceMode: boolean;
  reducedMotion: boolean;
  audioEnabled: boolean;
  setIntroDone: () => void;
  setActiveScene: (i: number) => void;
  setFocusStep: (i: number | null) => void;
  setMode: (m: OpsMode) => void;
  setQuality: (q: Quality) => void;
  togglePerformanceMode: () => void;
  setReducedMotion: (v: boolean) => void;
  setAudioEnabled: (v: boolean) => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  introDone: false,
  activeScene: 0,
  focusStep: null,
  mode: 'warehouse',
  quality: 'high',
  performanceMode: false,
  reducedMotion: false,
  audioEnabled: false,
  setIntroDone: () => set({ introDone: true }),
  setActiveScene: (activeScene) => set({ activeScene }),
  setFocusStep: (focusStep) => set({ focusStep }),
  setMode: (mode) => set({ mode }),
  setQuality: (quality) => set({ quality }),
  togglePerformanceMode: () => set((s) => ({ performanceMode: !s.performanceMode })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setAudioEnabled: (audioEnabled) => set({ audioEnabled }),
}));

/**
 * High-frequency values written every scroll/frame. Kept outside React
 * state so the 3D loop can read them without triggering re-renders.
 */
export const live = {
  /** Continuous scene coordinate: 0 = first scene, 1 = second, ... */
  f: 0,
  /** Intro fly-in progress 0..1. */
  intro: 0,
  /** Normalised pointer, -1..1. */
  pointer: { x: 0, y: 0 },
};

export function effectiveQuality(s: Pick<ExperienceState, 'quality' | 'performanceMode'>): Quality {
  return s.performanceMode ? 'low' : s.quality;
}
