/** Icônes au trait fin doré (1.2 px), dessinées pour la marque. */
type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconBag = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <path d="M5 8h14l-1 12.5H6z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
  </svg>
);
export const IconClose = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const IconArrow = ({ className, dir = 'right' }: P & { dir?: 'left' | 'right' | 'down' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base} style={{ transform: dir === 'left' ? 'scaleX(-1)' : dir === 'down' ? 'rotate(90deg)' : undefined }}>
    <path d="M4 12h15M14 7l5 5-5 5" />
  </svg>
);
export const IconRotate = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <path d="M20 12a8 8 0 1 1-2.6-5.9" />
    <path d="M20 4v4h-4" />
  </svg>
);
export const IconSeal = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <circle cx="24" cy="20" r="11" />
    <circle cx="24" cy="20" r="7.5" strokeDasharray="1 2.2" />
    <path d="M18 29.5 15 42l9-4.5 9 4.5-3-12.5" />
    <path d="m20.5 20 2.4 2.4 4.6-4.8" />
  </svg>
);
export const IconBox = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <path d="M8 18h32v22H8z" />
    <path d="M6 12h36v6H6zM24 12v28" />
    <path d="M24 12c-3-6-11-6-9-1 1 2 6 1 9 1zM24 12c3-6 11-6 9-1-1 2-6 1-9 1z" />
  </svg>
);
export const IconVial = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <path d="M20 6h8M21 6v6M27 6v6" />
    <path d="M18 12h12v26a6 6 0 0 1-12 0z" />
    <path d="M18 26c4 2 8-2 12 0" />
    <path d="M36 10l1.2 2.6L40 14l-2.8 1.4L36 18l-1.2-2.6L32 14l2.8-1.4z" />
  </svg>
);
export const IconLock = ({ className }: P) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden {...base}>
    <rect x="11" y="21" width="26" height="19" rx="2" />
    <path d="M16 21v-5a8 8 0 0 1 16 0v5" />
    <circle cx="24" cy="29.5" r="2.2" />
    <path d="M24 31.7V35" />
  </svg>
);
export const IconInstagram = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
  </svg>
);
export const IconTiktok = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
    <path d="M14 3c.5 2.6 2.4 4.3 5 4.5" />
  </svg>
);
export const IconPinterest = ({ className }: P) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden {...base}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M11 9.5c2.8-1 5 .5 4.6 3-.4 2.4-2.8 3.4-4.2 2M11.5 11 9 21" />
  </svg>
);
