#!/usr/bin/env bash
# Sends real updates to a simulated iPhone, on a channel of its own: one that works, then one that can't start.
# The first has to run, and after the second the phone has to go back to the first. Needs PHONE, EXPO_TOKEN and the app already on it.
set -uo pipefail
cd "$(dirname "$0")/.."
app=app.everything.q7m4x2 out=$PWD/tour channel=try-$(date +%s)
mkdir -p "$out"
home=$(xcrun simctl get_app_container "$PHONE" $app app)
/usr/libexec/PlistBuddy -c "Set :EXUpdatesCheckOnLaunch ALWAYS" -c "Set :EXUpdatesRequestHeaders:expo-channel-name $channel" "$home/Expo.plist" || exit 1
db() { sqlite3 "$(xcrun simctl get_app_container "$PHONE" $app data)/Library/Application Support/.expo-internal/expo-v11.db" "$1" 2>/dev/null; }
show() { db "select substr(lower(hex(id)),1,8), 'status '||status, 'started '||successful_launch_count, 'failed '||failed_launch_count from updates order by commit_time"; }
open_app() { xcrun simctl terminate "$PHONE" $app 2>/dev/null; xcrun simctl launch "$PHONE" $app >/dev/null; sleep "$1"; xcrun simctl io "$PHONE" screenshot "$out/$2.png" >/dev/null 2>&1; }
runs() { xcrun simctl spawn "$PHONE" launchctl list | grep -q "$app"; }
newest() { db "select $1 from updates order by commit_time desc limit 1"; }
# Waits until the update that was just sent is on the phone.
arrives() { for _ in $(seq 30); do [ "$(db 'select count(*) from updates')" -ge "$1" ] && [ "$(newest status)" = 1 ] && return; sleep 2; done; echo "::error::The update never reached the phone"; show; exit 1; }
send() { bash tools/send-update.sh "$channel" || exit 1; }

open_app 20 1-as-installed
sed -i '' "s/title: 'Everything'/title: 'New code'/" src/app/_layout.tsx
send; open_app 5 2-fetching; arrives 2
open_app 20 3-new-code; echo 'After the good one:'; show
[ "$(newest successful_launch_count)" -ge 1 ] && runs || { echo '::error::The new code did not run'; exit 1; }

echo "throw new Error('This version cannot start')" >> src/app/_layout.tsx
send; open_app 5 4-fetching; arrives 3
open_app 30 5-broken; echo 'After the broken one:'; show
runs || open_app 20 6-opened-again
runs || { echo '::error::The phone did not go back by itself'; exit 1; }
[ "$(newest successful_launch_count)" = 0 ] && [ "$(newest failed_launch_count)" -ge 1 ] || { echo '::error::The broken code counts as working'; exit 1; }
open_app 20 7-later; runs || { echo '::error::It stopped again'; exit 1; }
echo '::notice::New code ran, and the phone went back from code that could not start'
