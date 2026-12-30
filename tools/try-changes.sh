#!/usr/bin/env bash
# Tries changes on a copy of an app's data before they go to the server.
#   tools/try-changes.sh data.json changes.json
# data.json is everything.apps.main and .apart put together. changes.json is a list of {"app", "do", "with"}.
# Keep both files outside this folder: the repository is public.
set -euo pipefail
[ $# = 2 ] || { sed -n '2,5s/^# //p' "$0"; exit 2; }
data=$(realpath "$1") changes=$(realpath "$2") out=$(mktemp -d)
cd "$(dirname "$0")/.."
npx rolldown tools/try-changes.ts --platform node --format cjs --file "$out/try.cjs" --log-level silent
node "$out/try.cjs" "$data" "$changes"
