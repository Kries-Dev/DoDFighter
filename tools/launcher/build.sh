#!/bin/bash
# Builds the launcher on Linux (apt install mono-mcs) against Microsoft's own .NET Framework 4.5
# reference assemblies. Never build against Mono's libraries: they have extra methods (for example
# string.TrimEnd(char)) that don't exist on Windows, and the launcher then crashes on its first line.
set -e
cd "$(dirname "$0")"
REF="${REF:-$HOME/.cache/net45ref}"
if [ ! -d "$REF" ]; then
    mkdir -p "$REF"
    curl -sfL -o "$REF/ref.zip" https://api.nuget.org/v3-flatcontainer/microsoft.netframework.referenceassemblies.net45/1.0.3/microsoft.netframework.referenceassemblies.net45.1.0.3.nupkg
    unzip -qo "$REF/ref.zip" -d "$REF"
fi
N="$(dirname "$(find "$REF" -name mscorlib.dll | head -1)")"
mcs -langversion:5 -noconfig -nostdlib -target:"${TARGET:-winexe}" $DEFINE -optimize -win32icon:dod.ico \
    -r:"$N/mscorlib.dll" -r:"$N/System.dll" -r:"$N/System.Core.dll" -r:"$N/System.Windows.Forms.dll" -r:"$N/System.Drawing.dll" \
    "-out:${OUT:-DoD Fighter.exe}" DoDFighter.cs
# every method it calls must exist in Microsoft's files (apt install mono-runtime libmono-cecil-private-cil)
CECIL="$(find /usr/lib/mono/gac/Mono.Cecil -name Mono.Cecil.dll | head -1)"
T="$(mktemp -d)"; cp "$CECIL" "$T/"
mcs -out:"$T/check.exe" -r:"$T/Mono.Cecil.dll" CheckCalls.cs
mono "$T/check.exe" "${OUT:-DoD Fighter.exe}" "$N" | tee "$T/result"
grep -q "missing 0" "$T/result"
