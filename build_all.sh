#!/bin/sh
# 전체 빌드 + 문법 검사 (Node 필요).  결과는 dist/ 폴더에 생김 -> 그 폴더를 배포
set -e
cd "$(dirname "$0")"
[ -f keys.json ] || { echo "keys.json 이 없어요 (공개 키 파일, 저장소에 안 올림). Supabase 대시보드 API 설정에서 anon 키를 복사해 {\"old\":\"…\",\"new\":\"…\"} 로 만드세요"; exit 1; }
mkdir -p dist dist-tools out
# 일회성 도구는 배포 폴더(dist)에 섞이지 않게 dist-tools/ 로 (인터넷에 올리지 말 것)
rm -f dist/site.html dist/yc-check.html dist/yucheon-import.html dist/ilpum-migrate.html
python3 src/schedule/build.py && node --check src/schedule/_all.js
python3 src/portal/build.py
python3 src/migrate/build.py
python3 - <<'PY'
# 키만 채워서 그대로 복사하는 화면들 (예약·발주)
import json
k=json.load(open('keys.json'))
for src,dst in [('src/reserve/reserve.html','dist/reserve.html'),('src/order/order.html','dist/order.html'),('src/notice/notice.html','dist/notice.html'),('src/board/board.html','dist/board.html'),('src/display/display.html','dist/display.html'),('src/deposit/deposit.html','dist/deposit.html'),('src/callin/callin.html','dist/callin.html'),('src/noshow/noshow.html','dist/noshow.html'),('src/voice/voice.html','dist/voice.html'),('src/waitbar/waitbar.html','dist/waitbar.html'),('src/store3d/store3d.html','dist/store3d.html'),('src/sangkwon/sangkwon.html','dist/sangkwon.html'),('src/inspect/yc-check.html','dist-tools/yc-check.html')]:
    s=open(src,encoding='utf-8').read()
    if '/*SKILLS*/' in s:   # 가게 비서가 할 수 있는 일 + 근무표 계산 엔진(통합관리 틀과 같은 부분)
        s=s.replace('/*SKILLS*/',open('src/voice/skills.js',encoding='utf-8').read()); c=open('src/schedule/core.js',encoding='utf-8').read(); s=s.replace('/*SCHCORE*/',c[:c.index('/* ================= 저장소')]+c[c.index('/* ================= 매장 데이터'):])
    if '/*DEPCORE*/' in s:   # 예약금 문자 앱: 예약관리의 예약금·문자 규칙을 그대로 가져옴
        r=open('src/reserve/reserve.html',encoding='utf-8').read(); s=s.replace('/*DEPCORE*/',r[r.index('/*DEP-CORE-START*/'):r.index('/*DEP-CORE-END*/')])
    if '/*PARSECORE*/' in s:   # 전화 예약 앱: 예약관리의 문자 해석기(fmtPhone·parseResText)를 그대로 가져옴(서버 naver-notify 와 같은 구간)
        r=open('src/reserve/reserve.html',encoding='utf-8').read(); f=r.index('function fmtPhone('); g=r.index('\n}\n',f)+3; a=r.index('function parseResText('); b=r.index('// 빈 테이블 추천',a)
        s=s.replace('/*PARSECORE*/',r[f:g]+'\n'+r[a:b])
    if '/*LAYOUTCORE*/' in s:   # 가게 비서: 예약관리의 테이블 배치·큰 자리 기준을 그대로
        r=open('src/reserve/reserve.html',encoding='utf-8').read(); s=s.replace('/*LAYOUTCORE*/',r[r.index('const R = (a,b)=>'):r.index('function tablesInput(')]+r[r.index('const AUTO_MAX='):r.index('function normTime(')]+r[r.index('const BIG6={'):r.index('function freeBig(')])
    if '/*TALKCORE*/' in s:   # 가게 비서: 전화예약의 말 해석(이름·'22일'·고쳐 말하기)을 그대로 가져옴
        c=open('src/callin/callin.html',encoding='utf-8').read(); s=s.replace('/*TALKCORE*/',c[c.index('/* ---- 통화 내용 보정 ---- */'):c.index('/* ---- 화면 ---- */')])
    if '/*LOGINCORE*/' in s: s=s.replace('/*LOGINCORE*/',open('src/deposit/login-core.js',encoding='utf-8').read())   # 폰 앱 안에서 바로 로그인
    import datetime as _dt; s=s.replace('/*BUILD*/',(_dt.datetime.utcnow()+_dt.timedelta(hours=9)).strftime('%m%d-%H%M'))
    s=s.replace('/*OLDKEY*/',k.get('old','')).replace('/*NEWKEY*/',k['new']).replace('/*ORDKEY*/',k.get('ord','/*ORDKEY*/')).replace('/*YCKEY*/',k.get('yc',''))
    open(dst,'w',encoding='utf-8').write(s)
