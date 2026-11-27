/**
 * Wordmark placeholder. Replace with the official DSV logo file supplied
 * by DSV brand team (e.g. /public/brand/dsv-logo.svg) — do not redraw it.
 */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`logo ${className}`} aria-label="DSV">
      <span className="logo__mark" aria-hidden="true">
        DSV
      </span>
    </span>
  );
}
