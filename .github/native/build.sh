#!/usr/bin/env bash
# Builds the native part of the app for a simulated iPhone, without its JavaScript, as Everything.app. The workflow adds the JavaScript.
# A change to anything in this folder builds it again.
set -euo pipefail
xcodebuild -workspace ios/Everything.xcworkspace -scheme Everything -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build ONLY_ACTIVE_ARCH=YES ARCHS="$(uname -m)" SKIP_BUNDLING=1 -quiet
mv build/Build/Products/Release-iphonesimulator/Everything.app .
