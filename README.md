# Courses de Noël

Petite web app installable (PWA) pour gérer les courses, le menu et la préparation d'un repas de Noël.

- **Courses** par magasin et par rayon, avec marques, critères de qualité et pièges à éviter.
- Trois états par produit : à prendre, dans le sac, introuvable (avec report vers un autre magasin).
- Quantités recalculées selon le nombre de convives, notes, prix et total.
- **Menu** avec alternatives végétariennes, **préparation** à cocher avec minuteurs.
- Fonctionne **hors ligne** après la première visite. Les données restent sur l'appareil (localStorage).

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` | La page |
| `css/style.css` | Les styles (thèmes clair et sombre) |
| `js/data.js` | Le contenu : produits, menu, préparation |
| `js/app.js` | La logique |
| `sw.js` | Service worker (cache hors ligne, mises à jour) |
| `manifest.webmanifest`, `icons/` | Installation sur l'écran d'accueil |
| `fonts/` | Polices Figtree et Yeseva One (licence SIL Open Font) |

Aucun serveur, aucune dépendance, aucune étape de build.

## Tester en local

```
python -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Publier une mise à jour

Changer le numéro de version dans `sw.js` (`VERSION`) et dans `js/app.js` (`APP_VERSION`), puis pousser sur `main`. L'app affiche alors un bandeau « Nouvelle version disponible ».
