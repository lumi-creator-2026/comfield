/**
 * L'AMBIANCE SONORE — coupée par défaut, activée par le bouton discret de la
 * navigation. Le choix du visiteur est mémorisé (localStorage) ; s'il avait
 * laissé le son, il reprend à sa première interaction (les navigateurs
 * interdisent de jouer un son avant).
 *
 * Tout est synthétisé en direct (Web Audio), aucun fichier audio :
 *  - un grondement souterrain (bruit brun filtré + une basse très douce) qui
 *    s'assourdit à mesure qu'on descend, et s'ouvre un peu quand on descend vite ;
 *  - une note grave et boisée à chaque nouvelle strate, plus basse en profondeur ;
 *  - au fond, un impact sourd : on a touché le fond.
 *  - les éclats du sol qui tombent heurtent les parois : un claquement de
 *    pierre et un coup sourd, avec l'écho du puits ;
 *  - l'écho change avec la roche : court et clair dans le grès, plus ample
 *    dans le schiste, long et sourd dans le basalte, près du cœur ;
 *  - dans le schiste humide, une goutte tombe de temps en temps ;
 *  - près du noyau, son battement (en même temps que la lumière) ; un choix
 *    dans le formulaire le fait battre plus fort ;
 *  - l'envoi de la demande : un souffle qui monte, un impact, des crépitements
 *    de braises, puis trois notes qui remontent vers la surface.
 */
import { gsap } from './scroll.js';
import { $ } from './env.js';
import { state } from './state.js';

const KEY = 'relief:sound';
// une note par strate, de la surface au fond (pentatonique descendante)
const NOTES = [293.66, 261.63, 220, 196, 174.61, 146.83, 130.81, 110];

const store = {
  get() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(v) {
    try {
      localStorage.setItem(KEY, v);
    } catch {
      /* stockage indisponible : le choix vaut pour cette visite */
    }
  },
};

/**
 * Invitation discrète à activer le son, une seule fois par visiteur, après
 * l'ouverture. Elle disparaît au premier défilement ou au bout de 7 s.
 */
