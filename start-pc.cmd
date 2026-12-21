@echo off
chcp 65001 >nul
cd /d "%~dp0"
node launch-pc.mjs
if errorlevel 1 pause
