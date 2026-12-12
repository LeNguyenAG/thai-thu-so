param([string]$TargetPath = "")

$ErrorActionPreference = "Stop"
$sourceRoot = Split-Path -Parent $PSScriptRoot

function Write-Step([string]$message) {
  Write-Host "`n==> $message" -ForegroundColor Yellow
}

function Invoke-Checked([string]$name, [scriptblock]$command) {
  Write-Host "    $name..." -ForegroundColor Cyan
  & $command
  if ($LASTEXITCODE -ne 0) { throw "$name that bai (ma $LASTEXITCODE)." }
}

function Install-Dependencies([string]$name, [string]$relativePath) {
  $workingPath = if ([string]::IsNullOrWhiteSpace($relativePath)) { $targetRoot } else { Join-Path $targetRoot $relativePath }
  Write-Host "    $name..." -ForegroundColor Cyan
  Push-Location $workingPath
  try {
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE -eq 0) { return }
    Write-Host "    Thu vien dang bi khoa. Don node_modules va thu lai mot lan..." -ForegroundColor DarkYellow
    $modulesPath = Join-Path $workingPath "node_modules"
    if (Test-Path -LiteralPath $modulesPath) { Remove-Item -LiteralPath $modulesPath -Recurse -Force }
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw "$name that bai (ma $LASTEXITCODE)." }
  } finally { Pop-Location }
}

Write-Host "Dong tat ca cua so start.cmd dang chay truoc khi cap nhat." -ForegroundColor Yellow
if ([string]::IsNullOrWhiteSpace($TargetPath)) {
  $TargetPath = Read-Host "Nhap duong dan thu muc Thai Thu So goc (vi du D:\ThaiThuSo)"
}
if ([string]::IsNullOrWhiteSpace($TargetPath) -or -not (Test-Path -LiteralPath $TargetPath -PathType Container)) {
  throw "Duong dan thu muc goc khong ton tai."
}

$targetRoot = (Resolve-Path -LiteralPath $TargetPath).Path.TrimEnd('\')
$sourceFull = (Resolve-Path -LiteralPath $sourceRoot).Path.TrimEnd('\')
$required = @("package.json", "backend\prisma\schema.prisma", "start.cmd")
foreach ($item in $required) {
  if (-not (Test-Path -LiteralPath (Join-Path $targetRoot $item))) { throw "Thu muc da chon khong phai bo Thai Thu So: thieu $item." }
}
if (-not (Test-Path -LiteralPath (Join-Path $targetRoot "backend\.env"))) {
  throw "Thieu backend\.env. Hay chay setup.cmd cua ban cu mot lan truoc khi cap nhat."
}

$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCommand -or -not $npmCommand) { throw "Can Node.js 20.19 tro len de cap nhat." }
if ([Version]((& node --version).TrimStart('v')) -lt [Version]'20.19.0') { throw "Node.js qua cu. Can ban 20.19 tro len." }

Write-Step "Dung tien trinh Node dang khoa thu muc ban goc"
try {
  $projectNodes = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction Stop | Where-Object {
    $_.CommandLine -and $_.CommandLine.IndexOf($targetRoot, [StringComparison]::OrdinalIgnoreCase) -ge 0
  }
  foreach ($process in $projectNodes) {
    Stop-Process -Id $process.ProcessId -Force -ErrorAction Stop
    Write-Host "    Da dung node.exe PID $($process.ProcessId)" -ForegroundColor DarkGray
  }
  if ($projectNodes) { Start-Sleep -Milliseconds 800 }
} catch {
  Write-Host "    Khong the tu dung tien trinh. Neu gap EPERM, hay dong start.cmd roi chay lai." -ForegroundColor DarkYellow
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$tempBackup = Join-Path ([IO.Path]::GetTempPath()) "thai-thu-so-backup-$stamp.zip"
$backupFolder = Join-Path $targetRoot "updates"
New-Item -ItemType Directory -Force -Path $backupFolder | Out-Null

Write-Step "Tao ban sao luu ma nguon va cau hinh cu"
$tar = Get-Command tar.exe -ErrorAction SilentlyContinue
if ($tar) {
  Push-Location $targetRoot
  try {
    & tar.exe -a -c -f $tempBackup --exclude=node_modules --exclude=dist --exclude=.git --exclude=updates --exclude=.codex-tmp .
    if ($LASTEXITCODE -ne 0) { throw "Khong the tao tep sao luu." }
  } finally { Pop-Location }
  Move-Item -Force -LiteralPath $tempBackup -Destination (Join-Path $backupFolder "before-v1.4.1-$stamp.zip")
} else {
  $fallback = Join-Path $backupFolder "before-v1.4.1-$stamp"
  New-Item -ItemType Directory -Force -Path $fallback | Out-Null
  Copy-Item -LiteralPath (Join-Path $targetRoot "backend\.env") -Destination (Join-Path $fallback "backend.env")
  if (Test-Path -LiteralPath (Join-Path $targetRoot "frontend\.env")) { Copy-Item -LiteralPath (Join-Path $targetRoot "frontend\.env") -Destination (Join-Path $fallback "frontend.env") }
  Copy-Item -LiteralPath (Join-Path $targetRoot "backend\prisma\schema.prisma") -Destination (Join-Path $fallback "schema.prisma")
}

if ($sourceFull -ne $targetRoot) {
  Write-Step "Ghi de ma nguon moi nhung giu nguyen .env, database va ban sao luu"
  & robocopy.exe $sourceFull $targetRoot /E /R:2 /W:1 /XD node_modules dist .git .codex-tmp updates /XF .env *.log | Out-Host
  if ($LASTEXITCODE -gt 7) { throw "Khong the sao chep ma nguon (robocopy ma $LASTEXITCODE)." }
}

Set-Location $targetRoot
$env:CHECKPOINT_DISABLE = "1"
$env:PRISMA_HIDE_UPDATE_MESSAGE = "1"
try {
  Write-Step "Dong bo thu vien dung theo khoa phien ban"
  Install-Dependencies "Thu vien dieu phoi" ""
  Install-Dependencies "Thu vien backend" "backend"
  Install-Dependencies "Thu vien frontend" "frontend"

  Write-Step "Nang schema MySQL tai cho, khong xoa du lieu cu"
  Invoke-Checked "Prisma generate" { & npm.cmd run db:generate --prefix backend }
  Invoke-Checked "Prisma db push" { & npm.cmd run db:push --prefix backend }
  Invoke-Checked "Bo sung du lieu v1.4.1" { & npm.cmd run db:seed --prefix backend }

  Write-Step "Kiem tra backend, giao dien va goi cap nhat"
  Invoke-Checked "Bo kiem tra" { & npm.cmd test }
  Invoke-Checked "Build giao dien" { & npm.cmd run build --prefix frontend }
  [IO.File]::WriteAllText((Join-Path $targetRoot ".tts-version"), "1.4.1`r`n", (New-Object System.Text.UTF8Encoding -ArgumentList (,$false)))
} finally {
  Remove-Item Env:CHECKPOINT_DISABLE -ErrorAction SilentlyContinue
  Remove-Item Env:PRISMA_HIDE_UPDATE_MESSAGE -ErrorAction SilentlyContinue
}

Write-Host "`nCap nhat v1.4.1 thanh cong." -ForegroundColor Green
Write-Host "Du lieu MySQL va hai tep .env duoc giu nguyen." -ForegroundColor Green
Write-Host "Ban sao luu nam trong: $backupFolder" -ForegroundColor DarkGray
