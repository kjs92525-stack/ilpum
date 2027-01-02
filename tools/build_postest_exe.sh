#!/bin/sh
# 포스 화면 읽기 시험 프로그램 만들기(리눅스에서도 됨, dotnet SDK 8 필요) → src/postest/ilpum-postest.exe
set -e
cd "$(dirname "$0")/../src/postest/app"
dotnet build -c Release -nologo -v q -p:EnableWindowsTargeting=true
cp bin/Release/net40/ilpum-postest.exe ../ilpum-postest.exe
ls -la ../ilpum-postest.exe
