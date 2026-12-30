#!/usr/bin/env bash
# Shows the code for the Builder on your iPhone, and clears the screen after. It is a key: don't send it to anyone, Claude included.
#   bash ~/everything-builder/code/builder/code.sh
set -euo pipefail
KEEP="$HOME/.config/everything-builder"
code() { NAME=${VM:-$(hostname -s)} PASS=$(cat "${PASS_FILE:-$KEEP/pass}") KEY=$(cat "${KEY_FILE:-$KEEP/key}") node -e "const e=process.env;console.log('evb1.'+Buffer.from(JSON.stringify({u:'wss://'+e.NAME+'.exe.xyz:8010',k:e.KEY,p:e.PASS})).toString('base64url'))"; }
# Other scripts here read it without showing it.
if [ "${1:-}" = --quiet ]; then code; exit; fi
printf '\nCopy all of this into the Builder on your iPhone, and nowhere else:\n\n'
code
printf '\nPress Enter when you have copied it. The screen is cleared then. '
read -r _ </dev/tty
printf '\033[H\033[2J\033[3J'
