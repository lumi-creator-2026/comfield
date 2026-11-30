// Génère index.html (FR) et nl/index.html (NL) à partir d'un gabarit unique.
import { writeFileSync, mkdirSync } from 'node:fs'

const SITE_URL = 'https://www.ilmachauf.be'
// TODO(ILMACHAUF) : remplacer le téléphone (identique à src/config/site.ts)
const PHONE = '+3220000000'

const meta = {
  fr: {
    title: 'ILMACHAUF — Changement de chaudière & chauffagiste 24h à Bruxelles',
    desc: 'Installateur agréé Vaillant et certifié Cerga à Sint-Pieters-Leeuw. Changement chaudière Bruxelles, dépannage chaudière 24h/24 7j/7, pompes à chaleur, entretien. 4,9/5 sur Google (176 avis).',
    keywords: 'changement chaudière Bruxelles, chauffagiste 24h Bruxelles, installateur Vaillant Bruxelles, dépannage chaudière Sint-Pieters-Leeuw, remplacement chaudière, pompe à chaleur Bruxelles, entretien chaudière',
    locale: 'fr_BE',
    path: '/',
  },
  nl: {
    title: 'ILMACHAUF — Ketelvervanging & verwarmingstechnicus 24/7 in Brussel',
    desc: 'Erkend Vaillant-installateur en Cerga-gecertificeerd in Sint-Pieters-Leeuw. Ketel vervangen in Brussel, ketelherstelling 24/7, warmtepompen, onderhoud. 4,9/5 op Google (176 reviews).',
    keywords: 'ketel vervangen Brussel, verwarmingstechnicus 24u Brussel, Vaillant installateur Brussel, ketelherstelling Sint-Pieters-Leeuw, warmtepomp Brussel, ketelonderhoud',
    locale: 'nl_BE',
    path: '/nl/',
  },
}

const jsonLd = (lang) => ({
  '@context': 'https://schema.org',
  '@type': 'HVACBusiness',
  '@id': `${SITE_URL}/#business`,
  name: 'ILMACHAUF',
  legalName: 'ILMACHAUF SPRL',
  alternateName: 'Ilmachauf BVBA',
  url: SITE_URL + meta[lang].path,
  telephone: PHONE,
  vatID: 'BE0845678167',
  foundingDate: '2012',
  inLanguage: lang === 'fr' ? 'fr-BE' : 'nl-BE',
  description: meta[lang].desc,
  image: `${SITE_URL}/og.jpg`,
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Bergensesteenweg 121',
    postalCode: '1600',
    addressLocality: 'Sint-Pieters-Leeuw',
    addressRegion: 'Vlaams-Brabant',
    addressCountry: 'BE',
  },
  areaServed: [
    { '@type': 'City', name: lang === 'fr' ? 'Bruxelles' : 'Brussel' },
    { '@type': 'AdministrativeArea', name: lang === 'fr' ? 'Région de Bruxelles-Capitale' : 'Brussels Hoofdstedelijk Gewest' },
    { '@type': 'City', name: 'Sint-Pieters-Leeuw' },
  ],
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59',
    },
  ],
  openingHours: 'Mo-Su 00:00-23:59',
  aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.9', bestRating: '5', reviewCount: '176' },
  knowsAbout: ['Vaillant', 'Intergas', 'Chaudière à condensation', 'Pompe à chaleur', 'Cerga'],
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: lang === 'fr' ? 'Services de chauffage' : 'Verwarmingsdiensten',
    itemListElement: (lang === 'fr'
      ? ['Remplacement de chaudière', 'Installation de chaudières gaz', 'Pompes à chaleur', 'Entretien de chaudières et climatiseurs', 'Dépannage chauffage central 24/7', 'Chauffe-eau, ballons et thermostats']
      : ['Ketelvervanging', 'Installatie van gasketels', 'Warmtepompen', 'Onderhoud ketels en airco’s', 'Herstelling centrale verwarming 24/7', 'Boilers, buffervaten en thermostaten']
    ).map((name) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name } })),
  },
})

const page = (lang) => {
  const m = meta[lang]
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${m.title}</title>
    <meta name="description" content="${m.desc}" />
    <meta name="keywords" content="${m.keywords}" />
    <meta name="theme-color" content="#0A0A0C" />
    <link rel="canonical" href="${SITE_URL}${m.path}" />
    <link rel="alternate" hreflang="fr-BE" href="${SITE_URL}/" />
    <link rel="alternate" hreflang="nl-BE" href="${SITE_URL}/nl/" />
    <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="${m.locale}" />
    <meta property="og:title" content="${m.title}" />
    <meta property="og:description" content="${m.desc}" />
    <meta property="og:url" content="${SITE_URL}${m.path}" />
    <meta property="og:image" content="${SITE_URL}/og.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="geo.region" content="BE-VBR" />
    <meta name="geo.placename" content="Sint-Pieters-Leeuw" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..500,0..100;1,9..144,300..500,0..100&family=Inter+Tight:wght@400;500;600&display=swap" />
    <script type="application/ld+json">${JSON.stringify(jsonLd(lang))}</script>
    <style>html,body{background:#0A0A0C;color:#F5EFE6}</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript>
      <p style="padding:24px;font-family:system-ui">ILMACHAUF — ${m.desc} <a href="tel:${PHONE}" style="color:#FF8A3D">${PHONE}</a></p>
    </noscript>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
}

writeFileSync('index.html', page('fr'))
mkdirSync('nl', { recursive: true })
writeFileSync('nl/index.html', page('nl'))
console.log('index.html + nl/index.html générés')
