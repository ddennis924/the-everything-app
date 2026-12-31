#!/usr/bin/env bash
# Lists the files the app itself is made of. The same list means the same app, whatever else changed.
#   tools/app.sh [commit]        (the newest one, unless you name another)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
git ls-tree -r "${1:-HEAD}" | grep -vE $'\t(\\.github/|\\.maestro/|tools/|builder/|supabase/|src/server/|vitest\\.config|[^/]*\\.md$)|\\.test\\.ts$'
