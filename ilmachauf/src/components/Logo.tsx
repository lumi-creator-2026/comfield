/** Monogramme : une boucle de cuivre (tube cintré) + mot-symbole. */
export function LogoMark({ className = '', draw = false }: { className?: string; draw?: boolean }) {
  return (
    <svg className={`logo-mark ${draw ? 'logo-mark--draw' : ''} ${className}`} viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="lm-cu" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E2A36B" />
          <stop offset=".5" stopColor="#B87333" />
          <stop offset="1" stopColor="#7A4A1F" />
        </linearGradient>
      </defs>
      <path
        pathLength={1}
        d="M8 36 V14 a6 6 0 0 1 12 0 V26 a6 6 0 0 0 12 0 V4"
        fill="none"
        stroke="url(#lm-cu)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`logo ${className}`}>
      <LogoMark />
      <span className="logo__word">ILMACHAUF</span>
    </span>
  )
}
