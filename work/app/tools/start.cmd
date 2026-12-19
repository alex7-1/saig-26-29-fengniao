@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0程序" || goto missing
if not exist ".\runtime\node.exe" goto missing
if not exist ".\public\index.html" goto missing
set "NODE_OPTIONS="
set "NODE_PATH="
set "FN_DATA="
set "FN_TEST="
set "FN_PORT="
set "FN_DIAG="
title 蜂鸟布场
echo 正在打开蜂鸟布场，请保留此窗口。
echo 浏览器未弹出时，可将下方本机地址复制到浏览器打开。
echo 收工前请确认页面显示已保存，然后双击“停止服务”。
echo.
".\runtime\node.exe" --disable-warning=ExperimentalWarning ".\server.cjs" --open
if errorlevel 1 pause
exit /b
:missing
echo 请先完整解压文件夹，再双击启动。
pause
exit /b 1
