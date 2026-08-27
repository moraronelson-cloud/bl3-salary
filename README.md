# BL3 Paiement des salaires

Application web mobile pour enregistrer les travailleurs et les paiements de salaire.

Fonctions incluses:
- Numéro permanent de travailleur
- Noms
- Montant
- Numéro de téléphone / WhatsApp
- Observation
- Date et statut Payé / En attente
- Tableau de bord avec totaux
- Recherche et filtres
- Bouton WhatsApp avec reçu prérempli
- Export CSV compatible Excel
- Sauvegarde / restauration JSON
- Fonctionnement hors ligne après première ouverture
- Installation comme application sur Android (PWA)
- Données stockées localement dans le navigateur

## Utilisation la plus simple
1. Hébergez le dossier sur un serveur web statique (Netlify, GitHub Pages, Cloudflare Pages, etc.).
2. Ouvrez l'URL sur le téléphone.
3. Ajoutez les travailleurs.
4. Enregistrez les paiements.
5. Appuyez sur WhatsApp pour envoyer le reçu.
6. Faites régulièrement une sauvegarde JSON.

## Important
Le bouton WhatsApp ouvre WhatsApp avec le message déjà préparé. L'utilisateur confirme l'envoi lui-même.
Les données ne quittent pas l'appareil sauf lorsqu'un export ou une sauvegarde est créé.
