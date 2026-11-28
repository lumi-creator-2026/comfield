// Remplace next/image : <img> simple, chemins relatifs.
import type { CSSProperties } from 'react';
import { PHOTOS } from './photos.generated';

type Props = { src: string; alt: string; fill?: boolean; sizes?: string; priority?: boolean; quality?: number; className?: string; style?: CSSProperties; width?: number; height?: number };

export default function Image({ src, alt, fill, priority, className, style, width, height }: Props) {
  return (
    <img
      src={PHOTOS[src] ?? (src.startsWith('/') ? '.' + src : src)}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
      style={fill ? { position: 'absolute', inset: 0, width: '100%', height: '100%', ...style } : style}
    />
  );
}
