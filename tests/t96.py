# 가게 비서(voice.html): 말로 예약 넣기·바꾸기·취소·도착·예약금·웨이팅, 남은 자리·예약 수·휴무·브리핑 (가짜 서버 + 가짜 음성 인식, 시계 2027-01-05 화 17:30)
import asyncio, json, time, re, os
from urllib.parse import unquote
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; T='2027-01-05'; M='2027-01-06'
SC='/tmp/claude-0/s/891019995268/scratchpad/'
def I(i,n,t,pp,tb=(),**k): return dict(id=i,name=n,time=t,pp=pp,tables=list(tb),tnote='',phone='',req='',done=False,u=1,**{})|k
DB={}; CFG={}; WR=[]; FAIL={'conflict':0}; SENT=[]
def reset():
  DB.clear(); WR.clear(); CFG.clear()
  DB[T]={'rev':3,'data':{'items':[I('a','김철수','18:00','4',['6']),I('b','이영희','17:00','2',['12'],phone='010-1111-2222'),I('c','박단체','18:30','10',['R1-1','R1-2'],req='예약금 5만 확인필'),I('d','룸손님','19:00','8',req='룸'),I('e','취소손님','18:00','6',['42'],tnote='네이버취소'),I('f','점심손님','12:00','3',['13'],done=True)]}}
  DB[M]={'rev':1,'data':{'items':[I('g','김철수','18:00','8',['R2-1']),I('h','최반환','19:00','6',['7'],req='예약금 5만원 (입완)')]}}
  DB['2027-01-08']={'rev':1,'data':{'items':[I('i','오영수','19:00','4')]}}
reset()
ITEMS=[dict(kind='staff',id='s1',data=dict(name='정다은',pos='홀',active=True,off=[0])),dict(kind='staff',id='s2',data=dict(name='한영우',pos='주방',active=True,off=[2])),dict(kind='staff',id='s3',data=dict(name='최가은',pos='홀',active=True,off=[2]))]
async def handler(r):
  u=unquote(r.request.url); m=r.request.method
  if 'localhost' in u: return await r.continue_()
  if 'macrodroid' in u: SENT.append(u); return await r.fulfill(status=200,body='ok')
  J=lambda o,s=200: r.fulfill(status=s,content_type='application/json',body=json.dumps(o))
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  if '/rpc/sch_my_stores' in u: return await J([{"id":"h","name":"일품집 본점","is_hq":True,"role":"hq"},{"id":"y","name":"일품집 유천점","is_hq":False,"role":"hq"}])
  if '/res_days' in u:
    if 'store_id=eq.y' in u: return await J([])
    if m=='PATCH':
      b=json.loads(r.request.post_data); d=re.search(r'&id=eq\.([\d-]+)',u)[1]; rv=int(re.search(r'rev=eq\.(\d+)',u)[1])
      if FAIL['conflict']: FAIL['conflict']-=1; DB[d]['rev']+=1; DB[d]['data']['items'].append(I('zz','끼어든손님','20:00','2')); return await J([])
      if DB[d]['rev']!=rv: return await J([])
      DB[d]={'rev':b['rev'],'data':b['data']}; WR.append(d); return await J([{'rev':b['rev']}])
    if m=='POST': b=json.loads(r.request.post_data); DB[b['id']]={'rev':1,'data':b['data']}; WR.append(b['id']); return await J([{'rev':1}],201)
    if 'id=gte' in u: a,z=re.search(r'gte\.([\d-]+)',u)[1],re.search(r'lte\.([\d-]+)',u)[1]; return await J([{'id':k,**v} for k,v in sorted(DB.items()) if a<=k<=z])
    d=re.search(r'&id=eq\.([\d-]+)',u)[1]; return await J([DB[d]] if d in DB else [])
  if '/sch_items' in u:
    if m=='POST': b=json.loads(r.request.post_data); CFG[b['id']]=b['data']; WR.append(b['id']); return await J({},201)
    if 'kind.in.' in u: return await J(ITEMS)
    if 'id=in.(calls' in u: return await J([{'id':k,'data':CFG[k]} for k in ('calls','callhook') if k in CFG])
    k=re.search(r'&id=eq\.(\w+)',u); return await J([{'data':CFG[k[1]]}] if k and k[1] in CFG else [])
  if '/rpc/call_in' in u: return await J('no',200 if CFG.get('_rpc') else 404)
  await J([])
