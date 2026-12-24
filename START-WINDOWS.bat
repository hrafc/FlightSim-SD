@echo off
setlocal
title SKY DOMINANCE - Road Traffic
pushd "%~dp0" || goto folder_error
if not exist "sky_launcher.py" goto missing
where py.exe >nul 2>nul
if errorlevel 1 goto python
py -3 -I -B -c "import sys; sys.exit(sys.version_info < (3, 7))" >nul 2>nul
if errorlevel 1 goto python
py -3 -I -B "sky_launcher.py"
goto done

:python
where python.exe >nul 2>nul
if errorlevel 1 goto no_python
python -I -B -c "import sys; sys.exit(sys.version_info < (3, 7))" >nul 2>nul
if errorlevel 1 goto no_python
python -I -B "sky_launcher.py"

:done
if errorlevel 1 goto failed
popd
exit /b 0

:missing
echo Cannot find sky_launcher.py. Extract both launcher files next to the game index.html.
goto failed

:no_python
echo This launcher needs Python 3.7 or later. Install Python 3 and try again.
goto failed

:folder_error
echo Extract the full game to a folder first.
pause
exit /b 1

:failed
popd
pause
exit /b 1
