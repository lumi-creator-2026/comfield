/**
 * Catalogue Scentparfums.
 *
 * Notes olfactives : les pyramides marquées `notesAValider: true` sont des
 * propositions éditoriales [À COMPLÉTER] — à valider avec la fiche officielle
 * de chaque maison avant la mise en ligne. En développement, un badge
 * « [À COMPLÉTER] » s'affiche sur la fiche produit pour les repérer.
 *
 * Modèles 3D : renseignez `modele: '/models/<slug>.glb'` pour remplacer le
 * flacon procédural par un fichier .glb (voir README).
 */

export type TypeFlacon =
  | 'oman-150' // haut flacon rectangulaire à épaules taillées, bouchon noir évasé
  | 'oman-100' // flacon trapu à épaules, collerette dorée, bouchon noir évasé
  | 'sospiro' // flacon velours aux épaules larges, médaillon ovale, bouchon à deux pointes
  | 'naxos' // verre cannelé dépoli, plaque dorée « X », bouchon pointu
  | 'matiere-premiere' // carré minimaliste, bouchon noir, étiquette blanche
  | 'rosendo-mateu'; // rectangulaire ambré, bouchon doré, étiquette crème

export type Collection = 'oman-150' | 'oman-100' | 'maisons';

export interface Product {
  slug: string;
  nom: string;
  maison: string;
  collection: Collection;
  contenance: number; // ml
  prix: number; // EUR TTC
  /** Teinte du verre (ou du velours pour Sospiro). */
  couleurVerre: string;
  /** Couleur du jus. */
  couleurJus: string;
  /** true si le verre lui-même est teinté et masque le jus. */
  verreTeinte?: boolean;
  typeFlacon: TypeFlacon;
  notesTete: string[];
  notesCoeur: string[];
  notesFond: string[];
  /** Pyramide à valider avec la fiche officielle de la maison. */
  notesAValider?: boolean;
  description: string;
  /** Accroche courte (cartes, fiche). */
  accroche: string;
  /** Chemin vers un .glb optionnel ; à défaut, flacon procédural. */
  modele?: string;
  /** Photo détourée du flacon (fond transparent). */
  photo: string;
  /** Photo du flacon avec son coffret, si disponible. */
  photoCoffret?: string;
}

