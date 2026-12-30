# Measures how hard Month works while nobody touches it: with Reduce Motion on, and with everything moving.
# Ends with Reduce Motion on. Results that worked are kept in passed/rest, so they aren't measured twice for the same app. The name given is written next to the results. Needs PHONE and RUNNER_TEMP.
app='UIKitApplication:app.everything'; screen='com.apple.backboardd'
pid() { xcrun simctl spawn "$PHONE" launchctl list | awk -v name="$1" 'index($0, name) {print $1; exit}'; }
motion() { xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool "$1"; }
# Seconds of work a program inside the simulated iPhone has done so far.
worked() { ps -o time= -p "$(pid "$1")" | awk '{n=split($1,t,":"); s=0; for(i=1;i<=n;i++) s=s*60+t[i]; print s}'; }
# Runs the steps in a file. If they stop, keeps what the screen showed and what the app was doing.
tap() {
  "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test --no-reinstall-driver ".maestro/$1.yaml" 2>&1 | while IFS= read -r line; do echo "$(date +%T) $line"; done | tee "tour/$2.txt" && return
  missed=1
  xcrun simctl io "$PHONE" screenshot "tour/$2-stopped.png"
  sample "$(pid "$app")" 3 -file "tour/$2-doing.txt" || echo "The app isn't running" > "tour/$2-doing.txt"
  xcrun simctl spawn "$PHONE" log show --last 4m --style compact --predicate 'process == "Everything" AND messageType IN {"error","fault"}' | tail -n 200 > "tour/$2-errors.txt"
  find ~/Library/Logs/DiagnosticReports -name 'Everything*' -mmin -10 -exec cp {} tour/ \;
}

set -o pipefail
mkdir -p tour
motion true
tap example "open-$1"
for still in true false; do
  motion "$still"
  tap rest "rest-$1-$still"
  sleep 10
  a=$(worked "$app"); b=$(worked "$screen"); sleep 30
  echo "$(worked "$app") $a $(worked "$screen") $b" | awk -v name="$1" -v still="$still" '{printf "%s, Reduce Motion %s, seconds of work in 30: app %.1f, screen %.1f\n", name, still, $1-$2, $3-$4}' | tee -a tour/rest.txt
  # Two pictures, to see whether anything moved in between.
  for n in 1 2; do xcrun simctl io "$PHONE" screenshot "tour/rest-$1-$still-$n.png"; done
done
# The very first look at the drawing, with everything moving.
tap example "open-$1-moving"
motion true
[ -z "${missed:-}" ] || exit 1
mkdir -p passed/rest && cp tour/rest* tour/open-* passed/rest/
