#!/usr/bin/env bash
# Replaces the builder's key and exe.dev's pass, and checks that the old ones stopped working. For when the code was seen by someone.
#   curl -fsSL https://raw.githubusercontent.com/ddennis924/the-everything-app/main/builder/renew.sh -o r.sh && bash r.sh
# It shows no keys. If it stops halfway, run it again: it goes on where it was.
set -euo pipefail
PORT=8010 HOME_DIR="$HOME/everything-builder" KEEP="$HOME/.config/everything-builder" TTY=${TTY:-/dev/tty}
say() { printf '\n== %s\n' "$*"; }
[ -s "$KEEP/key" ] && { [ -s "$KEEP/pass" ] || [ -s "$KEEP/pass.old" ]; } || { echo "I can't find the saved key and pass here. Nothing was changed. Tell Claude."; exit 1; }
umask 077

say "Getting the newest code"
git -C "$HOME_DIR/code" fetch -q origin main && git -C "$HOME_DIR/code" checkout -q --detach origin/main
# How far a key and a pass get from outside: 0 all the way, 3 stopped at the front door, 4 stopped by the builder, else unknown.
reach() { local c=0; PROVE=$(PASS_FILE=$1 KEY_FILE=$2 bash "$HOME_DIR/code/builder/code.sh" --quiet) ONLY=door node "$HOME_DIR/code/builder/prove.mjs" >"$KEEP/last" 2>&1 || c=$?; return $c; }

if [ ! -s "$KEEP/pass.old" ]; then
  say "Making a new key for the builder"
  cp "$KEEP/key" "$KEEP/key.old"
  node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" > "$KEEP/key.new"
  mv "$KEEP/pass" "$KEEP/pass.old"; mv "$KEEP/key.new" "$KEEP/key"
fi
printf 'BUILDER_KEY=%s\nBUILDER_HOME=%s\nBUILDER_PORT=%s\n' "$(cat "$KEEP/key")" "$HOME_DIR/apps" "$PORT" > "$KEEP/env"
sudo systemctl restart everything-builder.service
for _ in $(seq 120); do curl -fsS "http://127.0.0.1:$PORT" >/dev/null 2>&1 && break; sleep 2; done
curl -fsS "http://127.0.0.1:$PORT" >/dev/null || { echo "The builder didn't start again. Tell Claude, and run this once more later."; exit 1; }

while :; do
  if [ ! -s "$KEEP/pass" ]; then
    say "Make a new pass"
    cat <<TEXT
Open https://exe.dev in another tab, sign in, and tap Shell at the top. Run this there:

  ssh-key generate-api-key --vm=${VM:-$(hostname -s)} --ports=$PORT --label=builder-$(date +%m%d-%H%M)

Copy only the pass it gives you and paste it here. You won't see it while you paste.
TEXT
    read -rsp "New pass: " NEW <"$TTY"; echo
    NEW=$(printf '%s' "$NEW" | tr -d '[:space:]')
    [ -n "$NEW" ] || continue
    [ "$NEW" != "$(cat "$KEEP/pass.old")" ] || { echo "That is the old pass."; continue; }
    printf '%s' "$NEW" > "$KEEP/pass"
  fi
  c=0; reach "$KEEP/pass" "$KEEP/key" || c=$?
  [ $c -ne 0 ] || break
  tail -n 2 "$KEEP/last"
  [ $c -eq 3 ] || { echo "I couldn't check the new pass. Run this again in a minute: bash r.sh"; exit 1; }
  echo "exe.dev doesn't accept that pass. Let's try again."; rm "$KEEP/pass"
done
echo "The new pass and the new key work."
c=0; reach "$KEEP/pass" "$KEEP/key.old" || c=$?
[ $c -eq 4 ] || { echo "I couldn't confirm that the old key stopped working. Tell Claude."; exit 1; }
echo "The old key no longer works."

while :; do
  say "Remove the old pass"
  cat <<TEXT
In exe.dev's Shell, run this to see your passes:

  ssh-key list

Find the older one for this server, probably called everything-builder. Leave the new builder-… one,
and any key you sign in with. Then run this with the old one's name:

  ssh-key remove everything-builder
TEXT
  read -rp "Press Enter when it's gone. " _ <"$TTY"
  for _ in 1 2 3 4 5 6; do c=0; reach "$KEEP/pass.old" "$KEEP/key" || c=$?; [ $c -ne 3 ] || break; sleep "${WAIT:-10}"; done
  [ $c -ne 3 ] || break
  if [ $c -eq 0 ]; then echo "The old pass still works, so another one was removed or none was."; else tail -n 2 "$KEEP/last"; echo "I couldn't check it this time."; fi
done
c=0; reach "$KEEP/pass" "$KEEP/key" || c=$?
if [ $c -eq 3 ]; then rm "$KEEP/pass"; echo "The new pass was removed too. Run this again to make another: bash r.sh"; exit 1; fi
[ $c -eq 0 ] || { echo "The old pass is gone, but I couldn't check the new one again. Run this again: bash r.sh"; exit 1; }
rm -f "$KEEP/pass.old" "$KEEP/key.old" "$KEEP/last"
say "ALL DONE: the old key and the old pass no longer work, and the new ones do"
echo "When the app with the Builder is on your iPhone, show the new code with:"
echo "  bash $HOME_DIR/code/builder/code.sh"
