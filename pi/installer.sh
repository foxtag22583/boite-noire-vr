#!/usr/bin/env bash
# Installe le relais de la boîte noire sur un Raspberry Pi (Raspberry Pi OS / Debian).
# Une seule commande, depuis le Pi :
#   curl -fsSL https://raw.githubusercontent.com/foxtag22583/boite-noire-vr/main/pi/installer.sh | bash
set -euo pipefail
DIR="$HOME/boite-noire-vr"
PORT=8443

echo "== Paquets nécessaires"
sudo apt-get update -qq
sudo apt-get install -y -qq git python3 openssl >/dev/null

echo "== Récupération de la boîte"
if [ -d "$DIR/.git" ]; then git -C "$DIR" pull -q --ff-only || true
else git clone -q --depth 1 https://github.com/foxtag22583/boite-noire-vr "$DIR"; fi

IP=$(hostname -I | awk '{print $1}')
if [ ! -f "$DIR/pi/cert.pem" ]; then
  echo "== Certificat HTTPS pour $IP"
  openssl req -x509 -newkey rsa:2048 -nodes -days 3650 -subj "/CN=boite-noire" \
    -addext "subjectAltName=IP:$IP,DNS:$(hostname).local,DNS:localhost" \
    -keyout "$DIR/pi/key.pem" -out "$DIR/pi/cert.pem" 2>/dev/null
fi

echo "== Service au démarrage"
sudo tee /etc/systemd/system/boite-noire.service >/dev/null <<UNIT
[Unit]
Description=Relais de la boîte noire VR
After=network-online.target
Wants=network-online.target

[Service]
User=$USER
Environment=BOITE_DIR=$DIR BOITE_PORT=$PORT
ExecStart=/usr/bin/python3 $DIR/pi/relais.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now boite-noire.service
sudo systemctl restart boite-noire.service
sleep 2
systemctl --no-pager --lines=3 status boite-noire.service | head -5 || true

echo
echo "C'est prêt. Dans le navigateur du Quest, ouvre :"
echo "   https://$IP:$PORT/"
echo "Le navigateur va prévenir que le certificat n'est pas reconnu : choisis Avancé, puis Continuer."
