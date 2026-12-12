@echo off
setlocal
cd /d "%~dp0"
title Thai Thu So

if not exist "backend\.env" (
  echo [CHUA CAI DAT] Khong tim thay backend\.env. Hay chay setup.cmd.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [THIEU THU VIEN] Hay chay setup.cmd.
  pause
  exit /b 1
)

if not exist "backend\node_modules" (
  echo [THIEU BACKEND] Hay chay setup.cmd.
  pause
  exit /b 1
)

if not exist "frontend\node_modules" (
  echo [THIEU FRONTEND] Hay chay setup.cmd.
  pause
  exit /b 1
)

echo Dang kiem tra Prisma Client...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\ensure-runtime-v1.5.1.ps1"
if errorlevel 1 (
  echo.
  echo [PRISMA CHUA DONG BO] Hay dong cac tien trinh game va chay lai bo cap nhat moi nhat.
  pause
  exit /b 1
)

echo Dang kiem tra ket noi MySQL...
call npm run preflight --prefix backend
if errorlevel 1 (
  echo.
  echo [MYSQL CHUA SAN SANG] Kiem tra MySQL Server va backend\.env.
  echo Khong can tao lai database neu database thai_thu_so da ton tai.
  pause
  exit /b 1
)

echo.
echo  API:       http://localhost:3000
echo  Giao dien: http://localhost:5173
echo  Nhan Ctrl+C de dung toan bo.
echo.
start "" powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 4; Start-Process 'http://localhost:5173'"
call npm run dev
endlocal
