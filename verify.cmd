@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo Đang kiểm tra mã nguồn và các quy tắc mô phỏng...
call npm test
if errorlevel 1 (
  echo [LỖI] Có bước kiểm tra chưa đạt.
  pause
  exit /b 1
)
echo [ĐẠT] Toàn bộ kiểm tra đã hoàn tất.
pause
endlocal
