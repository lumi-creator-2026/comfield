import { useI18n } from '../i18n'
import { SITE } from '../config/site'
import { Logo } from '../components/Logo'

export function Footer() {
  const { t, lang } = useI18n()
  const a = SITE.address
  return (
    <footer className="footer">
      <div className="footer__top">
        <Logo />
        <a className="footer__phone" href={`tel:${SITE.phone.e164}`}>
          {SITE.phone.display}
        </a>
      </div>
      <div className="footer__grid">
        <div>
          <h3>{t.footer.address}</h3>
          <address>
            {a.street}
            <br />
            {a.postalCode} {a.city}
            <br />
            {lang === 'nl' ? 'België' : 'Belgique'}
          </address>
        </div>
        <div>
          <h3>{t.footer.zone}</h3>
          <p>{t.footer.zoneText}</p>
        </div>
        <div>
          <h3>{t.footer.hours}</h3>
          <p>{t.footer.hoursText}</p>
        </div>
        <div>
          <h3>{t.footer.company}</h3>
          <p>
            {SITE.legalName}
            <br />
            {SITE.vat}
            <br />
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </p>
        </div>
      </div>
      <div className="footer__bottom">
        <span>
          © {new Date().getFullYear()} {SITE.legalName}. {t.footer.rights}
        </span>
        <span>Vaillant · Cerga</span>
      </div>
    </footer>
  )
}
