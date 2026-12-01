import { gsap, ScrollTrigger, lenis } from './scroll.js';
import { $, $$, clamp, finePointer, reducedMotion } from './env.js';
import { state } from './state.js';
import { deployLogo } from './logo.js';

/* ───────────── Découpage en mots (masque + translation) ───────────── */
export function splitWords(el) {
  const lines = el.querySelectorAll('.hero__line');
  const targets = lines.length ? lines : [el];
  targets.forEach((line) => {
    const accent = line.classList.contains('hero__line--accent');
    const words = line.textContent.trim().split(/\s+/);
    line.textContent = '';
    words.forEach((w, i) => {
      const word = document.createElement('span');
      word.className = `word${accent ? ' is-accent' : ''}`;
      const inner = document.createElement('span');
      inner.className = 'word__inner';
      inner.textContent = w;
      word.append(inner);
      line.append(word);
      if (i < words.length - 1) line.append(' ');
    });
  });
  // le texte complet reste lisible par les lecteurs d'écran
  el.setAttribute('aria-label', [...targets].map((t) => t.textContent).join(' '));
  return $$('.word__inner', el);
}

/* ───────────── Hero : entrée du titre mot par mot (décalage 60 ms) ───────────── */
export function heroIntro() {
  const title = $('[data-split]');
  if (!title) return;
  const inners = splitWords(title);
  const fades = $$('[data-hero-fade]');
  if (reducedMotion) return;

  gsap
    .timeline({ defaults: { ease: 'power4.out' } })
    .to(fades[0], { opacity: 1, y: 0, duration: 0.8 }, 0)
    .to(inners, {
      y: 0,
      duration: 1.1,
      stagger: 0.06,
      onComplete: () => $$('.word', title).forEach((w) => w.classList.add('is-open')),
    }, 0.05)
    .to(fades.slice(1), { opacity: 1, y: 0, duration: 0.9, stagger: 0.1 }, 0.55);

  // extrusion qui respire au défilement : plus profonde quand on commence à scroller
  ScrollTrigger.create({
    trigger: '[data-hero]',
    start: 'top top',
    end: 'bottom top',
    scrub: 0.6,
    onUpdate: (s) => {
      const d = (Math.round((1 + Math.sin(s.progress * Math.PI) * 0.7) * 10) / 10).toFixed(1);
      if (d !== title.style.getPropertyValue('--d-scroll')) title.style.setProperty('--d-scroll', d);
    },
  });
}

/* ───────────── Apparitions génériques ───────────── */
export function initReveals() {
  if (reducedMotion) return;
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%',
    once: true,
    onEnter: (els) => {
      // la classe retire l'état caché du CSS ; GSAP pose son propre point de départ
      gsap.set(els, { opacity: 0, y: 36 });
      els.forEach((el) => el.classList.add('is-in'));
      gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power4.out', stagger: 0.08, clearProps: 'opacity,transform' });
    },
  });
}

/* ───────────── Bandeau défilant : accélère avec la vitesse de défilement ───────────── */
export function initMarquee() {
  const track = $('[data-marquee-track]');
  if (!track) return;
  const group = $('.marquee__group', track);
  // assez de copies pour couvrir les très grands écrans
  const copies = Math.max(2, Math.ceil((innerWidth * 1.6) / group.offsetWidth) + 1);
  for (let i = 1; i < copies; i++) {
    const clone = group.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    track.append(clone);
  }
  if (reducedMotion) return;

  let x = 0;
  let w = group.offsetWidth; // mis en cache : aucune lecture de mise en page à chaque image
  new ResizeObserver(() => (w = group.offsetWidth)).observe(group);
  let boost = 0;
  let dir = 1;
  const base = 70; // px / s
  const setX = gsap.quickSetter(track, 'x', 'px');
  gsap.ticker.add((_, dtMs) => {
    const dt = dtMs / 1000;
    const v = lenis ? lenis.velocity : 0;
    if (Math.abs(v) > 0.5) dir = v > 0 ? 1 : -1;
    boost += (Math.min(Math.abs(v) * 0.9, 40) - boost) * Math.min(1, dt * 6);
    x -= dir * base * (1 + boost) * dt;
    if (x <= -w) x += w;
    if (x > 0) x -= w;
    setX(x);
  });
}

/* ───────────── Manifeste : chaque mot passe du gris au blanc ───────────── */
export function initManifesto() {
  const el = $('[data-scrub-words]');
  if (!el) return;
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute('aria-label', el.textContent.trim());
  el.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  if (reducedMotion) return;
  const spans = $$('.w', el);
  gsap.to(spans, {
    color: '#F4F1EC',
    ease: 'none',
    stagger: 0.1,
    scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.4 },
  });
}

