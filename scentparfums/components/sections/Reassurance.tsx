import { IconBox, IconLock, IconSeal, IconVial } from '@/components/ui/Icons';

const ITEMS = [
  { Icon: IconSeal, title: 'Authenticité garantie', text: 'Chaque flacon provient directement des maisons ou de leurs distributeurs officiels.' },
  { Icon: IconBox, title: 'Livraison soignée', text: 'Écrin protégé, papier de soie, ruban. Expédié sous 24 h, offert dès 150 €.' },
  { Icon: IconVial, title: 'Échantillon offert', text: 'Une fragrance à découvrir glissée dans chaque commande, choisie pour vous.' },
  { Icon: IconLock, title: 'Paiement sécurisé', text: 'Transactions chiffrées, 3-D Secure. Cartes, Apple Pay et Google Pay.' },
];

export function Reassurance() {
  return (
    <section aria-labelledby="engagements" className="relative z-10 bg-ivoire px-5 py-24 md:px-12 md:py-32">
      <div className="mx-auto max-w-6xl">
        <p className="eyebrow text-center">Nos engagements</p>
        <h2 id="engagements" className="mt-3 text-center font-serif text-[clamp(2rem,4vw,3.2rem)] font-light text-encre">
          Le soin, jusque dans l’écrin
        </h2>
        <ul className="mt-16 grid gap-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {ITEMS.map(({ Icon, title, text }) => (
            <li key={title} className="flex flex-col items-center text-center">
              <Icon className="h-12 w-12 text-or" />
              <h3 className="mt-6 font-serif text-[22px] text-encre">{title}</h3>
              <span className="my-4 h-px w-8 bg-or/60" />
              <p className="max-w-[16rem] font-sans text-[15px] leading-relaxed text-encre/65">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
