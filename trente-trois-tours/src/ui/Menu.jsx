import { useEffect, useState } from 'react'
import { CATEGORIES, byCat, formatPrice } from '../data/menu'

const LABEL_COLORS = { entrees: '#c8102e', plats: '#c8102e', desserts: '#d9a441', boissons: '#3d7bff', vins: '#7a1530', cocktails: '#ff4d6d', creations: '#3d7bff' }

// Photo du plat, ou étiquette de vinyle si pas encore photographié
export function Thumb({ dish, className = 'thumb', big = false }) {
  if (dish.img)
    return <img className={big ? 'photo' : className} src={`/images/${dish.img}`} alt={dish.name} loading="lazy" style={dish.imgPos ? { objectPosition: dish.imgPos } : undefined} />
  return (
    <div className={big ? 'vlabel' : `vlabel ${className}`} style={{ '--lc': LABEL_COLORS[dish.cat] }} aria-hidden>
      <b>33</b>
    </div>
  )
}

export function DishCard({ dish, onClose, inline = false }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <article className="dish-card panel" key={dish.id} role="dialog" aria-label={dish.name} style={inline ? undefined : undefined}>
      <button className="close" onClick={onClose} aria-label="Fermer">✕</button>
      <Thumb dish={dish} big />
      <div className="body">
        <span className="p">{formatPrice(dish.price)}</span>
        {dish.signature && <span className="sig">Signature de la maison</span>}
        {dish.mocktail && <span className="sig">Sans alcool</span>}
        <h3>{dish.name}</h3>
        <p>{dish.desc}</p>
        {dish.ingredients?.length > 0 && (
          <>
            <div className="label" style={{ color: 'var(--cream-dim)', fontSize: 9 }}>Ingrédients</div>
            <ul className="chips">{dish.ingredients.map((i) => <li key={i}>{i}</li>)}</ul>
          </>
        )}
        <div className="label" style={{ color: 'var(--cream-dim)', fontSize: 9 }}>Allergènes</div>
        {dish.allergens?.length ? (
          <ul className="chips al">{dish.allergens.map((i) => <li key={i}>{i}</li>)}</ul>
        ) : (
          <p style={{ marginTop: 8 }}>Aucun allergène majeur déclaré.</p>
        )}
      </div>
    </article>
  )
}

// Carte flottante (dans la scène 3D)
export function MenuPanel({ tabs, title, kicker, onClose }) {
  const [tab, setTab] = useState(tabs[0])
  const [dish, setDish] = useState(null)
  return (
    <>
      <aside className="menu-panel panel" aria-label="La carte">
        <button className="close" onClick={onClose} aria-label="Fermer la carte">✕</button>
        <div className="menu-head">
          <div className="label">{kicker}</div>
          <h2>{title}</h2>
          <div className="tabs" role="tablist">
            {tabs.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => (setTab(t), setDish(null))}>
                {CATEGORIES[t]}
              </button>
            ))}
          </div>
        </div>
        <ul className="dishes">
          {(tab === 'boissons' && !tabs.includes('vins') ? [...byCat('boissons'), ...byCat('vins')] : tab === 'cocktails' && !tabs.includes('creations') ? [...byCat('creations'), ...byCat('cocktails')] : byCat(tab)).map((d) => (
            <li key={d.id}>
              <button className={`dish ${dish?.id === d.id ? 'on' : ''}`} onClick={() => setDish(d)}>
                <Thumb dish={d} />
                <span>
                  {d.signature && <span className="sig">Signature</span>}
                  <span className="name">{d.name}</span>
                  <span className="desc" style={{ display: 'block' }}>{d.desc}</span>
                </span>
                <span className="price">{formatPrice(d.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {dish && <DishCard dish={dish} onClose={() => setDish(null)} />}
    </>
  )
}
