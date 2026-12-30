#!/usr/bin/env bash
# Puts the builder on your own exe.dev server, next to the Claude Code that is already there. Safe to run again.
#   curl -fsSL https://raw.githubusercontent.com/ddennis924/the-everything-app/main/builder/setup.sh -o b.sh && bash b.sh
# It ends with how to show the code for the Builder on your iPhone. That code is a key: don't share it.
set -euo pipefail
PORT=8010 HOME_DIR="$HOME/everything-builder" KEEP="$HOME/.config/everything-builder"
say() { printf '\n== %s\n' "$*"; }
[ "$(id -u)" -ne 0 ] || { echo "Run this as the normal user, not root."; exit 1; }
export PATH="$HOME/.local/bin:$PATH"
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL
command -v claude >/dev/null || { echo "Claude Code isn't on this server yet."; exit 1; }
claude auth status >/dev/null 2>&1 || { say "Sign in with your Claude plan"; claude auth login; }

say "Checking tools"
command -v git >/dev/null && command -v curl >/dev/null && command -v python3 >/dev/null || { sudo apt-get update -qq; sudo apt-get install -y -qq git curl python3; }
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - >/dev/null
  sudo apt-get install -y -qq nodejs
fi

say "Keeping your Claude connectors and plugins off this server"
python3 - <<'PY'
import json, pathlib
p = pathlib.Path.home() / ".claude" / "settings.json"
s = json.loads(p.read_text()) if p.exists() and p.read_text().strip() else {}
s["disableClaudeAiConnectors"] = True
s["syncClaudeAiPlugins"] = False
p.parent.mkdir(exist_ok=True)
p.write_text(json.dumps(s, indent=2) + "\n")
p.chmod(0o600)
PY

say "Getting the code"
[ -d "$HOME_DIR/code/.git" ] || git clone -q https://github.com/ddennis924/the-everything-app.git "$HOME_DIR/code"
git -C "$HOME_DIR/code" fetch -q origin main && git -C "$HOME_DIR/code" checkout -q --detach origin/main
mkdir -p "$KEEP" "$HOME_DIR/apps"; chmod 700 "$KEEP"
[ -s "$KEEP/key" ] || (umask 077; node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" > "$KEEP/key")
(umask 077; printf 'BUILDER_KEY=%s\nBUILDER_HOME=%s\nBUILDER_PORT=%s\n' "$(cat "$KEEP/key")" "$HOME_DIR/apps" "$PORT" > "$KEEP/env")

say "Starting it. The first time takes a few minutes"
sudo tee /etc/systemd/system/everything-builder.service >/dev/null <<UNIT
[Unit]
Description=The builder of Everything
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
User=$(id -un)
Environment=HOME=$HOME PATH=$PATH
EnvironmentFile=$KEEP/env
ExecStart=/usr/bin/env bash $HOME_DIR/code/builder/start.sh
Restart=always
RestartSec=10
TimeoutStartSec=infinity

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable -q everything-builder.service
sudo systemctl restart everything-builder.service
for _ in $(seq 120); do curl -fsS "http://127.0.0.1:$PORT" >/dev/null 2>&1 && break; sleep 5; done
curl -fsS "http://127.0.0.1:$PORT" || { sudo journalctl -u everything-builder -n 30 --no-pager; echo "It didn't start. Send the lines above to Claude."; exit 1; }

NAME=${VM:-$(hostname -s)}
if [ ! -s "$KEEP/pass" ]; then
  say "One pass is left to make"
  cat <<TEXT
exe.dev only lets you in through its front door with a pass. On your iPhone, open
https://exe.dev in another tab, sign in, tap Shell at the top, and run this there:

  ssh-key generate-api-key --vm=$NAME --ports=$PORT --label=everything-builder

Copy the pass it gives you and paste it here. You won't see it while you paste.
TEXT
  read -rsp "Pass: " PASS </dev/tty; echo
  (umask 077; printf '%s' "$PASS" | tr -d '[:space:]' > "$KEEP/pass")
fi
CODE=$(bash "$HOME_DIR/code/builder/code.sh" --quiet)

say "Trying it the way your iPhone will, with the real Claude. This takes a minute or two"
if ! PROVE=$CODE node "$HOME_DIR/code/builder/prove.mjs"; then
  echo "To enter the pass again: rm $KEEP/pass && bash b.sh"
  exit 1
fi
say "Everything works. For the code to paste into the Builder on your iPhone, run"
echo "  bash $HOME_DIR/code/builder/code.sh"
echo "It is a key, so don't send it to anyone, Claude included. If someone saw it, replace it with builder/renew.sh."
