@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Thai Thu So - Cap nhat tai cho

echo.
echo  ==============================================================
echo              THAI THU SO - CAP NHAT MOT NUT
echo  ==============================================================
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update.ps1" -TargetPath "%~1"
if errorlevel 1 (
  echo.
  echo [THAT BAI] Ban cu van duoc giu nguyen hoac da co ban sao luu.
  pause
  exit /b 1
)

echo.
echo [HOAN TAT] Ma nguon, schema va du lieu bo sung da duoc dong bo.
echo Hay mo thu muc ban goc va bam start.cmd de khoi dong.
pause
endlocal
