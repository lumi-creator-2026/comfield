# Trente Trois Tours by Stefano — site officiel

Site vitrine du restaurant **Trente Trois Tours by Stefano**, Place Communale 12, 7100 La Louvière.
Grillades au feu de bois, pâtes maison, bar.

Direction artistique reprise de l'identité de la maison (affiches « Menu » et « Nos horaires ») :
papier ancien, vert olive, terracotta, typographies condensées et Art déco, badge vinyle.
Toutes les photos sont celles du restaurant.

## Lancer

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production → dist/ (site statique, à héberger n'importe où)
npm run preview
```

React 19 + Vite. Aucune dépendance lourde : la page pèse ~75 Ko de JavaScript compressé.

## Deux entrées

- **`/` — la visite immersive.** On arrive devant la façade de nuit, on pousse la porte, on se promène
  dans la salle, au bar, dans la véranda et en terrasse, on choisit sa table, on s'assoit, on lit la carte
  et on réserve. Tout est fait avec **les vraies photos** du restaurant, mises en relief par un petit moteur
  WebGL (`src/experience/Stage.js`) à partir de cartes de profondeur calculées par IA (Depth Anything V2,
  fichiers `public/depth/*.png`).
  Commandes : glisser pour regarder, molette / ↑ / pincer pour avancer, clic sur un repère, Échap pour revenir,
  bouton **Explorer** pour la visite automatique.
- **`/restaurant` — le site classique** (une page). Utilisé automatiquement si l'appareil ne gère pas WebGL.

Les tables et leur position sur les photos se règlent dans `src/experience/scenes.js`
(`BOOKED_TONIGHT` = tables affichées « réservées », pour la démonstration).
Après avoir remplacé une photo d'une scène, il faut régénérer sa carte de profondeur (même nom, en `.png`).

## Sections du site classique

Accueil · La maison · La carte (survol d'un plat = photo) · Planche antipasto · Les lieux (salle, véranda, terrasse)
· Galerie · Horaires (le jour courant est mis en évidence) · Réservation · Accès (Google Maps) · Pied de page.

## Mettre à jour

| Fichier | Contenu |
| --- | --- |
| `src/data/menu.js` | la carte et les prix (repris de l'affiche « Menu ») |
| `src/data/drinks.js` | les boissons et leurs prix (affiche « Boissons » du comptoir) |
| `src/data/info.js` | adresse, horaires, Instagram, téléphone |
| `public/images/` | photos (remplacer un fichier en gardant le même nom suffit) |

## Réservation

Il n'y a pas encore d'outil de réservation en ligne : le formulaire vérifie la demande
(jours d'ouverture, créneaux de cuisine 18h–21h30), la met en forme, la copie et ouvre la conversation
Instagram @trentetroistours. Pour brancher un vrai service (Zenchef, TheFork, e-mail…), modifier
`src/components/Reservation.jsx`.
