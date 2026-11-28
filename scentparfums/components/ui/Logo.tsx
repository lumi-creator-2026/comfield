import { cn } from '@/lib/cn';

/**
 * Logotype Scentparfums : « SCENT » en serif à fort contraste, le S traversé
 * d'un trait de plume, « PARFUMS » en capitales très espacées entre deux filets.
 */
export function Logo({
  className,
  size = 'md',
  tone = 'gold',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'gold' | 'ink' | 'ivory';
}) {
  const sizes = {
    sm: { word: 'text-[22px]', sub: 'text-[6.5px] mt-[1px]', line: 'w-3' },
    md: { word: 'text-[34px]', sub: 'text-[8.5px] mt-[2px]', line: 'w-5' },
    lg: { word: 'text-[64px] md:text-[84px]', sub: 'text-[11px] md:text-[13px] mt-1', line: 'w-8 md:w-12' },
    xl: { word: 'text-[76px] md:text-[128px]', sub: 'text-[12px] md:text-[16px] mt-1', line: 'w-10 md:w-16' },
  }[size];
  const tones = {
    gold: 'text-or [--logo-stroke:theme(colors.or.clair)]',
    ink: 'text-encre [--logo-stroke:theme(colors.or.DEFAULT)]',
    ivory: 'text-ivoire [--logo-stroke:theme(colors.or.clair)]',
  }[tone];
  return (
    <span className={cn('inline-flex select-none flex-col items-center leading-none', tones, className)} aria-label="Scentparfums">
      <span aria-hidden className={cn('relative font-serif font-medium tracking-[-0.01em]', sizes.word)} style={{ lineHeight: 0.86 }}>
        <span className="relative inline-block">
          S
          <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M8 92 C 38 64, 62 38, 96 6" fill="none" stroke="var(--logo-stroke)" strokeWidth="2.2" vectorEffect="non-scaling-stroke" opacity="0.85" />
          </svg>
        </span>
        CENT
      </span>
      <span aria-hidden className={cn('flex items-center gap-[0.9em] font-sans font-medium uppercase tracking-logo', sizes.sub)}>
        <span className={cn('h-px bg-current opacity-60', sizes.line)} />
        <span className="-mr-[0.42em]">Parfums</span>
        <span className={cn('h-px bg-current opacity-60', sizes.line)} />
      </span>
    </span>
  );
}
