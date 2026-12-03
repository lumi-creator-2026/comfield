import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'fr' | 'nl' | 'en'
export const LANGS: Lang[] = ['fr', 'nl', 'en']

const fr = {
  meta: { place: 'Bredene, côte belge' },
  nav: { skip: 'Aller au contenu', book: 'Réserver', soundOn: 'Couper le son', soundOff: 'Activer le son', sound: 'Son', menuLang: 'Langue' },
  loader: { place: 'Bredene — Mer du Nord' },
  hero: {
    kicker: 'Tiny house · Jacuzzi & sauna privés',
    title: 'Brume',
    sub: 'Bredene, côte belge',
    scroll: 'Descendre vers la vapeur',
  },
  manifestoLabel: 'Manifeste',
  manifesto: ['Sept cents mètres de dunes.', 'Deux heures de vapeur.', 'Rien que pour vous deux.'],
  passage: {
    label: 'Le passage',
    toSteam: 'jusqu’à la vapeur',
    chapters: [
      { t: 'La plage', l: 'Le vent salé.' },
      { t: 'Les dunes', l: 'Les oyats plient.' },
      { t: 'Le jardin', l: 'À l’abri, enfin.' },
      { t: 'Le bain', l: 'Zéro mètre. Vapeur.' },
    ],
  },
  ritual: {
    label: 'Le rituel',
    title: ['Le', 'Rituel'],
    intro: 'Sous l’auvent, à l’abri des plantes.',
    items: [
      { k: 'Jacuzzi', v: 'Au jardin, sous l’auvent.' },
      { k: 'Sauna', v: 'Le bois, la chaleur sèche.' },
      { k: '2 h', v: 'Un créneau privé, chaque nuit.' },
    ],
    cold: 'Froid',
    hot: 'Chaud',
    hint: 'Glissez vers la chaleur',
    states: ['brume', 'vapeur'],
    sliderLabel: 'Température de la page, de froid à chaud',
  },
  house: {
    label: 'La maison',
    title: ['La', 'Maison'],
    intro: 'Petite par la taille. Pensée pour deux.',
    facts: [
      { n: '2', l: 'voyageurs' },
      { n: '1', l: 'chambre' },
      { n: '1', l: 'salle de bain' },
    ],
    amenities: ['Cuisine', 'Wi-Fi', 'Parking gratuit', 'Piscine en été'],
    photos: {
      exterior: 'La maison, dans un quartier calme.',
      jacuzzi: 'Le jacuzzi, sous l’auvent.',
      sauna: 'Le sauna, au jardin.',
      bedroom: 'La chambre.',
      kitchen: 'La cuisine.',
      garden: 'Terrasse et plantes.',
    },
    placeholder: 'Photo à venir',
    swipe: 'Faites défiler',
  },
  around: {
    label: 'Autour',
    title: ['Tout', 'autour'],
    intro: 'Un quartier calme. La mer à pied.',
    points: { beach: 'Plage', tram: 'Tram', ostend: 'Ostende', bruges: 'Bruges', home: 'Brume' },
    sea: 'Mer du Nord',
  },
  reviews: {
    label: 'Ils en parlent',
    title: ['Ils en', 'parlent'],
    count: 'avis',
    outOf: 'sur 5',
    themes: 'Ce que les voyageurs citent le plus',
    themeList: ['L’accueil', 'Le jacuzzi', 'La propreté'],
    placeholder: 'AVIS À COLLER',
    placeholderNote: 'Extrait d’avis réel à insérer',
  },
  host: {
    label: 'L’hôte',
    title: 'Steven',
    intro: 'Il vous accueille. Puis il vous laisse la vapeur.',
    facts: [
      { k: 'Superhôte', v: 'reconnu par Airbnb' },
      { k: '7 ans', v: 'd’accueil comme Superhôte' },
      { k: '< 1 h', v: 'pour vous répondre' },
    ],
    langs: 'Français · Nederlands · English',
    portraitAlt: 'Portrait de Steven, l’hôte (photo à venir)',
  },
  book: {
    label: 'Réserver',
    title: ['Votre nuit', 'vous attend'],
    cta: 'Réserver votre nuit',
    note: 'Ouvre l’annonce Airbnb dans un nouvel onglet.',
  },
  footer: {
    time: 'Heure à Bredene',
    air: 'Air',
    sea: 'Mer',
    wind: 'Vent',
    weather: 'En direct, Open-Meteo',
    loading: '—',
    top: 'Remonter',
    rights: 'Tiny house · Bredene',
  },
  cursor: { view: 'Voir', drag: 'Glisser', book: 'Réserver' },
  weather: {
    0: 'Ciel clair', 1: 'Plutôt clair', 2: 'Nuageux', 3: 'Couvert', 45: 'Brume', 48: 'Brume givrante',
    51: 'Bruine', 53: 'Bruine', 55: 'Bruine', 61: 'Pluie', 63: 'Pluie', 65: 'Forte pluie',
    71: 'Neige', 73: 'Neige', 75: 'Neige', 80: 'Averses', 81: 'Averses', 82: 'Averses', 95: 'Orage',
  } as Record<number, string>,
}

