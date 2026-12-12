Write-Host "Dang mo duong truyen Online HTTPS + WebSocket cho Thai Thu So (127.0.0.1:3000)..." -ForegroundColor Green
if (Test-Path ".\tools\cloudflared.exe") {
  Write-Host "Thu Cloudflare Quick Tunnel..." -ForegroundColor Cyan
  .\tools\cloudflared.exe tunnel --url http://127.0.0.1:3000
  if ($LASTEXITCODE -eq 0) { exit 0 }
  Write-Host "Cloudflare Quick Tunnel tam gioi han (429), tu dong chuyen sang localhost.run SSH Tunnel..." -ForegroundColor Yellow
}
ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=25 -R 80:127.0.0.1:3000 nokey@localhost.run
