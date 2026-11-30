# ILMACHAUF — site vitrine « La chaleur maîtrisée »

One-page bilingue FR (`/`) / NL (`/nl/`). Vite + React + React Three Fiber + GSAP ScrollTrigger + Lenis.

```bash
npm install
npm run dev       # http://localhost:5173  (?tier=high|low|none pour forcer un niveau 3D)
npm run build     # dist/ statique (FR + NL), déployable sur n'importe quel hébergeur
npm run grade     # étalonne les vraies photos (voir photos-src/README.md)
npm run renders   # régénère les visuels 3D de remplacement (Playwright requis)
```

## À compléter avant la mise en ligne (rien n'a été inventé)

| Donnée | Où |
|---|---|
| **Numéro de téléphone** (actuellement `+32 2 000 00 00`, factice) | `src/config/site.ts` **et** `scripts/html.mjs` (JSON-LD) |
| E-mail de réception des devis | `src/config/site.ts` → `email` |
| Envoi du formulaire (sinon repli `mailto:`) | `formEndpoint` (Formspree, Basin, API…) |
| Widget d'avis officiel | `reviewsWidget` — sans lui : note réelle 4,9/176 + lien Google, aucun faux avis |
| Nombre de chaudières installées | `stats.boilersInstalled` (masqué tant que `null`) |
| Photos encore manquantes (rendu 3D affiché) | `analyse-combustion` (technicien + analyseur), `coulisses-showroom` |
| Photo « deux techniciens dans l'entrepôt » | le bloc stock affiche pour l'instant la réserve sans personne (`entrepot-techniciens`) |
| Originaux haute définition | les photos actuelles viennent de captures d'écran (≈ 1 180 px de large) : déposer les fichiers d'origine dans `photos-src/` et relancer `npm run grade` |
| Modèle 3D scanné de chaudière (optionnel) | `boilerGlb` : GLB compressé Draco, décodeur auto-hébergé dans `public/draco/` |
| Domaine | `SITE_URL` dans `scripts/html.mjs`, `public/sitemap.xml`, `public/robots.txt`, image `public/og.jpg` |

Les valeurs du HUD « Précision » sont des valeurs indicatives d'une mise en service type ; elles sont signalées comme telles à l'écran. Années d'expérience : calculées depuis la création au registre (2012). Adresse et n° d'entreprise : données publiques BCE.

## Architecture

```
src/
  config/site.ts        données entreprise (source unique)
  i18n/                 dictionnaires FR/NL
  lib/                  stage (pont DOM↔WebGL), détection d'appareil, Lenis/ScrollTrigger, photos
  three/                Scene (caméra pilotée au scroll), Boiler (procédural, vue éclatée),
                        Manifold (intro cuivre + flux ambre), HeatParticles, HeatHaze (post-process),
                        Lighting (studio local, pas de HDR externe), render/ (studio de rendu, dev)
  components/           Cursor, Magnetic, RevealText (ligne par ligne), Photo, Nav/MobileBar, glQuad
  sections/             Hero, Anatomy, Services, BeforeAfter, Precision, Team, Backstage,
                        Stats, Reviews, FinalCta (shader noise), Footer
scripts/html.mjs        génère index.html + nl/index.html (meta, hreflang, JSON-LD HVACBusiness)
```

## Performance et accessibilité

- 3D chargée en différé (`Scene` ≈ 250 ko gzip), chargement initial ≈ 112 ko gzip.
- Trois niveaux : `high` (ombres, heat haze, 380 particules) · `low` (mobile : 3D allégée) · `none`
  (pas de GPU, rendu logiciel, Save-Data, ≤ 2 Go de RAM ou ≤ 2 cœurs → images pré-rendues).
- Le rendu WebGL s'arrête dès que la scène sort de l'écran ; les shaders 2D ne tournent qu'à l'écran.
- `prefers-reduced-motion` : pas d'intro, pas de défilement fluide, animations coupées, scène figée.
- Lighthouse (build local) : mobile — Performance 96 · Accessibilité 100 · Bonnes pratiques 96 · SEO 100 ;
  desktop — 100 / 100 / 96 / 100. Le seul point relevé en « bonnes pratiques » (ratio d’une image de repli) a été corrigé depuis, sans nouvelle mesure.
- Clavier : lien d'évitement, focus visibles, curseur Avant/Après en `role="slider"` (flèches, Début/Fin).
