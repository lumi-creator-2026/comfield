// Badge inspiré du logo de la maison : vinyle vert, bras de platine, brochettes croisées.
export function Badge({ size = 120, spin = false, className = '' }) {
  return (
    <svg className={`badge ${spin ? 'spin' : ''} ${className}`} width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="Trente Trois Tours by Stefano">
      <g className="disc">
        <circle cx="100" cy="100" r="98" fill="var(--green)" />
        {[88, 80, 72, 64, 56, 48].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="var(--paper)" strokeOpacity=".13" strokeWidth="1" />
        ))}
      </g>
      {/* brochettes croisées */}
      <g stroke="var(--paper)" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round">
        <line x1="42" y1="158" x2="86" y2="184" />
        <line x1="158" y1="158" x2="114" y2="184" />
      </g>
      <g fill="var(--paper)" fillOpacity=".55">
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={46 + i * 11} y={153 + i * 6.4} width="9" height="11" rx="3" transform={`rotate(30 ${50 + i * 11} ${159 + i * 6.4})`} />
            <rect x={145 - i * 11} y={153 + i * 6.4} width="9" height="11" rx="3" transform={`rotate(-30 ${150 - i * 11} ${159 + i * 6.4})`} />
          </g>
        ))}
      </g>
      {/* bras de platine */}
      <g fill="var(--paper)">
        <rect x="95" y="14" width="10" height="20" rx="2" />
        <rect x="91" y="36" width="18" height="16" rx="3" />
        <rect x="97" y="54" width="6" height="8" />
      </g>
      <g fill="var(--paper)" fontFamily="Anton, Impact, sans-serif" textAnchor="middle">
        <text x="100" y="94" fontSize="31" letterSpacing="1">TRENTE</text>
        <text x="100" y="122" fontSize="31" letterSpacing="1">TROIS</text>
        <text x="100" y="150" fontSize="31" letterSpacing="1">TOURS</text>
        <text x="100" y="164" fontSize="10" letterSpacing="3" fillOpacity=".85">BY STEFANO</text>
      </g>
    </svg>
  )
}