export const products: Product[] = [
  // ───────────────────────── Oman Luxury — 150 ml ─────────────────────────
  {
    slug: 'dafwa',
    nom: 'Dafwa',
    maison: 'Oman Luxury',
    collection: 'oman-150',
    contenance: 150,
    prix: 190,
    couleurVerre: '#E9C08A',
    couleurJus: '#7A3F1A',
    photo: '/images/parfums/dafwa.webp',
    typeFlacon: 'oman-150',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Safran', 'Bergamote', 'Cardamome'],
    notesCoeur: ['Rose de Taïf', 'Encens', 'Ambre gris'],
    notesFond: ['Oud', 'Benjoin', 'Vanille'],
    notesAValider: true,
    accroche: 'La chaleur d’un soir ambré.',
    description:
      'Dafwa, c’est la chaleur. Un ambre profond, couleur de bois précieux, posé sur une peau encore tiède de soleil. Les épices s’ouvrent lentement, puis un sillage résineux s’installe et ne vous quitte plus.',
  },
  {
    slug: 'nashwa',
    nom: 'Nashwa',
    maison: 'Oman Luxury',
    collection: 'oman-150',
    contenance: 150,
    prix: 190,
    couleurVerre: '#8E8A52',
    couleurJus: '#4B4A1C',
    photo: '/images/parfums/nashwa.webp',
    typeFlacon: 'oman-150',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Poivre noir', 'Élémi'],
    notesCoeur: ['Cuir', 'Iris', 'Encens'],
    notesFond: ['Oud fumé', 'Patchouli', 'Labdanum'],
    notesAValider: true,
    accroche: 'L’ivresse, à l’ombre des oliviers.',
    description:
      'Nashwa signifie l’ivresse. Un jus olive, profond comme une forêt au crépuscule. Le cuir et l’iris s’y fondent dans une fumée boisée qui se porte près du cœur, comme un secret.',
  },
  {
    slug: 'ragba',
    nom: 'Ragba',
    maison: 'Oman Luxury',
    collection: 'oman-150',
    contenance: 150,
    prix: 190,
    couleurVerre: '#E8BA88',
    couleurJus: '#86461C',
    photo: '/images/parfums/ragba.webp',
    typeFlacon: 'oman-150',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Safran', 'Cannelle', 'Rhum'],
    notesCoeur: ['Ambre', 'Labdanum'],
    notesFond: ['Oud', 'Vanille', 'Fève tonka'],
    notesAValider: true,
    accroche: 'Le désir, couleur de cognac.',
    description:
      'Ragba, le désir. Un ambre cuivré aux reflets de cognac, gorgé d’épices et de fruits confits. Il s’ouvre comme une étoffe chaude puis se fond dans un bois d’oud enveloppant.',
  },
  {
    slug: 'sukna',
    nom: 'Sukna',
    maison: 'Oman Luxury',
    collection: 'oman-150',
    contenance: 150,
    prix: 190,
    couleurVerre: '#5FA6B5',
    couleurJus: '#0E5C70',
    photo: '/images/parfums/sukna.webp',
    typeFlacon: 'oman-150',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Bergamote', 'Accord marin', 'Sel'],
    notesCoeur: ['Iris', 'Lavande'],
    notesFond: ['Ambrette', 'Musc blanc', 'Cèdre'],
    notesAValider: true,
    accroche: 'La quiétude d’un lagon au crépuscule.',
    description:
      'Sukna, la quiétude. Un bleu de lagon à l’heure où la mer se tait. Une fraîcheur claire, minérale, qui glisse vers un musc soyeux et des bois lumineux.',
  },
  {
    slug: 'ulfa',
    nom: 'Ulfa',
    maison: 'Oman Luxury',
    collection: 'oman-150',
    contenance: 150,
    prix: 190,
    couleurVerre: '#E06A70',
    couleurJus: '#A10F1E',
    photo: '/images/parfums/ulfa.webp',
    typeFlacon: 'oman-150',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Framboise', 'Safran'],
    notesCoeur: ['Rose de Taïf', 'Pivoine'],
    notesFond: ['Ambre', 'Patchouli', 'Bois de santal'],
    notesAValider: true,
    accroche: 'L’intimité, rouge passion.',
    description:
      'Ulfa, l’intimité. Un rouge profond, vibrant comme un aveu. La rose et les fruits rouges s’embrasent, puis un fond ambré et boisé prolonge l’étreinte.',
  },

  // ───────────────────────── Oman Luxury — 100 ml ─────────────────────────
  {
    slug: 'wanderlust',
    nom: 'Wanderlust',
    maison: 'Oman Luxury',
    collection: 'oman-100',
    contenance: 100,
    prix: 180,
    couleurVerre: '#EEF0C8',
    couleurJus: '#C9C46A',
    photo: '/images/parfums/wanderlust.webp',
    typeFlacon: 'oman-100',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Bergamote', 'Pamplemousse rose'],
    notesCoeur: ['Néroli', 'Lavande'],
    notesFond: ['Ambre', 'Bois flotté', 'Musc'],
    notesAValider: true,
    accroche: 'L’appel du lointain.',
    description:
      'Wanderlust est un départ. Une lumière d’agrumes sur un horizon d’ambre. Il laisse derrière vous la trace légère d’un voyage que l’on n’oublie pas.',
  },
  {
    slug: 'paramour',
    nom: 'Paramour',
    maison: 'Oman Luxury',
    collection: 'oman-100',
    contenance: 100,
    prix: 180,
    couleurVerre: '#F3F0CF',
    couleurJus: '#DCD38E',
    photo: '/images/parfums/paramour.webp',
    photoCoffret: '/images/parfums/paramour-coffret.webp',
    typeFlacon: 'oman-100',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Prune', 'Rhum'],
    notesCoeur: ['Tubéreuse', 'Cacao'],
    notesFond: ['Vanille noire', 'Oud', 'Tabac'],
    notesAValider: true,
    accroche: 'Un aveu murmuré.',
    description:
      'Paramour est un aveu. Un jus blond, lumineux, qui cache une sensualité ombrée : fleurs blanches, prune liquoreuse, puis une vanille qui s’attarde. Un parfum de rendez-vous, sans hâte.',
  },
  {
    slug: 'caden',
    nom: 'Caden',
    maison: 'Oman Luxury',
    collection: 'oman-100',
    contenance: 100,
    prix: 180,
    couleurVerre: '#F5DE7A',
    couleurJus: '#D9A00C',
    photo: '/images/parfums/caden.webp',
    typeFlacon: 'oman-100',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Mandarine', 'Gingembre'],
    notesCoeur: ['Cannelle', 'Miel'],
    notesFond: ['Cuir doux', 'Tonka', 'Santal'],
    notesAValider: true,
    accroche: 'Le rythme d’un ambre épicé.',
    description:
      'Caden a le rythme des épices. La mandarine pétille, le miel et la cannelle s’enroulent, puis un cuir doux prend le relais. Chaleureux, assuré, magnétique.',
  },
  {
    slug: 'belfiore',
    nom: 'Belfiore',
    maison: 'Oman Luxury',
    collection: 'oman-100',
    contenance: 100,
    prix: 180,
    couleurVerre: '#EEF2E4',
    couleurJus: '#C9D2BA',
    photo: '/images/parfums/belfiore.webp',
    photoCoffret: '/images/parfums/belfiore-coffret.webp',
    typeFlacon: 'oman-100',
    // [À COMPLÉTER] pyramide proposée
    notesTete: ['Feuilles vertes', 'Bergamote'],
    notesCoeur: ['Muguet', 'Pivoine', 'Rose blanche'],
    notesFond: ['Musc blanc', 'Mousse', 'Cèdre'],
    notesAValider: true,
    accroche: 'La plus belle des fleurs, en vert tendre.',
    description:
      'Belfiore, la plus belle des fleurs. Un jus vert d’eau, frais comme une tige coupée. Les pétales s’ouvrent sur une rosée verte, puis un musc propre et doux enveloppe la peau.',
  },

  // ───────────────────────── Maisons d'exception — 100 ml ─────────────────
  {
    slug: 'sospiro-erba-pura-magica',
    nom: 'Erba Pura Magica',
    maison: 'Sospiro',
    collection: 'maisons',
    contenance: 100,
    prix: 175,
    couleurVerre: '#1F8FC2',
    couleurJus: '#F2D58A',
    photo: '/images/parfums/sospiro-erba-pura-magica.webp',
    photoCoffret: '/images/parfums/sospiro-erba-pura-magica-coffret.webp',
    typeFlacon: 'sospiro',
    // [À COMPLÉTER] pyramide à confirmer
    notesTete: ['Orange de Sicile', 'Bergamote de Calabre', 'Citron'],
    notesCoeur: ['Accord fruité', 'Fleurs blanches'],
    notesFond: ['Musc blanc', 'Vanille de Madagascar', 'Ambre'],
    notesAValider: true,
    accroche: 'Une lumière d’agrumes, ensorcelée.',
    description:
      'Erba Pura Magica réinvente l’éclat d’un été méditerranéen. Les agrumes de Sicile éclatent sur un cœur fruité, puis un musc vanillé enveloppe la peau d’une aura presque irréelle.',
  },
  {
    slug: 'sospiro-accento-viola',
    nom: 'Accento Viola',
    maison: 'Sospiro',
    collection: 'maisons',
    contenance: 100,
    prix: 180,
    couleurVerre: '#3A1FA8',
    couleurJus: '#E9C98A',
    photo: '/images/parfums/sospiro-accento-viola.webp',
    photoCoffret: '/images/parfums/sospiro-accento-viola-coffret.webp',
    typeFlacon: 'sospiro',
    // [À COMPLÉTER] pyramide à confirmer
    notesTete: ['Ananas', 'Violette'],
    notesCoeur: ['Iris', 'Jasmin', 'Hyacinthe'],
    notesFond: ['Vanille', 'Musc', 'Patchouli'],
    notesAValider: true,
    accroche: 'L’accent violet d’une note tenue.',
    description:
      'Accento Viola pose un accent violet sur une partition fruitée. L’iris poudré et la violette dessinent une élégance mauve, prolongée par un fond vanillé ample et soyeux.',
  },
  {
    slug: 'xerjoff-naxos',
    nom: 'Naxos',
    maison: 'Xerjoff',
    collection: 'maisons',
    contenance: 100,
    prix: 180,
    couleurVerre: '#FBF6E6',
    couleurJus: '#F1DE97',
    photo: '/images/parfums/xerjoff-naxos.webp',
    photoCoffret: '/images/parfums/xerjoff-naxos-coffret.webp',
    typeFlacon: 'naxos',
    notesTete: ['Lavande', 'Bergamote', 'Citron'],
    notesCoeur: ['Miel', 'Cannelle', 'Jasmin sambac', 'Cashmeran'],
    notesFond: ['Feuille de tabac', 'Vanille', 'Fève tonka'],
    accroche: 'Un hommage doré à la Sicile.',
    description:
      'Naxos rend hommage à la Sicile. La lavande et la bergamote s’effacent devant un miel ambré, réchauffé de cannelle. Le tabac et la vanille signent un sillage d’or, magistral.',
  },
  {
    slug: 'matiere-premiere-radical-rose',
    nom: 'Radical Rose',
    maison: 'Matière Première',
    collection: 'maisons',
    contenance: 100,
    prix: 175,
    couleurVerre: '#FBF6EA',
    couleurJus: '#F0D9A8',
    photo: '/images/parfums/matiere-premiere-radical-rose.webp',
    typeFlacon: 'matiere-premiere',
    // [À COMPLÉTER] pyramide à confirmer
    notesTete: ['Poivre rose', 'Safran'],
    notesCoeur: ['Rose de Turquie'],
    notesFond: ['Patchouli', 'Labdanum', 'Bois de cèdre'],
    notesAValider: true,
    accroche: 'La rose, sans compromis.',
    description:
      'Radical Rose est une rose à l’état pur. Une matière première d’exception, travaillée sans fard. Épicée, terreuse, lumineuse : une rose qui ne demande pas la permission.',
  },
  {
    slug: 'sospiro-dolce-melodia',
    nom: 'Dolce Melodia',
    maison: 'Sospiro',
    collection: 'maisons',
    contenance: 100,
    prix: 180,
    couleurVerre: '#F09A1A',
    couleurJus: '#EBCB8E',
    photo: '/images/parfums/sospiro-dolce-melodia.webp',
    typeFlacon: 'sospiro',
    // [À COMPLÉTER] pyramide à confirmer
    notesTete: ['Poire', 'Mandarine'],
    notesCoeur: ['Fleur d’oranger', 'Praline'],
    notesFond: ['Vanille', 'Caramel', 'Musc'],
    notesAValider: true,
    accroche: 'Une mélodie gourmande, couleur safran.',
    description:
      'Dolce Melodia joue une mélodie douce et gourmande, drapée de velours safran. La poire et la mandarine ouvrent le bal, la fleur d’oranger se fait pralinée, puis une vanille caramélisée prolonge la dernière note.',
  },
  {
    slug: 'rosendo-mateu-n5',
    nom: 'Nº 5',
    maison: 'Rosendo Mateu',
    collection: 'maisons',
    contenance: 100,
    prix: 110,
    couleurVerre: '#F6DDAF',
    couleurJus: '#D9761E',
    photo: '/images/parfums/rosendo-mateu-n5.webp',
    typeFlacon: 'rosendo-mateu',
    // [À COMPLÉTER] pyramide à confirmer (accords officiels : Floral, Ambre, Musc sensuel)
    notesTete: ['Mandarine', 'Néroli'],
    notesCoeur: ['Accord floral', 'Jasmin'],
    notesFond: ['Ambre', 'Musc sensuel', 'Vanille'],
    notesAValider: true,
    accroche: 'Floral, ambré, musqué. Barcelone.',
    description:
      'Nº 5 est une signature de Barcelone : floral, ambré, musqué. Une peau dorée au soleil, un bouquet blanc, puis un musc sensuel qui s’accroche aux étoffes.',
  },
];

export const productsBySlug: Record<string, Product> = Object.fromEntries(
  products.map((p) => [p.slug, p]),
);

export const collections: { id: Collection; titre: string; sousTitre: string }[] = [
  { id: 'oman-150', titre: 'Oman Luxury', sousTitre: 'Collection 150 ml' },
  { id: 'oman-100', titre: 'Oman Luxury', sousTitre: 'Collection 100 ml' },
  { id: 'maisons', titre: 'Les Maisons d’exception', sousTitre: 'Sospiro · Xerjoff · Matière Première · Rosendo Mateu' },
];

export const byCollection = (c: Collection) => products.filter((p) => p.collection === c);

export const valeurCoffret = products.reduce((s, p) => s + p.prix, 0); // 2 670 €

export const nomComplet = (p: Product) =>
  p.maison === 'Oman Luxury' ? p.nom : `${p.maison} ${p.nom}`;
