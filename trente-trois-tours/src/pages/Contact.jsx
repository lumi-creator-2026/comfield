import Layout from './Layout'
import { INFO } from '../data/info'

export default function Contact() {
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Trente Trois Tours La Louvière')}`
  return (
    <Layout>
      <section className="section" style={{ paddingTop: '8vh' }}>
        <div className="label" style={{ color: 'var(--rose)' }}>Contact</div>
        <h2>Nous trouver.</h2>
        <div className="contact-grid" style={{ marginTop: 30 }}>
          <div>
            <div className="label" style={{ color: 'var(--cream-dim)' }}>Adresse</div>
            <a className="big-link" href={maps} target="_blank" rel="noreferrer">
              {INFO.address}
              <br />
              {INFO.postal}
            </a>
            <div className="label" style={{ color: 'var(--cream-dim)' }}>Téléphone</div>
            <a className="big-link" href={`tel:${INFO.phone.replace(/[^+\d]/g, '')}`}>{INFO.phone}</a>
            <div className="label" style={{ color: 'var(--cream-dim)' }}>E-mail</div>
            <a className="big-link" href={`mailto:${INFO.email}`}>{INFO.email}</a>
          </div>
          <div>
            <div className="label" style={{ color: 'var(--cream-dim)' }}>Horaires</div>
            <ul className="hours">
              {INFO.hours.map(([d, h]) => (
                <li key={d}><span>{d}</span><span>{h}</span></li>
              ))}
            </ul>
            <p className="note">{INFO.kitchen}</p>
            <figure className="frame" style={{ margin: '40px 0 0' }}>
              <img src="/images/facade-jour.jpg" alt="La façade et la terrasse" loading="lazy" style={{ aspectRatio: '16/10' }} />
            </figure>
          </div>
        </div>
      </section>
    </Layout>
  )
}
