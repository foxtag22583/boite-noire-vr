#!/usr/bin/env bash
# Change l'humeur de la boîte noire en direct, en écrivant state.json sur GitHub.
# Usage :
#   scripts/humeur.sh calme
#   scripts/humeur.sh tristesse '{"lumiere":0.8,"couleurA":"#4060ff","transition":15}'
# Le casque voit le changement en 3 à 5 secondes.
set -euo pipefail
REPO="${BOITE_REPO:-foxtag22583/boite-noire-vr}"
HUMEUR="${1:?humeur manquante (vide, calme, joie, tristesse, colere, peur, anxiete, emerveillement, amour, nostalgie)}"
REGLAGES="${2:-{\}}"
JSON=$(jq -n --arg h "$HUMEUR" --argjson r "$REGLAGES" '{humeur:$h, reglages:$r}')
SHA=$(gh api "repos/$REPO/contents/state.json" --jq .sha 2>/dev/null || true)
ARGS=(-X PUT "repos/$REPO/contents/state.json" -f message="humeur : $HUMEUR" -f content="$(printf '%s\n' "$JSON" | base64 -w0)")
[ -n "$SHA" ] && ARGS+=(-f sha="$SHA")
gh api "${ARGS[@]}" --jq '.commit.sha' >/dev/null
echo "Humeur envoyée : $JSON"
