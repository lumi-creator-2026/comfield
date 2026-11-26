import { useState } from 'react'
import Layout from './Layout'
import { CATEGORIES, RESTAURANT_TABS, byCat, formatPrice } from '../data/menu'
import { Thumb, DishCard } from '../ui/Menu'

const SECTIONS = [...RESTAURANT_TABS.slice(0, 3), 'cocktails', 'creations', 'vins', 'boissons']

export default function MenuPage() {
  const [tab, setTab] = useState('plats')
  const [dish, setDish] = useState(null)
  return (
    <Layout>
      <section className="section" style={{ paddingTop: '8vh' }}>
        <div className="label" style={{ color: 'var(--rose)' }}>La carte</div>
        <h2>À table.</h2>
        <p className="lead">Cuisine de brasserie faite maison, cocktails au comptoir. Les allergènes sont indiqués sur chaque fiche ; n’hésitez pas à nous signaler toute intolérance.</p>
        <div className="tabs" role="tablist" style={{ marginTop: 34 }}>
          {SECTIONS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
              {CATEGORIES[t]}
            </button>
          ))}
        </div>
        <div className="menu-grid" key={tab}>
          {byCat(tab).map((d, i) => (
            <button key={d.id} className="mcard" onClick={() => setDish(d)} style={{ animation: `rise2 .8s ${i * 0.06}s var(--ease) both` }}>
              <div className="ph"><Thumb dish={d} className="" /></div>
              <div className="b">
                {d.signature && <span className="sig">Signature</span>}
                <div className="row">
                  <span className="n">{d.name}</span>
                  <span>{formatPrice(d.price)}</span>
                </div>
                <div className="d">{d.desc}</div>
              </div>
            </button>
          ))}
        </div>
        <p className="note" style={{ marginTop: 40 }}>Prix TVA comprise. Carte susceptible d’évoluer selon les saisons et les arrivages.</p>
      </section>
      {dish && (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setDish(null)}>
          <DishCard dish={dish} onClose={() => setDish(null)} />
        </div>
      )}
    </Layout>
  )
}
