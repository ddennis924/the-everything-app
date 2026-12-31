#!/usr/bin/env bash
# Films the app with everything moving: the builder's chat, or Bucketwise with film-month and film-sort. Needs PHONE and RUNNER_TEMP. ONLY=film-month in the workflow runs that one.
#   bash .maestro/film.sh <folder> [film|film-month|film-sort]
set -uo pipefail
out=$1 what=${2:-film}
start=.maestro/film-start.yaml; [ $what = film ] || start=.maestro/example.yaml
tap() { "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test "$1" 2>&1 | while IFS= read -r line; do echo "$(date +%T) $line"; done | tee -a "$out/log.txt"; [ "${PIPESTATUS[0]}" = 0 ]; }
xcrun simctl ui "$PHONE" appearance light
# The tapping tool sometimes dies before it starts, so it gets one more try.
tap $start || tap $start || { find ~/.maestro/tests -name '*.png' -exec cp {} "$out/" \;; exit 1; }
xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool false
xcrun simctl terminate "$PHONE" app.everything.q7m4x2
xcrun simctl io "$PHONE" recordVideo --codec=h264 --force "$out/$what.mp4" & film=$!
tap .maestro/$what.yaml; ended=$?
kill -INT $film; wait $film
[ $ended = 0 ] || find ~/.maestro/tests -name '*.png' -exec cp {} "$out/" \;
exit $ended
