# Notes pour Claude

- Réponds en français. La boîte noire VR se pilote en écrivant `state.json` (voir README).
- Pour changer l'humeur pendant une séance : `scripts/humeur.sh <humeur> '<json de réglages>'`.
  Choisis l'humeur la plus proche de ce qu'il décrit, puis nuance avec `reglages`
  (couleurs, lumière, taille de la pièce, vitesse des particules, note et accord).
  Garde des transitions lentes (8 à 15 s) sauf émotion brusque. Ne mets jamais les mots de la personne dans le fichier : il est public.
- Le code n'a pas d'étape de build : pages statiques servies par GitHub Pages depuis `main`.
- Après chaque changement de code poussé : `scripts/publier-code.sh` (le casque se recharge seul et reste en VR).
