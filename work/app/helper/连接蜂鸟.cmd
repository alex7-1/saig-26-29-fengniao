@echo off
chcp 65001 >nul
title 蜂鸟布场
cd /d "%~dp0"
"runtime\node.exe" "helper\serve.cjs"
if errorlevel 1 pause
