$ErrorActionPreference = 'Stop'
# Налаштування через змінні середовища, приклад:
#   $env:DEPLOY_HOST='server.local'; $env:DEPLOY_USER='upgadminka'; $env:DEPLOY_DIR='/opt/upgadminka'
$HostName = if ($env:DEPLOY_HOST) { $env:DEPLOY_HOST } else { 'server.local' }
$User = if ($env:DEPLOY_USER) { $env:DEPLOY_USER } else { 'upgadminka' }
$RemoteDir = if ($env:DEPLOY_DIR) { $env:DEPLOY_DIR } else { '/opt/upgadminka' }

function Run-Ssh($cmd) {
  ssh -o ConnectTimeout=10 "$User@$HostName" $cmd
  if ($LASTEXITCODE -ne 0) { throw "SSH failed: $cmd" }
}

function Run-Scp($source, $target) {
  scp -o ConnectTimeout=10 $source "$User@${HostName}:$target"
  if ($LASTEXITCODE -ne 0) { throw "SCP failed: $source -> $target" }
}

function Run-Rsync($source, $target) {
  rsync -az --delete --exclude='.env' -e 'ssh -o ConnectTimeout=10' $source "$User@${HostName}:$target"
  if ($LASTEXITCODE -ne 0) { throw "rsync failed: $source -> $target" }
}

Write-Host '1) Перевірка SSH...'
Run-Ssh 'echo ok'

if (-not (Test-Path '.next/standalone/server.js')) {
  throw 'Спочатку виконайте npm run build.'
}
if (-not (Test-Path '.env')) {
  throw "Локальний .env відсутній. Створіть його з UPG_LOGIN/UPG_PASSWORD (див. .env.example)."
}

Write-Host '2) Перевірка конфігурації на сервері...'
Run-Ssh "mkdir -p $RemoteDir/.next/static"
Run-Ssh "test -f $RemoteDir/.env"

$remotePort = ((Run-Ssh "grep -E '^PORT=' $RemoteDir/.env | tail -n 1 | cut -d= -f2-") | Out-String).Trim()
if (-not $remotePort) { $remotePort = '3000' }
if ($remotePort -notmatch '^\d+$') { throw "Invalid PORT in remote .env: $remotePort" }

Write-Host '3) Копіювання файлів (rsync, без заміни .env)...'
Run-Rsync '.next/standalone/' "$RemoteDir/"
Run-Rsync '.next/static/' "$RemoteDir/.next/static/"
if (Test-Path 'public') { Run-Rsync 'public/' "$RemoteDir/public/" }
Run-Scp 'upgadminka.service' '/tmp/upgadminka.service'
Run-Ssh "chmod 600 $RemoteDir/.env"

Write-Host '4) Перезапуск сервісу...'
Run-Ssh "sudo install -m 0644 /tmp/upgadminka.service /etc/systemd/system/upgadminka.service && sudo systemctl daemon-reload && sudo systemctl enable upgadminka && sudo systemctl restart upgadminka"

Write-Host '5) Перевірка health...'
Run-Ssh "for i in 1 2 3 4 5 6 7 8 9 10; do curl --fail -fsS http://127.0.0.1:$remotePort/api/health >/dev/null && exit 0; sleep 1; done; exit 1"

Write-Host "Готово. Доступ у локальній мережі: http://${HostName}:$remotePort"
Write-Host "Змінні: DEPLOY_HOST, DEPLOY_USER, DEPLOY_DIR (див. початок скрипта)."
