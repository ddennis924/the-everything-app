#!/usr/bin/env bash
# Builds what is on main with the iPhone workflow and waits for it.
#   tools/iphone.sh simulator|testflight [xcode-27|macos-latest]
# GitHub drops a build after about 15 minutes without a free Mac. Those are started again, up to 24 times.
# After a simulator build, its pictures and logs are put in a new folder outside this one.
set -uo pipefail
to=${1:-} mac=${2:-xcode-27}
case $to in simulator | testflight) ;; *) sed -n '2,5s/^# //p' "$0"; exit 2 ;; esac
cd "$(dirname "$0")/.."
job() { gh api "repos/{owner}/{repo}/actions/runs/$run/jobs" -q ".jobs[] | select(.name == \"$to\") | $1"; }
for _ in $(seq 24); do
  run=$(gh workflow run iphone.yml -f to="$to" -f mac="$mac" --ref link-check 2>&1 | grep -oE '[0-9]+$') || { echo "GitHub didn't start the build."; exit 1; }
  echo "$(date +%T) run $run on $mac"
  until [ "$(gh api "repos/{owner}/{repo}/actions/runs/$run" -q .status 2>/dev/null)" = completed ]; do sleep 45; done
  result=$(job .conclusion)
  case $result in
    # Without a Mac there are no steps yet. With steps, it ran out of time, and would again.
    cancelled | '') [ "$(job '.steps | length')" -gt 0 ] 2>/dev/null || continue ;;
    skipped) echo 'The checks before the build failed.'; exit 1 ;;
  esac
  echo "$(date +%T) $to: $result"
  job '.steps[] | select(.conclusion == "failure") | "failed at: " + .name'
  gh api "repos/{owner}/{repo}/check-runs/$(job .id)/annotations" -q '.[].message'
  if [ "$to" = simulator ]; then
    # Without new pictures, the branch still has those of an earlier build.
    [ "$(to=pictures job .conclusion)" = success ] || { echo 'It stopped before it took any pictures.'; exit 1; }
    out=$(mktemp -d)
    git fetch -q --depth 1 origin pictures && git archive FETCH_HEAD | tar -x -C "$out" && git log -1 --format=%s FETCH_HEAD && echo "Pictures and logs: $out"
  fi
  [ "$result" = success ]
  exit
done
echo 'No Mac was free. Try the other kind.'
exit 1
