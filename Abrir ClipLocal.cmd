@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv
  if errorlevel 1 goto error
)
if not exist ".venv\listo" (
  .venv\Scripts\python.exe -m pip install -r requirements.txt
  if errorlevel 1 goto error
  echo ok>.venv\listo
)
if not exist "modelo-small\listo" (
  .venv\Scripts\python.exe preparar.py
  if errorlevel 1 goto error
)
.venv\Scripts\python.exe app.py
if not errorlevel 1 exit /b
:error
pause
