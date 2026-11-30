import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nProvider, detectLang } from './i18n'
import App from './App'
import './styles/global.css'

const root = createRoot(document.getElementById('root')!)
const params = new URLSearchParams(location.search)

if (import.meta.env.DEV && params.has('render')) {
  // Studio de rendu (dev uniquement) : génère les visuels 3D de remplacement.
  import('./three/render/RenderStudio').then(({ default: RenderStudio }) => root.render(<RenderStudio shot={params.get('render')!} />))
} else {
  root.render(
    <StrictMode>
      <I18nProvider lang={detectLang()}>
        <App />
      </I18nProvider>
    </StrictMode>,
  )
}
