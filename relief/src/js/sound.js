/**
 * L'AMBIANCE SONORE — coupée par défaut, activée par le bouton de la navigation.
 *
 * Tout est synthétisé en direct (Web Audio), aucun fichier audio :
 *  - un vent (bruit brun filtré) qui forcit et s'éclaircit avec l'altitude ;
 *  - une note cristalline à chaque nouveau palier, plus aiguë en montant ;
 *  - le bruissement des herbes sous la souris, les ailes d'une volée qui
 *    s'envole, la rafale d'un clic sur le paysage.
 */
import { gsap } from './scroll.js';
import { $ } from './env.js';
import { state } from './state.js';

// une note par palier (gamme pentatonique, du départ au sommet)
const NOTES = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25];

/**
 * Invitation discrète à activer le son, une seule fois par visiteur, après
 * l'ouverture. Elle disparaît au premier défilement ou au bout de 7 s.
 */
export function hintSound() {
  const root = document.documentElement;
  const btn = $('[data-sound]');
  if (!btn || btn.hidden || root.classList.contains('sound-on')) return;
  try {
    if (localStorage.getItem('relief-sound-hint')) return;
    localStorage.setItem('relief-sound-hint', '1');
  } catch {
    /* stockage indisponible : on invite quand même */
  }
  setTimeout(() => {
    if (root.classList.contains('sound-on')) return;
    root.classList.add('sound-hint');
    const off = () => root.classList.remove('sound-hint');
    setTimeout(off, 7000);
    addEventListener('scroll', off, { once: true, passive: true });
  }, 2400);
}

export function initSound() {
  const btn = $('[data-sound]');
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) return;
  btn.hidden = false;

  let ctx = null;
  let master;
  let windGain;
  let windFilter;
  let gustGain;
  let delay;
  let white;
  let rustleGain;
  let on = false;
  let lastLevel = -1;

  const build = () => {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // vent : bruit brun en boucle → passe-bas → volume
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.8;
    windGain = ctx.createGain();
    windGain.gain.value = 0.5;
    // rafales : un oscillateur très lent fait respirer le vent
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    gustGain = ctx.createGain();
    gustGain.gain.value = 140;
    lfo.connect(gustGain).connect(windFilter.frequency);
    noise.connect(windFilter).connect(windGain).connect(master);
    noise.start();
    lfo.start();

    // écho léger pour les notes
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.32;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(master);

    // bruit blanc partagé : herbes, ailes, rafales
    white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const wd = white.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    // le bruissement des herbes : un souffle aigu, discret, qui suit la main
    const rs = ctx.createBufferSource();
    rs.buffer = white;
    rs.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3800;
    bp.Q.value = 0.7;
    rustleGain = ctx.createGain();
    rustleGain.gain.value = 0;
    rs.connect(bp).connect(rustleGain).connect(master);
    rs.start();
  };

  // une rafale de bruit filtré (ailes, vent du clic)
  const noiseBurst = ({ at = 0, dur, f0, f1, q = 0.8, gain, type = 'bandpass' }) => {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = white;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.03, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  };

  state.sfx = {
    // une volée s'envole : une vingtaine de battements serrés qui s'éloignent
    flutter() {
      if (!ctx || !on) return;
      for (let i = 0; i < 22; i++) {
        const at = i * 0.045 + Math.random() * 0.03;
        noiseBurst({ at, dur: 0.07, f0: 1400 + Math.random() * 900, f1: 700, q: 1.2, gain: 0.16 * (1 - i / 26) });
      }
    },
    // un clic sur le paysage : une rafale qui passe
    gust() {
      if (!ctx || !on) return;
      noiseBurst({ dur: 1.3, f0: 380, f1: 1600, q: 0.6, gain: 0.22, type: 'lowpass' });
    },
  };

  const chime = (level) => {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    const f = NOTES[Math.max(0, Math.min(NOTES.length - 1, level))];
    [1, 2.01].forEach((mult, i) => {
      const o = ctx.createOscillator();
      o.type = i ? 'sine' : 'triangle';
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(i ? 0.03 : 0.09, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      o.connect(g);
      g.connect(master);
      g.connect(delay);
      o.start(t);
      o.stop(t + 1.9);
    });
  };

  const set = (value) => {
    on = value;
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.sr-only').textContent = on ? 'Couper le son' : 'Activer le son';
    document.documentElement.classList.toggle('sound-on', on);
    if (on) {
      if (!ctx) build();
      ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4);
      lastLevel = Math.round(state.level);
      chime(lastLevel);
    } else if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => !on && ctx.suspend(), 900);
    }
  };
  btn.addEventListener('click', () => {
    document.documentElement.classList.remove('sound-hint');
    set(!on);
  });

  // le vent suit l'altitude et forcit quand on monte vite ; une note à chaque nouveau palier
  let lastY = scrollY;
  let lastT = performance.now();
  let speed = 0;
  gsap.ticker.add(() => {
    const now = performance.now();
    const dt = Math.max(1, now - lastT) / 1000;
    lastT = now;
    const v = Math.abs(scrollY - lastY) / dt;
    lastY = scrollY;
    speed += (Math.min(1, v / 2600) - speed) * Math.min(1, dt * 3);
    if (!ctx || !on) return;
    const lv = Math.min(state.level, 7);
    const t = ctx.currentTime;
    rustleGain.gain.setTargetAtTime(Math.min(1, state.rustle || 0) * 0.12, t, 0.08);
    windFilter.frequency.setTargetAtTime(260 + lv * 150 + speed * 950, t, 0.25);
    windGain.gain.setTargetAtTime(0.35 + lv * 0.09 + speed * 0.5, t, 0.25);
    gustGain.gain.setTargetAtTime(120 + lv * 40, t, 0.6);
    const r = Math.round(lv);
    if (r !== lastLevel) {
      lastLevel = r;
      chime(r);
    }
  });

  // onglet masqué : silence
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
