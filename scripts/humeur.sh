#!/usr/bin/env bash
# Change l'humeur de la boîte noire en direct : écrit state.json, commit, push.
# À lancer depuis un clone du dépôt.
# Usage :
#   scripts/humeur.sh calme
#   scripts/humeur.sh tristesse '{"lumiere":0.8,"couleurA":"#4060ff","transition":15}'
# Le casque voit le changement en 3 à 5 secondes.
set -euo pipefail
cd "$(dirname "$0")/.."
HUMEUR="${1:?humeur manquante (vide, calme, sousleau, joie, jalousie, tristesse, colere, peur, anxiete, emerveillement, amour, nostalgie)}"
REGLAGES="${2:-{\}}"
jq -n --arg h "$HUMEUR" --argjson r "$REGLAGES" '{humeur:$h, reglages:$r}' > state.json
git add state.json
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "mise à jour"
git -c push.negotiate=true push -q 2>&1 | grep -v negotiation || true
echo "Humeur envoyée : $(jq -c . state.json)"