SR="""window.SpeechRecognition=class{start(){ window.__rec=this; if(window.__err) setTimeout(()=>{this.onerror({error:window.__err});this.onend()},20); else setTimeout(()=>{ this.onresult({results:[[{transcript:window.__say}]]}); setTimeout(()=>this.onend(),700)},50); } stop(){ this.onend&&this.onend(); }};"""
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,'' if c else x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ses=json.dumps({"access_token":"t","refresh_token":"r","expires_at":int(time.time())+10**9})
    async def page(sr=SR,login=True):
      ctx=await b.new_context(service_workers='block',viewport={'width':390,'height':844},has_touch=True,is_mobile=True,timezone_id='Asia/Seoul',locale='ko-KR',device_scale_factor=2); pg=await ctx.new_page(); pg.errs=[]; pg.set_default_timeout(5000); pg.on('pageerror',lambda e:pg.errs.append(str(e)))
      await pg.clock.set_fixed_time('2027-01-05T17:30:00+09:00'); await ctx.route('**/*',handler)
      if sr is not None: await pg.add_init_script(sr)
      if login: await pg.add_init_script("localStorage.setItem('ilpum-fr-conf',JSON.stringify({ses:%s}))"%ses)
      await pg.goto('http://localhost:8765/voice.html'); await pg.wait_for_selector('.qk' if login else '#lgF',timeout=6000); return pg
    pg=await page(); TX=lambda: pg.inner_text('#main')
    async def tell(t,w=350): await pg.fill('#tx',t); await pg.press('#tx','Enter'); await pg.wait_for_timeout(w); x=await TX(); return re.sub(r'\s+',' ',x)
    async def shot(n):
      if os.path.isdir(SC): await pg.screenshot(path=SC+n+'.png')
    find=lambda d,i: next(x for x in DB[d]['data']['items'] if x['id']==i)
    live=lambda d,n: [x for x in DB[d]['data']['items'] if x['name']==n and not x.get('deleted')]
    await pg.wait_for_timeout(300); chk('첫 화면: 앞으로 올 손님','3팀' in await TX() and '22명' in await TX(),await TX()); await shot('v0')
    # 1) 말로 넣기 → 이어 말하기 → 저장 → 되돌리기
    await pg.evaluate("__say='내일 여섯 시 강호동 여덟 명 룸으로 예약해줘'"); await pg.click('#mic'); await pg.wait_for_timeout(100); chk('듣는 중 글자', '강호동' in await pg.inner_text("#hp")); await shot('v9'); await pg.wait_for_timeout(1000)
    x=await TX(); chk('음성→확인 화면', '강호동' in x and '오후 6시' in x and '1월 6일' in x and '8명' in x and not WR, x); chk('룸 부탁+8명 → 빈 룸 자동','룸1' in x and '자동' in x,x); await shot('v1')
    x=await tell('일곱 시로 바꿔줘 공일공 삼삼삼삼 사사사사'); chk('이어 말하면 그 칸만', '오후 7시' in x and '010-3333-4444' in x and '강호동' in x, x)
    x=await tell('룸 몇 개 남았어?'); chk('넣는 중에 질문해도', '남은 자리' in x and '하던 예약' in x, x); await pg.click('#bk'); chk('하던 예약 유지','강호동' in await TX())
    FAIL['conflict']=1; x=await tell('저장해줘',900); chk('말로 저장·겹치면 다시', '저장했어요' in x and len(live(M,'강호동'))==1 and live(M,'끼어든손님') and live(M,'강호동')[0]['time']=='19:00', x); await shot('v2')
    await pg.click('#un'); await pg.wait_for_timeout(400); chk('되돌리기', not live(M,'강호동')); await pg.click('#hm')
    x=await tell('토요일 저녁 일곱 시 반 신동엽'); chk('빠진 것 표시','아직 없어요' in x); n=len(WR); await pg.click('#sv'); await pg.wait_for_timeout(200); chk('빠지면 저장 안 됨', len(WR)==n and '인원' in await pg.inner_text('#toast')); await pg.click('#hm')
    x=await tell('내일 여섯 시 김철수 네 명'); chk('같은 손님 경고','이미 있어요' in x,x); await pg.click('#hm')
    # 2) 남은 자리·예약 수
    x=await tell('오늘저녁 6인석 or 8인석 or 룸 몇개남았어?'); chk('저녁 남은 자리 표', '6인석' in x and '8인석' in x and '룸' in x and '7시' in x and '룸 요청 1팀' in x, x); await shot('v3')
    x=await tell('오늘 여섯시 6인석 몇 개 남았어'); await shot('v10'); chk('6인석: 12개 중 6번만 참(취소는 뺌)','11개' in x and '전체 12개' in x and '42' in x,x)
    x=await tell('오늘 여섯시 룸 남았어?'); chk('룸: 룸1 찬 것 표시',await pg.locator('.sg .bz').all_inner_texts()==['룸1\n박단체'],x)
    x=await tell('저녁에 1층 6인석 몇개남았어'); g=await pg.locator('.gr>b').all_inner_texts(); chk('1층만','1층' in x and '6번' in g and '42번' not in g and len(g)==5,(g,x)); chk('자리별 시간표',await pg.locator('.gr i.b').all_inner_texts()==['김철수\n18:00'] and '계속' not in x,x); await shot('v16')
    x=await tell('저녁에 이층 6인석 몇 개 남았어'); g=await pg.locator('.gr>b').all_inner_texts(); chk('2층만','6번' not in g and '42번' in g and len(g)==7,(g,x)); await shot('v17')
    x=await tell('1층 룸 남았어?'); chk('1층엔 룸 없음','1층에는 없어요' in x,x); x=await tell('오늘 1층 예약 몇 개야?'); chk('1층 예약만','김철수' in x and '박단체' not in x and '1층' in x,x)
    x=await tell('룸 예약 몇 개야?'); chk('룸 예약 수','2팀 · 18명' in x and '박단체' in x and '룸손님' in x,x); await shot('v4')
    x=await tell('오늘 저녁 몇 명이야?'); chk('저녁 예약 수','4팀 · 24명' in x,x)
    x=await tell('이영희 예약 몇 시야?'); chk('이름으로 찾기','17:00' in x and '010-1111-2222' in x,x)
    # 3) 바꾸기
    x=await tell('내일 김철수 예약 일곱 시로 바꿔줘'); chk('시간 변경 확인', '18:00' in x and '19:00' in x and '바꿀까요' in x and find(M,'g')['time']=='18:00',x); await shot('v5')
    x=await tell('응 바꿔줘'); chk('말로 확인', find(M,'g')['time']=='19:00' and '바꿨어요' in x,x); n=len(WR); await tell('응'); chk('"응" 한 번 더 해도 또 저장 안 함',len(WR)==n)
    x=await tell('내일 김철수 예약 다섯 명으로 바꿔줘'); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('인원 변경',find(M,'g')['pp']=='5'); await pg.click('#un'); await pg.wait_for_timeout(300); chk('인원 되돌리기',find(M,'g')['pp']=='8')
    x=await tell('오영수 예약 내일로 옮겨줘'); await pg.click('#yes'); await pg.wait_for_timeout(500); chk('날짜 옮기기',len(live(M,'오영수'))==1 and find('2027-01-08','i').get('deleted')); await pg.click('#un'); await pg.wait_for_timeout(500); chk('날짜 되돌리기',not live(M,'오영수') and not find('2027-01-08','i').get('deleted'))
    x=await tell('오영수 예약 메모 아기 의자 적어줘'); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('메모','아기' in find('2027-01-08','i')['req'],find('2027-01-08','i'))
    x=await tell('김철수 예약 취소해줘'); chk('여러 개면 고르기','어느 예약' in x,x); await shot('v6'); await pg.click('[data-p="0"]'); await pg.wait_for_timeout(100); chk('취소 전 확인',not find(T,'a')['tnote']); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('취소','취소' in find(T,'a')['tnote']); await pg.click('#un'); await pg.wait_for_timeout(300); chk('취소 되돌리기',not find(T,'a')['tnote'])
    x=await tell('이영희 도착'); chk('도착',find(T,'b')['done'] and '도착으로' in x,x); await pg.click('#un'); await pg.wait_for_timeout(300); chk('도착 되돌리기',not find(T,'b')['done'])
    x=await tell('박단체 입금 확인했어'); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('입금확인',find(T,'c')['req']=='예약금 5만원 (입완)',find(T,'c'))
    x=await tell('최반환 예약금 반환했어'); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('반환완료','(입완)(반완)' in find(M,'h')['req'],find(M,'h'))
    x=await tell('내일 없는사람 예약 취소해줘'); chk('못 찾으면 안내','못 찾았' in x,x)
    # 4) 웨이팅·근무·브리핑·안 온 손님·예약금
    x=await tell('웨이팅 네 명 추가'); await tell('웨이팅 두 명 추가'); chk('웨이팅 추가',[r['p'] for r in CFG['waitlist']['rows']]==['4','2'] and CFG['waitlist']['date']==T,CFG)
    x=await tell('웨이팅 입장'); chk('웨이팅 입장 첫 팀',CFG['waitlist']['rows'][0]['done'] and CFG['waitlist']['rows'][0]['x'],x); await pg.click('#un'); await pg.wait_for_timeout(300); chk('웨이팅 되돌리기',not CFG['waitlist']['rows'][0]['done'])
    x=await tell('웨이팅 2번 입장'); chk('번호로 입장',CFG['waitlist']['rows'][1]['done']); x=await tell('웨이팅 몇 팀이야?'); chk('웨이팅 보기','1팀 · 4명' in x,x)
    x=await tell('오늘 누구 쉬어?'); chk('휴무','한영우' in x and '최가은' in x and '정다은' not in x,x); await shot('v7')
    x=await tell('한영우 언제 쉬어?'); chk('직원 휴무','1월 5일' in x and '1월 12일' in x,x)
    x=await tell('내일 누구 출근해?'); chk('출근','3명' in x,x)
    x=await tell('내일 정다은 쉬게 해줘'); chk('휴무 바꾸기는 안내만','근무 스케줄에서' in x,x)
    x=await tell('오늘 직원 몇 명이야?'); chk('직원 수(예약 수 아님)','1명' in x and '정다은' in x,x)
    x=await tell('오늘 몇 시가 제일 바빠?'); chk('바쁜 시간','6시대가 제일' in x,x)
    x=await tell('오늘 만석이야?'); chk('만석 질문','남은 자리' in x,x)
    x=await tell('안 온 손님 누구야?'); chk('안 온 손님','이영희' in x and '30분' in x and '김철수' not in x,x)
    x=await tell('예약금 입금 대기 알려줘'); chk('예약금','입금 기다리는 것 0팀' in x,x)
    x=await tell('오늘 브리핑'); chk('브리핑','5팀' in x and '휴무' in x and '이영희' in x and '웨이팅' in x,x); await shot('v8')
    x=await tell('이번 달 월급 얼마야'); chk('급여는 답 안 함','답하지 않아요' in x,x)
    x=await tell('안녕하세요'); chk('모르는 말','못 찾았어요' in x,x)
    chk('가로로 안 넘침', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth")); chk('오류 없음',not pg.errs,pg.errs)
    # 매장 바꾸면 그 매장
    await pg.select_option('#stSel','y'); x=await tell('룸 예약 몇 개야?'); chk('유천점은 따로','없어요' in x and '박단체' not in x,x)
    # 5) 마이크 거절 / 지원 안 함 / 로그인
    pg=await page(SR+"window.__err='not-allowed';"); await pg.click('#mic'); await pg.wait_for_timeout(200); chk('마이크 거절 안내','키보드' in await pg.inner_text('#toast') and await pg.evaluate("document.activeElement.id")=='tx')
    pg=await page("delete window.webkitSpeechRecognition; delete window.SpeechRecognition;"); await pg.click('#mic'); await pg.wait_for_timeout(100); chk('음성 없는 폰','키보드의 마이크' in await pg.inner_text('#toast'))
    pg=await page(login=False); chk('로그인 칸',await pg.locator('#lgF').count()==1 and not pg.errs)
    # 7) 테이블: 지정·자동
    reset(); pg=await page()
    TBV=lambda: pg.inner_text('#tbv')
    await tell('내일 여섯 시 박지민 네 명 창가 말고'); 
    await tell('처음부터'); await tell('모레 여섯 시 박지민 네 명'); chk('안 말하면 자동(본점 순서 12번)','12번' in await TBV() and '자동' in await TBV(),await TBV())
    await tell('테이블은 23번이랑 28번'); chk('두 개 다 지정','23, 28번'.replace(', ','번, ') in await TBV() and '직접' in await TBV(),await TBV()); await shot('v12')
    await tell('저장해줘',600); chk('두 테이블 저장',live('2027-01-07','박지민')[0]['tables']==['23','28'],DB.get('2027-01-07'))
    await tell('모레 여섯 시 최민수 네 명 23번'); x=await TX(); chk('겹치면 알려줌','박지민' in x and '예약이 있어요' in x,x); await tell('테이블은 자동으로'); chk('다시 자동','12번' in await TBV(),await TBV())
    DB['2027-01-07']['data']['items'].append(I('q1','먼저온','18:00','2',['12'])); DB['2027-01-07']['rev']+=1; await tell('저장해줘',600); chk('저장 순간 12번이 찼으면 다음 자리',live('2027-01-07','최민수')[0]['tables']==['13'],live('2027-01-07','최민수'))
    await tell('모레 여섯 시 나단체 열두 명'); chk('9명부터 비움','직접 정해요' in await TBV(),await TBV()); await tell('저장',500); chk('비운 채 저장',live('2027-01-07','나단체')[0]['tables']==[])
    await tell('모레 여섯 시 이수근 여섯 명 6인석으로'); chk('6인석 자동','6번' in await TBV(),await TBV())
    await tell('룸 2번으로 바꿔줘'); chk('룸 번호로 지정','룸2' in await TBV(),await TBV()); await tell('저장',500); chk('룸 전체 저장',live('2027-01-07','이수근')[0]['tables']==['R2-1','R2-2'],live('2027-01-07','이수근'))
    await tell('모레 여섯 시 홍길동 네 명'); await pg.click('#tb'); await pg.wait_for_selector('#tbD[open]'); chk('찬 자리 못 누름',await pg.locator('#tbD button.bz:has-text("박지민")').first.is_disabled()); await pg.wait_for_timeout(200); await shot('v13')
    await pg.click('#tbD button[aria-pressed=true]'); await pg.locator('#tbD .tg button').filter(has_text='17').first.click(); await pg.click('#tbO'); await pg.wait_for_timeout(200); chk('눌러서 지정','17번' in await TBV() and '직접' in await TBV(),await TBV())
    await pg.click('#tb'); await pg.click('#tbA'); await pg.wait_for_timeout(200); chk('자동으로 버튼','자동' in await TBV()); await tell('테이블은 나중에'); chk('나중에','나중에' in await TBV()); await pg.click('#hm')
    x=await tell('내일 김철수 예약 23번이랑 28번으로 옮겨줘'); chk('있는 예약 테이블 변경','23번, 28번' in x,x); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('변경 저장',find(M,'g')['tables']==['23','28'])
    DB[M]['data']['items'].append(I('q2','딴손님','20:00','4',['23'])); DB[M]['rev']+=1; await pg.reload(); await pg.wait_for_selector('.qk')
    x=await tell('내일 김철수 예약 여덟 시로 바꿔줘'); chk('옮긴 시간에 차 있으면 다시 고름','테이블' in x and '23번, 28번' in x.split('바꿀까요')[1] and '→' in x,x); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('겹치지 않게 저장','23' not in find(M,'g')['tables'] and find(M,'g')['tables'],find(M,'g'))
    # 8) 전화번호 8자리·최근 통화
    await pg.reload(); await pg.wait_for_selector('.qk'); await tell('모레 일곱 시 한가인 두 명 12345678'); chk('8자리 → 010','010-1234-5678' in await TX()); await tell('구구구구 일이삼사야'); chk('한글 숫자 8자리','010-9999-1234' in await TX(),await TX())
    await pg.click('#ph'); await pg.wait_for_selector('#clS'); chk('연결 전 안내','연결하기' in await pg.inner_text('#clD')); await pg.click('#clS'); await pg.wait_for_timeout(300); chk('서버 준비 전','SQL' in await pg.inner_text('#clD') and 'callhook' not in CFG)
    await pg.click('#clX'); CFG['_rpc']={}; CFG['_rpc']['x']=1; await pg.click('#ph'); await pg.click('#clS'); await pg.wait_for_timeout(400); x=await pg.inner_text('#clD'); chk('연결 주소·비밀 값',len(CFG['callhook']['k'])==36 and CFG['callhook']['k'] in x and '{call_number}' in x and '/rpc/call_in' in x,x); await shot('v14'); await pg.click('#clX')
    now=int(__import__('datetime').datetime.fromisoformat('2027-01-05T17:30:00+09:00').timestamp()*1000); CFG['calls']={'rows':[{'n':'01077778888','t':now-120000},{'n':'01011112222','t':now-3600000},{'n':'0531234567','t':now-90000000}]}
    await pg.click('#ph'); await pg.wait_for_selector('.cr'); x=await pg.inner_text('#clD'); chk('통화 목록','010-7777-8888' in x and '2분 전' in x and '이영희' in x and '어제' in x,x); await pg.wait_for_timeout(200); await shot('v15'); await pg.click('[data-c="1"]'); await pg.wait_for_timeout(200); chk('고르면 번호 들어감, 예약 내용 그대로','010-1111-2222' in await TX() and '한가인' in await TX())
    await tell('처음부터'); await tell('내일 여섯 시 김철수 네 명 방금 온 번호로 해줘'); x=await TX(); chk('한 문장으로 방금 온 번호','010-7777-8888' in x and '김철수' in x and '4명' in x and '오후 6시' in x,x)
    await tell('방금 온 번호로 해줘'); chk('말로 방금 온 번호','010-7777-8888' in await TX(),await TX()); await pg.click('#hm'); await pg.click('#cl'); await pg.click('[data-c="0"]'); await pg.wait_for_timeout(200); chk('첫 화면에서 통화로 시작','010-7777-8888' in await TX() and '날짜가 빠졌어요' in await TX()); chk('오류 없음 2',not pg.errs,pg.errs)
    # 9) 메모 말로
    await pg.reload(); await pg.wait_for_selector('.qk'); mv=lambda: pg.inner_text('#mm b')
    await tell('모레 여섯 시 유재석 네 명 메모 아기의자 두 개 준비해 달라고 적어줘'); x=await TX(); chk('한 번에 메모','유재석' in x and '4명' in x and await mv()=='아기의자2 준비해 달라고',(await mv(),x))
    await tell('메모는 8시까지 나가셔야 함'); x=await TX(); chk('메모 속 시간은 예약 시간을 안 바꿈','8시까지 나가셔야 함' in await mv() and '아기의자' in await mv() and '오후 6시' in x,x); await shot('v18')
    await tell('메모 지워줘'); chk('메모 지우기','없음'==await mv(),await mv())
    await pg.evaluate("__say='생일 케이크 12345678 취소하면 연락'"); await pg.click('#mm'); await pg.wait_for_timeout(1100); x=await TX(); chk('말로 넣기 버튼: 말 그대로','생일 케이크 12345678 취소하면 연락'==await mv() and '010-1234' not in x and '유재석' in x,x)
    await pg.evaluate("__say='일곱 시로 바꿔줘'"); await pg.click('#mic'); await pg.wait_for_timeout(1100); chk('그다음 말은 다시 예약','오후 7시' in await TX())
    await tell('저장해줘',600); chk('메모 저장',[z for z in DB['2027-01-07']['data']['items'] if z['name']=='유재석'][0]['req']=='생일 케이크 12345678 취소하면 연락'); chk('오류 없음 3',not pg.errs,pg.errs)
    R=await pg.evaluate('''()=>['예약금 오만 원','예약금 5만원 입금했어','예약금은 십만원 받아야 돼','예약금 없음','십 프로 의자 하나','아기의자 두 개랑 미취학 두 명','초등학생 한 명','4 6인석 안내 완료','예약금 5만원 (입완)(반완)','의자 이천 개'].map(houseMemo)''')
    chk('가게 말로 바꾸기',R==['예약금 5만 확인필','예약금 5만원 (입완)','예약금 10만 확인필','예약금X','10% 의자1','아기의자2랑 미취2','초1','4 6인석 안내완','예약금 5만원 (입완)(반완)','의자 이천 개'],R)
    await tell('모레 여섯 시 조세호 네 명 예약금 오만 원 십 프로 아기의자 한 개'); x=await TX(); chk('메모라고 안 해도 자주 쓰는 말은 메모로',await mv()=='아기의자1 / 예약금 5만 확인필 / 10%' and '4명' in x and '조세호' in x,(await mv(),x))
    await tell('예약금 5만원 입금했어'); chk('예약금은 바꿔 씀',(await mv()).count('예약금')==1 and '(입완)' in await mv(),await mv())
    await pg.click('.mc [data-m="0"]'); chk('눌러서 빼기','10%' not in await mv(),await mv()); await pg.click('.mc [data-m="4"]'); chk('눌러서 넣기','조용한자리' in await mv(),await mv()); await pg.wait_for_timeout(200); await shot('v19'); await pg.click('#hm')
    x=await tell('오영수 예약에 예약금 오만 원 적어줘'); await pg.click('#yes'); await pg.wait_for_timeout(300); chk('있는 예약에 예약금 메모','예약금 5만 확인필' in find('2027-01-08','i')['req'],(x,find('2027-01-08','i')))
    R=await pg.evaluate('''()=>[reqAdd('10% 예약금 5만 확인필 의자1','예약금X'),reqAdd('예약금 5만원 (입완)','10%'),reqAdd('예약금 5만원 (입완)','예약금 5만 확인필'),reqAdd('아기의자1','의자1')]'''); chk('메모 합치기: 다른 메모·입완 기록 유지',R==['10% 의자1 / 예약금X','예약금 5만원 (입완) / 10%','예약금 5만원 (입완) / 예약금 5만 확인필','아기의자1 / 의자1'],R)
    # 10) 손님에게 문자
    CFG['sms']={'hook':'https://trigger.macrodroid.com/x/ilpum','tpl':'예약금 {예약금} {이름}','acct':'은행 1'}; await pg.reload(); await pg.wait_for_selector('.qk'); mt=lambda: pg.input_value('#msgT')
    R=await pg.evaluate("['창가 자리로 준비했다고','주차 된다고','늦지 않게 오시라고','언제 오시냐고','자리가 없다고','오늘 문 닫는다고','룸이라고','계좌 알려 달라고','조금 늦어도 괜찮다고'].map(polite)"); chk('말투 바꾸기',R==['창가 자리로 준비했습니다.','주차 됩니다.','늦지 않게 와 주세요.','언제 오시나요?','자리가 없습니다.','오늘 문 닫습니다.','룸입니다.','계좌 알려 주세요.','조금 늦어도 괜찮습니다.'],R)
    await tell('이영희한테 창가 자리로 준비했다고 문자 보내줘',500); chk('말한 내용으로 문자',await mt()=='안녕하세요 일품집입니다\n\n이영희님, 창가 자리로 준비했습니다.' and not SENT,await mt()); await shot('v20')
    await pg.evaluate("document.querySelector('#msgA').addEventListener('click',e=>{window.__h=e.currentTarget.href;e.preventDefault()})"); await pg.click('#msgA'); h=unquote(await pg.evaluate('__h')); chk('문자 창 링크',h=='sms:01011112222?body=안녕하세요 일품집입니다\n\n이영희님, 창가 자리로 준비했습니다.' and not SENT,h)
    await tell('보내줘'); chk('말로는 안 나감',not SENT and await pg.locator('#msgT').count()==1); await tell('주차는 건물 뒤에 된다고'); chk('다시 말하면 내용 바뀜',await mt()=='안녕하세요 일품집입니다\n\n이영희님, 주차는 건물 뒤에 됩니다.',await mt())
    await pg.click('#msgGo'); await pg.wait_for_timeout(500); x=await TX(); chk('눌러야 보냄',len(SENT)==1 and 'phone=01011112222' in SENT[0] and '주차는 건물 뒤에 됩니다' in SENT[0] and '가게 폰으로 보냈어요' in x and find(T,'b').get('sms4'),(SENT,x)); await shot('v21')
    await tell('이영희에게 확인 문자 보내줘',500); x=await TX(); chk('확인 문구·이미 보낸 안내','예약 안내드립니다' in await mt() and '1월 5일 (화) 17:00 / 2명' in await mt() and '문자를 보냈어요' in x,(await mt(),x)); await pg.click('#no')
    x=await tell('박단체한테 예약금 문자 보내줘',500); chk('번호 없으면 안내','전화번호가 없는' in x and len(SENT)==1,x)
    find(T,'c')['phone']='010-3333-4444'; await pg.reload(); await pg.wait_for_selector('.qk'); await tell('박단체한테 예약금 문자 보내줘',500); chk('예약금 문구',await mt()=='예약금 50,000원 박단체',await mt()); await pg.click('#msgGo'); await pg.wait_for_timeout(500); chk('예약금 문자 기록(예약관리 배지)',find(T,'c').get('sms') and len(SENT)==2)
    x=await tell('이영희한테 문자로 메뉴 보여줘'); chk('보내라는 말이 아니면 안 씀',len(SENT)==2 and not await pg.locator('#msgT').count(),x); CFG['sms']={}; await pg.click('#bk') if await pg.locator('#bk').count() else None; x=await tell('이영희한테 문자 보내줘',500); chk('가게 폰 없어도 문자 창은 됨',await pg.locator('#msgA').count()==1 and not await pg.locator('#msgGo').count(),x); await pg.click('#no')
    await tell('다섯 시 이영희 손님한테 문자 보낼게 여섯 시까지 오시라고',500); chk('시간+이름+뒤에 내용',await mt()=='안녕하세요 일품집입니다\n\n이영희님, 여섯 시까지 와 주세요.',await mt()); await pg.click('#no')
    await tell('오늘 다섯 시 예약 손님한테 문자 보낼게',500); x=await TX(); chk('시간만 말해도 찾음','이영희' in x and '예약 안내드립니다' in await mt(),x); chk('오류 없음 4',not pg.errs,pg.errs)
    # 11) 전화
    tl=lambda: pg.get_attribute('#telA','href')
    await pg.click('#no'); await tell('다섯 시 이영희 손님한테 전화할게',500); x=await TX(); chk('전화 창','이영희' in x and await tl()=='tel:01011112222',x); await shot('v22'); await pg.click('#toM'); await pg.wait_for_timeout(400); chk('전화에서 문자로',await pg.locator('#msgT').count()==1); await pg.click('#no')
    await tell('이영희 전화 걸어줘',500); chk('이름만',await tl()=='tel:01011112222')
    CFG['calls']={'rows':[{'n':'01077778888','t':int(__import__('datetime').datetime.fromisoformat('2027-01-05T17:28:00+09:00').timestamp()*1000)}]}; await tell('방금 온 번호로 전화할게',500); chk('방금 온 번호로 전화',await tl()=='tel:01077778888',await TX())
    x=await tell('모레 일곱 시 정형돈 세 명 방금 온 번호로 해줘',500); chk('예약 말은 예약으로','정형돈' in x and '010-7777-8888' in x,x); await pg.click('#hm'); chk('오류 없음 5',not pg.errs,pg.errs)
    # 12) 비슷한 이름
    DB[M]['data']['items']+=[I('n1','표혜령','18:30','4',['14'],phone='010-5555-1111'),I('n2','곽휘웅','12:00','3',['15'],phone='010-5555-2222'),I('n3','박지민','18:00','2',['16']),I('n4','박재민','18:30','2',['17'])]; DB[M]['rev']+=1; await pg.reload(); await pg.wait_for_selector('.qk')
    R=await pg.evaluate("[['김철수','김절수'],['표혜령','표혜영'],['곽휘웅','곽희웅'],['김철수','박민호'],['이영희','이용희']].map(([a,b])=>nameD(a,b))"); chk('발음 거리',R[0]<=1 and R[1]<=1 and R[2]<=1 and R[3]>4 and R[4]<=1,R)
    x=await tell('내일 여섯 시 반 표해영 손님한테 전화할게',500); chk('비슷한 이름은 먼저 물어봄','이 손님인가요' in x and '표혜령' in x and '표해영' in x and not await pg.locator('#telA').count(),x); await shot('v23'); await tell('응',500); chk('응 하면 그 손님',await pg.get_attribute('#telA','href')=='tel:01055551111',await TX())
    x=await tell('내일 곽희웅 예약 한 시로 바꿔줘',500); chk('바꾸기도 비슷한 이름','곽휘웅' in x and '이 손님인가요' in x,x); await pg.click('[data-p="0"]'); await pg.wait_for_timeout(400); x=await TX(); chk('새 시간은 그대로 이해','12:00' in x and '13:00' in x and '바꿀까요' in x and '인원' not in x,x); await pg.click('#no')
    x=await tell('내일 박제민 예약 취소해줘',500); chk('비슷한 이름 둘이면 고르기','이 중에 있나요' in x and '박재민' in x and '박지민' in x and x.index('박재민')<x.index('박지민'),x)
    x=await tell('내일 최불암 예약 취소해줘',500); chk('안 비슷하면 못 찾음','못 찾았어요' in x,x); x=await tell('내일 열두 시 최불암 손님한테 문자 보낼게',500); chk('이름을 못 알아들어도 시간으로 물어봄','곽휘웅' in x and '말한 시간에' in x,x)
    x=await tell('내일 박지민 예약 취소해줘',500); chk('똑같은 이름이 있으면 바로','취소할까요' in x and '박재민' not in x,x); chk('바뀐 예약 없음',all(not z['tnote'] for z in DB[M]['data']['items'] if z['id'][0]=='n')); chk('오류 없음 6',not pg.errs,pg.errs)
    # 6) 앱 설치 버튼
    async def ins(ua,ini=''):
      ctx=await b.new_context(service_workers='block',viewport={'width':390,'height':844},is_mobile=True,has_touch=True,user_agent=ua,device_scale_factor=2); q=await ctx.new_page(); await ctx.route('**/*',handler); await q.add_init_script(ini) if ini else None; await q.goto('http://localhost:8765/voice.html'); await q.wait_for_selector('#lgF'); return q
    IP='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'; AN='Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36'
    q=await ins(IP); await q.click('#ins'); chk('아이폰: 순서 안내','홈 화면에 추가' in await q.inner_text('#insD'))
    if os.path.isdir(SC): await q.wait_for_timeout(200); await q.screenshot(path=SC+'v11.png')
    await q.click('#insD button'); chk('닫기',not await q.evaluate("insD.open"))
    q=await ins(AN); await q.evaluate("(()=>{const e=new Event('beforeinstallprompt'); e.prompt=()=>{window.__p=1}; e.userChoice=Promise.resolve({}); dispatchEvent(e)})()"); await q.click('#ins'); chk('안드로이드: 한 번에 설치 창',await q.evaluate("__p")==1)
    await q.evaluate("dispatchEvent(new Event('appinstalled'))"); chk('설치 뒤 버튼 숨김',not await q.is_visible('#ins'))
    q=await ins(AN+' KAKAOTALK 10.0'); await q.click('#ins'); chk('카톡 안: 크롬으로 열기','openExternal' in await q.get_attribute('#insD a','href') and '크롬' in await q.inner_text('#insD'))
    q=await ins(IP,"Object.defineProperty(navigator,'standalone',{get:()=>true})"); chk('앱으로 열면 버튼 없음',not await q.is_visible('#ins'))
    mf=json.load(open('dist/voice.webmanifest')); chk('설치 정보',mf['display']=='standalone' and mf['start_url']=='voice' and {i['purpose'] for i in mf['icons']}=={'any','maskable'})
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
