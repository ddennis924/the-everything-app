#!/usr/bin/env bash
# Starts one Claude Code conversation that both the Claude app and a chat page on this server can use.
# Run server.sh first. Safe to run again: it opens the conversation that is already going.
set -euo pipefail
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN
export PATH="$HOME/.local/bin:$PATH"
DIR="$HOME/.local/share/everything-chat"
mkdir -p "$DIR"
curl -fsSL https://raw.githubusercontent.com/ddennis924/the-everything-app/67b951a8bd9b3df96bed63499050bbe6fb783141/lab/channel.py -o "$DIR/channel.py"
cat > "$DIR/mcp.json" <<JSON
{"mcpServers":{"everything":{"command":"python3","args":["$DIR/channel.py"],"env":{"CHAT_PORT":"8000"}}}}
JSON
cat > "$DIR/start" <<SH
#!/usr/bin/env bash
unset ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN ANTHROPIC_BASE_URL CLAUDE_CODE_OAUTH_TOKEN
cd "$HOME/everything"
"$HOME/.local/bin/claude" --remote-control "Everything chat" --mcp-config "$DIR/mcp.json" \\
  --allowedTools mcp__everything__reply --dangerously-load-development-channels server:everything
echo "The conversation ended. Run chat.sh again to start a new one."; sleep 600
SH
chmod +x "$DIR/start"
tmux has-session -t chat 2>/dev/null || tmux new-session -d -s chat "$DIR/start"
if [ -n "${TMUX:-}" ]; then exec tmux switch-client -t chat; else exec tmux attach -t chat; fi
