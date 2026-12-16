@echo off
cd /d "%~dp0"
chcp 65001 >nul
where py >nul 2>&1
if errorlevel 1 (
  echo Please install 64-bit Python 3.12 from https://www.python.org/downloads/ first.
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -c "import sherpa_onnx,numpy" >nul 2>&1
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install sherpa-onnx numpy
  if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" generate.py
if errorlevel 1 goto failed
pause
exit /b 0
:failed
echo Setup or generation failed. See the error above. No word data was sent to a cloud TTS provider.
pause
exit /b 1
