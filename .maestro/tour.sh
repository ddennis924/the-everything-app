#!/usr/bin/env bash
# Runs the parts of the tour in one look, light or dark. Needs PHONE and RUNNER_TEMP.
#   bash .maestro/tour.sh light          ONLY="90-builder" runs just that part
#   bash .maestro/tour.sh light left     only says which parts have not passed yet. Needs no Mac.
# A part that already passed on this same app, with these same steps, isn't run again. Its pictures and log are kept in passed/<look>/.
# The workflow empties passed/ when the app or the day changes, because the example follows today's date.
set -uo pipefail
cd "$(dirname "$0")/.."
look=$1 out=$PWD/tour/$1 passed=$PWD/passed/$1 now=${RUNNER_TEMP:-/tmp}/now
mkdir -p "$out" "$passed"
# Not a part of the tour: it films how things move, which the tour can't show, because its phone has Reduce Motion on.
case "${ONLY:-}" in
widget)
  if [ "${2:-}" = left ]; then echo widget; exit 0; fi
  exec bash .maestro/widget.sh "$out" "$look" ;;
film|film-*)
  if [ "${2:-}" = left ]; then echo "$ONLY"; exit 0; fi
  exec bash .maestro/film.sh "$out" "$ONLY" ;;
esac
part() { echo "$PWD/.maestro/tour/$1.yaml"; }
# A part that builds on what another one did says so in its file: "# Needs: 2-sort".
needs() { sed -n 's/^# Needs: //p' "$(part "$1")"; }
# What a part's result depends on besides the app: its own steps, those of the parts it needs, and files it names itself: "# Uses: .maestro/drafts.json".
steps() { cat .maestro/claude.mjs $(sed -n 's/^# Uses: //p' "$(part "$1")") $(for p in "$1" $(needs "$1"); do part "$p"; done) | shasum | cut -c1-40; }
has_passed() { [ "$(cat "$passed/$1/steps" 2>/dev/null)" = "$(steps "$1")" ]; }
# Puts what a finished part left behind with everything else.
keep() { cat "$1/log.txt" >> "$out/log.txt"; cp "$1"/*.png "$out/" 2>/dev/null; return 0; }

# Runs parts one after another until one stops. Starting the tool takes most of a minute, so it is started once for all of them.
# After each part it takes a picture called done-<part>. That picture is the proof that every step of the part passed.
tap() {
  rm -rf "$now" ~/.maestro/tests; mkdir -p "$now/pictures"
  { echo "appId: app.everything.q7m4x2"; echo "---"; echo -n "${start:-}"; for p in "$@"; do echo "- runFlow: $(part "$p")"; echo "- takeScreenshot: pictures/done-$p"; done; } > "$now/parts.yaml"
  (cd "$now" && "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test parts.yaml 2>&1) |
    # The tool can hang when the simulator drops it. No step takes this long, so then it is stopped.
    { while IFS= read -r -t "${QUIET:-420}" line; do echo "$(date +%T) $line"; done; pkill -f maestro.cli.AppKt; } | tee "$now/log.txt"
  # The tool keeps its pictures in its own folder: the tour's, and what the screen looked like if a step failed.
  find ~/.maestro/tests -name '*.png' -exec mv {} "$now/pictures/" \; 2>/dev/null
}

all=() wanted=() todo=() run=() failed=()
for file in .maestro/tour/*.yaml; do all+=("$(basename "$file" .yaml)"); done
if [ -n "${ONLY:-}" ]; then
  for p in $ONLY; do [ -f "$(part "$p")" ] || { echo "There is no part called $p. There are: ${all[*]}" >&2; exit 2; }; wanted+=("$p"); done
else wanted=("${all[@]}"); fi
if [ "${2:-}" = left ]; then for p in "${wanted[@]}"; do has_passed "$p" || echo "$p"; done; exit 0; fi
for p in "${wanted[@]}"; do
  if has_passed "$p"; then echo "$look: $p already passed on this app, $(cat "$passed/$p/when")" | tee -a "$out/log.txt"; keep "$passed/$p"; else todo+=("$p"); fi
done
[ ${#todo[@]} -gt 0 ] || exit 0
# Parts that are needed again run again, in their usual place.
for p in "${all[@]}"; do
  for t in "${todo[@]}"; do case " $t $(needs "$t" | xargs) " in *" $p "*) run+=("$p"); break ;; esac; done
done

xcrun simctl ui "$PHONE" appearance "$look"
# A new iPhone keeps the Mac busy for its first minutes. Taps get lost then, and pages come late, so the tour waits until that is over, for six minutes at most.
cores=$(sysctl -n hw.ncpu)
for i in $(seq 0 36); do
  load=$(sysctl -n vm.loadavg | awk '{print int($2)}')
  [ $((i % 6)) != 0 ] || echo "$(date +%T) $look: the Mac has $load things to do at once, for $cores cores"
  [ "$load" -ge $((cores * 2)) ] || break
  [ "$i" = 36 ] || sleep 10
done
# The first part picks the example. Without it, something else has to.
[ "${run[0]}" = "${all[0]}" ] || start="- runFlow: $PWD/.maestro/example.yaml"$'\n'
while [ ${#run[@]} -gt 0 ]; do
  first=${run[0]} began=${start:-}
  tap "${run[@]}"
  # A question from iOS that came too late for one part would stand in front of all the others.
  start="- runFlow: { when: { visible: 'Open in .*' }, commands: [{ tapOn: Cancel }] }"$'\n'
  while [ ${#run[@]} -gt 0 ] && [ -f "$now/pictures/done-${run[0]}.png" ]; do
    p=${run[0]}; run=(${run[@]:1})
    rm -rf "${passed:?}/$p"; mkdir -p "$passed/$p"
    # Its own pictures, and its own lines of the log.
    for name in $(sed -n 's/^ *- takeScreenshot: pictures\///p' "$(part "$p")"); do cp "$now/pictures/$name.png" "$passed/$p/"; done
    awk -v end="done-$p" '{print} index($0, end) {exit}' "$now/log.txt" > "$passed/$p/log.txt"
    awk -v end="done-$p" 'on {print} index($0, end) {on=1}' "$now/log.txt" > "$now/rest" && mv "$now/rest" "$now/log.txt"
    echo "run ${GITHUB_RUN_ID:-here}" > "$passed/$p/when"
    steps "$p" > "$passed/$p/steps"
    keep "$passed/$p"
  done
  [ ${#run[@]} -gt 0 ] || break
  # On a slow Mac the tool itself can die, without a step that failed. That says nothing about the app, so the part gets one more try.
  if ! grep -q FAILED "$now/log.txt" && [ "${again:-}" != "${run[0]}" ]; then
    again=${run[0]}
    echo "$look: the tool stopped during $again, so it starts once more" | tee -a "$out/log.txt"
    [ "$again" != "$first" ] || start=$began
    pkill -f 'xcodebuild test-without-building'
    continue
  fi
  # This one stopped. The others still run, unless the example never opened: then they can only fail, slowly.
  p=${run[0]}; run=(${run[@]:1}); failed+=("$p")
  echo "::error::$look: $p stopped at: $(grep -m1 'FAILED' "$now/log.txt" | cut -c10- || echo "no step, see $p-tool.txt")"
  cat "$now/log.txt" >> "$out/log.txt"
  cp "$now"/pictures/step-*.png "$out/" 2>/dev/null
  for name in $(sed -n 's/^ *- takeScreenshot: pictures\///p' "$(part "$p")"); do cp "$now/pictures/$name.png" "$out/" 2>/dev/null; done
  # The tool's own log says more than what it prints.
  find ~/.maestro/tests -name maestro.log -exec tail -n 400 {} \; > "$out/$p-tool.txt" 2>/dev/null
  # And this has every word and button it saw on the screen when it stopped.
  find ~/.maestro/tests -name 'commands-*.json' -exec cat {} \; > "$out/$p-saw.json" 2>/dev/null
  pkill -f 'xcodebuild test-without-building'
  [ "$p" != "${all[0]}" ] || [ -f "$now/pictures/02-month.png" ] || break
done
# Whatever happened above, it only passes when every part has.
for p in "${wanted[@]}"; do has_passed "$p" || { echo "$look: $p has not passed"; missing=1; }; done
[ -z "${missing:-}" ] && [ ${#failed[@]} = 0 ]
