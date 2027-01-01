#!/usr/bin/env bash
# Builds what is on a branch with the iPhone workflow and waits for it.
#   tools/iphone.sh simulator|updates|testflight|sign [xcode-27|macos-latest] [branch] [part]     (main, unless you name another)
# With a part, such as 90-builder, only that part is tried, in light. That takes one Mac instead of two, but it isn't the whole test.
# GitHub drops a job after about 15 minutes without a free Mac. Those jobs are started again, up to 24 times, and what is done stays done.
# After a simulator run, its pictures and logs are put in a new folder outside this one.
set -uo pipefail
to=${1:-} mac=${2:-xcode-27} branch=${3:-main} only=${4:-}
case $to in simulator | updates | testflight | sign) ;; *) sed -n '2,6s/^# //p' "$0"; exit 2 ;; esac
cd "$(dirname "$0")/.."
api="repos/{owner}/{repo}"
try=1
jobs() { gh api "$api/actions/runs/$run/attempts/$try/jobs?per_page=100" -q ".jobs[] | $1"; }
finished() { [ "$(gh api "$api/actions/runs/$run/attempts/$try" -q .status 2>/dev/null)" = completed ]; }
run=$(gh workflow run iphone.yml -f to="$to" -f mac="$mac" ${only:+-f only="$only"} --ref "$branch" 2>&1 | grep -oE '[0-9]+$') || { echo "GitHub didn't start the build."; exit 1; }
while :; do
  echo "$(date +%T) run $run on $mac"
  until finished; do sleep 20; done
  # A Mac that was done may have taken over the other look. Then nothing has to be started again.
  [ "$(jobs 'select(.name == "passed") | .conclusion')" != success ] || { dropped= failed=; break; }
  # Without a Mac there are no steps yet. With steps, it was stopped or ran out of time, and would again.
  dropped=$(jobs 'select(.conclusion == "cancelled" and (.steps | length) == 0) | .name')
  # Without a tour there are no pictures and no answer either, so those jobs don't count here.
  failed=$(jobs 'select(.name != "pictures" and .name != "passed") | select(.conclusion == "failure" or (.conclusion == "cancelled" and (.steps | length) > 0)) | .name')
  [ -n "$dropped" ] && [ -z "$failed" ] || break
  [ $try -lt 25 ] || { echo 'No Mac was free. Try the other kind.'; exit 1; }
  echo "$(date +%T) no Mac was free for: $(echo $dropped)"
  gh api -X POST "$api/actions/runs/$run/rerun-failed-jobs" --silent || exit 1
  try=$((try + 1))
done
jobs 'select(.conclusion != "skipped") | "\(.name): \(.conclusion), \(((.completed_at | fromdate) - (.started_at | fromdate)) / 60 | round) min"'
for id in $(jobs 'select(.conclusion == "failure" or .conclusion == "cancelled") | .id'); do
  gh api "$api/check-runs/$id/annotations" -q '.[].message'
done
if [ "$to" = simulator ]; then
  # Without new pictures, the branch still has those of an earlier build.
  case $(jobs 'select(.name == "pictures") | .conclusion') in
    success) ;;
    *) [ "$(jobs 'select(.name == "passed") | .conclusion')" != success ] || { echo 'Every part had already passed, so there are no new pictures.'; exit 0; }
      echo 'It stopped before it took any pictures.'; exit 1 ;;
  esac
  out=$(mktemp -d)
  git fetch -q --depth 1 origin pictures && git archive FETCH_HEAD | tar -x -C "$out" && git log -1 --format=%s FETCH_HEAD && echo "Pictures and logs: $out"
fi
# Good only when what matters ran and nothing went wrong.
[ -z "$failed$dropped" ] && case $to in
  simulator) if [ -n "$only" ]; then echo "Only $only was tried, in light. TestFlight needs the whole test."; [ "$(jobs 'select(.name == "light") | .conclusion')" != failure ]
    else [ "$(jobs 'select(.name == "passed") | .conclusion')" = success ]; fi ;;
  updates) [ "$(jobs 'select(.name == "updates") | .conclusion')" = success ] ;;
  testflight | sign) [ "$(jobs 'select(.name == "testflight") | .conclusion')" = success ] ;;
esac
