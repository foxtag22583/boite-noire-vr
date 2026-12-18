#!/usr/bin/env bash
# Après avoir poussé du code : attend que GitHub Pages ait publié la nouvelle version,
# puis l'annonce dans state.json pour que le casque se recharge tout seul (sans quitter la VR).
set -euo pipefail
cd "$(dirname "$0")/.."
REPO="${BOITE_REPO:-foxtag22583/boite-noire-vr}"
SHA=$(git rev-parse HEAD)
echo "Attente de la publication de ${SHA:0:7}…"
for i in $(seq 1 60); do
  STATE=$(gh api "repos/$REPO/deployments?sha=$SHA&per_page=1" --jq '.[0].statuses_url // ""' 2>/dev/null | xargs -r -I{} gh api {} --jq '.[0].state // ""' 2>/dev/null || true)
  [ "$STATE" = "success" ] && break
  sleep 5
done
[ "$STATE" = "success" ] || { echo "Pages n'a pas fini de publier, réessaie plus tard."; exit 1; }
jq --arg c "${SHA:0:7}" --argjson t "$(date +%s%3N)" '.code = $c | .t = $t' state.json > state.tmp && mv state.tmp state.json
git add state.json
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "mise à jour"
git -c push.negotiate=true push -q 2>&1 | grep -v negotiation || true
echo "Nouvelle version annoncée : ${SHA:0:7}"