type Dict = typeof fr

const nl: Dict = {
  meta: { place: 'Bredene, Belgische kust' },
  nav: { skip: 'Naar de inhoud', book: 'Boeken', soundOn: 'Geluid uit', soundOff: 'Geluid aan', sound: 'Geluid', menuLang: 'Taal' },
  loader: { place: 'Bredene — Noordzee' },
  hero: {
    kicker: 'Tiny house · Privé jacuzzi & sauna',
    title: 'Brume',
    sub: 'Bredene, Belgische kust',
    scroll: 'Naar de stoom',
  },
  manifestoLabel: 'Manifest',
  manifesto: ['Zevenhonderd meter duinen.', 'Twee uur stoom.', 'Alleen voor jullie twee.'],
  passage: {
    label: 'De doortocht',
    toSteam: 'tot de stoom',
    chapters: [
      { t: 'Het strand', l: 'De zilte wind.' },
      { t: 'De duinen', l: 'Het helmgras buigt.' },
      { t: 'De tuin', l: 'Eindelijk beschut.' },
      { t: 'Het bad', l: 'Nul meter. Stoom.' },
    ],
  },
  ritual: {
    label: 'Het ritueel',
    title: ['Het', 'Ritueel'],
    intro: 'Onder de luifel, beschut door planten.',
    items: [
      { k: 'Jacuzzi', v: 'In de tuin, onder de luifel.' },
      { k: 'Sauna', v: 'Hout en droge warmte.' },
      { k: '2 u', v: 'Elke nacht een privémoment.' },
    ],
    cold: 'Koud',
    hot: 'Warm',
    hint: 'Schuif naar de warmte',
    states: ['nevel', 'stoom'],
    sliderLabel: 'Temperatuur van de pagina, van koud naar warm',
  },
  house: {
    label: 'Het huis',
    title: ['Het', 'Huis'],
    intro: 'Klein van maat. Gemaakt voor twee.',
    facts: [
      { n: '2', l: 'gasten' },
      { n: '1', l: 'slaapkamer' },
      { n: '1', l: 'badkamer' },
    ],
    amenities: ['Keuken', 'Wifi', 'Gratis parkeren', 'Zwembad in de zomer'],
    photos: {
      exterior: 'Het huis, in een rustige buurt.',
      jacuzzi: 'De jacuzzi, onder de luifel.',
      sauna: 'De sauna, in de tuin.',
      bedroom: 'De slaapkamer.',
      kitchen: 'De keuken.',
      garden: 'Terras en planten.',
    },
    placeholder: 'Foto volgt',
    swipe: 'Swipe',
  },
  around: {
    label: 'Rondom',
    title: ['Alles', 'rondom'],
    intro: 'Een rustige buurt. De zee te voet.',
    points: { beach: 'Strand', tram: 'Tram', ostend: 'Oostende', bruges: 'Brugge', home: 'Brume' },
    sea: 'Noordzee',
  },
  reviews: {
    label: 'Zij vertellen',
    title: ['Zij', 'vertellen'],
    count: 'beoordelingen',
    outOf: 'op 5',
    themes: 'Wat gasten het vaakst noemen',
    themeList: ['De ontvangst', 'De jacuzzi', 'De netheid'],
    placeholder: 'AVIS À COLLER',
    placeholderNote: 'Echte review in te voegen',
  },
  host: {
    label: 'De gastheer',
    title: 'Steven',
    intro: 'Hij ontvangt jullie. Daarna is de stoom voor jullie.',
    facts: [
      { k: 'Superhost', v: 'erkend door Airbnb' },
      { k: '7 jaar', v: 'Superhost' },
      { k: '< 1 u', v: 'antwoordtijd' },
    ],
    langs: 'Français · Nederlands · English',
    portraitAlt: 'Portret van Steven, de gastheer (foto volgt)',
  },
  book: {
    label: 'Boeken',
    title: ['Jullie nacht', 'wacht'],
    cta: 'Boek jullie nacht',
    note: 'Opent de Airbnb-advertentie in een nieuw tabblad.',
  },
  footer: {
    time: 'Tijd in Bredene',
    air: 'Lucht',
    sea: 'Zee',
    wind: 'Wind',
    weather: 'Live, Open-Meteo',
    loading: '—',
    top: 'Naar boven',
    rights: 'Tiny house · Bredene',
  },
  cursor: { view: 'Bekijk', drag: 'Schuif', book: 'Boek' },
  weather: {
    0: 'Helder', 1: 'Vrij helder', 2: 'Bewolkt', 3: 'Betrokken', 45: 'Mist', 48: 'Rijpmist',
    51: 'Motregen', 53: 'Motregen', 55: 'Motregen', 61: 'Regen', 63: 'Regen', 65: 'Zware regen',
    71: 'Sneeuw', 73: 'Sneeuw', 75: 'Sneeuw', 80: 'Buien', 81: 'Buien', 82: 'Buien', 95: 'Onweer',
  },
}

