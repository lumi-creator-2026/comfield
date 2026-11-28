import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Experience from '@/components/Experience';
import { products, productsBySlug } from '@/data/products';
import { jsonLdString, productJsonLd } from '@/lib/jsonld';

type Params = { slug: string };

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const p = productsBySlug[slug];
  if (!p) return {};
  const title = `${p.nom} — ${p.maison} ${p.contenance} ml · Scentparfums`;
  return {
    title,
    description: `${p.accroche} ${p.description}`.slice(0, 160),
    alternates: { canonical: `/parfums/${p.slug}` },
    openGraph: { title, description: p.description, url: `/parfums/${p.slug}`, images: [p.photoCoffret ?? p.photo] },
  };
}

/** Page partageable d'un parfum : la galerie s'ouvre directement sur sa fiche. */
export default async function ParfumPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const p = productsBySlug[slug];
  if (!p) notFound();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString({ '@context': 'https://schema.org', ...productJsonLd(p) }) }}
      />
      <Experience initialSlug={p.slug} />
    </>
  );
}
