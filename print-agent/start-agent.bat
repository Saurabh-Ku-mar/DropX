@echo off
title DROPX Windows Print Agent
cd /d "%~dp0"
if not exist ".env" (
  echo Missing print-agent\.env file.
  echo Copy .env.example to .env and paste your DROPX_AGENT_TOKEN from the Operator Dashboard.
  pause
  exit /b 1
)
node dropx-print-agent.mjs
pause
