#!/bin/sh
# 웨이팅 줄 윈도우 프로그램 만들기(리눅스에서도 됨, dotnet SDK 8 필요: apt-get install dotnet-sdk-8.0)
# 결과: src/waitbar/ilpum-waitbar.exe (저장소에 같이 올림 → build_all.sh 가 dist 로 복사)
set -e
cd "$(dirname "$0")/../src/waitbar/app"
dotnet build -c Release -nologo -v q -p:EnableWindowsTargeting=true
cp bin/Release/net48/ilpum-waitbar.exe ../ilpum-waitbar.exe
ls -la ../ilpum-waitbar.exe
