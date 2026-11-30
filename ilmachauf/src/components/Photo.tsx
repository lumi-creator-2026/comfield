import { resolvePhoto, type PhotoSlot } from '../lib/photos'
import { useI18n } from '../i18n'

/** Photo réelle étalonnée (ou rendu 3D de remplacement, signalé comme tel). */
export function Photo({
  slot,
  alt,
  sizes = '100vw',
  className = '',
  eager = false,
  imgRef,
}: {
  slot: PhotoSlot
  alt: string
  sizes?: string
  className?: string
  eager?: boolean
  imgRef?: React.Ref<HTMLImageElement>
}) {
  const { t } = useI18n()
  const p = resolvePhoto(slot)
  return (
    <figure className={`photo ${className}`}>
      {p ? (
        <img
          ref={imgRef}
          src={p.src}
          srcSet={p.srcSet}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          width={1600}
          height={1000}
          className="photo__img"
          draggable={false}
        />
      ) : (
        <div className="photo__empty" role="img" aria-label={alt} />
      )}
      <span className="photo__grade" aria-hidden />
      {p?.isRender && <figcaption className="photo__flag">{t.fallbackRender}</figcaption>}
    </figure>
  )
}
