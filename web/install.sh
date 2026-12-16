#!/usr/bin/env sh
set -e
URL="https://silentrun.vercel.app/downloads/silentrun-0.3.0.vsix"
OUT="/tmp/silentrun-0.3.0.vsix"
echo "Downloading SilentRun..."
curl -fsSL "$URL" -o "$OUT"
echo "Installing into VS Code..."
code --install-extension "$OUT" --force
rm -f "$OUT"

printf "Enter your API key (press Enter to skip): "
stty -echo 2>/dev/null || true
read -r API_KEY
stty echo 2>/dev/null || true
printf "\n"

if [ -n "$API_KEY" ]; then
  if [ "$(uname)" = "Darwin" ]; then
    SETTINGS="$HOME/Library/Application Support/Code/User/settings.json"
  else
    SETTINGS="$HOME/.config/Code/User/settings.json"
  fi
  mkdir -p "$(dirname "$SETTINGS")"
  node -e 'const fs=require("fs"),p=process.argv[1],k=process.argv[2];let d={};try{d=JSON.parse(fs.readFileSync(p,"utf8"))}catch{};d["silentMacro.apiKey"]=k;fs.writeFileSync(p,JSON.stringify(d,null,2));' "$SETTINGS" "$API_KEY"
  echo "API key saved to VS Code settings. Reload VS Code to activate SilentRun."
else
  echo "SilentRun installed. Reload VS Code to enter your API key."
fi
