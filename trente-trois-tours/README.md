# Trente Trois Tours — site immersif 3D

Site du restaurant **Trente Trois Tours** (brasserie · restaurant · bar, La Louvière).
On arrive dans la rue, devant la façade de nuit, on pousse la porte, on se promène dans la salle,
on choisit une table, on s'assoit, on consulte la carte et on réserve.

## Lancer

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production → dist/
npm run preview   # sert dist/ (http://localhost:4173)
```

Stack : React 19, Three.js, React Three Fiber, Drei, postprocessing, GSAP, Vite, React Router.

## Parcours

`FAÇADE → ENTRER → SALLE → EXPLORATION → TABLE → VUE ASSISE → CARTE → RÉSERVATION`

| Contrôle | Ordinateur | Mobile |
| --- | --- | --- |
| Se déplacer | ZQSD / WASD / ↑↓ (Maj = plus vite), molette | joystick en bas à gauche |
| Regarder | glisser la souris, ← → | glisser un doigt |
| Interagir | clic sur une table, ou Entrée / E quand l'invite apparaît | toucher l'invite |
| Revenir | Échap | boutons « Se lever », « ← Salle » |
| Visite automatique | bouton **Explorer** | idem |

## Routes

- `/experience` : l'expérience 3D (par défaut). Sans WebGL, une version photo prend le relais automatiquement (`?photos` pour la forcer).
- `/restaurant`, `/menu`, `/reservation`, `/contact` : pages classiques, sans téléchargement de Three.js.

Paramètres de test : `?debug` expose `window.__ttt` (état de l'expérience), `?q=low` / `?q=high` force la qualité, `?nofx` désactive le post-traitement.

## À compléter avant la mise en ligne

| Fichier | Quoi |
| --- | --- |
| `src/data/info.js` | adresse, téléphone, e-mail, horaires, réseaux sociaux (valeurs provisoires) |
| `src/data/menu.js` | plats et **prix** (indicatifs), allergènes ; photos des desserts et cocktails (une étiquette « vinyle » s'affiche en attendant) |
| `src/data/tables.js` | plan de salle, capacités, tables déjà prises (`BOOKED_TONIGHT`, démonstration) |
| `src/ui/Reservation.jsx` | les réservations sont stockées dans le navigateur (localStorage) : à brancher sur votre outil de réservation (Zenchef, TheFork, e-mail…) dans `addReservation` (`src/lib/store.js`) |

## Organisation

```
src/
  experience/   scène 3D : façade (Street), salle + bar + véranda (Interior), mobilier (Furniture),
                caméra et déplacements (CameraRig), textures procédurales, matériaux, effets
  ui/           HUD minimal, carte, réservation, joystick, navigation
  pages/        pages 2D + version photo de secours
  data/         carte, tables, coordonnées
public/images   photos du restaurant et des plats (optimisées)
public/fonts    Archivo Black, Manrope, Cormorant Garamond (OFL, auto-hébergées)
```

## Performance

- Textures générées en canvas (aucun modèle ni texture lourde à télécharger), géométries instanciées pour les bouteilles et verres.
- Nombre de lumières dynamiques limité, halos et lueurs simulés par des plans additifs.
- Qualité adaptative : mobile et machines modestes passent en mode allégé (sans AO, sans profondeur de champ, sans reflets temps réel, moins de lumières). `PerformanceMonitor` bascule aussi en mode allégé si le framerate chute.
- Three.js est chargé uniquement sur `/experience` (code splitting).

## Déploiement

Application monopage : toutes les routes doivent servir `index.html`.
`public/_redirects` (Netlify) et `vercel.json` (Vercel) sont fournis.
