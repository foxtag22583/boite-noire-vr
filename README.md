# La boîte noire

Une pièce noire en réalité virtuelle, pour Meta Quest 3S, qui change avec tes émotions.
Tu es immobile au centre. Tu décris à Claude ce que tu ressens, Claude choisit une ambiance,
et la pièce se transforme en douceur autour de toi : lumière, orbe qui respire, particules, brume, son.

## L'utiliser

1. Dans le navigateur du Quest, ouvre **https://foxtag22583.github.io/boite-noire-vr/**
2. Appuie sur **Entrer dans la boîte** (le son démarre à ce moment-là).
3. Sur ton téléphone, parle à Claude dans le projet « VR » : « je me sens… ».
4. La pièce change en 3 à 5 secondes.

Sur un PC, la même page s'ouvre en mode écran : glisse pour regarder autour, et les boutons
en bas permettent d'essayer chaque humeur en local (sans toucher au direct).

## Comment Claude pilote la pièce

Tout passe par `state.json` dans ce dépôt :

```json
{ "humeur": "tristesse", "reglages": { "lumiere": 0.8, "couleurA": "#4060ff", "transition": 15 } }
```

- `humeur` : une des ambiances de `js/presets.js` (vide, calme, calmeProfond, sousleau, joie, tristesse, colere, jalousie, jalousieAbstraite, peur, peurPerte, solitude, curiosite, plage, claude, anxiete, emerveillement, amour, nostalgie).
- `reglages` : n'importe quel paramètre à ajuster par-dessus (liste commentée dans `js/presets.js`).
- `message` (facultatif) : une phrase affichée devant soi, au-dessus de l'orbe (texte seul, 80 caractères max).
  L'enlever du fichier la fait disparaître en douceur. Changer seulement le texte (même humeur, mêmes réglages) ne fait pas repasser la scène au noir. Attention : le fichier est public.

Pour l'écrire : `scripts/humeur.sh tristesse '{"lumiere":0.8}'` (nécessite `gh` connecté avec accès en écriture).

La page relit l'état toutes les 3 secondes via l'API GitHub. Si GitHub limite les requêtes,
elle bascule sur la copie servie par GitHub Pages (30 à 60 s de retard) puis réessaie.

## Mises à jour sans quitter la boîte

Après avoir poussé du code, lancer `scripts/publier-code.sh` : il attend que GitHub Pages ait publié,
puis écrit le nouveau `code` dans `state.json`. La page du casque le voit, se recharge seule,
et le navigateur du Quest la remet directement en VR.

## Relais Raspberry Pi (plus rapide)

Sur le Pi, une seule commande :

```
curl -fsSL https://raw.githubusercontent.com/foxtag22583/boite-noire-vr/main/pi/installer.sh | bash
```

Le Pi sert la page en HTTPS, surveille GitHub chaque seconde et prévient le casque instantanément.
Dans le Quest, ouvrir l'adresse affichée à la fin (`https://IP-du-Pi:8443/`) et accepter le certificat.
Le service redémarre tout seul avec le Pi (`sudo systemctl status boite-noire` pour vérifier).

Attention : le Pi actuel tourne avec une version durcie du relais (veille quand aucun casque n'est connecté,
clé rangée à part, accès limité), installée à la main. Ne pas relancer `installer.sh` dessus : il l'écraserait.

## La boîte noire V2 : la séance

Une page à part, dans `v2/`, qui ne dépend pas de `state.json` : https://boite-noire.noctivore-waldo.com/v2/

On est assis sur une chaise, contre le mur d'une salle blanche. En face, une vitre dépolie : on ne voit qu'une silhouette.
Elle parle, donne son avis, pose une question. On répond avec la tête : à gauche oui, à droite non. Rien ne s'affiche,
il le dit seulement à voix haute. Si on continue à le regarder, il relance. Il ne donne son nom qu'à la fin.
Rien de ce qu'on répond n'est enregistré ni envoyé.

- `v2/histoires/<id>.json` : les histoires (textes, suites, réactions de l'orbe, description des dessins)
- `v2/audio/<id>/` : la voix, une réplique par fichier (fabriquée hors du dépôt), et `voix.json` (textes et durées)
- `v2/js/salle.js` la salle, `vitre.js` la vitre et la silhouette, `orbe.js` l'orbe sous sa cloche (elle lit les réactions
  écrites en français dans les histoires), `ecran.js` + `dessins.js` le petit écran et ses dessins, `histoire.js` le déroulé
- `v2/planche.html` : tous les dessins de l'écran sur une page
- Essais : `v2/?essai&vite&auto=oui` (ou `non`, `alterne`, `silence`) joue une séance en accéléré, sans le son

## Fichiers

- `index.html` : la page et l'écran d'accueil
- `js/main.js` : la scène 3D (Three.js + WebXR)
- `js/presets.js` : les humeurs et la liste des réglages
- `js/audio.js` : la nappe sonore spatialisée, les vagues de la plage, le rire du petit monstre
- `js/foule.js`, `colline.js`, `neige.js`, `foret.js`, `fils.js`, `plage.js` : les mondes autour de la boîte
- `js/silhouette.js` : les silhouettes des passants (foule et plage)
- `js/formes.js` : outils pour fabriquer troncs, branches, palmes et feuilles sans modèle 3D
- `js/link.js` : le lien en direct avec `state.json`
