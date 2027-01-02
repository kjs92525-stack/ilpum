#!/bin/sh
# 포스 연결 프로그램 만들기(리눅스에서도 됨, dotnet SDK 8 필요) → src/poslink/ilpum-pos.exe
set -e
cd "$(dirname "$0")/../src/poslink/app"
dotnet build -c Release -nologo -v q -p:EnableWindowsTargeting=true
cp bin/Release/net40/ilpum-pos.exe ../ilpum-pos.exe
ls -la ../ilpum-pos.exe
