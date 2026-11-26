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

## Sections

Accueil · La maison · La carte (survol d'un plat = photo) · Planche antipasto · Les lieux (salle, véranda, terrasse)
· Galerie · Horaires (le jour courant est mis en évidence) · Réservation · Accès (Google Maps) · Pied de page.

## Mettre à jour

| Fichier | Contenu |
| --- | --- |
| `src/data/menu.js` | la carte et les prix (repris de l'affiche « Menu ») |
| `src/data/info.js` | adresse, horaires, Instagram, **téléphone** (vide : à renseigner pour afficher le bouton « Appeler ») |
| `public/images/` | photos (remplacer un fichier en gardant le même nom suffit) |

## Réservation

Il n'y a pas encore d'outil de réservation en ligne : le formulaire vérifie la demande
(jours d'ouverture, créneaux de cuisine 18h–21h30), la met en forme, la copie et ouvre la conversation
Instagram @trentetroistours. Pour brancher un vrai service (Zenchef, TheFork, e-mail…), modifier
`src/components/Reservation.jsx`.