/* ───────────── Services : inclinaison 3D + halo qui suit le curseur ───────────── */
export function initTilt() {
  if (!finePointer || reducedMotion) return;
  $$('[data-tilt]').forEach((card) => {
    let raf = 0;
    card.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${px * 100}%`);
        card.style.setProperty('--my', `${py * 100}%`);
        card.style.setProperty('--ry', `${(px - 0.5) * 14}deg`);
        card.style.setProperty('--rx', `${(0.5 - py) * 12}deg`);
      });
    });
    card.addEventListener('pointerleave', () => {
      cancelAnimationFrame(raf);
      gsap.to(card, { '--rx': '0deg', '--ry': '0deg', duration: 0.6, ease: 'power3.out' });
    });
  });
}

/* ───────────── Méthode : section épinglée, ligne qui se dessine, étapes qui s'allument ───────────── */
export function initMethod() {
  const section = $('[data-method]');
  if (!section) return;
  const steps = $$('[data-step]', section);
  const line = $('[data-method-line]', section);
  if (reducedMotion) {
    state.methodProgress = 1;
    steps.forEach((s) => s.classList.add('is-active'));
    line.parentElement.style.setProperty('--p', 1);
    return;
  }
  const light = (p) => {
    state.methodProgress = p;
    line.style.setProperty('--p', p.toFixed(4));
    steps.forEach((s, i) => s.classList.toggle('is-active', p >= i / steps.length + 0.02 || (i === 0 && p > 0.001)));
  };

  gsap.matchMedia().add(
    {
      desktop: '(min-width: 960px) and (min-height: 620px)',
      mobile: '(max-width: 959px), (max-height: 619px)',
    },
    (ctx) => {
      if (ctx.conditions.desktop) {
        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: '+=140%',
          pin: $('.method__pin', section),
          scrub: 0.5,
          anticipatePin: 1,
          onUpdate: (s) => light(clamp(s.progress * 1.08, 0, 1)),
        });
      } else {
        // sur mobile : pas d'épinglage, la ligne suit simplement le défilement
        ScrollTrigger.create({
          trigger: $('.method__track', section),
          start: 'top 75%',
          end: 'bottom 55%',
          scrub: 0.4,
          onUpdate: (s) => light(s.progress),
        });
      }
    }
  );
}

/* ───────────── Réalisations : aperçu vidéo au survol ───────────── */
export function initWork() {
  $$('[data-project]').forEach((card) => {
    const src = card.dataset.video;
    const poster = card.dataset.poster;
    const media = $('.project__media', card);
    if (poster) {
      const img = new Image();
      img.src = poster;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      media.prepend(img);
    }
    if (card.getAttribute('href') === '#') {
      card.addEventListener('click', (e) => e.preventDefault());
      card.setAttribute('aria-disabled', 'true');
    }
    // survol : les couches de l'icône se déploient
    const icon = $('.logo--icon', card);
    if (icon) card.addEventListener('pointerenter', () => deployLogo(icon));
    if (!src || reducedMotion) return;
    let video = null;
    card.addEventListener('pointerenter', () => {
      if (!video) {
        video = document.createElement('video');
        Object.assign(video, { src, muted: true, loop: true, playsInline: true, preload: 'auto' });
        video.setAttribute('aria-hidden', 'true');
        media.append(video);
      }
      video.play().then(() => card.classList.add('is-playing')).catch(() => {});
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-playing');
      video?.pause();
    });
  });
}

/* ───────────── Pied de page : « relief » géant qui sort de l'écran ───────────── */
export function initFooter() {
  const giant = $('[data-giant]');
  if (!giant) return;
  const svg = $('.giant', giant);
  giant.addEventListener('pointerenter', () => (state.giantHover = true));
  giant.addEventListener('pointerleave', () => (state.giantHover = false));
  if (reducedMotion) {
    giant.style.setProperty('--depth', 3);
    return;
  }
  gsap
    .timeline({
      scrollTrigger: { trigger: giant, start: 'top 95%', end: 'bottom bottom', scrub: 0.6 },
    })
    .fromTo(svg, { yPercent: 38, opacity: 0.2 }, { yPercent: 0, opacity: 1, ease: 'none' }, 0)
    .fromTo(giant, { '--depth': 0 }, { '--depth': 3, ease: 'none' }, 0.15)
    .fromTo('.giant__dot', { y: -160 }, { y: 0, ease: 'bounce.out', duration: 0.4 }, 0.5);
}
