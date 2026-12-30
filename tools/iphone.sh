#!/usr/bin/env bash
# Builds what is on a branch with the iPhone workflow and waits for it.
#   tools/iphone.sh simulator|updates|testflight [xcode-27|macos-latest] [branch]     (main, unless you name another)
# GitHub drops a job after about 15 minutes without a free Mac. Those jobs are started again, up to 24 times, and what is done stays done.
# After a simulator run, its pictures and logs are put in a new folder outside this one.
set -uo pipefail
to=${1:-} mac=${2:-xcode-27} branch=${3:-main}
case $to in simulator | updates | testflight) ;; *) sed -n '2,5s/^# //p' "$0"; exit 2 ;; esac
cd "$(dirname "$0")/.."
api="repos/{owner}/{repo}"
try=1
# The measurement at rest goes on after the result is known, so it isn't waited for.
jobs() { gh api "$api/actions/runs/$run/attempts/$try/jobs?per_page=100" -q ".jobs[] | select(.name != \"rest\") | $1"; }
finished() {
  [ "$(gh api "$api/actions/runs/$run/attempts/$try" -q .status 2>/dev/null)" = completed ] && return
  [ "$to" = simulator ] && [ "$(jobs 'select(.name == "pictures") | .status' 2>/dev/null)" = completed ]
}
run=$(gh workflow run iphone.yml -f to="$to" -f mac="$mac" --ref "$branch" 2>&1 | grep -oE '[0-9]+$') || { echo "GitHub didn't start the build."; exit 1; }
while :; do
  echo "$(date +%T) run $run on $mac"
  until finished; do sleep 20; done
  # Without a Mac there are no steps yet. With steps, it was stopped or ran out of time, and would again.
  dropped=$(jobs 'select(.conclusion == "cancelled" and (.steps | length) == 0) | .name')
  # Without a tour there are no pictures either, so that job doesn't count here.
  failed=$(jobs 'select(.name != "pictures") | select(.conclusion == "failure" or (.conclusion == "cancelled" and (.steps | length) > 0)) | .name')
  [ -n "$dropped" ] && [ -z "$failed" ] || break
  [ $try -lt 25 ] || { echo 'No Mac was free. Try the other kind.'; exit 1; }
  echo "$(date +%T) no Mac was free for: $(echo $dropped)"
  until [ "$(gh api "$api/actions/runs/$run/attempts/$try" -q .status 2>/dev/null)" = completed ]; do sleep 5; done
  gh api -X POST "$api/actions/runs/$run/rerun-failed-jobs" --silent || exit 1
  try=$((try + 1))
done
jobs 'select(.conclusion != "skipped") | "\(.name): \(.conclusion), \(((.completed_at | fromdate) - (.started_at | fromdate)) / 60 | round) min"'
for id in $(jobs 'select(.conclusion == "failure" or .conclusion == "cancelled") | .id'); do
  gh api "$api/check-runs/$id/annotations" -q '.[].message'
done
if [ "$to" = simulator ]; then
  # Without new pictures, the branch still has those of an earlier build.
  [ "$(jobs 'select(.name == "pictures") | .conclusion')" = success ] || { echo 'It stopped before it took any pictures.'; exit 1; }
  out=$(mktemp -d)
  git fetch -q --depth 1 origin pictures && git archive FETCH_HEAD | tar -x -C "$out" && git log -1 --format=%s FETCH_HEAD && echo "Pictures and logs: $out"
fi
# Good only when what matters ran and nothing went wrong.
[ -z "$failed$dropped" ] && case $to in
  simulator) [ "$(jobs 'select((.name == "light" or .name == "dark") and .conclusion == "success") | .name' | wc -l | tr -d ' ')" = 2 ] ;;
  updates) [ "$(jobs 'select(.name == "updates") | .conclusion')" = success ] ;;
  testflight) [ "$(jobs 'select(.name == "testflight") | .conclusion')" = success ] ;;
esac
