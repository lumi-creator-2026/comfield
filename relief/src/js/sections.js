import { gsap, ScrollTrigger, lenis } from './scroll.js';
import { $, $$, clamp, finePointer, reducedMotion } from './env.js';
import { state } from './state.js';

/* ───────────── Titre du hero : révélé ligne par ligne (masque + easing expo) ───────────── */
/**
 * Découpe le titre en lignes visuelles (celles que le navigateur a réellement
 * composées) : chaque ligne glisse hors d'un masque. Le texte reste un texte
 * (même H1, mêmes mots, dans l'ordre). Au premier redimensionnement après
 * l'entrée, le titre retrouve sa structure d'origine et se recompose librement.
 */
function splitLines(title) {
  const original = title.innerHTML;
  const groups = [];
  title.querySelectorAll('.hero__line').forEach((block) => {
    const accent = block.classList.contains('hero__line--accent');
    const words = block.textContent.trim().split(/\s+/);
    block.textContent = '';
    const spans = words.map((w, i) => {
      const sp = document.createElement('span');
      sp.className = 'hl-word';
      sp.textContent = w;
      block.append(sp);
      if (i < words.length - 1) block.append(' ');
      return sp;
    });
    // regroupe les mots par ligne affichée
    let top = null;
    let cur = null;
    spans.forEach((sp) => {
      if (sp.offsetTop !== top) {
        top = sp.offsetTop;
        cur = { block, accent, words: [] };
        groups.push(cur);
      }
      cur.words.push(sp.textContent);
    });
  });
  // reconstruit : une ligne = un masque + son contenu
  const inners = [];
  title.querySelectorAll('.hero__line').forEach((block) => (block.textContent = ''));
  groups.forEach((g) => {
    const mask = document.createElement('span');
    mask.className = 'hl-mask';
    const inner = document.createElement('span');
    inner.className = 'hl-inner';
    inner.textContent = g.words.join(' ');
    mask.append(inner);
    if (g.block.childNodes.length) g.block.append(' ');
    g.block.append(mask);
    inners.push(inner);
  });
  return { inners, restore: () => (title.innerHTML = original) };
}

export function heroIntro({ delay = 0 } = {}) {
  const title = $('[data-split]');
  if (!title) return;
  const fades = $$('[data-hero-fade]');
  title.style.animation = 'none';
  if (reducedMotion) {
    title.classList.add('is-in');
    gsap.set(fades, { clipPath: 'none', y: 0 });
    return;
  }
  const { inners, restore } = splitLines(title);
  gsap.set(inners, { yPercent: 118 });
  title.classList.add('is-in');
  const tl = gsap
    .timeline({ delay })
    .to(inners, { yPercent: 0, duration: 1.15, ease: 'expo.out', stagger: 0.11 }, 0)
    .fromTo(
      fades,
      { clipPath: 'inset(0% 0% 100% 0%)', y: 24 },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        y: 0,
        duration: 1,
        ease: 'expo.out',
        stagger: 0.08,
        // l'élément garde son état final (la classe prend le relais du style initial), puis on nettoie
        onComplete() {
          this.targets().forEach((el) => el.classList.add('is-shown'));
          gsap.set(this.targets(), { clearProps: 'clipPath,transform' });
        },
      },
      0.42
    );
  // après l'entrée, un changement de largeur rend au titre sa composition naturelle
  let w = innerWidth;
  const onResize = () => {
    if (innerWidth === w) return;
    w = innerWidth;
    tl.progress(1);
    restore();
    window.removeEventListener('resize', onResize);
  };
  window.addEventListener('resize', onResize);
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
    state.method = p;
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
// le défilement horizontal (cartes HTML) ; le monde 3D le remplace par ses vitrines (releaseWork)
const workMM = gsap.matchMedia();
export function releaseWork() {
  workMM.revert();
}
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

  // sans WebGL : l'aperçu s'agrandit jusqu'au plein écran (FLIP), puis le projet s'ouvre
  section.addEventListener(
    'click',
    (e) => {
      const card = e.target.closest('[data-project][data-poster]');
      const rootCls = document.documentElement.classList;
      if (!card || e.defaultPrevented || rootCls.contains('has-gallery') || rootCls.contains('has-vitrines')) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || card.target === '_blank') return;
      const img = $('.project__media img', card);
      if (!img) return;
      e.preventDefault();
      const r = img.getBoundingClientRect();
      const ghost = img.cloneNode();
      ghost.className = 'project-ghost';
      Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      document.body.append(ghost);
      document.documentElement.classList.add('is-opening');
      gsap.to(ghost, {
        left: 0,
        top: 0,
        width: innerWidth,
        height: innerHeight,
        borderRadius: 0,
        duration: 1.15,
        ease: 'expo.inOut',
        onComplete: () => (location.href = card.href),
      });
      // retour arrière depuis le cache : la page revient sans l'aperçu agrandi
      window.addEventListener(
        'pageshow',
        () => {
          ghost.remove();
          document.documentElement.classList.remove('is-opening');
        },
        { once: true }
      );
    },
    true
  );
  // sur grand écran : la section s'épingle et la galerie défile à l'horizontale
  workMM.add('(min-width: 960px) and (min-height: 620px)', () => {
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

/* ───────────── Pied de page : « relief » géant qui sort de l'écran ───────────── */
/**
 * Le mot géant est fait de six couches posées l'une derrière l'autre. Quand
 * la souris bouge, on « tourne la tête » : la face avance vers la main, les
 * couches profondes glissent dans l'autre sens, d'autant plus qu'elles sont
 * loin. Le point du « i », posé au-dessus de tout, bouge le plus.
 */
export function initFooter() {
  const giant = $('[data-giant]');
  if (!giant) return;
  const svg = $('.giant', giant);
  if (reducedMotion) {
    giant.style.setProperty('--depth', 3);
    return;
  }
  if (finePointer) {
    const target = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    let near = false;
    let settled = true;
    new IntersectionObserver(([e]) => (near = e.isIntersecting)).observe(giant);
    window.addEventListener(
      'pointermove',
      (e) => {
        if (!near || e.pointerType !== 'mouse') return;
        const r = svg.getBoundingClientRect();
        target.x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1);
        target.y = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1);
        settled = false;
      },
      { passive: true }
    );
    document.addEventListener('mouseleave', () => {
      target.x = target.y = 0;
      settled = false;
    });
    gsap.ticker.add((_, dt) => {
      if (settled) return;
      const k = 1 - Math.pow(1 - 0.08, dt / 16.67);
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      if (Math.abs(target.x - cur.x) < 0.001 && Math.abs(target.y - cur.y) < 0.001) settled = true;
      giant.style.setProperty('--mx', cur.x.toFixed(4));
      giant.style.setProperty('--my', cur.y.toFixed(4));
    });
  }
  gsap
    .timeline({
      scrollTrigger: { trigger: giant, start: 'top 95%', end: 'bottom bottom', scrub: 0.6 },
    })
    .fromTo(svg, { yPercent: 38, opacity: 0.2 }, { yPercent: 0, opacity: 1, ease: 'none' }, 0)
    .fromTo(giant, { '--depth': 0 }, { '--depth': 3, ease: 'none' }, 0.15)
    .fromTo('.giant__dot', { y: -160 }, { y: 0, ease: 'bounce.out', duration: 0.4 }, 0.5);
}
