import { Magnetic } from './Magnetic'
import { SITE } from '../config/site'
import { scrollToId } from '../lib/smooth'

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="btn__icon">
    <path
      d="M6.6 10.8a15.2 15.2 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z"
      fill="currentColor"
    />
  </svg>
)

export function CallButton({ label, className = '' }: { label: string; className?: string }) {
  return (
    <Magnetic>
      <a className={`btn btn--copper ${className}`} href={`tel:${SITE.phone.e164}`} data-cursor>
        <span className="btn__label">
          <PhoneIcon />
          {label}
        </span>
      </a>
    </Magnetic>
  )
}

export function QuoteButton({ label, className = '' }: { label: string; className?: string }) {
  return (
    <Magnetic>
      <a
        className={`btn btn--ghost ${className}`}
        href="#devis"
        onClick={(e) => {
          e.preventDefault()
          scrollToId('devis')
        }}
      >
        <span className="btn__label">{label}</span>
      </a>
    </Magnetic>
  )
}

export { PhoneIcon }
