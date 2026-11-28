import Image from 'next/image';
import type { Product } from '@/data/products';
import { nomComplet } from '@/data/products';
import { cn } from '@/lib/cn';

/** Photo réelle détourée d'un flacon, posée avec une ombre douce. */
export function ProductPhoto({
  product,
  className,
  sizes = '160px',
  priority = false,
  variant = 'flacon',
}: {
  product: Product;
  className?: string;
  sizes?: string;
  priority?: boolean;
  variant?: 'flacon' | 'coffret';
}) {
  const src = variant === 'coffret' && product.photoCoffret ? product.photoCoffret : product.photo;
  return (
    <div className={cn(!className?.includes('absolute') && 'relative', className)}>
      <Image
        src={src}
        alt={`${nomComplet(product)} — ${product.contenance} ml${variant === 'coffret' ? ', avec son coffret' : ''}`}
        fill
        sizes={sizes}
        priority={priority}
        quality={90}
        className={cn('object-contain', variant === 'flacon' && 'drop-shadow-[0_18px_22px_rgba(40,26,10,0.28)]')}
      />
    </div>
  );
}
