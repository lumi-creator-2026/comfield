import { createContext, useContext, type ReactNode } from 'react'
import { DICT, type Dict, type Lang } from './dict'

export const detectLang = (): Lang =>
  typeof location !== 'undefined' && location.pathname.startsWith('/nl') ? 'nl' : 'fr'

const Ctx = createContext<{ lang: Lang; t: Dict }>({ lang: 'fr', t: DICT.fr })

export function I18nProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <Ctx.Provider value={{ lang, t: DICT[lang] }}>{children}</Ctx.Provider>
}
export const useI18n = () => useContext(Ctx)
export type { Lang }
