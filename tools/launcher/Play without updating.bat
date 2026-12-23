@echo off
rem Starts DoD Fighter directly, without looking for a new version.
cd /d "%~dp0"
start "" "openlf2.exe" --mod "mods\darthnox" --config-dir "%~dp0config"
