#!/usr/bin/env bash
# Checks an app you kept in the builder, puts it on main and sends it to the phone. The workflow "Keep" runs each step.
#   tools/keep.sh join keep/plants             brings in the newest main, and looks at what changed
#   tools/keep.sh check                        the same checks every version gets
#   tools/keep.sh put keep/plants <main> <try> puts it on main, if main is still the one it was checked with
#   tools/keep.sh send <commit>                sends it to the phone
set -euo pipefail
cd "$(dirname "$0")/.."
out=${GITHUB_OUTPUT:-/dev/null}
# On one line, because GitHub keeps only the first. The phone passes it on to Claude.
stop() { local t=${1//'%'/%25}; t=${t//$'\r'/}; echo "::error::${t//$'\n'/%0A}"; exit 1; }
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

join() { git merge -q --no-edit "$1" || stop 'This app was changed somewhere else in the same places. Keep it again from the Builder.'; }
# Starts a workflow and waits for it. Gives its number, and fails when it did.
follow() {
  local file=$1 ref=$2 run; shift 2
  run=$(gh api "repos/{owner}/{repo}/actions/workflows/$file/dispatches" -f ref="$ref" -F return_run_details=true "$@" -q .workflow_run_id)
  [ -n "$run" ] || return 1
  echo "$run"
  until [ "$(gh api "repos/{owner}/{repo}/actions/runs/$run" -q .status)" = completed ]; do sleep "${PAUSE:-10}"; done
  [ "$(gh api "repos/{owner}/{repo}/actions/runs/$run" -q .conclusion)" = success ]
}

case $1 in
join)
  [[ "$2" =~ ^keep/[a-z]{2,24}$ ]] || stop "$2 is not a branch this works on."
  app=${2#keep/}
  git fetch -q origin main
  join origin/main
  # The phone checks this too. One with something to protect gets the whole iPhone test instead.
  ! git show "origin/main:src/apps/$app/app.json" 2>/dev/null | jq -e .trial > /dev/null || stop "$app needs the iPhone test first."
  bad=$(git diff --name-only --no-renames origin/main HEAD | grep -vE "^(src/(apps|app)/$app/|src/apps/(index|rules)\.ts$|supabase/functions/everything/index\.ts$)" || true)
  [ -z "$bad" ] || stop "This may not be changed from the builder: $(echo $bad)"
  echo "main=$(git rev-parse origin/main)" >> "$out"
  ;;
check)
  logs=$(mktemp -d) pids=()
  npm run -s typecheck > "$logs/1" 2>&1 & pids+=($!)
  npm test > "$logs/2" 2>&1 & pids+=($!)
  { npm run -s server && git diff --exit-code --stat supabase; } > "$logs/3" 2>&1 & pids+=($!)
  why=''
  for i in 0 1 2; do wait "${pids[i]}" || why+=$(tail -c 1500 "$logs/$((i + 1))" | sed 's/\x1b\[[0-9;]*m//g')$'\n'; done
  cat "$logs"/*
  [ -z "$why" ] || stop "$why"
  ;;
put)
  branch=$2 main=$3 try=$4
  join "$main"
  # A push that comes too late is refused, and then it is checked again with the newer main.
  if git push -q origin HEAD:refs/heads/main; then
    echo "waits=$(bash tools/needs-tour.sh | sort -u | tr '\n' ' ' | head -c 300)" >> "$out"
    echo "commit=$(git rev-parse HEAD)" >> "$out"
    exit 0
  fi
  [ "$try" -lt 3 ] || stop 'Main kept changing during the checks. Keep it again later.'
  echo 'Main moved on during the checks, so the two are checked together.'
  run=$(follow keep.yml "$branch" -f "inputs[try]=$((try + 1))") && ok=yes || ok=
  jobs=$(gh api "repos/{owner}/{repo}/actions/runs/${run:-0}/jobs" -q '.jobs[] | select(.conclusion == "success") | .name') || jobs=''
  grep -qx put <<< "$jobs" || stop 'Something else was added at the same time, and the two do not go together yet. Keep it again from the Builder.'
  grep -qx send <<< "$jobs" || echo 'waits=It comes with the next version that is sent.' >> "$out"
  ;;
send)
  follow update.yml main -f "inputs[commit]=$2" || stop 'It is on main, but it could not be sent. It may need a new TestFlight build first. Tell Claude in the project.'
  ;;
esac
