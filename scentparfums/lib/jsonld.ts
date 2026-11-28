import { products, type Product } from '@/data/products';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export function productJsonLd(p: Product) {
  return {
    '@type': 'Product',
    '@id': `${SITE_URL}/parfums/${p.slug}#product`,
    name: `${p.maison} ${p.nom}`,
    description: p.description,
    brand: { '@type': 'Brand', name: p.maison },
    sku: `SCENT-${p.slug.toUpperCase()}`,
    category: 'Parfum',
    image: [`${SITE_URL}${p.photo}`, ...(p.photoCoffret ? [`${SITE_URL}${p.photoCoffret}`] : [])],
    url: `${SITE_URL}/parfums/${p.slug}`,
    size: `${p.contenance} ml`,
    offers: {
      '@type': 'Offer',
      price: p.prix.toFixed(2),
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      url: `${SITE_URL}/parfums/${p.slug}`,
      seller: { '@type': 'Organization', name: 'Scentparfums' },
    },
  };
}

export function catalogJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'Scentparfums',
        url: SITE_URL,
        slogan: 'L’art du parfum d’exception',
      },
      {
        '@type': 'ItemList',
        name: 'Collection Scentparfums',
        itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, item: productJsonLd(p) })),
      },
    ],
  };
}

/** Sérialisation sûre pour <script type="application/ld+json">. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
