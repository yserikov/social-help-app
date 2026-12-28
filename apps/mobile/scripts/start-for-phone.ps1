# Запуск Metro с IP Wi‑Fi (не Radmin VPN / VirtualBox).
$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent

$wifiIp = (
  Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -match '^192\.168\.\d{1,3}\.\d{1,3}$' } |
  Where-Object {
    $alias = $_.InterfaceAlias
    $alias -notmatch 'Radmin|VirtualBox|VMware|vEthernet|Hyper-V|Loopback'
  } |
  Sort-Object -Property InterfaceMetric |
  Select-Object -First 1
)?.IPAddress

if (-not $wifiIp) {
  Write-Host "Не найден IP Wi-Fi (192.168.x.x). Отключите Radmin VPN или задайте вручную:"
  Write-Host '  $env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.3.13"'
  exit 1
}

$env:REACT_NATIVE_PACKAGER_HOSTNAME = $wifiIp

Write-Host ""
Write-Host "=== Адреса для телефона (та же Wi-Fi) ===" -ForegroundColor Cyan
Write-Host "  Expo Go:  exp://${wifiIp}:8081"
Write-Host "  Web:      http://${wifiIp}:8081"
Write-Host "  Backend:  http://${wifiIp}:8000"
Write-Host ""

Set-Location $root
$env:EXPO_NO_DEPENDENCY_VALIDATION = "1"
$expoArgs = @("start", "--offline", "--clear") + $args
& node "$root\node_modules\expo\bin\cli" @expoArgs
