@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0程序" || goto missing
set "NODE_OPTIONS="
set "NODE_PATH="
set "FN_DATA="
set "FN_TEST="
set "FN_PORT="
set "FN_DIAG="
if not exist ".\runtime\node.exe" goto missing
".\runtime\node.exe" --disable-warning=ExperimentalWarning ".\server.cjs" --stop
if errorlevel 1 pause
exit /b
:missing
echo 请把本文件放回已解压的程序目录。
pause
exit /b 1
