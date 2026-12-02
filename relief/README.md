# Relief — Des sites qui ont du relief.

Site vitrine du studio Relief : Vite + JavaScript vanilla, Three.js, GSAP + ScrollTrigger, Lenis.

## Démarrer

```bash
cd relief
npm install
cp .env.example .env      # puis remplir la clé Web3Forms
npm run dev               # http://localhost:5173
npm run build             # site final dans dist/
npm run preview           # tester la version finale
```

## Arborescence

```
relief/
├── index.html                 Accueil (toutes les sections)
├── mentions-legales.html      Mentions légales (BCE/TVA à compléter)
├── confidentialite.html       Politique de confidentialité (RGPD)
├── vite.config.js             Build + gabarits + sitemap/robots générés
├── .env.example               Clé Web3Forms + adresse du site
├── public/
│   ├── brand/                 Logos (SVG + PNG d'origine), icône
│   ├── og-relief.png          Image de partage (1200×630)
│   ├── favicon-32.png, apple-touch-icon.png, icon-192/512.png
│   └── site.webmanifest
├── scripts/generate-og.mjs    Régénère l'image de partage et les icônes (optionnel)
└── src/
    ├── data/offres.js         ← LES PRIX (fichier unique)
    ├── data/render.js         Rendu HTML des offres/options (au build, donc lisible par Google)
    ├── partials/              Nav, pied de page, logo, éléments communs
    ├── styles/main.css        Design system + toutes les sections
    ├── main.js / legal.js     Points d'entrée
    └── js/
        ├── preloader.js       Préchargement (le relief se construit)
        ├── hero3d.js          Scène Three.js (chargée en différé)
        ├── sections.js        Titre mot à mot, bandeau, manifeste, tilt, méthode, projets, pied de page
        ├── form.js            Validation, estimation en direct, envoi
        ├── cursor.js          Curseur + boutons magnétiques
        ├── nav.js, transitions.js, scroll.js, logo.js, env.js
```

Dépendances : `three`, `gsap`, `lenis`, `@fontsource/syne`, `@fontsource/inter` (polices hébergées sur le site, pas de Google Fonts → RGPD) ; en développement : `vite`. Rien d'autre.

## Changer les prix

Tout est dans `src/data/offres.js` : formules, options, bandeau, « Comment ça marche ». Les cartes, le formulaire et l'estimation se mettent à jour automatiquement.

## Ajouter vos réalisations

Dans `index.html`, section « Réalisations » : remplacez `[PROJET 1]`…, mettez l'adresse du site dans `href`, et déposez dans `public/projets/` une image (`data-poster="/projets/x.webp"`) et une courte vidéo muette (`data-video="/projets/x.mp4"`, ~5 s, < 2 Mo).

## Formulaire : créer la clé Web3Forms (2 minutes, gratuit)

1. Allez sur https://web3forms.com, saisissez `noa26.baldi@hotmail.com`, cliquez « Create Access Key ».
2. La clé arrive par e-mail. Collez-la dans `.env` : `VITE_WEB3FORMS_KEY=votre-clé`.
3. Sur Netlify/Vercel, ajoutez la même variable dans les réglages du projet (Environment variables), puis redéployez.

Sans clé : en local l'envoi est simulé (visible dans la console) ; en ligne un message invite à écrire par e-mail.
La clé Web3Forms est publique par conception (elle ne permet que d'envoyer vers votre adresse).

## Mettre en ligne gratuitement

**Netlify** (recommandé) : poussez le dépôt sur GitHub → netlify.com → « Add new site » → importer le dépôt → *Base directory* `relief`, *Build command* `npm run build`, *Publish directory* `relief/dist` (déjà dans `netlify.toml`). Ajoutez `VITE_WEB3FORMS_KEY` et `SITE_URL` dans *Environment variables*.

**Vercel** : vercel.com → « Add New Project » → importer le dépôt → *Root Directory* `relief` (Vite est détecté automatiquement) → mêmes variables.

**Nom de domaine** : vérifiez la disponibilité de `relief.be` chez un registraire belge (OVHcloud, Combell, one.com…, ~10 €/an). S'il est pris : `relief-studio.be`, `studiorelief.be`, `relief-web.be`. Puis dans Netlify/Vercel → *Domains* → ajoutez le domaine et suivez les instructions DNS (le HTTPS est automatique). Mettez enfin `SITE_URL=https://www.votre-domaine.be` et redéployez (sitemap, balises de partage et données structurées l'utilisent).

## Avant la mise en ligne

- Mentions légales : nom, adresse, n° BCE/TVA (`<!-- BCE / TVA à ajouter -->` dans le pied de page).
- Confirmer la mention « Prix hors TVA » (`src/data/offres.js`).
- Déclarer le site dans Google Search Console et envoyer `sitemap.xml`.

## Notes techniques

- La 3D (un seul plan-séquence : la surface à l'aube, la faille, les strates, les vitrines, le cœur) se charge pendant le préchargement, après le premier affichage. Ajouter `?3d` à l'adresse force la 3D sur un appareil sans carte graphique ; `?fps` affiche un compteur de fluidité (images/s, pire image, résolution, carte graphique).
- Sans WebGL, sur un rendu logiciel, ou avec « réduire les animations » (`prefers-reduced-motion`) : la version fixe. Sept images photographiées dans le monde 3D (`public/stills/`, une série paysage `d-…`, une série portrait `m-…`, 397 Ko en tout) se relaient en fondu d'une section à l'autre, chargées au fil de la descente. Avec « réduire les animations », ni préchargement, ni défilement fluide, ni curseur.
- Lighthouse mesuré en local (décembre 2026) : mobile 93 / 100 / 100 / 100, ordinateur 98 / 100 / 100 / 100 (Performance / Accessibilité / Bonnes pratiques / SEO).
- Charge graphique mesurée : sur ordinateur, 84 appels de dessin et 1,9 M de triangles à la surface, 23 à 38 appels et 370 000 à 750 000 triangles sous terre ; sur mobile, 66 appels et 310 000 triangles au plus. La qualité s'adapte seule (résolution, ombres, profondeur de champ) si l'image ralentit.
- Le préchargement n'est joué qu'une fois par session.