export function hintSound() {
  const root = document.documentElement;
  const btn = $('[data-sound]');
  if (!btn || btn.hidden || root.classList.contains('sound-on') || store.get()) return;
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
  const root = document.documentElement;

  let ctx = null;
  let master;
  let rumble;
  let rumbleFilter;
  let sub;
  let delay;
  let echoFb;
  let echoDamp;
  let on = false;
  let lastLevel = -1;
  let atEnd = false;
  let white;
  let lastHeart = state.heartbeat || 0;
  let lastKick = state.coreBeat || 0;
  let lastBurst = state.coreBurst || 0;
  let lastRock = state.rockHit || 0;
  let ownClock = 0;

  const build = () => {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // grondement : bruit brun en boucle → passe-bas qui se ferme avec la profondeur
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.value = 700;
    rumbleFilter.Q.value = 0.6;
    rumble = ctx.createGain();
    rumble.gain.value = 0.32;
    noise.connect(rumbleFilter).connect(rumble).connect(master);
    noise.start();

    // une basse très douce qui respire lentement
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 49;
    sub = ctx.createGain();
    sub.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(sub.gain);
    o.connect(sub).connect(master);
    o.start();
    lfo.start();

    // réverbération sommaire : un écho grave, comme dans une galerie de mine
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.41;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1200;
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    delay.connect(damp).connect(fb).connect(delay);
    damp.connect(wet).connect(master);
    echoFb = fb;
    echoDamp = damp;

    // bruit blanc (souffle, crépitements)
    white = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const w = white.getChannelData(0);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  };

  // un battement de cœur : deux coups sourds (le second plus doux), audibles aussi sur un petit haut-parleur
  const heart = (amount) => {
    if (!ctx || !on || amount <= 0) return;
    const t = ctx.currentTime;
    [
      [0, 1],
      [0.17, 0.62],
    ].forEach(([at, k]) => {
      [
        [62, 36, 0.34],
        [124, 72, 0.12],
      ].forEach(([f0, f1, gain]) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, t + at);
        osc.frequency.exponentialRampToValueAtTime(f1, t + at + 0.2);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t + at);
        g.gain.linearRampToValueAtTime(gain * k * amount, t + at + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.34);
        osc.connect(g).connect(master);
        osc.start(t + at);
        osc.stop(t + at + 0.4);
      });
    });
  };

  // une goutte d'eau qui tombe dans une flaque, quelque part dans la salle (et son écho)
  const drip = () => {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const f0 = 1500 + Math.random() * 900;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035 + Math.random() * 0.03, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(g).connect(master);
    g.connect(delay);
    osc.start(t);
    osc.stop(t + 0.15);
  };

  // une pierre contre la paroi : un claquement sec (bruit très bref) et un coup sourd
  const clack = (g) => {
    if (!ctx || !on || g < 0.015) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = white;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.6;
    f.frequency.value = 900 + Math.random() * 1600;
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(0.3 * g, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.05);
    src.connect(f).connect(gn).connect(master);
    gn.connect(delay);
    src.start(t, Math.random() * 0.8);
    src.stop(t + 0.12);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90 + Math.random() * 50, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    const go = ctx.createGain();
    go.gain.setValueAtTime(0, t);
    go.gain.linearRampToValueAtTime(0.24 * g, t + 0.006);
    go.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    osc.connect(go).connect(master);
    go.connect(delay);
    osc.start(t);
    osc.stop(t + 0.3);
  };

  // un bruit filtré, court : souffle (bande qui monte) ou crépitement (aigu, très bref)
  const noiseHit = (t, dur, type, f0, f1, gain, q = 0.9) => {
    const src = ctx.createBufferSource();
    src.buffer = white;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    g.connect(delay);
    src.start(t);
    src.stop(t + dur + 0.05);
  };

  // la demande est envoyée : le souffle monte, le cœur s'embrase, les braises crépitent, le message remonte
  const burst = () => {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    noiseHit(t, 0.9, 'bandpass', 160, 1800, 0.16);
    setTimeout(() => heart(1.4), 520);
    for (let i = 0; i < 16; i++) noiseHit(t + 0.6 + Math.random() * 1.6, 0.05 + Math.random() * 0.05, 'highpass', 2500, 4200, 0.03 + Math.random() * 0.04, 0.7);
    [7, 4, 0].forEach((lv, k) => setTimeout(() => tone(lv), 1150 + k * 170));
  };

  // une note boisée (marimba grave) : triangle + harmonique, attaque nette, longue chute
  const tone = (level) => {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    const f = NOTES[Math.max(0, Math.min(NOTES.length - 1, level))];
    [
      [1, 'triangle', 0.1, 1.6],
      [3.98, 'sine', 0.022, 0.35],
    ].forEach(([mult, type, gain, dur]) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = f * mult;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(master);
      g.connect(delay);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  };

  // au fond : un impact sourd, la note la plus grave, puis le silence se pose
  const thud = () => {
    if (!ctx || !on) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    osc.connect(g).connect(master);
    g.connect(delay);
    osc.start(t);
    osc.stop(t + 1);
    setTimeout(() => tone(7), 180);
  };

  const label = btn.querySelector('.sr-only');
  const show = (v) => {
    btn.setAttribute('aria-pressed', String(v));
    label.textContent = v ? 'Couper le son' : 'Activer le son';
    root.classList.toggle('sound-on', v);
  };

  const start = () => {
    if (!ctx) build();
    ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.5);
    lastLevel = Math.round(state.level);
    // (ce qui s'est passé son coupé ne rejoue pas d'un coup)
    lastKick = state.coreBeat || 0;
    lastBurst = state.coreBurst || 0;
    lastRock = state.rockHit || 0;
    tone(lastLevel);
  };

  const set = (value) => {
    on = value;
    store.set(on ? 'on' : 'off');
    show(on);
    if (on) start();
    else if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => !on && ctx.suspend(), 900);
    }
  };
  btn.addEventListener('click', () => {
    root.classList.remove('sound-hint');
    set(!on);
  });

  // le visiteur avait laissé le son : il reprend à sa première interaction
  if (store.get() === 'on') {
    on = true;
    show(true);
    const resume = (e) => {
      if (e.target.closest?.('[data-sound]')) return; // le clic sur le bouton coupe, il ne relance pas
      ['pointerdown', 'keydown'].forEach((t) => removeEventListener(t, resume, true));
      if (on) start();
    };
    ['pointerdown', 'keydown'].forEach((t) => addEventListener(t, resume, true));
  }

  // la profondeur assourdit le grondement ; la vitesse de descente l'ouvre un peu
  let lastY = scrollY;
  let lastT = performance.now();
  let speed = 0;
  gsap.ticker.add(() => {
    const now = performance.now();
    const dt = Math.max(1, now - lastT) / 1000;
    const hb = state.heartbeat || 0;
    const beatNow = hb !== lastHeart;
    lastHeart = hb;
    lastT = now;
    const v = Math.abs(scrollY - lastY) / dt;
    lastY = scrollY;
    speed += (Math.min(1, v / 2600) - speed) * Math.min(1, dt * 3);
    if (!ctx || !on || ctx.state !== 'running') return;
    const lv = Math.min(state.level, 7);
    const t = ctx.currentTime;
    rumbleFilter.frequency.setTargetAtTime(760 - lv * 80 + speed * 900, t, 0.3);
    rumble.gain.setTargetAtTime(0.26 + lv * 0.03 + speed * 0.35, t, 0.3);
    sub.gain.setTargetAtTime(0.04 + lv * 0.012, t, 0.8);
    const r = Math.round(lv);
    if (r !== lastLevel) {
      lastLevel = r;
      tone(r);
    }
    const end = root.classList.contains('at-end');
    if (end && !atEnd) thud();
    atEnd = end;

    // l'écho suit la roche : grès (court, clair), schiste (ample), basalte (long, sourd)
    const dm = state.depth || 0;
    const sand = 1 - Math.min(1, Math.max(0, (dm - 36) / 12));
    const bas = Math.min(1, Math.max(0, (dm - 92) / 14));
    const sch = Math.max(0, 1 - sand - bas);
    delay.delayTime.setTargetAtTime(0.2 * sand + 0.36 * sch + 0.56 * bas, t, 1.2);
    echoFb.gain.setTargetAtTime(0.24 * sand + 0.36 * sch + 0.5 * bas, t, 1.2);
    echoDamp.frequency.setTargetAtTime(2600 * sand + 1500 * sch + 700 * bas, t, 1.2);
    // les gouttes, dans le schiste humide (de 20 à 95 m), environ une toutes les quatre secondes
    if (dm > 20 && dm < 95 && Math.random() < dt * 0.25) drip();

    // près du noyau, on l'entend battre (au rythme de sa lumière ; sans 3D, à son tempo)
    const near = Math.max(0, Math.min(1, (lv - 5.2) / 0.8));
    ownClock += dt;
    const with3d = root.classList.contains('has-stage');
    if (near > 0 && (with3d ? beatNow : ownClock > 2.38)) {
      ownClock = 0;
      heart(near * 0.9);
    }
    if ((state.coreBeat || 0) !== lastKick) {
      lastKick = state.coreBeat;
      heart(Math.max(near, 0.6) * 1.2);
    }
    if ((state.rockHit || 0) !== lastRock) {
      lastRock = state.rockHit;
      clack(state.rockGain || 0);
    }
    if ((state.coreBurst || 0) !== lastBurst) {
      lastBurst = state.coreBurst;
      burst();
    }
  });

  // onglet masqué : silence
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
