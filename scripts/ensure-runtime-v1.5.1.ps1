$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$generatedSchema = Join-Path $projectRoot "backend\node_modules\.prisma\client\schema.prisma"
$mustGenerate = -not (Test-Path -LiteralPath $generatedSchema -PathType Leaf)

if (-not $mustGenerate) {
  $schemaText = [IO.File]::ReadAllText($generatedSchema)
  foreach ($terrain in @("RUNG", "BIEN", "HO", "SA_MAC", "DOI")) {
    if ($schemaText -notmatch "(?m)^\s*$terrain\s*$") { $mustGenerate = $true; break }
  }
  if ($schemaText -notmatch "(?m)^\s*mauSacChau\s+Json\?\s*$") { $mustGenerate = $true }
  if ($schemaText -notmatch "(?m)^\s*timeSkipRunning\s+Boolean") { $mustGenerate = $true }
  if ($schemaText -notmatch "(?m)^\s*thoiGianHanhQuanGio\s+Float") { $mustGenerate = $true }
  if ($schemaText -notmatch "(?m)^\s*model TuyenDuong\s*\{") { $mustGenerate = $true }
  if ($schemaText -notmatch "(?m)^\s*sanSangAt\s+DateTime") { $mustGenerate = $true }
}

Set-Location $projectRoot
$env:PRISMA_HIDE_UPDATE_MESSAGE = "1"
try {
  if ($mustGenerate) {
    Write-Host "[TU SUA] Prisma Client cu, dang tao lai theo schema dia hinh moi..." -ForegroundColor Yellow
    $clientCache = Join-Path $projectRoot "backend\node_modules\.prisma\client"
    if (Test-Path -LiteralPath $clientCache) { Remove-Item -LiteralPath $clientCache -Recurse -Force }
    & npm.cmd run db:generate --prefix backend
    if ($LASTEXITCODE -ne 0) { throw "Khong tao lai duoc Prisma Client." }
    & npm.cmd run db:push --prefix backend
    if ($LASTEXITCODE -ne 0) { throw "Khong dong bo duoc schema MySQL." }
  }

  & node.exe backend\src\scripts\verifyPrismaClient.js
  if ($LASTEXITCODE -ne 0) { throw "Prisma Client van khong dung enum dia hinh v1.5.1." }
} finally {
  Remove-Item Env:PRISMA_HIDE_UPDATE_MESSAGE -ErrorAction SilentlyContinue
}
