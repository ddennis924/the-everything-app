#!/usr/bin/env bash
# Sets up a small always-on Linux server that runs Claude Code, controlled from the Claude app.
# Safe to run again. It holds no keys and asks for none: you sign in on Claude's own page.
set -euo pipefail

say() { printf '\n== %s\n' "$*"; }
[ "$(id -u)" -ne 0 ] || { echo "Run this as the normal user, not root."; exit 1; }

# A provider's own Claude gateway would replace the plan sign-in, and Remote Control refuses it.
CLEAR='unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN'
$CLEAR
export PATH="$HOME/.local/bin:$PATH"

say "Checking tools"
need=(); for t in git curl tmux python3; do command -v "$t" >/dev/null || need+=("$t"); done
if [ ${#need[@]} -gt 0 ]; then sudo apt-get update -qq; sudo apt-get install -y -qq "${need[@]}"; fi

say "Installing Claude Code"
curl -fsSL https://claude.ai/install.sh | bash
CLAUDE="$HOME/.local/bin/claude"
"$CLAUDE" --version

say "Keeping your Claude connectors off this server"
python3 - <<'PY'
import json, os, pathlib
p = pathlib.Path.home() / ".claude" / "settings.json"
p.parent.mkdir(exist_ok=True)
s = json.loads(p.read_text()) if p.exists() and p.read_text().strip() else {}
s["disableClaudeAiConnectors"] = True
s.pop("apiKeyHelper", None)
env = {k: v for k, v in s.get("env", {}).items() if not k.startswith("ANTHROPIC_")}
s.pop("env", None)
if env: s["env"] = env
p.write_text(json.dumps(s, indent=2) + "\n")
os.chmod(p, 0o600)
PY

say "Getting the app's code"
APP="$HOME/everything"
[ -d "$APP/.git" ] || git clone -q https://github.com/ddennis924/the-everything-app.git "$APP"

say "Making it start again by itself"
RUN="$HOME/.local/bin/everything-claude"
cat > "$RUN" <<SH
#!/usr/bin/env bash
$CLEAR
export PATH="\$HOME/.local/bin:\$PATH"
cd "$APP"
while true; do
  "$CLAUDE" remote-control --name Everything || true
  echo "Stopped. Starting again in 15 seconds."
  sleep 15
done
SH
chmod +x "$RUN"
if [ -d /run/systemd/system ]; then
  sudo tee /etc/systemd/system/everything-claude.service >/dev/null <<UNIT
[Unit]
Description=Claude Code for Everything
After=network-online.target
Wants=network-online.target

[Service]
Type=forking
User=$(id -un)
Environment=HOME=$HOME
ExecStart=$(command -v tmux) new-session -d -s claude $RUN

[Install]
WantedBy=multi-user.target
UNIT
  sudo systemctl daemon-reload
  sudo systemctl enable -q everything-claude.service
else
  echo "This server has no systemd, so it won't restart by itself after a reboot."
fi

if ! "$CLAUDE" auth status >/dev/null 2>&1; then
  say "Sign in with your Claude plan"
  "$CLAUDE" auth login
fi

say "Starting. Answer y to each question."
sleep 1
exec tmux new-session -A -s claude "$RUN"
