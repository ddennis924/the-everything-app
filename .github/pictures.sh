#!/usr/bin/env bash
# Puts new pictures on the pictures branch.
#   .github/pictures.sh tour|rest|updates <folder>     The tour's go in light/ and dark/, the others in a folder with their own name.
set -euo pipefail
kind=$1 from=$(cd "$2" && pwd)
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
if git fetch --depth 1 origin pictures; then git checkout -fB pictures FETCH_HEAD; else git checkout --orphan pictures; fi
case $kind in
  tour) for f in $(git ls-files | cut -d/ -f1 | sort -u); do case $f in rest | updates) continue ;; esac; git rm -rfq "$f"; done; cp -R "$from/." . ;;
  *) git rm -rfq --ignore-unmatch "$kind"; mkdir -p "$kind"; cp -R "$from/." "$kind/" ;;
esac
case $kind in tour) git add -A .; about= ;; rest) git add -A rest; about=' at rest' ;; *) git add -A "$kind"; about=", $kind" ;; esac
git commit -m "Pictures of ${GITHUB_SHA::7}$about" --allow-empty
git push origin pictures
