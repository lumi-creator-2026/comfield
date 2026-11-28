import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';

export const metadata: Metadata = {
  title: 'Mentions légales — Scentparfums',
  description: 'Mentions légales, conditions générales de vente et politique de confidentialité de Scentparfums.',
  alternates: { canonical: '/mentions-legales' },
};

/* Les informations entre crochets sont à compléter par l'éditeur du site. */
export default function MentionsLegales() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20 font-sans text-[15px] leading-relaxed text-encre/80">
      <Link href="/" aria-label="Retour à l’accueil">
        <Logo size="md" tone="ink" />
      </Link>
      <h1 className="mt-16 font-serif text-5xl font-light text-encre">Mentions légales</h1>
      <section className="mt-10 space-y-3">
        <h2 className="font-serif text-2xl text-encre">Éditeur</h2>
        <p>Scentparfums — [À COMPLÉTER : forme sociale, capital, adresse du siège, RCS, n° TVA intracommunautaire].</p>
        <p>Directeur de la publication : [À COMPLÉTER]. Contact : [À COMPLÉTER : adresse e-mail].</p>
        <p>Hébergement : [À COMPLÉTER : nom, adresse et téléphone de l’hébergeur].</p>
      </section>
      <section id="cgv" className="mt-10 space-y-3">
        <h2 className="font-serif text-2xl text-encre">Conditions générales de vente</h2>
        <p>Les prix sont indiqués en euros, toutes taxes comprises. Le droit de rétractation de 14 jours s’applique aux flacons non ouverts, dans leur emballage d’origine scellé.</p>
        <p>[À COMPLÉTER : modalités de livraison, de retour et de remboursement, médiateur de la consommation.]</p>
      </section>
      <section id="confidentialite" className="mt-10 space-y-3">
        <h2 className="font-serif text-2xl text-encre">Confidentialité</h2>
        <p>Le panier est conservé uniquement dans votre navigateur. Votre adresse e-mail n’est utilisée que pour l’envoi de notre lettre, et vous pouvez vous désinscrire à tout moment.</p>
        <p>[À COMPLÉTER : responsable de traitement, sous-traitants (paiement, e-mailing), durée de conservation, contact DPO.]</p>
      </section>
    </main>
  );
}
