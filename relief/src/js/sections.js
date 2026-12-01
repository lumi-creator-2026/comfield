import { gsap, ScrollTrigger, lenis } from './scroll.js';
import { $, $$, clamp, reducedMotion } from './env.js';
import { state } from './state.js';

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
    .to(
      inners,
      {
        y: 0,
        duration: 1.1,
        stagger: 0.06,
        onComplete: () => $$('.word', title).forEach((w) => w.classList.add('is-open')),
      },
      0.05
    )
    .to(fades.slice(1), { opacity: 1, y: 0, duration: 0.9, stagger: 0.1 }, 0.55);

  // extrusion qui respire au défilement (mise à jour par paliers : peu de repeints)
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

/* ───────────── Ligne de crête : les mots suivent le relief et accélèrent avec le défilement ───────────── */
export function initRidge() {
  const tp = $('[data-ridge-text]');
  if (!tp) return;
  const base = tp.textContent;
  const svg = tp.ownerSVGElement;

  // longueur d'une répétition du texte, mesurée une seule fois
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  probe.setAttribute('class', 'ridge__text');
  probe.textContent = base;
  svg.append(probe);
  const one = probe.getComputedTextLength() || 4000;
  probe.remove();
  tp.textContent = base.repeat(3);
  if (reducedMotion) return;

  let x = 0;
  let boost = 0;
  let dir = 1;
  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(svg);
  gsap.ticker.add((_, dtMs) => {
    if (!visible) return;
    const dt = dtMs / 1000;
    const v = lenis ? lenis.velocity : 0;
    if (Math.abs(v) > 0.5) dir = v > 0 ? 1 : -1;
    boost += (Math.min(Math.abs(v) * 0.9, 30) - boost) * Math.min(1, dt * 6);
    x = (x + dir * 90 * (1 + boost) * dt) % one;
    if (x < 0) x += one;
    tp.setAttribute('startOffset', (-x).toFixed(1));
  });
}

/* ───────────── Manifeste : chaque mot se colore au fil du défilement ───────────── */
export function initManifesto() {
  const el = $('[data-scrub-words]');
  if (!el) return;
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute('aria-label', el.textContent.trim());
  el.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  if (reducedMotion) return;
  gsap.to($$('.w', el), {
    opacity: 1,
    ease: 'none',
    stagger: 0.1,
    scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.4 },
  });
}

/* ───────────── Méthode : le sentier se trace, chaque étape s'allume à son passage ───────────── */
export function initMethod() {
  const section = $('[data-method]');
  if (!section) return;
  const path = $('#trail-path', section);
  const walk = $('[data-trail-walk]', section);
  const stops = $$('[data-step]', section);

  // place chaque étape sur le sentier (coordonnées en % de la zone du sentier)
  const vb = path.ownerSVGElement.viewBox.baseVal;
  const L = path.getTotalLength();
  stops.forEach((s) => {
    const pt = path.getPointAtLength(+s.dataset.at * L);
    s.style.setProperty('--x', `${(pt.x / vb.width) * 100}%`);
    s.style.setProperty('--y', `${(pt.y / vb.height) * 100}%`);
    if (pt.x / vb.width > 0.72) s.classList.add('is-left');
  });

  const hiker = $('[data-trail-hiker]', section);
  const light = (p) => {
    state.methodProgress = p;
    walk.style.strokeDashoffset = String(1 - p);
    stops.forEach((s) => s.classList.toggle('is-active', p >= +s.dataset.at - 0.03));
    // le marcheur avance au bout du tracé
    if (hiker) {
      const pt = path.getPointAtLength(clamp(p, 0, 1) * L);
      hiker.style.setProperty('--hx', (pt.x / vb.width).toFixed(4));
      hiker.style.setProperty('--hy', (pt.y / vb.height).toFixed(4));
    }
  };
  if (reducedMotion) {
    light(1);
    return;
  }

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
          end: '+=160%',
          pin: $('.method__pin', section),
          scrub: 0.5,
          anticipatePin: 1,
          onUpdate: (s) => light(clamp(s.progress * 1.06, 0, 1)),
        });
      } else {
        ScrollTrigger.create({
          trigger: $('.trail', section),
          start: 'top 75%',
          end: 'bottom 55%',
          scrub: 0.4,
          onUpdate: (s) => light(s.progress),
        });
      }
    }
  );
}

/* ───────────── Réalisations : galerie à l'horizontale + aperçu vidéo au survol ───────────── */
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

  const section = $('[data-work]');
  const track = $('[data-work-track]');
  if (!section || !track || reducedMotion) return;
  // sur grand écran : la section s'épingle et la galerie défile à l'horizontale
  gsap.matchMedia().add('(min-width: 960px) and (min-height: 620px)', () => {
    const distance = () => Math.max(0, track.scrollWidth - track.parentElement.clientWidth);
    const slide = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      // arrondi au pixel : à l'arrêt, le texte des cartes reste parfaitement net
      modifiers: { x: (x) => `${Math.round(parseFloat(x))}px` },
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: $('.work__pin', section),
        scrub: 0.6,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });
    // parallaxe : chaque aperçu glisse dans son cadre pendant la traversée
    $$('[data-project]', track).forEach((card) => {
      gsap.fromTo(
        $('.project__media', card),
        { '--px': '-2.5%' },
        {
          '--px': '2.5%',
          ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: slide, start: 'left right', end: 'right left', scrub: true },
        }
      );
    });
  });
}

/* ───────────── Services : la couche recouverte recule et s'assombrit ───────────── */
export function initStrata() {
  if (reducedMotion) return;
  const strata = $$('.stratum');
  strata.forEach((el, i) => {
    const next = strata[i + 1];
    if (!next) return;
    gsap.to(el, {
      scale: 0.95,
      '--shade': 0.32,
      ease: 'none',
      scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 30%', scrub: true },
    });
  });
}

/* ───────────── Offres : les montagnes poussent du sol, les prix défilent ───────────── */
export function initPeaks() {
  const peaks = $('.peaks');
  if (!peaks || reducedMotion) return;
  const mounts = $$('.peak__mount', peaks);
  const nums = $$('[data-count]', peaks);
  const nf = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 0 });
  const fmt = (n) => `${nf.format(Math.round(n)).replace(/\s/g, ' ')} €`;
  gsap.set(mounts.flatMap((m) => [...m.children]), { scaleY: 0 });
  ScrollTrigger.create({
    trigger: peaks,
    start: 'top 75%',
    once: true,
    onEnter: () => {
      mounts.forEach((m, i) => {
        gsap.to([...m.children], { scaleY: 1, duration: 0.9, ease: 'back.out(1.6)', stagger: 0.12, delay: i * 0.15 });
      });
      nums.forEach((el, i) => {
        const target = +el.dataset.count;
        const o = { v: 0 };
        gsap.to(o, {
          v: target,
          duration: 1.4,
          delay: 0.2 + i * 0.15,
          ease: 'power3.out',
          onUpdate: () => (el.textContent = fmt(o.v)),
          onComplete: () => (el.textContent = fmt(target)),
        });
      });
    },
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
