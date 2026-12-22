#!/bin/bash
# Builds the launcher on Linux (apt install mono-mcs libmono-system-windows-forms4.0-cil).
cd "$(dirname "$0")" && mcs -langversion:5 -sdk:4.5 -target:winexe -optimize -win32icon:dod.ico \
    -r:System.Windows.Forms.dll -r:System.Drawing.dll "-out:DoD Fighter.exe" DoDFighter.cs
