@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Cài đặt Thái Thú Số

echo.
echo  ==============================================================
echo                  THÁI THÚ SỐ - CÀI ĐẶT TỰ ĐỘNG
echo  ==============================================================
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup.ps1"
if errorlevel 1 (
  echo.
  echo [THẤT BẠI] Cài đặt chưa hoàn tất. Hãy đọc thông báo phía trên.
  pause
  exit /b 1
)

echo.
echo [HOÀN TẤT] Môi trường, cơ sở dữ liệu và dữ liệu mẫu đã sẵn sàng.
set /p START_NOW="Khởi động hệ thống ngay? (Y/n): "
if /I not "%START_NOW%"=="n" call "%~dp0start.cmd"
endlocal
