#!/usr/bin/env bash
# Puts a widget on the Home Screen of a simulated iPhone, chooses what it shows and taps it. Needs PHONE and RUNNER_TEMP.
#   ONLY=widget in the workflow runs it. Not a part of the tour, because it is about iOS's own screens.
#   bash .maestro/widget.sh <folder> [light|dark]
set -uo pipefail
out=$1
xcrun simctl ui "$PHONE" appearance "${2:-light}"
# Building it takes a while, and the phone needs that time anyway.
xcodebuild build-for-testing -project .maestro/home-screen/HomeScreen.xcodeproj -scheme HomeScreen -destination "id=$PHONE" -derivedDataPath "$RUNNER_TEMP/home-screen" -quiet 2>&1 | tee "$out/home-screen-build.txt"
[ "${PIPESTATUS[0]}" = 0 ] || { echo "::error::the Home Screen test doesn't build"; exit 1; }
tap() { "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test "$1" 2>&1 | while IFS= read -r line; do echo "$(date +%T) $line"; done | tee -a "$out/log.txt"; [ "${PIPESTATUS[0]}" = 0 ]; }
# The tapping tool sometimes dies before it starts, so it gets one more try.
tap .maestro/widget-start.yaml || tap .maestro/widget-start.yaml || { find ~/.maestro/tests -name '*.png' -exec cp {} "$out/" \;; exit 1; }
pkill -f 'xcodebuild test-without-building'
TEST_RUNNER_OUT="$out" xcodebuild test-without-building -project .maestro/home-screen/HomeScreen.xcodeproj -scheme HomeScreen -destination "id=$PHONE" -derivedDataPath "$RUNNER_TEMP/home-screen" 2>&1 | tee "$out/home-screen-log.txt" | grep -E 'error:|passed|failed|t = '
ended=${PIPESTATUS[0]}
[ "$ended" = 0 ] || echo "::error::widget: $(grep -m1 'error:' "$out/home-screen-log.txt" | cut -c1-400)"
exit "$ended"
