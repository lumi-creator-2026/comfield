/**
 * Données de l'entreprise — SOURCE UNIQUE.
 * Tout ce qui est marqué TODO doit être complété par ILMACHAUF avant la mise en ligne.
 * Rien n'est inventé : les valeurs inconnues sont à `null` et leurs blocs sont masqués.
 */
export const SITE = {
  name: 'ILMACHAUF',
  legalName: 'ILMACHAUF SPRL / BVBA',
  vat: 'BE 0845.678.167',
  foundedYear: 2012, // date de création publiée au registre (BCE)
  address: {
    street: 'Bergensesteenweg 121',
    postalCode: '1600',
    city: 'Sint-Pieters-Leeuw',
    country: 'BE',
  },
  // TODO(ILMACHAUF) : remplacer par le vrai numéro. Format E.164 pour le lien tel:.
  phone: {
    display: '+32 2 000 00 00',
    e164: '+3220000000',
    isPlaceholder: true,
  },
  // TODO(ILMACHAUF) : adresse e-mail qui reçoit les demandes de devis.
  email: 'info@ilmachauf.be',
  /** Point de terminaison POST (Formspree, Basin, API maison…). Sinon, repli sur mailto:. */
  formEndpoint: null as string | null,
  rating: { value: 4.9, count: 176 },
  googleReviewsUrl:
    'https://www.google.com/maps/search/?api=1&query=ILMACHAUF%20Sint-Pieters-Leeuw',
  /**
   * Widget d'avis officiel : coller ici l'URL du script fourni par le service
   * choisi (ex. widget Google Business Profile via un prestataire agréé).
   * Tant que c'est null, on affiche la note réelle + un lien vers Google. Aucun faux avis.
   */
  reviewsWidget: null as null | { scriptSrc: string; containerClass: string },
  stats: {
    technicians: 6,
    boilersInstalled: null as number | null, // TODO(ILMACHAUF)
  },
  /** Modèle 3D scanné (GLB compressé Draco). Si null, la chaudière procédurale est utilisée. */
  boilerGlb: null as string | null,
  url: 'https://www.ilmachauf.be',
} as const

export const yearsOfExperience = () => new Date().getFullYear() - SITE.foundedYear
