#!/usr/bin/env bash
# Tests a change from the builder on its branch, then puts it on main and sends it to the phone. The workflow "Trial" runs it.
#   tools/trial.sh trial/bucketwise
# What others put on main in the meantime is brought in first and tested with it, so nobody's work is lost or sent untested.
set -euo pipefail
branch=$1 app=${1#trial/}
cd "$(dirname "$0")/.."
stop() { echo "::error::$1"; exit 1; }
[[ "$branch" =~ ^trial/[a-z]{2,24}$ ]] || stop "$branch is not a branch this works on."
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

# The phone checks this too. What main says counts, not what the branch says.
may() {
  local about held tour
  about=$(git show "origin/main:src/apps/$app/app.json") || return 1
  held=$(jq -er '.trial.held[]' <<< "$about") || return 1
  tour=$(jq -r '.trial.tour[] | ".maestro/tour/\(.).yaml"' <<< "$about")
  while IFS= read -r file; do
    while IFS= read -r h; do case $file in "$h") echo "$file"; continue 2 ;; esac; [[ $h == */ && $file == "$h"* ]] && { echo "$file"; continue 2; }; done <<< "$held"
    case $file in "src/apps/$app/"* | "src/app/$app/"* | supabase/functions/everything/index.ts) ;; *) grep -qxF "$file" <<< "$tour" || echo "$file" ;; esac
  done < <(git diff --name-only --no-renames origin/main...HEAD)
}

for try in 1 2 3; do
  git fetch -q origin main
  if ! git merge-base --is-ancestor origin/main HEAD; then
    git merge -q --no-edit origin/main || stop 'This app was changed somewhere else in the same places. Keep it again from the Builder, which brings the two together.'
    git push -q origin "HEAD:refs/heads/$branch"
  fi
  bad=$(may) || stop "$app does not say what may be changed in the builder."
  [ -z "$bad" ] || stop "This may not be changed from the builder: $(echo $bad)"
  log=$(mktemp)
  if ! bash tools/iphone.sh simulator macos-latest "$branch" 2>&1 | tee "$log"; then
    why=$(grep -E 'stopped at|has not passed|No Mac was free|error' "$log" | sort -u | head -12) || true
    while IFS= read -r line; do echo "::error::$line"; done <<< "${why:-The iPhone test stopped without saying why.}"
    exit 1
  fi
  git fetch -q origin main
  # A push that comes too late is refused, and then the newer main is tested with it.
  if git merge-base --is-ancestor origin/main HEAD && git push -q origin HEAD:refs/heads/main; then done=yes; break; fi
  echo 'Main moved on during the test, so the two are tested together.'
done
[ -n "${done:-}" ] || stop 'Main kept changing during the test. Keep it again later.'

commit=$(git rev-parse HEAD)
run=$(gh workflow run update.yml -f commit="$commit" --ref main 2>&1 | grep -oE '[0-9]+$') || stop 'It passed and is on main, but sending it did not start. Tell Claude in the project.'
until [ "$(gh api "repos/{owner}/{repo}/actions/runs/$run" -q .status)" = completed ]; do sleep "${PAUSE:-15}"; done
[ "$(gh api "repos/{owner}/{repo}/actions/runs/$run" -q .conclusion)" = success ] || stop 'It passed and is on main, but it could not be sent. It may need a new TestFlight build first. Tell Claude in the project.'
git push -q origin --delete "$branch" || true
