#!/usr/bin/env bash
# Names the native part of the app. An update only reaches a phone whose app has the same name for it.
set -euo pipefail
cd "$(dirname "$0")/.."
node -e "require('expo-updates/utils/build/resolveRuntimeVersionAsync').resolveRuntimeVersionAsync(process.cwd(), 'ios', { silent: true }, {}).then((r) => console.log(r.runtimeVersion))"
