/** Découpe le texte d'un élément en lignes réelles (mesurées), chacune dans un masque. */
export function splitLines(el: HTMLElement): HTMLElement[] {
  const original = el.dataset.text ?? el.textContent ?? ''
  el.dataset.text = original
  const words = original.split(/\s+/).filter(Boolean)
  el.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ')
  const spans = Array.from(el.querySelectorAll<HTMLElement>('.w'))
  const lines: string[][] = []
  let top = -1
  spans.forEach((s) => {
    if (lines.length === 0 || Math.abs(s.offsetTop - top) > 2) {
      lines.push([])
      top = s.offsetTop
    }
    lines[lines.length - 1].push(s.textContent ?? '')
  })
  // Texte lisible par les lecteurs d'écran ; les lignes animées sont décoratives.
  const sr = document.createElement('span')
  sr.className = 'sr-only'
  sr.textContent = original
  el.innerHTML = lines
    .map((l) => `<span class="line" aria-hidden="true"><span class="line-in">${l.join(' ')}</span></span>`)
    .join('')
  el.prepend(sr)
  return Array.from(el.querySelectorAll<HTMLElement>('.line-in'))
}
