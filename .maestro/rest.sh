# Measures how hard Month works while nobody touches it: with everything moving, and with Reduce Motion on.
# Ends with Reduce Motion on. The name given is written next to the results. Needs PHONE and RUNNER_TEMP.
tap() { "$RUNNER_TEMP/maestro/bin/maestro" --device "$PHONE" test ".maestro/$1.yaml"; }
# Seconds of work a program inside the simulated iPhone has done so far.
worked() {
  id=$(xcrun simctl spawn "$PHONE" launchctl list | awk -v name="$1" 'index($0, name) {print $1; exit}')
  ps -o time= -p "$id" | awk '{n=split($1,t,":"); s=0; for(i=1;i<=n;i++) s=s*60+t[i]; print s}'
}
app='UIKitApplication:app.everything'; screen='com.apple.backboardd'

xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool false
tap example
for still in false true; do
  xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool "$still"
  tap rest || continue
  sleep 10
  a=$(worked "$app"); b=$(worked "$screen"); sleep 30
  echo "$(worked "$app") $a $(worked "$screen") $b" | awk -v name="$1" -v still="$still" '{printf "%s, Reduce Motion %s, seconds of work in 30: app %.1f, screen %.1f\n", name, still, $1-$2, $3-$4}' | tee -a tour/rest.txt
  # Two pictures, to see whether anything moved in between.
  for n in 1 2; do xcrun simctl io "$PHONE" screenshot "tour/rest-$1-$still-$n.png"; done
done
true