PY
python3 src/payroll/build.py
python3 - <<'PY'
# NEW 예약 관리: 완성된 reserve.html 에 새 겉모습(next.css·next.js)만 얹음. 철 테마·남색 테마는 이 화면에서 뺌
import re
s=open('dist/reserve.html',encoding='utf-8').read(); R=lambda p:open('src/reserve/'+p,encoding='utf-8').read()
def one(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]); s=s.replace(a,b)
for a in ('<script defer src="winter.js"></script>\n','<link rel="stylesheet" href="seol.css">\n','<script src="seol.js"></script>\n'): one(a,'')
s,n=re.subn(r'<script>/\* 남색 테마.*?</script>\n','',s,count=1,flags=re.S); assert n==1
one('<html lang="ko" class="rv">','<html lang="ko" class="nx">'); one('<title>일품집 예약</title>','<title>일품집 NEW 예약</title>')
one('</head>\n<body>\n<header>','<style>\n'+R('next.css')+'</style>\n</head>\n<body>\n<header>')
i=s.rindex('</body>'); s=s[:i]+'<script>\n'+R('next.js')+'</script>\n'+s[i:]
open('dist/reserve-next.html','w',encoding='utf-8').write(s); print('reserve-next.html',len(s))
PY
cp src/reserve/seol.css src/reserve/seol.js dist/   # 예약관리 설날 테마
cp src/callin/callin.webmanifest src/callin/callin-sw.js src/callin/callin-192.png src/callin/callin-512.png dist/   # 전화 예약 앱 설치·공유받기용
cp src/deposit/deposit.webmanifest src/deposit/deposit-192.png src/deposit/deposit-512.png dist/
cp src/voice/voice.webmanifest src/voice/voice-192.png src/voice/voice-512.png dist/   # 가게 비서(말로 예약) 앱 설치용
cp src/noshow/noshow.webmanifest src/noshow/noshow-192.png src/noshow/noshow-512.png dist/   # 미도착 손님 앱 설치용
cp src/postest/ilpum-postest.exe dist/   # 포스 화면 읽기 시험(만들기: sh tools/build_postest_exe.sh)
cp src/poslink/ilpum-pos.exe dist/   # 포스 연결 프로그램(만들기: sh tools/build_poslink_exe.sh)
python3 - <<'P'
import json
k=json.load(open('keys.json')); s=open('src/poslink/pos-layout.json',encoding='utf-8').read().replace('/*NEWKEY*/',k['new']); json.loads(s); open('dist/pos-layout.json','w',encoding='utf-8').write(s)      # 포스 자리 좌표·서버 주소(프로그램이 받아 감)
P
cp src/waitbar/ilpum-waitbar.exe dist/   # 웨이팅 줄 윈도우 프로그램(만들기: sh tools/build_waitbar_exe.sh)
cp src/waitbar/waitbar.webmanifest src/waitbar/waitbar-192.png src/waitbar/waitbar-512.png dist/   # 웨이팅 줄 앱 설치용(제목 줄 숨기기)   # 예약금 앱 설치용(이 페이지만 담당 — 사이트 전체로 설치되면 전화예약이 따로 안 깔림)
python3 tools/gen_notify_parse.py
python3 - <<'PY'
import json
k=json.load(open('keys.json')); m=open('src/migrate/mig.js',encoding='utf-8').read().replace('if (typeof module','if (false && typeof module')
t=open('src/yucheon/import.html',encoding='utf-8').read()
open('dist-tools/yucheon-import.html','w',encoding='utf-8').write(t.replace('/*MIG*/',m).replace('/*NEWKEY*/',k['new']))
print('yucheon-import.html')
PY
mv dist/ilpum-migrate.html dist-tools/
# 상권분석은 따로 배포: 저장소에도 올려 두어 GitHub 에서 바로 받을 수 있게 (이름 index.html)
mkdir -p deploy/sangkwon out/sangkwon-upload && mkdir -p deploy/sangkwon/public && cp dist/sangkwon.html deploy/sangkwon/public/index.html && cp dist/sangkwon.html out/sangkwon-upload/index.html
# 통합관리 테스트·자동 배포용 완성본 (공개 anon 키가 들어감 — service_role 키는 절대 아님). 상권분석은 따로 배포하므로 뺌
rm -rf deploy/main/public && mkdir -p deploy/main/public && for f in dist/*.html dist/winter.css dist/winter.js dist/seol.css dist/seol.js dist/callin.webmanifest dist/callin-sw.js dist/callin-192.png dist/callin-512.png dist/deposit.webmanifest dist/deposit-192.png dist/deposit-512.png dist/noshow.webmanifest dist/noshow-192.png dist/noshow-512.png dist/voice.webmanifest dist/voice-192.png dist/voice-512.png dist/waitbar.webmanifest dist/waitbar-192.png dist/waitbar-512.png dist/ilpum-waitbar.exe dist/ilpum-postest.exe dist/ilpum-pos.exe dist/pos-layout.json; do [ "$(basename $f)" = "sangkwon.html" ] || cp "$f" deploy/main/public/; done
rm -f out/ilpum-deploy.zip
(cd deploy/main/public && zip -q ../../../out/ilpum-deploy.zip *.html winter.css winter.js seol.css seol.js callin.webmanifest callin-sw.js callin-*.png deposit.webmanifest deposit-*.png noshow.webmanifest noshow-*.png voice.webmanifest voice-*.png waitbar.webmanifest waitbar-*.png)   # 통합관리 화면들만 (상권분석 제외)
echo "완료: dist/ 의 파일(또는 out/ilpum-deploy.zip)을 배포하세요. dist-tools/ 는 올리지 마세요"