const en: Dict = {
  meta: { place: 'Bredene, Belgian coast' },
  nav: { skip: 'Skip to content', book: 'Book', soundOn: 'Mute sound', soundOff: 'Play sound', sound: 'Sound', menuLang: 'Language' },
  loader: { place: 'Bredene — North Sea' },
  hero: {
    kicker: 'Tiny house · Private hot tub & sauna',
    title: 'Brume',
    sub: 'Bredene, Belgian coast',
    scroll: 'Down to the steam',
  },
  manifestoLabel: 'Manifesto',
  manifesto: ['Seven hundred metres of dunes.', 'Two hours of steam.', 'Just for the two of you.'],
  passage: {
    label: 'The passage',
    toSteam: 'to the steam',
    chapters: [
      { t: 'The beach', l: 'Salt on the wind.' },
      { t: 'The dunes', l: 'The marram grass bends.' },
      { t: 'The garden', l: 'Sheltered, at last.' },
      { t: 'The bath', l: 'Zero metres. Steam.' },
    ],
  },
  ritual: {
    label: 'The ritual',
    title: ['The', 'Ritual'],
    intro: 'Under the canopy, sheltered by plants.',
    items: [
      { k: 'Hot tub', v: 'In the garden, under the canopy.' },
      { k: 'Sauna', v: 'Wood and dry heat.' },
      { k: '2 h', v: 'A private slot, every night.' },
    ],
    cold: 'Cold',
    hot: 'Hot',
    hint: 'Slide towards the heat',
    states: ['mist', 'steam'],
    sliderLabel: 'Page temperature, from cold to hot',
  },
  house: {
    label: 'The house',
    title: ['The', 'House'],
    intro: 'Small in size. Made for two.',
    facts: [
      { n: '2', l: 'guests' },
      { n: '1', l: 'bedroom' },
      { n: '1', l: 'bathroom' },
    ],
    amenities: ['Kitchen', 'Wi-Fi', 'Free parking', 'Pool in summer'],
    photos: {
      exterior: 'The house, on a quiet street.',
      jacuzzi: 'The hot tub, under the canopy.',
      sauna: 'The sauna, in the garden.',
      bedroom: 'The bedroom.',
      kitchen: 'The kitchen.',
      garden: 'Terrace and plants.',
    },
    placeholder: 'Photo to come',
    swipe: 'Swipe',
  },
  around: {
    label: 'Around',
    title: ['All', 'around'],
    intro: 'A quiet neighbourhood. The sea on foot.',
    points: { beach: 'Beach', tram: 'Tram', ostend: 'Ostend', bruges: 'Bruges', home: 'Brume' },
    sea: 'North Sea',
  },
  reviews: {
    label: 'In their words',
    title: ['In their', 'words'],
    count: 'reviews',
    outOf: 'out of 5',
    themes: 'What guests mention most',
    themeList: ['The welcome', 'The hot tub', 'The cleanliness'],
    placeholder: 'AVIS À COLLER',
    placeholderNote: 'Real review excerpt to paste',
  },
  host: {
    label: 'Your host',
    title: 'Steven',
    intro: 'He welcomes you. Then leaves you the steam.',
    facts: [
      { k: 'Superhost', v: 'recognised by Airbnb' },
      { k: '7 years', v: 'as a Superhost' },
      { k: '< 1 h', v: 'response time' },
    ],
    langs: 'Français · Nederlands · English',
    portraitAlt: 'Portrait of Steven, the host (photo to come)',
  },
  book: {
    label: 'Book',
    title: ['Your night', 'is waiting'],
    cta: 'Book your night',
    note: 'Opens the Airbnb listing in a new tab.',
  },
  footer: {
    time: 'Time in Bredene',
    air: 'Air',
    sea: 'Sea',
    wind: 'Wind',
    weather: 'Live, Open-Meteo',
    loading: '—',
    top: 'Back to top',
    rights: 'Tiny house · Bredene',
  },
  cursor: { view: 'View', drag: 'Drag', book: 'Book' },
  weather: {
    0: 'Clear sky', 1: 'Mostly clear', 2: 'Cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog',
    51: 'Drizzle', 53: 'Drizzle', 55: 'Drizzle', 61: 'Rain', 63: 'Rain', 65: 'Heavy rain',
    71: 'Snow', 73: 'Snow', 75: 'Snow', 80: 'Showers', 81: 'Showers', 82: 'Showers', 95: 'Thunderstorm',
  },
}

const dicts: Record<Lang, Dict> = { fr, nl, en }

const LangCtx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({
  lang: 'fr',
  t: fr,
  setLang: () => {},
})

function initialLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang') as Lang | null
    if (q && LANGS.includes(q)) return q
    const s = localStorage.getItem('brume-lang') as Lang | null
    if (s && LANGS.includes(s)) return s
  } catch {
    /* storage unavailable */
  }
  const nav = navigator.language.slice(0, 2) as Lang
  return LANGS.includes(nav) ? nav : 'fr'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo(
    () => ({
      lang,
      t: dicts[lang],
      setLang: (l: Lang) => {
        setLangState(l)
        try {
          localStorage.setItem('brume-lang', l)
        } catch {
          /* ignore */
        }
      },
    }),
    [lang],
  )
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)
