#!/usr/bin/env bash
# Runs the parts of the tour in one look, light or dark. Needs PHONE and RUNNER_TEMP.
#   bash .maestro/tour.sh light
# A part that already passed on this same app, with these same steps, isn't run again. Its pictures and log are kept in passed/<look>/.
# The workflow empties passed/ when the app or the day changes, because the example follows today's date.
set -uo pipefail
cd "$(dirname "$0")/.."
look=$1 out=$PWD/tour/$1 passed=$PWD/passed/$1
mkdir -p "$out" "$passed"
part() { echo ".maestro/tour/$1.yaml"; }
# A part that builds on what another one did says so in its file: "# Needs: 2-sort".
needs() { sed -n 's/^# Needs: //p' "$(part "$1")"; }
# What a part's result depends on besides the app: its own steps, and those of the parts it needs.
steps() { cat .maestro/claude.mjs $(for p in "$1" $(needs "$1"); do part "$p"; done) | shasum | cut -c1-40; }
has_passed() { [ "$(cat "$passed/$1/steps" 2>/dev/null)" = "$(steps "$1")" ]; }

# The tool keeps its helper on the phone between parts, which saves most of a minute each time. After a failure it gets a new one.
forget_helper() { pkill -f 'xcodebuild test-without-building'; pkill -f maestro-driver-iosUITests; return 0; }
# The tool can hang when the simulator drops it, so nothing gets more than 12 minutes.
tap() {
  local dir=$1 file=$PWD/$2
  mkdir -p "$dir/pictures"
  (cd "$dir" && perl -e 'alarm shift; exec @ARGV' "${LIMIT:-720}" "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test --no-reinstall-driver "$file" 2>&1 |
    while IFS= read -r line; do echo "$(date +%T) $line"; done | tee log.txt)
  local result=$?
  # The tool keeps its pictures in its own folder: the tour's, and what the screen looked like if a step failed.
  find ~/.maestro/tests -name '*.png' -exec mv {} "$dir/pictures/" \; 2>/dev/null
  if [ $result != 0 ]; then
    # Its own log says more than what it prints, when it stops without naming a step.
    find ~/.maestro/tests -name 'maestro.log' -exec tail -n 300 {} \; 2>/dev/null > "$out/$(basename "$file" .yaml)-tool.txt"
    forget_helper
  fi
  rm -rf ~/.maestro/tests
  return $result
}
keep() { cat "$1/log.txt" >> "$out/log.txt"; cp "$1"/pictures/*.png "$out/" 2>/dev/null; return 0; }

all=() todo=()
for file in .maestro/tour/*.yaml; do all+=("$(basename "$file" .yaml)"); done
for p in "${all[@]}"; do has_passed "$p" || todo+=("$p"); done
for p in "${all[@]}"; do
  case " ${todo[*]-} " in *" $p "*) ;; *) echo "$look: $p already passed on this app, $(cat "$passed/$p/when")" | tee -a "$out/log.txt"; keep "$passed/$p" ;; esac
done
[ ${#todo[@]} -gt 0 ] || exit 0

# Parts that are needed again run again, in their usual place.
run=()
for p in "${all[@]}"; do
  for t in "${todo[@]}"; do case " $t $(needs "$t" | xargs) " in *" $p "*) run+=("$p"); break ;; esac; done
done

xcrun simctl ui "$PHONE" appearance "$look"
# The first part picks the example. Without it, something else has to.
if [ "${run[0]}" != "${all[0]}" ]; then
  tap "$RUNNER_TEMP/start" .maestro/example.yaml || { cat "$RUNNER_TEMP/start/log.txt" >> "$out/log.txt"; echo "::error::$look: the example didn't open"; exit 1; }
fi

failed=()
for p in "${run[@]}"; do
  now=$RUNNER_TEMP/now; rm -rf "$now"
  if tap "$now" "$(part "$p")"; then
    rm -rf "${passed:?}/$p"; mkdir -p "$passed/$p"
    cp -R "$now/." "$passed/$p/"
    echo "run ${GITHUB_RUN_ID:-here}" > "$passed/$p/when"
    steps "$p" > "$passed/$p/steps"
  else
    failed+=("$p")
    echo "::error::$look: $p $(grep -m1 'FAILED' "$now/log.txt" | cut -c10- || echo "stopped without a failed step, or ran longer than its time limit")"
  fi
  keep "$now"
  # If the first part never got to the example, the others can only fail, slowly.
  [ "$p" != "${all[0]}" ] || [ -f "$now/pictures/02-month.png" ] || break
done
[ ${#failed[@]} = 0 ]
