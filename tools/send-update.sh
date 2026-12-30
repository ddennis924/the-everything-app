#!/usr/bin/env bash
# Sends the code in this folder to every phone that listens to a channel. Needs EXPO_TOKEN, so it runs on GitHub.
#   tools/send-update.sh main
set -euo pipefail
cd "$(dirname "$0")/.."
[ -n "${EXPO_TOKEN:-}" ] || { echo "::error::EXPO_TOKEN is missing. It is a GitHub secret, made at expo.dev under Access tokens."; exit 1; }
out=$(mktemp) log=$(mktemp)
# Anyone can read what runs on GitHub, so the account's name stays out of it.
npx -y eas-cli@28.5.0 update --channel "$1" --platform ios --environment production --message "$(git log -1 --format=%s | cut -c1-200)" --non-interactive --json > "$out" 2> "$log" ||
  { grep -iE 'error|must|cannot|failed' "$log" | sed -E 's#@?[A-Za-z0-9_-]+/everything#everything#g; s#accounts/[^/ ]+#accounts/…#g' | head -5 | sed 's/^/::error::/'; exit 1; }
jq -r '.[] | "::notice::Sent \(.id) for \(.runtimeVersion)"' "$out"
