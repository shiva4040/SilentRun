#!/usr/bin/env sh
set -e
URL="https://silentrun.vercel.app/downloads/silentrun-0.2.0.vsix"
OUT="/tmp/silentrun-0.2.0.vsix"
echo "Downloading SilentRun..."
curl -fsSL "$URL" -o "$OUT"
echo "Installing into VS Code..."
code --install-extension "$OUT" --force
rm -f "$OUT"
echo "SilentRun installed. Open or reload VS Code to enter your API key."
