#!/usr/bin/env bash
# Change l'humeur de la boîte noire en direct : écrit state.json, commit, push.
# À lancer depuis un clone du dépôt.
# Usage :
#   scripts/humeur.sh calme
#   scripts/humeur.sh tristesse '{"lumiere":0.8,"couleurA":"#4060ff","transition":15}'
# Le casque voit le changement en quelques secondes.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull -q --ff-only || true
HUMEUR="${1:?humeur manquante (vide, calme, calmeProfond, sousleau, joie, tristesse, colere, jalousie, jalousieAbstraite, peur, peurPerte, solitude, curiosite, claude, anxiete, emerveillement, amour, nostalgie)}"
REGLAGES="${2:-{\}}"
CODE=$(jq -r '.code // ""' state.json 2>/dev/null || echo "")
jq -n --argjson t "$(date +%s%3N)" --arg h "$HUMEUR" --argjson r "$REGLAGES" --arg c "$CODE" \
  '{humeur:$h, reglages:$r, t:$t} + (if $c != "" then {code:$c} else {} end)' > state.json
git add state.json
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "mise à jour"
for i in 1 2 3; do git -c push.negotiate=true push -q 2>/dev/null && break; sleep 2; done
echo "Humeur envoyée : $(jq -c . state.json)"
