# BRUME — site vitrine immersif

Tiny house avec jacuzzi et sauna privés à Bredene, côte belge.
Un passage du froid au chaud : la plage, les dunes, le jardin abrité, puis la vapeur.

```bash
cd brume
npm install
npm run dev      # http://localhost:5173  (?lang=fr|nl|en pour forcer la langue)
npm run build    # typecheck + build de production dans dist/
npm run preview
```

## Avant la mise en ligne

| À faire | Où |
| --- | --- |
| Domaine réel (canonical, Open Graph, JSON-LD) | `.env` → `VITE_SITE_URL` |
| Photos réelles (WebP/AVIF ~1600 px, < 250 Ko) | `public/photos/` puis `src/lib/photos.ts` |
| Portrait de Steven | `public/photos/` puis `hostPortrait` dans `src/lib/photos.ts` |
| Extraits d'avis **réels** (actuellement « AVIS À COLLER ») | tableau `REVIEWS` dans `src/sections/Reviews.tsx` |
| Textes FR / NL / EN | `src/lib/i18n.tsx` |

Lien de réservation : `airbnbUrl()` dans `src/lib/tokens.ts` (airbnb.fr / .nl / .com selon la langue).

## Architecture

```
src/
  lib/          tokens (palette, easing, durées, données réelles), store partagé DOM↔WebGL,
                i18n, Lenis + GSAP, son procédural (Web Audio), chaleur → variables CSS
  three/        scène 3D : ciel, mer, dunes, oyats instanciés, maison, vapeur, brume,
                voile/dissolution, caméra pilotée par le scroll — shaders GLSL écrits à la main
  sections/     Hero, Manifeste, Passage (épinglé), Rituel (curseur Froid ↔ Chaud), Maison,
                Autour (carte SVG), Avis, Hôte, Réserver, Footer (heure + météo en direct)
  components/   Loader, HUD + ligne d'horizon, curseur, grain, boutons magnétiques, split-text, MistSeam
```

- **Une seule courbe** : `cubic-bezier(0.65, 0, 0.35, 1)` (CSS `--ease`, GSAP `brume`), durées 0,6 / 1,2 / 1,8 s.
- **Performance** : DPR ≤ 2 (1,5 sur mobile) avec baisse adaptative, scène 3D et Three.js chargés en différé
  pendant l'intro, rendu stoppé une fois la scène dissoute. Sur mobile : pas d'herbe instanciée,
  moins de particules et de couches de brume.
- **prefers-reduced-motion** : pas de smooth scroll, rendu 3D à la demande (image fixe), textes visibles d'emblée.
- **Son** : généré en direct (vagues, vent, crépitement), coupé par défaut.
- **Météo** : [Open-Meteo](https://open-meteo.com/) (gratuit, sans clé), chargée quand le footer approche.
