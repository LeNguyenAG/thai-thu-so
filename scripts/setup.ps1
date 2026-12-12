param()

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot

function Write-Step([string]$message) {
  Write-Host "`n==> $message" -ForegroundColor Yellow
}

function Read-Default([string]$label, [string]$default) {
  $value = Read-Host "$label [$default]"
  if ([string]::IsNullOrWhiteSpace($value)) { return $default }
  return $value.Trim()
}

function Invoke-Checked([string]$name, [scriptblock]$command) {
  Write-Host "    $name..." -ForegroundColor Cyan
  & $command
  if ($LASTEXITCODE -ne 0) { throw "$name that bai (ma $LASTEXITCODE)." }
}

Set-Location $projectRoot
Write-Step "Kiem tra Node.js"

$nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
$npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCommand -or -not $npmCommand) {
  throw "Chua tim thay Node.js. Hay cai Node.js 20.19 tro len roi chay lai setup.cmd."
}

$nodeVersionText = (& node --version).TrimStart('v')
$nodeVersion = [Version]$nodeVersionText
if ($nodeVersion -lt [Version]'20.19.0') {
  throw "Node.js hien tai la $nodeVersionText. Du an can phien ban 20.19.0 tro len."
}
Write-Host "    Node.js $nodeVersionText - DAT" -ForegroundColor Green

Write-Step "Nhap ket noi MySQL dang dung trong MySQL Workbench"
$dbHost = Read-Default "Host" "127.0.0.1"
$dbPort = Read-Default "Port" "3306"
$dbUser = Read-Default "User" "root"
$dbName = Read-Default "Ten database" "thai_thu_so"
if ($dbName -notmatch '^[A-Za-z0-9_]+$') { throw "Ten database chi duoc chua chu, so va dau gach duoi." }
if ($dbPort -notmatch '^\d+$') { throw "Port MySQL phai la so." }

$securePassword = Read-Host "Mat khau MySQL (ky tu se duoc an)" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
}

try {
  $encodedUser = [Uri]::EscapeDataString($dbUser)
  $encodedPassword = [Uri]::EscapeDataString($dbPassword)
  $databaseUrl = "mysql://${encodedUser}:${encodedPassword}@${dbHost}:${dbPort}/${dbName}"

  $randomBytes = New-Object byte[] 48
  $randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
  $randomGenerator.GetBytes($randomBytes)
  $randomGenerator.Dispose()
  $jwtSecret = [Convert]::ToBase64String($randomBytes)

  $backendEnv = @"
DATABASE_URL="$databaseUrl"
JWT_SECRET="$jwtSecret"
JWT_EXPIRES_IN="7d"
PORT=3000
FRONTEND_URL="http://localhost:5173"
TICK_CRON="*/5 * * * *"
TICK_MINUTES=5
NODE_ENV="development"
"@
  $frontendEnv = "VITE_API_URL=http://localhost:3000/api`n"
  $utf8NoBom = New-Object System.Text.UTF8Encoding -ArgumentList (,$false)
  [IO.File]::WriteAllText((Join-Path $projectRoot "backend\.env"), $backendEnv.Trim() + "`n", $utf8NoBom)
  [IO.File]::WriteAllText((Join-Path $projectRoot "frontend\.env"), $frontendEnv, $utf8NoBom)

  Write-Step "Cai thu vien du an"
  Invoke-Checked "Thu vien backend" { & npm.cmd ci --prefix backend --no-audit --no-fund }
  Invoke-Checked "Thu vien dieu phoi" { & npm.cmd ci --no-audit --no-fund }
  Invoke-Checked "Thu vien frontend" { & npm.cmd ci --prefix frontend --no-audit --no-fund }

  Write-Step "Kiem tra ket noi va tao database"
  $env:SETUP_DB_HOST = $dbHost
  $env:SETUP_DB_PORT = $dbPort
  $env:SETUP_DB_USER = $dbUser
  $env:SETUP_DB_PASSWORD = $dbPassword
  $env:SETUP_DB_NAME = $dbName
  Invoke-Checked "Ket noi MySQL" { & npm.cmd run db:create --prefix backend }

  Write-Step "Tao Prisma Client va cau truc bang MySQL"
  $env:CHECKPOINT_DISABLE = "1"
  Invoke-Checked "Prisma generate" { & npm.cmd run db:generate --prefix backend }
  Write-Host "    Kiem tra database hien co..." -ForegroundColor Cyan
  & node.exe "backend\src\scripts\inspectDatabaseState.js"
  $databaseState = $LASTEXITCODE
  if ($databaseState -eq 10) {
    Invoke-Checked "Tao schema moi" { & npm.cmd run db:push --prefix backend }
    Invoke-Checked "Nap du lieu mau" { & npm.cmd run db:seed --prefix backend }
  } elseif ($databaseState -eq 0) {
    Write-Host "    Database da dong bo - bo qua db push va seed de giu nguyen du lieu." -ForegroundColor Green
  } else {
    throw "Database da co du lieu nhung schema chua dong bo. Setup da dung an toan, khong thay doi du lieu."
  }

  Write-Step "Kiem tra ma nguon"
  Invoke-Checked "Bo kiem tra" { & npm.cmd test }

  Write-Host "`nTai khoan mau:" -ForegroundColor Green
  Write-Host "  Han De  : hoangde@thaithuso.local / TamQuoc@2026"
  Write-Host "  Thai thu: thaithu@thaithuso.local / TamQuoc@2026"
  Write-Host "  Giao dien: http://localhost:5173"
} finally {
  Remove-Item Env:CHECKPOINT_DISABLE -ErrorAction SilentlyContinue
  Remove-Item Env:SETUP_DB_HOST -ErrorAction SilentlyContinue
  Remove-Item Env:SETUP_DB_PORT -ErrorAction SilentlyContinue
  Remove-Item Env:SETUP_DB_USER -ErrorAction SilentlyContinue
  Remove-Item Env:SETUP_DB_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:SETUP_DB_NAME -ErrorAction SilentlyContinue
  $dbPassword = $null
}
