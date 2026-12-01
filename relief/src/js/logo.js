import { reducedMotion } from './env.js';

/** Les 6 couches de l'icône se déploient depuis le coin haut-gauche (décalage 40 ms). */
export function deployLogo(svg) {
  if (!svg || reducedMotion) return;
  svg.classList.remove('is-deploying');
  void svg.getBoundingClientRect(); // relance l'animation CSS
  svg.classList.add('is-deploying');
}

export function initLogoHover() {
  document.querySelectorAll('[data-logo]').forEach((link) => {
    const svg = link.querySelector('.logo');
    let busy = false;
    const play = () => {
      if (busy) return;
      busy = true;
      deployLogo(svg);
      setTimeout(() => (busy = false), 650);
    };
    link.addEventListener('mouseenter', play);
    link.addEventListener('focus', play);
  });
}
