#!/usr/bin/env bash
# ============================================================
# Installation de novi sur Debian / Ubuntu / Linux Mint / etc.
# ============================================================
set -e

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"

echo ">> Vérification de Node.js…"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js introuvable. Installation via nodesource…"
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl gnupg
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "Node.js $(node -v) déjà présent."
fi

echo ">> Installation des dépendances Electron…"
npm install

echo ">> Création du lanceur .desktop…"
DESKTOP_FILE="$HOME/.local/share/applications/novi.desktop"
mkdir -p "$HOME/.local/share/applications"
cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Name=novi
Comment=Lecteur de musique local (liquid glass)
Exec=$APP_DIR/start.sh
Icon=$APP_DIR/assets/icon.png
Type=Application
Categories=AudioVideo;Player;
MimeType=audio/mpeg;audio/mp4;audio/x-flac;audio/wav;audio/ogg;
Terminal=false
EOF
chmod +x "$DESKTOP_FILE"

cat > start.sh <<EOF
#!/usr/bin/env bash
cd "$APP_DIR"
npm start
EOF
chmod +x start.sh

echo ">> Terminé !"
echo "Lancez novi depuis votre menu d'applications ou avec :  ./start.sh"
