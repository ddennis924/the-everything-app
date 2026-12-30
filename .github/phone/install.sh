#!/usr/bin/env bash
# Puts Everything.app on the simulated iPhone PHONE, once that has started.
set -euo pipefail
# The test is about this version, so the app doesn't look for a newer one.
/usr/libexec/PlistBuddy -c 'Set :EXUpdatesCheckOnLaunch NEVER' Everything.app/Expo.plist
xcrun simctl bootstatus "$PHONE" -b
xcrun simctl install "$PHONE" Everything.app
# A new iPhone explains its keyboard the first time, over the page.
xcrun simctl spawn "$PHONE" defaults write com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
# The tool that taps waits for the page to stand still before every step.
xcrun simctl spawn "$PHONE" defaults write com.apple.Accessibility ReduceMotionEnabled -bool true
