$ErrorActionPreference = "Stop"

Write-Host "DROPX Local Network Server" -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js 22.12+ is required. Install Node.js LTS and reopen PowerShell."
}
$nodeMajor = [int]((node -p "process.versions.node").Split(".")[0])
if ($nodeMajor -lt 22) {
  throw "Node.js 22.12+ is required. Current version: $(node -v)"
}
if (-not (Test-Path "package.json")) {
  throw "Run this script from the DropX repository root."
}

Write-Host "Installing project dependencies..." -ForegroundColor Yellow
npm install
if ($LASTEXITCODE -ne 0) { throw "npm install failed." }

Write-Host "Building the local web app..." -ForegroundColor Yellow
npm run build
if ($LASTEXITCODE -ne 0) { throw "npm run build failed." }

$addresses = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.AddressState -eq "Preferred" } |
  Sort-Object InterfaceMetric |
  Select-Object -ExpandProperty IPAddress -Unique

Write-Host ""
Write-Host "Open DROPX on the CSC computer: http://localhost:3000" -ForegroundColor Green
foreach ($address in $addresses) {
  Write-Host "Customer Wi-Fi URL: http://$($address):3000" -ForegroundColor Green
}
Write-Host "Allow Node.js on Private networks in Windows Firewall if prompted."
Write-Host "Keep this PowerShell window open while the local server is running."
Write-Host ""

$env:NODE_ENV = "production"
$env:PORT = "3000"
npm start
