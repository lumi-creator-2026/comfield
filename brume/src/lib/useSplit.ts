import { useLayoutEffect, useState, type RefObject } from 'react'
import SplitType from 'split-type'

const fontsReady = typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve()

/**
 * Splits an element into lines/words/chars once fonts are ready.
 * Lines are wrapped in an overflow mask for reveal animations.
 */
export function useSplit(ref: RefObject<HTMLElement | null>, types: 'lines,words' | 'lines,words,chars' | 'words' | 'chars' | 'words,chars') {
  const [split, setSplit] = useState<SplitType | null>(null)
  useLayoutEffect(() => {
    let s: SplitType | null = null
    let alive = true
    fontsReady.then(() => {
      if (!alive || !ref.current) return
      s = new SplitType(ref.current, { types, lineClass: 'split-line', wordClass: 'split-word', charClass: 'split-char' })
      if (types.includes('lines')) {
        s.lines?.forEach((l) => {
          const m = document.createElement('span')
          m.className = 'line-mask'
          l.parentNode?.insertBefore(m, l)
          m.appendChild(l)
        })
      }
      setSplit(s)
    })
    return () => {
      alive = false
      s?.revert()
    }
  }, [ref, types])
  return split
}
