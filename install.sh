#!/usr/bin/env bash
#
# All-in-one встановлення UPG Card Reports на Linux-сервер
# (Debian / Ubuntu / Raspberry Pi OS).
#
# Запуск на сервері однією командою:
#   curl -fsSL https://raw.githubusercontent.com/blahyyok-netizen/upg-card-reports/main/install.sh | sudo bash
#
# Змінні (необовʼязково):
#   INSTALL_DIR=/opt/upgadminka SERVICE_USER=upgadminka PORT=3000 REPO_URL=... sudo -E bash install.sh
#
# Після встановлення відкрийте http://<host>:3000/settings і введіть
# логін/пароль UPG — файл .env створиться автоматично через сайт,
# перезапуск сервісу не потрібен.
#
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/blahyyok-netizen/upg-card-reports.git}"
INSTALL_DIR="${INSTALL_DIR:-/opt/upgadminka}"
SERVICE_USER="${SERVICE_USER:-upgadminka}"
PORT="${PORT:-3000}"
NODE_MAJOR="${NODE_MAJOR:-20}"

log() { echo "[install] $*"; }
die() { echo "[install] ПОМИЛКА: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "запустіть через sudo"

export DEBIAN_FRONTEND=noninteractive

node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  [ "$(node -p 'process.versions.node.split(".")[0]')" -ge "$NODE_MAJOR" ]
}

if node_ok; then
  log "node $(node -v) вже встановлено — пропускаю"
else
  log "встановлюю Node.js $NODE_MAJOR LTS..."
  apt-get update -qq
  apt-get install -y -qq ca-certificates curl gnupg git rsync
  mkdir -p /etc/apt/keyrings
  curl -fsSL "https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key" \
    | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update -qq
  apt-get install -y -qq nodejs git rsync curl
fi
command -v rsync >/dev/null 2>&1 || apt-get install -y -qq rsync
command -v git >/dev/null 2>&1 || apt-get install -y -qq git
command -v curl >/dev/null 2>&1 || apt-get install -y -qq curl

if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  log "створюю користувача $SERVICE_USER..."
  useradd -r -s /usr/sbin/nologin -d "$INSTALL_DIR" "$SERVICE_USER"
fi

if [ -d "$INSTALL_DIR/.git" ]; then
  log "оновлюю код у $INSTALL_DIR..."
  git -C "$INSTALL_DIR" fetch --quiet origin
  git -C "$INSTALL_DIR" reset --quiet --hard origin/main
else
  log "клоную репозиторій у $INSTALL_DIR..."
  mkdir -p "$(dirname "$INSTALL_DIR")"
  git clone --quiet "$REPO_URL" "$INSTALL_DIR"
fi

log "встановлюю залежності (npm ci)..."
npm --prefix "$INSTALL_DIR" ci --no-audit --no-fund

log "збираю production-білд..."
npm --prefix "$INSTALL_DIR" run build

chown -R "$SERVICE_USER:$SERVICE_USER" "$INSTALL_DIR"

log "встановлюю systemd-юніт..."
cat > /etc/systemd/system/upgadminka.service <<EOF
[Unit]
Description=UPG Card Reports
After=network.target

[Service]
Type=simple
User=$SERVICE_USER
WorkingDirectory=$INSTALL_DIR
Environment=NODE_ENV=production
Environment=HOSTNAME=0.0.0.0
Environment=PORT=$PORT
EnvironmentFile=-$INSTALL_DIR/.env
ExecStart=$(command -v node) .next/standalone/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --quiet upgadminka
systemctl restart upgadminka

log "чекаю на запуск..."
ok=0
for _ in $(seq 1 30); do
  if curl --fail -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then ok=1; break; fi
  sleep 1
done
[ "$ok" -eq 1 ] || die "сервіс не відповідає на /api/health — див. journalctl -u upgadminka"

ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
log "Готово: http://${ip:-<host>}:$PORT"
log "Наступний крок: відкрийте http://${ip:-<host>}:$PORT/settings і введіть логін/пароль UPG."
