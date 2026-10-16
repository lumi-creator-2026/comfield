#!/usr/bin/env bash
# Start Comfield on macOS / Linux: ./start-comfield.sh
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Comfield needs Node.js 22.12 or newer. Download it from https://nodejs.org and run this again."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Installing Comfield for the first time..."
  npm install
fi
if [ ! -d .venv ]; then
  echo "Setting up the local ComfyUI bridge (comfy-api-proxy)..."
  npm run setup:local || echo "Skipped: local open-weights models need Python 3.10+. Cloud models still work."
fi
exec npm start
