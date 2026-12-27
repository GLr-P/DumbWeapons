@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1" -Extra gpt-oss:20b
pause
