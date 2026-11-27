import { useEffect, useRef, useState } from 'react';
import { NAV, SCENES } from '../data/content';
import { useExperience } from '../state/store';
import { scrollToId } from '../hooks/scroller';
import { sound } from '../audio/SoundManager';
import { Logo } from './Logo';
import { magnetic } from '../hooks/useEnvironment';

export function Navigation() {
  const active = useExperience((s) => SCENES[s.activeScene]?.nav ?? 0);
  const audio = useExperience((s) => s.audioEnabled);
  const setAudio = useExperience((s) => s.setAudioEnabled);
  const perf = useExperience((s) => s.performanceMode);
  const togglePerf = useExperience((s) => s.togglePerformanceMode);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (id: string) => {
    setOpen(false);
    scrollToId(id);
  };

  return (
    <header className={`nav ${open ? 'nav--open' : ''}`}>
      <a href="#overview" className="nav__brand" data-cursor="Top" onClick={(e) => (e.preventDefault(), go('overview'))}>
        <Logo />
        <span className="nav__site">
          Logistics
          <br />
          Seneffe
        </span>
      </a>
      <nav aria-label="Main" id="main-menu" className="nav__menu">
        <ol>
          {NAV.map((n, i) => (
            <li key={n.target}>
              <a
                href={`#${n.target}`}
                aria-current={active === i ? 'true' : undefined}
                data-cursor="Go"
                onClick={(e) => {
                  e.preventDefault();
                  go(n.target);
                }}
              >
                <span className="nav__num">{String(i + 1).padStart(2, '0')}</span>
                <span className="nav__sep">/</span>
                {n.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="nav__tools">
        <button
          className="chip"
          aria-pressed={audio}
          data-cursor={audio ? 'Mute' : 'Sound'}
          onClick={() => {
            const next = !audio;
            setAudio(next);
            void sound.setEnabled(next);
          }}
        >
          <span className={`eq ${audio ? 'eq--on' : ''}`} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="chip__label">Sound {audio ? 'on' : 'off'}</span>
        </button>
        <button className="chip" aria-pressed={perf} data-cursor="Toggle" onClick={togglePerf} title="Lighter 3D rendering for slower devices">
          <span className={`dot ${perf ? 'dot--on' : ''}`} aria-hidden="true" />
          <span className="chip__label">Performance mode</span>
        </button>
        <button
          ref={(el) => {
            menuBtn.current = el;
            magnetic(el, 0.2);
          }}
          className="nav__burger"
          aria-expanded={open}
          aria-controls="main-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <i />
          <i />
        </button>
      </div>
    </header>
  );
}

export function ProgressRail() {
  const scene = useExperience((s) => s.activeScene);
  const active = SCENES[scene]?.nav ?? 0;
  return (
    <aside className="rail" aria-label="Progress">
      <ol>
        {NAV.map((n, i) => (
          <li key={n.target} className={i === active ? 'is-active' : i < active ? 'is-past' : ''}>
            <button onClick={() => scrollToId(n.target)} data-cursor="Go" aria-label={`Go to ${n.label}`} aria-current={i === active ? 'step' : undefined}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <em>{n.label}</em>
            </button>
          </li>
        ))}
      </ol>
    </aside>
  );
}
