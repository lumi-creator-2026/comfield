import { Link } from 'react-router-dom'
import Layout from './Layout'

export default function Restaurant() {
  return (
    <Layout>
      <section className="hero">
        <img src="/images/facade-nuit.jpg" alt="La façade de Trente Trois Tours la nuit, enseigne bleue" />
        <div className="in">
          <div className="label" style={{ color: 'var(--electric)' }}>Brasserie — Restaurant — Bar</div>
          <h1>Trente Trois Tours</h1>
          <p>Le nom d’un vinyle qui tourne lentement. Une enseigne bleue dans la nuit de La Louvière, une salle aux lumières ambrées, un bar qui ne s’éteint pas trop tôt.</p>
        </div>
      </section>

      <section className="section split">
        <div>
          <div className="label" style={{ color: 'var(--rose)' }}>La maison</div>
          <h2>Une brasserie qui prend son temps.</h2>
          <p className="lead">
            Ici, on vient pour une assiette généreuse, un verre au comptoir, une soirée qui s’étire. Les classiques de brasserie sont faits
            maison — bolognaise mijotée, lasagne gratinée, grillades à la flamme — et nos tables accueillent aussi bien un dîner à deux
            qu’une grande tablée entre amis.
          </p>
          <p className="lead">Et quand l’envie vous prend, notre « Toile » de charcuterie arrive sur son chevalet : une planche qui se regarde avant de se partager.</p>
          <div style={{ display: 'flex', gap: 10, marginTop: 30, flexWrap: 'wrap' }}>
            <Link className="btn primary" to="/reservation">Réserver une table</Link>
            <Link className="btn" to="/menu">Découvrir la carte</Link>
          </div>
        </div>
        <figure className="frame" style={{ margin: 0 }}>
          <img src="/images/toile.jpg" alt="La Toile : charcuterie présentée sur une toile de peintre" loading="lazy" />
        </figure>
      </section>

      <section className="section">
        <div className="label" style={{ color: 'var(--electric)' }}>Les espaces</div>
        <h2>Trois ambiances, une seule adresse.</h2>
        <div className="spaces">
          <figure className="space" style={{ margin: 0 }}>
            <img src="/images/salle.jpg" alt="La salle : banquettes, suspensions orange et long comptoir" loading="lazy" />
            <figcaption><b>La salle</b><span>Banquettes, suspensions orange, murs de cadres.</span></figcaption>
          </figure>
          <figure className="space" style={{ margin: 0 }}>
            <img src="/images/brochettes-aperitif.jpg" alt="Spritz et brochettes au bar" loading="lazy" />
            <figcaption><b>Le bar</b><span>Un long comptoir en bois, un néon rouge, des spritz bien frais.</span></figcaption>
          </figure>
          <figure className="space" style={{ margin: 0 }}>
            <img src="/images/veranda.jpg" alt="La véranda : verrière, guirlande guinguette, longues tables" loading="lazy" />
            <figcaption><b>La véranda</b><span>Verrière, guirlande guinguette, idéale pour les groupes.</span></figcaption>
          </figure>
        </div>
      </section>

      <section className="section split">
        <figure className="frame" style={{ margin: 0 }}>
          <img src="/images/facade-jour.jpg" alt="La terrasse de Trente Trois Tours en fin de journée" loading="lazy" />
        </figure>
        <div>
          <div className="label" style={{ color: 'var(--rose)' }}>La terrasse</div>
          <h2>Dès les premiers rayons.</h2>
          <p className="lead">Aux beaux jours, la terrasse s’installe devant la vitrine. Un verre au soleil couchant, puis on rentre quand l’enseigne s’allume.</p>
          <Link className="btn" style={{ marginTop: 24 }} to="/experience">Pousser la porte en 3D</Link>
        </div>
      </section>
    </Layout>
  )
}
