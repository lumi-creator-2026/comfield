import { useEffect, useState } from 'react'
import { Badge } from '../components/Logo'
import { asset } from '../lib/asset'
import Reveal from '../components/Reveal'
import Reservation from '../components/Reservation'
import { MENU } from '../data/menu'
import { DRINKS } from '../data/drinks'
import { INFO, MAPS_QUERY } from '../data/info'

const NAV = [
  ['#maison', 'La maison'],
  ['#carte', 'La carte'],
  ['#lieux', 'Les lieux'],
  ['#horaires', 'Horaires'],
  ['#acces', 'Accès'],
]

const img = (f) => asset(`images/${f}`)

function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
  }, [open])
  return (
    <header className={`hdr ${scrolled ? 'solid' : ''} ${open ? 'open' : ''}`}>
      <a href="#top" className="hdr-logo" aria-label="Trente Trois Tours — haut de page">
        <Badge size={52} />
        <span className="hdr-name">
          Trente Trois Tours
          <small>by Stefano</small>
        </span>
      </a>
      <nav className="hdr-nav" aria-label="Navigation principale">
        {NAV.map(([h, l]) => (
          <a key={h} href={h} onClick={() => setOpen(false)}>{l}</a>
        ))}
        <a href="#visite" className="nav-xp">Visite immersive</a>
        <a className="btn btn-orange sm" href="#reserver" onClick={() => setOpen(false)}>Réserver</a>
      </nav>
      <button className="hdr-burger" aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <i /><i />
      </button>
    </header>
  )
}

function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero-text">
        <p className="kicker">Grillades au feu de bois · Pâtes maison · Bar</p>
        <h1 className="hero-title" aria-label="Trente Trois Tours">
          <span>Trente</span>
          <span>Trois</span>
          <span>Tours</span>
        </h1>
        <p className="hero-by">by Stefano</p>
        <p className="hero-lead">
          Une brasserie de quartier sur la Place Communale de La Louvière.
          Le feu de bois, les assiettes généreuses, et un verre en terrasse.
        </p>
        <div className="hero-cta">
          <a className="btn btn-orange" href="#reserver">Réserver une table</a>
          <a className="btn btn-line" href="#visite">Entrer dans le restaurant</a>
        </div>
        <address className="hero-addr">
          {INFO.street} — {INFO.city} · <a href={INFO.phoneHref}>{INFO.phone}</a>
        </address>
      </div>
      <div className="hero-visual">
        <figure className="hero-photo main">
          <img src={img('facade-jour.jpg')} alt="La façade et la terrasse de Trente Trois Tours, Place Communale" fetchPriority="high" />
        </figure>
        <figure className="hero-photo small">
          <img src={img('spaghetti-argentique.jpg')} alt="Spaghetti bolognaise maison" />
        </figure>
        <Badge size={150} spin className="hero-badge" />
      </div>
    </section>
  )
}

function Ticker() {
  const words = ['Grillades au feu de bois', 'Place Communale 12', 'Pâtes maison', 'La Louvière', 'Terrasse', 'Bar']
  const row = words.map((w, i) => (
    <span key={i}>
      {w}
      <b aria-hidden>✶</b>
    </span>
  ))
  return (
    <div className="ticker" aria-hidden>
      <div className="ticker-track">{row}{row}{row}</div>
    </div>
  )
}

function Maison() {
  return (
    <section className="maison" id="maison">
      <Reveal className="maison-head">
        <p className="eyebrow">La maison</p>
        <h2 className="deco">Bienvenue chez Stefano</h2>
      </Reveal>
      <div className="maison-grid">
        <Reveal className="maison-copy">
          <p className="big">
            Trente trois tours, c’est la vitesse d’un vinyle.
            Ici, on prend le temps : la braise qui chauffe, la sauce qui mijote, la tablée qui s’agrandit.
          </p>
          <p>
            Brochettes d’agneau à la pièce, cailles et espadon grillés au feu de bois, spaghetti et lasagne maison :
            une cuisine simple et franche, servie avec des frites et une salade fraîche.
            Le bar reste ouvert jusqu’à minuit, du mardi au samedi.
          </p>
          <a className="link-arrow" href="#carte">Découvrir la carte</a>
        </Reveal>
        <Reveal className="maison-photos" delay={120}>
          <figure className="ph ph-a">
            <img src={img('salle.jpg')} alt="La salle : long comptoir en bois, suspensions orange et murs de cadres" loading="lazy" />
            <figcaption>La salle & le comptoir</figcaption>
          </figure>
          <figure className="ph ph-b">
            <img src={img('brochettes-agneau-aperitif.jpg')} alt="Brochettes d’agneau et spritz" loading="lazy" />
          </figure>
        </Reveal>
      </div>
    </section>
  )
}

