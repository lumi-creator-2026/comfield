# Scentparfums — L’art du parfum d’exception

Parfumerie de luxe immersive en 3D : Next.js (App Router), React Three Fiber, GSAP + ScrollTrigger, Lenis, Zustand, Tailwind.
« Le Palais des Essences » : une galerie de marbre veiné d’or où les quinze flacons flottent, se saisissent et tournent au doigt.

## Installation

```bash
cd scentparfums
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production
```

Variables (copier `.env.example` en `.env.local`) :

| Variable | Rôle |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | URL publique (SEO, JSON-LD, retour de paiement) |
| `STRIPE_SECRET_KEY` | Active le paiement Stripe Checkout |
| `NEWSLETTER_WEBHOOK_URL` | Optionnel : reçoit les inscriptions (Brevo, Mailchimp, Zapier…) |

## Arborescence

```
app/
  layout.tsx                 polices, métadonnées, Open Graph
  page.tsx                   accueil + JSON-LD (ItemList de Product, prix EUR)
  parfums/[slug]/page.tsx    15 pages statiques partageables (ouvrent la fiche)
  api/checkout/route.ts      session Stripe Checkout (prix relus côté serveur)
  api/newsletter/route.ts    inscription à la lettre
  mentions-legales/          mentions, CGV, confidentialité ([À COMPLÉTER])
  sitemap.ts, robots.ts
components/
  Experience.tsx             orchestration : Lenis, ScrollTrigger, URL, verrouillages
  three/                     Canvas unique, caméra, décor, lumière, post-production
    Bottle.tsx               flacon interactif (gestes, inertie, ressort, liquide)
    BottleModel.tsx          procédural ou .glb — point d’entrée unique
    bottles/                 Oman 150 / Oman 100, Sospiro, Naxos, Matière Première & Rosendo Mateu
  sections/                  Hero, Rideau, Showcase (rangées & carrousel), Coffret, Réassurance, Footer
  ui/                        Header, Loader, Curseur, Fiche produit, Panier, Photos…
data/products.ts             catalogue (prix, couleurs, notes, photos)
lib/                         stores Zustand, état partagé 3D/DOM, gestes, scroll
public/images/parfums/       photos réelles détourées (+ photos avec coffret)
```

## Photos des parfums

Les photos réelles sont détourées (fond transparent, WebP) dans `public/images/parfums/` :
`<slug>.webp` pour le flacon, `<slug>-coffret.webp` pour la vue avec l’étui quand elle existe.
Elles apparaissent sur les cartes, la fiche produit (agrandissables), le panier, l’animation
d’envol vers le panier, le repli sans WebGL et les données structurées.

Pour changer une photo : remplacez le fichier en gardant le même nom (idéalement fond
transparent, ~1 000 px de haut), ou modifiez `photo` / `photoCoffret` dans `data/products.ts`.
Matière Première Radical Rose et Rosendo Mateu Nº 5 sont pour l’instant extraits de la photo
de vitrine : une photo produit dédiée sera plus nette.

## Remplacer les flacons 3D par des modèles .glb

1. Exportez le flacon en glTF binaire : base à `y = 0`, axe Y vertical, face avant vers `+Z`,
   hauteur 1,2 à 1,7 unité. Compressez-le :
   `npx gltf-transform optimize in.glb out.glb --compress draco --texture-compress ktx2`
2. Déposez-le dans `public/models/<slug>.glb`.
3. Dans `data/products.ts`, ajoutez `modele: '/models/<slug>.glb'` au produit.

Rien d’autre à toucher : gestes, physique, lévitation, lumière et fiche produit restent identiques.

## Brancher le paiement

**Stripe (inclus)** — renseignez `STRIPE_SECRET_KEY`. Le bouton « Finaliser ma commande »
appelle `/api/checkout`, qui recalcule les prix depuis le catalogue et redirige vers Stripe
Checkout. Ajoutez un webhook `checkout.session.completed` pour enregistrer les commandes.

**Shopify** — remplacez le contenu de `app/api/checkout/route.ts` par un appel à la Storefront
API (`cartCreate` avec les `merchandiseId` de vos variantes, stockés par exemple dans un champ
`shopifyVariantId` ajouté à chaque produit) et renvoyez `{ url: cart.checkoutUrl }` : le panier
côté client n’a pas besoin de changer.

## À valider avant la mise en ligne

- Pyramides olfactives marquées `notesAValider` (badge « [À COMPLÉTER] » visible en
  développement) : seule celle de Xerjoff Naxos est confirmée.
- Textes de réassurance (délais, livraison offerte, moyens de paiement) et mentions légales.

## Rendu réaliste

- **Verre réfractant partagé** (qualité haute) : la scène est rendue une fois par image sans
  les coques de verre, puis tous les flacons réfractent cette texture (`MeshTransmissionMaterial`) :
  épaisseur, aberration chromatique, liquide visible à travers le verre.
- **Jus transmissif** : couleur obtenue par la loi de Beer-Lambert, plus dense sur les bords et en
  haut, lumineux au cœur, surface animée (vague, ménisque).
- **Flaques de lumière colorée** projetées par chaque flacon sur le marbre, **velours** à
  micro-relief de fibres (Sospiro), **occlusion ambiante** (N8AO) et tone mapping **Khronos PBR
  Neutral**, conçu pour restituer fidèlement les couleurs des produits.
- Paliers automatiques selon les images par seconde, la **netteté en priorité** :
  `ultra` (tout) → `high` (sans profondeur de champ, occlusion ni caustiques) → `medium`
  (reflets + jus transmissif) → `low` (matériaux légers). La densité de pixels reste celle de
  l'écran (Retina, plafonnée à 2) et n'est abaissée qu'en tout dernier recours.
- Shaders précompilés pendant le loader : pas de saccade à l'arrivée d'une section.

## Accessibilité & performance

- `prefers-reduced-motion` : défilement natif, rotations automatiques coupées, transitions courtes.
- Clavier : ← → tournent le flacon, ↑ ↓ l’inclinent sur la fiche, `Entrée` ouvre la fiche,
  `+`/`-` zooment, `Échap` ferme.
- Qualité adaptative (`PerformanceMonitor`) : DPR de l'écran jusqu'à 2 sur bureau comme sur mobile,
  profondeur de champ, occlusion et caustiques réservées aux appareils puissants.
- Sans WebGL : galerie de photos réelles, panier et fiche produit restent fonctionnels.
