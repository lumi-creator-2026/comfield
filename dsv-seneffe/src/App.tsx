import { lazy, Suspense, useEffect } from 'react';
import { Intro } from './components/Intro';
import { Navigation, ProgressRail } from './components/Navigation';
import { CustomCursor } from './components/CustomCursor';
import {
  CommandCenter,
  ContactFooter,
  DataSection,
  Hero,
  Operations,
  PeopleSection,
  SeneffeSection,
  SustainabilitySection,
  WarehouseSection,
} from './components/Sections';
import { useEnvironment, useReveal } from './hooks/useEnvironment';
import { startScroller } from './hooks/scroller';
import { useExperience } from './state/store';
import { SCENES } from './data/content';
import { sound } from './audio/SoundManager';

const Experience = lazy(() => import('./three/Experience').then((m) => ({ default: m.Experience })));

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function App() {
  useEnvironment();
  useReveal();
  const scene = useExperience((s) => s.activeScene);
  const introDone = useExperience((s) => s.introDone);

  useEffect(() => startScroller(), []);
  useEffect(() => {
    document.documentElement.dataset.scene = SCENES[scene]?.id ?? 'overview';
    document.documentElement.dataset.tone = SCENES[scene]?.id === 'sustainability' ? 'light' : 'dark';
    sound.transition();
  }, [scene]);

  return (
    <>
      <a className="skip" href="#operations">
        Skip to content
      </a>
      <div className="webgl-wrap" aria-hidden="true">
        {webglAvailable() ? (
          <Suspense fallback={null}>
            <Experience />
          </Suspense>
        ) : (
          <div className="webgl-fallback" />
        )}
      </div>
      <div className="scrim" aria-hidden="true" />
      <Navigation />
      <ProgressRail />
      <main className={introDone ? 'is-ready' : ''}>
        <Hero />
        <Operations />
        <DataSection />
        <WarehouseSection />
        <PeopleSection />
        <CommandCenter />
        <SustainabilitySection />
        <SeneffeSection />
        <ContactFooter />
      </main>
      <CustomCursor />
      <Intro />
    </>
  );
}