function Carte() {
  const firstImg = 'spaghetti.jpg'
  const [shown, setShown] = useState({ img: firstImg, name: 'Spaghetti bolognaise maison', price: '16€00' })
  return (
    <section className="carte paper" id="carte">
      <div className="carte-grid">
        <div className="carte-sheet">
          <Reveal className="carte-head">
            <h2 className="deco xl">Menu</h2>
            <p className="carte-sub">Cuisine ouverte de 18h à 22h</p>
          </Reveal>
          {MENU.map((sec, si) => (
            <Reveal key={sec.id} className="carte-sec" delay={si * 60}>
              <h3>{sec.title}</h3>
              <ul>
                {sec.items.map((it, i) =>
                  it.note ? (
                    <li key={i} className="note">{it.note}</li>
                  ) : (
                    <li
                      key={i}
                      className={`item ${it.img ? 'has-img' : ''} ${shown.name === it.name ? 'on' : ''}`}
                      tabIndex={it.img ? 0 : -1}
                      onMouseEnter={() => it.img && setShown(it)}
                      onFocus={() => it.img && setShown(it)}
                    >
                      {it.img && <img className="item-thumb" src={img(it.img)} alt="" loading="lazy" />}
                      <span className="item-name">
                        {it.name}
                        {it.sub && <em> ({it.sub})</em>}
                        {it.desc && <small>{it.desc}</small>}
                      </span>
                      <span className="dots" aria-hidden />
                      <span className="item-price">
                        {it.price}
                        {it.unit && <small>{it.unit}</small>}
                      </span>
                    </li>
                  )
                )}
              </ul>
              {sec.footnote && <p className="note">{sec.footnote}</p>}
            </Reveal>
          ))}
          <Reveal className="carte-head drinks-head">
            <h2 className="deco xl">Boissons</h2>
            <p className="carte-sub">Au comptoir de 14h à minuit</p>
          </Reveal>
          <div className="drinks-grid">
            {DRINKS.map((sec, si) => (
              <Reveal key={sec.id} className="carte-sec" delay={(si % 2) * 60}>
                <h3>{sec.title}</h3>
                <ul>
                  {sec.items.map((it) => (
                    <li key={it.name} className="item">
                      <span className="item-name">{it.name}</span>
                      <span className="dots" aria-hidden />
                      <span className="item-price">{it.price}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
          <p className="carte-legal">Prix TVA comprise. Une allergie ? Dites-le-nous à la commande.</p>
        </div>
        <aside className="carte-visual" aria-live="polite">
          <figure className="polaroid" key={shown.img}>
            <img src={img(shown.img)} alt={shown.name} />
            <figcaption>
              <span>{shown.name}</span>
              <b>{shown.price}{shown.unit || ''}</b>
            </figcaption>
          </figure>
          <p className="carte-tip">Survolez un plat pour le voir</p>
        </aside>
      </div>
    </section>
  )
}

function Signature() {
  return (
    <section className="signature">
      <Reveal className="sig-photo">
        <img src={img('planche-antipasto.jpg')} alt="La planche antipasto servie sur une toile de peintre posée sur un chevalet" loading="lazy" />
      </Reveal>
      <Reveal className="sig-text" delay={120}>
        <p className="eyebrow light">La signature</p>
        <h2 className="deco light">La planche antipasto</h2>
        <p>
          Servie sur une toile de peintre, posée sur son chevalet : fromage frais aux herbes,
          salami, chorizo, jambon cru et coppa, basilic et ciboulette. Une œuvre qui se partage.
        </p>
        <p className="sig-price">18€00</p>
        <a className="btn btn-paper" href="#reserver">Réserver pour la goûter</a>
      </Reveal>
    </section>
  )
}

function Lieux() {
  const places = [
    { img: 'salle.jpg', t: 'La salle', d: 'Le long comptoir en bois, les suspensions orange et les murs couverts de cadres.' },
    { img: 'veranda.jpg', t: 'La véranda', d: 'Sous la verrière et la guirlande guinguette : l’endroit des grandes tablées.' },
    { img: 'facade-jour.jpg', t: 'La terrasse', d: 'Sur la Place Communale, au soleil de fin de journée.' },
  ]
  return (
    <section className="lieux" id="lieux">
      <Reveal className="lieux-head">
        <p className="eyebrow">Les lieux</p>
        <h2 className="deco">Trois façons de s’attabler</h2>
      </Reveal>
      <div className="lieux-grid">
        {places.map((p, i) => (
          <Reveal as="figure" key={p.t} className="lieu" delay={i * 120}>
            <div className="lieu-img">
              <img src={img(p.img)} alt={p.t} loading="lazy" />
            </div>
            <figcaption>
              <span className="lieu-n">0{i + 1}</span>
              <h3>{p.t}</h3>
              <p>{p.d}</p>
            </figcaption>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function Galerie() {
  const shots = [
    ['cotes-agneau.jpg', 'Assiette de côtes d’agneau, frites et salade'],
    ['brochettes-agneau.jpg', 'Brochettes d’agneau au feu de bois'],
    ['scampis.jpg', 'Brochette de scampis'],
    ['lasagne.jpg', 'Lasagne maison'],
    ['cailles.jpg', 'Grillade au feu de bois'],
    ['facade-nuit.jpg', 'La façade, le soir'],
  ]
  return (
    <section className="galerie" aria-label="Galerie">
      {shots.map(([f, a], i) => (
        <Reveal as="figure" key={f} className={`g g${i}`} delay={(i % 3) * 90}>
          <img src={img(f)} alt={a} loading="lazy" />
        </Reveal>
      ))}
    </section>
  )
}

function Horaires() {
  const today = new Date().getDay() // 0 = dimanche
  const idx = (today + 6) % 7
  return (
    <section className="horaires paper" id="horaires">
      <div className="hor-inner">
        <Reveal className="hor-head">
          <h2 className="deco xl">Nos horaires</h2>
        </Reveal>
        <Reveal className="hor-board">
          <Badge size={300} className="hor-watermark" />
          <ul>
            {INFO.hours.map((h, i) => (
              <li key={h.day} className={i === idx ? 'today' : ''}>
                <span className="d">{h.day}</span>
                <span className={h.h ? 'h' : 'h closed'}>{h.h || 'Fermé'}</span>
              </li>
            ))}
          </ul>
          <p className="hor-kitchen">{INFO.kitchen}</p>
        </Reveal>
      </div>
    </section>
  )
}

function Reserver() {
  return (
    <section className="reserver" id="reserver">
      <div className="res-photo">
        <img src={img('facade-nuit.jpg')} alt="" loading="lazy" />
      </div>
      <Reveal className="res-card paper">
        <p className="eyebrow">Réservation</p>
        <h2 className="deco">Votre table chez Stefano</h2>
        <p className="res-intro">Du mardi au samedi, service en cuisine de 18h à 22h. Par téléphone : <a href={INFO.phoneHref}>{INFO.phone}</a>.</p>
        <Reservation />
      </Reveal>
    </section>
  )
}

// Dans une page intégrée (aperçu), les cartes Google ne peuvent pas s'afficher : on met un lien.
const embedded = (() => {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
})()

function Acces() {
  const q = encodeURIComponent(MAPS_QUERY)
  return (
    <section className="acces" id="acces">
      <Reveal className="acces-text">
        <p className="eyebrow">Accès</p>
        <h2 className="deco">Place Communale</h2>
        <address>
          <strong>{INFO.street}</strong>
          <br />
          {INFO.city}
          <br />
          {INFO.country}
        </address>
        <div className="acces-links">
          <a className="btn btn-green" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noreferrer">Itinéraire</a>
          <a className="btn btn-orange" href={INFO.phoneHref}>{INFO.phone}</a>
          <a className="btn btn-line" href={INFO.instagram} target="_blank" rel="noreferrer">{INFO.instagramHandle}</a>
        </div>
      </Reveal>
      <div className="acces-map">
        {embedded ? (
          <a className="map-card" href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noreferrer">
            <img src={img('facade-jour.jpg')} alt="" loading="lazy" />
            <span>Voir sur Google Maps →</span>
          </a>
        ) : (
          <iframe title="Plan d’accès — Place Communale 12, La Louvière" src={`https://www.google.com/maps?q=${q}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        )}
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="ftr">
      <Badge size={96} />
      <div className="ftr-col">
        <strong>Trente Trois Tours by Stefano</strong>
        <span>{INFO.street}, {INFO.city}</span>
        <a href={INFO.phoneHref}>{INFO.phone}</a>
      </div>
      <div className="ftr-col">
        <span>Mardi — samedi · 14h — 00h</span>
        <span>Cuisine 18h — 22h</span>
      </div>
      <div className="ftr-col">
        <a href={INFO.instagram} target="_blank" rel="noreferrer">Instagram {INFO.instagramHandle}</a>
        <span className="credit">Photos : Maison Dorée & la maison</span>
      </div>
    </footer>
  )
}

export default function Site() {
  return (
    <>
      <a className="skip" href="#carte">Aller à la carte</a>
      <Header />
      <main>
        <Hero />
        <Ticker />
        <Maison />
        <Carte />
        <Signature />
        <Lieux />
        <Galerie />
        <Horaires />
        <Reserver />
        <Acces />
      </main>
      <Footer />
      <a className="fab" href="#reserver">Réserver</a>
    </>
  )
}
