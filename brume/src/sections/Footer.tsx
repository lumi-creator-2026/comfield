import { useEffect, useState } from 'react'
import { useLang } from '../lib/i18n'
import { scrollTo } from '../lib/motion'
import { airbnbUrl, place } from '../lib/tokens'
import './footer.css'

type Weather = { air?: number; code?: number; wind?: number; sea?: number }

function useBredeneWeather() {
  const [w, setW] = useState<Weather>({})
  useEffect(() => {
    const ctrl = new AbortController()
    const { lat, lon } = place.coords
    const load = async () => {
      try {
        const [a, m] = await Promise.allSettled([
          fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m&timezone=Europe%2FBrussels`, { signal: ctrl.signal }).then((r) => r.json()),
          fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=51.27&longitude=2.93&current=sea_surface_temperature&timezone=Europe%2FBrussels`, { signal: ctrl.signal }).then((r) => r.json()),
        ])
        setW({
          air: a.status === 'fulfilled' ? a.value?.current?.temperature_2m : undefined,
          code: a.status === 'fulfilled' ? a.value?.current?.weather_code : undefined,
          wind: a.status === 'fulfilled' ? a.value?.current?.wind_speed_10m : undefined,
          sea: m.status === 'fulfilled' ? m.value?.current?.sea_surface_temperature : undefined,
        })
      } catch {
        /* offline: keep dashes */
      }
    }
    // fetch only when the footer is near
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) {
        load()
        io.disconnect()
      }
    }, { rootMargin: '600px' })
    const el = document.getElementById('footer')
    if (el) io.observe(el)
    return () => {
      ctrl.abort()
      io.disconnect()
    }
  }, [])
  return w
}

function useBredeneTime(locale: string) {
  const fmt = () => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Brussels' }).format(new Date())
  const [t, setT] = useState(fmt)
  useEffect(() => {
    const id = setInterval(() => setT(fmt()), 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale])
  return t
}

export function Footer() {
  const { t, lang } = useLang()
  const locale = lang === 'en' ? 'en-GB' : lang
  const time = useBredeneTime(locale)
  const w = useBredeneWeather()
  const n = (v?: number, d = 0) => (v == null ? t.footer.loading : v.toLocaleString(locale, { maximumFractionDigits: d, minimumFractionDigits: d }))

  return (
    <footer className="ft" id="footer" data-index="10" data-label="Bredene">
      <div className="ft__live">
        <div>
          <p className="eyebrow">{t.footer.time}</p>
          <p className="ft__big serif" aria-live="off">{time}</p>
        </div>
        <div>
          <p className="eyebrow">{t.footer.air}</p>
          <p className="ft__big serif">
            {n(w.air)}°<small>{w.code != null ? t.weather[w.code] ?? '' : ''}</small>
          </p>
        </div>
        <div>
          <p className="eyebrow">{t.footer.sea}</p>
          <p className="ft__big serif">{n(w.sea, 1)}°</p>
        </div>
        <div>
          <p className="eyebrow">{t.footer.wind}</p>
          <p className="ft__big serif">
            {n(w.wind)}
            <small>km/h</small>
          </p>
        </div>
      </div>
      <p className="ft__src">
        {t.footer.weather} ·{' '}
        <a className="ulink" href="https://open-meteo.com/" target="_blank" rel="noopener">
          open-meteo.com
        </a>
      </p>

      <div className="ft__mark serif" aria-hidden="true">
        Br<span className="italic">u</span>me
      </div>

      <div className="ft__bottom">
        <span>{place.coords.label}</span>
        <span>{t.footer.rights}</span>
        <a className="ulink" href={airbnbUrl(lang)} target="_blank" rel="noopener">
          Airbnb ↗
        </a>
        <button className="ulink" onClick={() => scrollTo(0)}>
          {t.footer.top} ↑
        </button>
      </div>
    </footer>
  )
}
