# 가게 비서 3부: 예약 조회(남은 예약·시간대·인원·메모·이번 주…)와 손님 화면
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
HQ=[]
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
    if 'data=cs.' in u: q=json.loads(re.search(r'data=cs\.(.*?)&select',u)[1])['items'][0]; HQ.append(q); return await J([{'id':k,**v} for k,v in sorted(DB.items(),reverse=True) if any(all(x.get(a)==b for a,b in q.items()) for x in v['data']['items'])])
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
    async def rl(): await pg.wait_for_timeout(200); await pg.reload(); await pg.wait_for_selector('.qk')   # 뒤로가기 정리(history.go)와 안 겹치게
    async def shot(n):
      if os.path.isdir(SC): await pg.screenshot(path=SC+n+'.png')
    find=lambda d,i: next(x for x in DB[d]['data']['items'] if x['id']==i)
    live=lambda d,n: [x for x in DB[d]['data']['items'] if x['name']==n and not x.get('deleted')]
    await pg.wait_for_timeout(300); chk('첫 화면: 앞으로 올 손님','3팀' in await TX() and '22명' in await TX(),await TX()); await shot('v0')
    # 15) 예약 조회
    W='2027-01-09'; DB[T]['data']['items']+=[I('r1','정우성','20:00','6',['42'],req='아기의자1'),I('r2','고소영','18:00','12',['R2-1','R2-2']),I('r3','장동건','17:00','3',['13'],done=True),I('r4','오래전','11:30','2',['14'])]; DB[W]={'rev':1,'data':{'items':[I('w1','주말단체','18:00','15',['R1-1']),I('w2','주말둘','12:00','2',['12'])]}}; DB['2027-01-12']={'rev':1,'data':{'items':[I('w3','다음주','18:00','9',['R1-1'])]}}; await rl()
    names=lambda: pg.locator('[data-r] .rs>span').all_inner_texts()
    async def nm(q,w=350): await tell(q,w); return [z.split(' ')[0] for z in await names()]
    n=await nm('남은예약 알려줘'); x=re.sub(r'\s+',' ',await TX()); chk('남은 예약은 예약 목록','인석' not in x and n==['이영희','김철수','고소영','박단체','룸손님','정우성'] and '5팀 · 40명' in x,(n,x)); chk('지난 손님 따로·다음 손님','도착 표시가 없어요' in x and '30분 지남' in x and '다음은 30분 뒤 김철수' in x and '6시대' in x,x); await shot('v30')
    for q in ('남은 예약','오늘 남은 손님 몇 팀이야','앞으로 몇 팀 더 와?','오늘 몇 명 남았어'): n=await nm(q); chk(q,len(n)==6 and '남은 예약' in await TX(),n)
    for q in ('오늘 저녁 남은 자리 몇 개야?','남은 6인석 알려줘','룸 몇 개 남았어?','토요일 여섯 시 여덟 명 예약 가능해?','내일 예약할 수 있어?'): x=await tell(q); chk('자리 질문은 자리: '+q,'남은 자리' in x and '예약 목록 보기' in x,x)
    await pg.click('#toRes'); await pg.wait_for_timeout(300); chk('자리 → 예약 목록','1월 6일' in await TX() and '최반환' in await TX()); await pg.click('#toSeat'); await pg.wait_for_timeout(300); chk('예약 → 자리','남은 자리' in await TX() and '1월 6일' in await TX(),await TX())
    for q,e in (('남은 룸 예약 알려줘',['고소영','박단체','룸손님']),('일곱 시 이후 예약 알려줘',['룸손님','정우성']),('여섯 시부터 일곱 시까지 예약 알려줘',['김철수','고소영','박단체','룸손님']),('한 시간 안에 오는 손님 누구야',['김철수','고소영','박단체']),('열 명 이상 예약 알려줘',['고소영','박단체']),('아기 의자 필요한 예약 알려줘',['정우성']),('12번 테이블 예약 누구야',['이영희']),('오늘 도착한 손님 몇 팀이야',['점심손님','장동건']),('1층 예약 알려줘',['점심손님','이영희','장동건','김철수']),('테이블 안 정한 예약 알려줘',['룸손님']),('이번 주 단체 예약 알려줘',['고소영','박단체','룸손님','김철수','주말단체']),('다음 주 예약 보여줘',['다음주']),('이번 주말 예약',['주말둘','주말단체']),('토요일 예약',['주말둘','주말단체']),('네 명 예약 알려줘',['김철수'])):
      n=await nm(q); chk(q,[z for z in n if z!='오래전']==e,(n,re.sub(r'\s+',' ',await TX())[:160]))
    x=await tell('이번 주 예약 알려줘'); await shot('v32'); x=await tell('다음 손님 누구야?'); n=[z.split(' ')[0] for z in await names()]; chk('다음 손님','30분 뒤에 와요' in x and n==['김철수','고소영','박단체','룸손님','정우성'][:5],(n,x)); x=await tell('마지막 예약 몇 시야?'); chk('마지막','정우성 6명' in x and '20:00' in x,x)
    # 버튼으로 거르기
    await tell('남은 예약 알려줘'); await pg.click('[data-f="room:1"]'); await pg.wait_for_timeout(300); chk('룸만',len(await names())==3,await names()); await pg.click('[data-f="room:1"]'); await pg.wait_for_timeout(300); chk('다시 누르면 풀림',len(await names())==6); await pg.click('[data-st="done"]'); await pg.wait_for_timeout(300); chk('도착 보기',len(await names())==2,await names()); await pg.click('[data-st="left"]'); await pg.wait_for_timeout(300)
    # 손님 화면: 버튼, 이름 없이 말하기, 뒤로
    await pg.locator('[data-r]').filter(has_text='정우성').click(); await pg.wait_for_timeout(250); chk('손님 화면','42번' in await TX() and '아기의자1' in await TX() and await pg.locator('#aIn').count()==1 and await pg.locator('#aTel').count()==0,await TX()); await shot('v31')
    await pg.evaluate('history.back()'); await pg.wait_for_timeout(400); chk('뒤로 → 목록',len(await names())==6)
    await pg.locator('[data-r]').filter(has_text='정우성').click(); await pg.wait_for_timeout(250); x=await tell('일곱 시로 바꿔줘',500); chk('이름 없이 바꾸기','정우성' in x and '19:00' in x and '바꿀까요' in x,x); await pg.click('#yes'); await pg.wait_for_timeout(400); chk('바뀜',find(T,'r1')['time']=='19:00' and find(T,'d')['time']=='19:00' and find(T,'a')['time']=='18:00')
    await tell('남은 예약 알려줘'); await pg.locator('[data-r]').filter(has_text='정우성').click(); await pg.wait_for_timeout(250); x=await tell('메모 창가 적어줘',500); chk('이름 없이 메모','창가' in x and '정우성' in x,x); await pg.click('#no'); x=await tell('일곱 시로 바꿔줘',500); chk('첫 화면에서는 그 손님이 아님','정우성' not in x,x)
    await tell('남은 예약 알려줘'); await pg.locator('[data-r]').filter(has_text='정우성').click(); await pg.wait_for_timeout(250); x=await tell('김철수 예약 취소해줘',500); chk('다른 이름을 말하면 그 손님','김철수' in x and '정우성' not in x,x); chk('아직 취소 안 됨',not find(T,'a')['tnote'])
    await tell('남은 예약 알려줘'); await pg.locator('[data-r]').filter(has_text='김철수').click(); await pg.wait_for_timeout(250); await pg.click('#aCx'); await pg.wait_for_timeout(300); chk('취소는 물어봄','취소할까요' in await TX() and '오늘' in await TX() and not find(T,'a')['tnote']); await pg.click('#no')
    await tell('남은 예약 알려줘'); await pg.locator('[data-r]').filter(has_text='이영희').click(); await pg.wait_for_timeout(250); await pg.click('#aMsg'); await pg.wait_for_timeout(300); chk('문자',await pg.locator('#msgT').count()==1); await pg.click('#no'); await tell('남은 예약 알려줘'); await pg.locator('[data-r]').filter(has_text='이영희').click(); await pg.wait_for_timeout(250); await pg.click('#aIn'); await pg.wait_for_timeout(400); chk('도착',find(T,'b')['done']); n=await nm('남은 예약'); chk('도착하면 빠짐','이영희' not in n,n)
    # 첫 화면 버튼 → 목록 → 손으로 바꾸기
    if await pg.locator('#bk').count(): await pg.click('#bk')
    if not await pg.locator('#rsB').count(): await pg.click('#bkT')
    await pg.wait_for_timeout(300); chk('첫 화면 버튼','다음은 18:00' in await pg.inner_text('#rsB'),await TX()); await shot('v34'); await pg.click('#rsB'); await pg.wait_for_timeout(350); chk('버튼 → 목록','고소영' in await TX())
    async def op(n): await pg.locator('[data-r]').filter(has_text=n).click(); await pg.wait_for_timeout(200); await pg.click('#aEd'); await pg.wait_for_timeout(200)
    await op('정우성'); await shot('v35'); await pg.click('[data-s="time:1"]'); await pg.click('[data-s="pp:1"]'); await pg.click('[data-s="pp:1"]'); await pg.click('#edS'); await pg.wait_for_timeout(450); z=find(T,'r1'); chk('버튼으로 시간·인원',z['time']=='19:30' and z['pp']=='8' and z['tables']==['42'] and '바꿨어요' in await TX(),(z,await TX())); await pg.click('#bk'); await pg.wait_for_timeout(350); chk('마치면 목록으로',len(await names())>=5 and '19:30' in await TX(),await TX())
    await op('정우성'); await pg.click('#edT'); await pg.wait_for_selector('#tbD[open]'); await pg.locator('#tbD [aria-pressed=true]').first.click(); await pg.locator('#tbD button[data-u]').filter(has_text=re.compile('^43')).first.click(); await pg.click('#tbO'); await pg.wait_for_timeout(250); chk('테이블 고름','43번' in await pg.inner_text('#edT'),await pg.inner_text('#edT')); await pg.fill('[data-e="req"]','창가'); await pg.click('#edS'); await pg.wait_for_timeout(450); z=find(T,'r1'); chk('테이블·메모 저장',z['tables']==['43'] and z['req']=='창가',z); await pg.click('#un'); await pg.wait_for_timeout(400); chk('되돌리기',find(T,'r1')['tables']==['42'] and find(T,'r1')['req']=='아기의자1')
    await tell('남은 예약'); await op('정우성'); await pg.click('#edS'); await pg.wait_for_timeout(100); chk('안 바꾸면 저장 안 함','바뀐 내용이 없어요' in await pg.inner_text('#toast') and await pg.locator('#lv3').count()==1); await pg.evaluate('history.back()'); await pg.wait_for_timeout(300); chk('뒤로 → 손님',await pg.locator('#lv2').count()==1); await pg.evaluate('history.back()'); await pg.wait_for_timeout(400); chk('뒤로 → 목록 2',len(await names())>=5); await pg.evaluate('history.back()'); await pg.wait_for_timeout(300); chk('뒤로 → 첫 화면',await pg.locator('#rsB').count()==1 and await pg.evaluate('CUR')==0)
    DB[T]['data']['items'].append(I('r9','겹침이','21:30','4',['42'])); await rl(); await pg.click('#rsB'); await pg.wait_for_timeout(350); await op('정우성'); await pg.click('#edT'); await pg.wait_for_selector('#tbD[open]'); await pg.locator('#tbD [aria-pressed=true]').first.click(); await pg.locator('#tbD button[data-u]').filter(has_text=re.compile('^43')).first.click(); await pg.click('#tbO'); await pg.wait_for_timeout(200); DB[T]['data']['items'].append(I('r10','또겹침','20:00','4',['43'])); await pg.evaluate('DAY={}'); await pg.click('#edS'); await pg.wait_for_timeout(400); chk('찬 자리면 물어봄','이렇게 바꿀까요' in await TX() and '또겹침' in await TX() and find(T,'r1')['tables']==['42'],await TX()); await pg.click('#no')
    await pg.click('#rsB'); await pg.wait_for_timeout(350); await op('정우성'); await pg.fill('[data-e="date"]',W); await pg.click('#edS'); await pg.wait_for_timeout(600); chk('날짜 옮기기',find(T,'r1').get('deleted') and len(live(W,'정우성'))==1,await TX()); await pg.click('#un'); await pg.wait_for_timeout(500); chk('날짜 되돌리기',not find(T,'r1').get('deleted') and not live(W,'정우성'))
    await rl(); DB[T]['data']['items'].append(I('r11','먼저온','22:00','4',['42'])); await pg.click('#rsB'); await pg.wait_for_timeout(350); await op('정우성'); await pg.fill('[data-e="time"]','21:00'); await pg.click('#edS'); await pg.wait_for_timeout(400); x=await TX(); chk('테이블이 저절로 바뀌면 먼저 보여줌','이렇게 바꿀까요' in x and '42번' in x and '21:00' in x and find(T,'r1')['time']=='19:30',x); await pg.click('#no')
    # 찾아줘
    F='2027-01-20'; DB[F]={'rev':1,'data':{'items':[I('f1','도상찬','18:00','4',['12'],phone='010-4321-8765'),I('f2','한지민','19:00','2',['13']),I('f3','오취소','18:00','2',['14'],tnote='전화 취소')]}}; await rl()
    for q in ('1월 20일 도병찬 예약찾아줘','1월 20일 도병찬 찾아줘','1월 20일 도병찬 예약 확인해줘'): x=await tell(q,500); chk(q,'이 예약인가요' in x and '도상찬' in x and '한지민' not in x and await pg.locator('#sv').count()==0,x)
    await shot('v36'); await pg.click('[data-f2="0"]'); await pg.wait_for_timeout(300); chk('누르면 손님 화면',await pg.locator('#aEd').count()==1 and '010-4321-8765' in await TX())
    x=await tell('이름 도병창로 바꿔줘',500); chk('말로 이름 바꾸기','도상찬' in x and '→ 도병창' in x,x); await pg.click('#yes'); await pg.wait_for_timeout(450); chk('이름 바뀜',find(F,'f1')['name']=='도병창' and find(F,'f1')['time']=='18:00'); await pg.click('#un'); await pg.wait_for_timeout(450)
    x=await tell('도상찬 예약 이름을 한지우로 바꿔줘',500); chk('이름 바꾸기 2','→ 한지우' in x and '도상찬' in x,x); await pg.click('#no')
    x=await tell('도상찬 예약 찾아줘',500); chk('같은 이름은 바로','도상찬 4명' in x and await pg.locator('#aEd').count()==1,x); x=await tell('1월 12일 도상찬 예약 찾아줘',500); chk('다른 날짜에 있으면 알려줌','다른 날짜에' in x and '1월 20일' in x,x)
    x=await tell('1월 20일 강호동 예약 찾아줘',500); chk('전혀 다르면 그날 목록','이름이 바뀌었을 수' in x and '도상찬' in x and '한지민' in x and '오취소' not in x,x); x=await tell('1월 20일 오취소 예약 찾아줘',500); chk('취소된 예약','취소된 예약이 있어요' in x and '오취소' in x,x)
    x=await tell('강호동 예약 찾아줘',500); chk('날짜 없이 못 찾음','못 찾았어요' in x and await pg.locator('#sv').count()==0,x); x=await tell('뒷번호 8765 예약 찾아줘',500); chk('뒷번호','도상찬' in x,x); x=await tell('내일 예약 찾아줘',500); chk('이름 없이 찾기','최반환' in x,x); x=await tell('토요일 여섯 시 네 명 자리 찾아줘',500); chk('자리 찾기','남은 자리' in x,x)
    # 예약을 넣는 말은 그대로
    x=await tell('이번 주 토요일 여섯 시 임꺽정 네 명 예약해줘'); chk('이번 주는 2번 테이블이 아님','1월 9일' in x and '임꺽정' in x and not re.search(r'(?<![0-9])2번',x),x); x=await tell('이 번 테이블로 해줘'); chk('2번 테이블은 그대로','2번' in x,x); await pg.click('#bkT'); await pg.wait_for_timeout(200)
    x=await tell('토요일 여섯 시 홍길동 네 명 예약'); chk('넣는 말은 예약으로','홍길동' in x and await pg.locator('#sv').count()==1,x); n=await nm('남은 예약 알려줘'); await pg.click('#bk'); await pg.wait_for_timeout(200); chk('넣던 예약으로',await pg.locator('#sv').count()==1); await pg.click('#bkT'); await pg.wait_for_timeout(200)
    chk('가로로 안 넘침',await pg.evaluate("document.documentElement.scrollWidth<=innerWidth")); await shot('v33'); chk('오류 없음',not pg.errs,pg.errs)
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
