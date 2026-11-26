import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Wordmark, Burger, NavSheet } from '../ui/Nav'

// Version photographique quand WebGL n'est pas disponible : même parcours, en images.
const SLIDES = [
  { img: 'facade-nuit.jpg', kicker: 'La Louvière', title: 'La nuit commence ici.', cta: 'Entrer' },
  { img: 'salle.jpg', kicker: 'La salle', title: 'Lumières ambrées, banquettes, comptoir.' },
  { img: 'veranda.jpg', kicker: 'La véranda', title: 'Sous la verrière, la guinguette.' },
  { img: 'spaghetti.jpg', kicker: 'La carte', title: 'Généreux, fait maison.' },
  { img: 'toile.jpg', kicker: 'Signature', title: 'La Toile, à partager.' },
]

export default function Fallback() {
  const [i, setI] = useState(0)
  const [nav, setNav] = useState(false)
  useEffect(() => {
    if (i === 0) return
    const t = setTimeout(() => setI((n) => (n + 1 < SLIDES.length ? n + 1 : 1)), 6500)
    return () => clearTimeout(t)
  }, [i])
  return (
    <div className="fallback">
      {SLIDES.map((s, k) => (
        <div key={s.img} className={`slide ${k === i ? 'on' : ''}`}>
          <img src={`/images/${s.img}`} alt="" />
        </div>
      ))}
      <div className="hud">
        <Wordmark />
        <Burger onClick={() => setNav(true)} />
      </div>
      <div className="cap" key={i}>
        <div className="label" style={{ color: 'var(--electric)', animation: 'rise2 1s both' }}>{SLIDES[i].kicker}</div>
        <h2 style={{ animation: 'rise2 1s .15s both' }}>{SLIDES[i].title}</h2>
        <div className="row">
          {i === 0 ? (
            <button className="enter label" onClick={() => setI(1)}><span>ENTRER</span></button>
          ) : (
            <>
              <Link className="btn" to="/menu">La carte</Link>
              <Link className="btn primary" to="/reservation">Réserver</Link>
            </>
          )}
        </div>
      </div>
      {nav && <NavSheet onClose={() => setNav(false)} />}
    </div>
  )
}
