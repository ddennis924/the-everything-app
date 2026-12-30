#!/usr/bin/env bash
# Puts new pictures on the pictures branch.
#   .github/pictures.sh tour|rest <folder>     The tour's go in light/ and dark/, and the measurement at rest in rest/.
set -euo pipefail
kind=$1 from=$(cd "$2" && pwd)
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
if git fetch --depth 1 origin pictures; then git checkout -fB pictures FETCH_HEAD; else git checkout --orphan pictures; fi
case $kind in
  tour) for f in $(git ls-files | cut -d/ -f1 | sort -u); do [ "$f" = rest ] || git rm -rfq "$f"; done; cp -R "$from/." . ;;
  rest) git rm -rfq --ignore-unmatch rest; mkdir -p rest; cp -R "$from/." rest/ ;;
esac
git add -A $([ "$kind" = rest ] && echo rest || echo .)
git commit -m "Pictures of ${GITHUB_SHA::7}$([ "$kind" = tour ] || echo ' at rest')" --allow-empty
git push origin pictures
