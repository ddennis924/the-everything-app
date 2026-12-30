#!/usr/bin/env bash
# Starts the builder's server with the newest code. systemd runs it, see builder/setup.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
# Without internet it goes on with what it has.
if git fetch -q origin main; then git checkout -q --detach origin/main; fi
now=$(git hash-object package-lock.json)
if [ "$(cat node_modules/.made-from 2>/dev/null)" != "$now" ]; then npm ci --no-audit --no-fund --loglevel=error; echo "$now" > node_modules/.made-from; fi
exec node builder/server.mjs
