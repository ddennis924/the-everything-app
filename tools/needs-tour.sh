#!/usr/bin/env bash
# Says which files keep a version from going to the phone by itself: everything that changed since the last one, except single apps.
#   tools/needs-tour.sh [commit]        (the newest one, unless you name another)
# Empty means only apps made by asking changed, with the lists that name them. They fail alone, so quick checks are enough.
# Bucketwise, the builder and what apps share need the iPhone test first.
set -euo pipefail
cd "$(dirname "$0")/.."
last=$(git tag -l 'update-*' 'testflight-*' --sort=-creatordate --merged "${1:-HEAD}" | head -1)
[ -n "$last" ] || { echo 'everything, because no version on TestFlight takes updates yet'; exit 0; }
git diff --name-only "$last" "${1:-HEAD}" | grep -vE '^(src/(apps|app)/[a-z]+/|src/apps/(index|rules)\.ts$|supabase/functions/everything/index\.ts$|src/server/|tools/|builder/|\.maestro/|\.github/|[^/]*\.md$)|\.test\.ts$' || true
git diff --name-only "$last" "${1:-HEAD}" -- src/apps/bucketwise src/app/bucketwise src/apps/builder src/app/builder src/app/ask | grep -v '\.test\.ts$' || true
