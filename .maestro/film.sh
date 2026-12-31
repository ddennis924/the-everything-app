#!/usr/bin/env bash
# Films the builder's chat with everything moving. Needs PHONE and RUNNER_TEMP. ONLY=film in the workflow runs it.
#   bash .maestro/film.sh <folder>
set -uo pipefail
out=$1
tap() { "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test "$1" 2>&1 | tee -a "$out/log.txt"; [ "${PIPESTATUS[0]}" = 0 ]; }
xcrun simctl ui "$PHONE" appearance light
# The tapping tool sometimes dies before it starts, so it gets one more try.
tap .maestro/film-start.yaml || tap .maestro/film-start.yaml || { find ~/.maestro/tests -name '*.png' -exec cp {} "$out/" \;; exit 1; }
xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool false
xcrun simctl terminate "$PHONE" app.everything.q7m4x2
xcrun simctl io "$PHONE" recordVideo --codec=h264 --force "$out/film.mp4" & film=$!
tap .maestro/film.yaml; ended=$?
kill -INT $film; wait $film
[ $ended = 0 ] || find ~/.maestro/tests -name '*.png' -exec cp {} "$out/" \;
exit $ended
