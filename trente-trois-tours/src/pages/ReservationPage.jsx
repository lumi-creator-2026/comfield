import Layout from './Layout'
import ReservationForm from '../ui/Reservation'
import { INFO } from '../data/info'

export default function ReservationPage() {
  return (
    <Layout>
      <section className="section split" style={{ paddingTop: '8vh', alignItems: 'start' }}>
        <div>
          <div className="label" style={{ color: 'var(--rose)' }}>Réservation</div>
          <h2>Votre table, ce soir ?</h2>
          <p className="lead">Choisissez votre date, votre heure et — si vous le souhaitez — votre table. Pour les groupes de plus de 12 personnes, appelez-nous au {INFO.phone}.</p>
          <div className="panel" style={{ padding: 30, marginTop: 30 }}>
            <ReservationForm />
          </div>
        </div>
        <figure className="frame" style={{ margin: 0 }}>
          <img src="/images/spaghetti-argentique.jpg" alt="Spaghetti bolognaise soulevés à la fourchette" loading="lazy" />
        </figure>
      </section>
    </Layout>
  )
}
