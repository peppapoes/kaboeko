#!/bin/bash
cd "$(dirname "$0")"

if ! command -v npm >/dev/null 2>&1; then
  echo "Node.js is niet geïnstalleerd. Installeer het via https://nodejs.org (LTS-versie) en probeer opnieuw."
  read -p "Druk op Enter om te sluiten."
  exit 1
fi

[ -d node_modules ] || { echo "Eerste keer: het spel wordt geïnstalleerd..."; npm install; }
[ -f dist/index.html ] || { echo "Het spel wordt klaargezet..."; npm run build; }

nohup npm run preview -- --port 8080 --strictPort >/dev/null 2>&1 &
disown

for i in $(seq 1 30); do
  curl -s -o /dev/null http://localhost:8080 && break
  sleep 1
done

if [ -d "/Applications/Google Chrome.app" ]; then APP="Google Chrome"; else APP="Microsoft Edge"; fi

open -na "$APP" --args --kiosk "http://localhost:8080" \
  --user-data-dir="$PWD/chrome-profiel" \
  --autoplay-policy=no-user-gesture-required --no-first-run