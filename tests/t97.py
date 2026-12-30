# 가게 비서 2부: 문자·전화·비슷한 이름·자리 옮기기·뒤로가기 (1부 t96 과 따로 돌려도 됨)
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
    # 10) 손님에게 문자
    CFG['sms']={'hook':'https://trigger.macrodroid.com/x/ilpum','tpl':'예약금 {예약금} {이름}','acct':'은행 1'}; await rl(); mt=lambda: pg.input_value('#msgT')
    R=await pg.evaluate("['창가 자리로 준비했다고','주차 된다고','늦지 않게 오시라고','언제 오시냐고','자리가 없다고','오늘 문 닫는다고','룸이라고','계좌 알려 달라고','조금 늦어도 괜찮다고'].map(polite)"); chk('말투 바꾸기',R==['창가 자리로 준비했습니다.','주차 됩니다.','늦지 않게 와 주세요.','언제 오시나요?','자리가 없습니다.','오늘 문 닫습니다.','룸입니다.','계좌 알려 주세요.','조금 늦어도 괜찮습니다.'],R)
    await tell('이영희한테 창가 자리로 준비했다고 문자 보내줘',500); chk('말한 내용으로 문자',await mt()=='안녕하세요 일품집입니다\n\n이영희님, 창가 자리로 준비했습니다.' and not SENT,await mt()); await shot('v20')
    await pg.evaluate("document.querySelector('#msgA').addEventListener('click',e=>{window.__h=e.currentTarget.href;e.preventDefault()})"); await pg.click('#msgA'); h=unquote(await pg.evaluate('__h')); chk('문자 창 링크',h=='sms:01011112222?body=안녕하세요 일품집입니다\n\n이영희님, 창가 자리로 준비했습니다.' and not SENT,h)
    await tell('보내줘'); chk('말로는 안 나감',not SENT and await pg.locator('#msgT').count()==1); await tell('주차는 건물 뒤에 된다고'); chk('다시 말하면 내용 바뀜',await mt()=='안녕하세요 일품집입니다\n\n이영희님, 주차는 건물 뒤에 됩니다.',await mt())
    await pg.click('#msgGo'); await pg.wait_for_timeout(500); x=await TX(); chk('눌러야 보냄',len(SENT)==1 and 'phone=01011112222' in SENT[0] and '주차는 건물 뒤에 됩니다' in SENT[0] and '가게 폰으로 보냈어요' in x and find(T,'b').get('sms4'),(SENT,x)); await shot('v21')
    await tell('이영희에게 확인 문자 보내줘',500); x=await TX(); chk('확인 문구·이미 보낸 안내','예약 안내드립니다' in await mt() and '1월 5일 (화) 17:00 / 2명' in await mt() and '문자를 보냈어요' in x,(await mt(),x)); await pg.click('#no')
    x=await tell('박단체한테 예약금 문자 보내줘',500); chk('번호 없으면 안내','전화번호가 없는' in x and len(SENT)==1,x)
    find(T,'c')['phone']='010-3333-4444'; await rl(); await tell('박단체한테 예약금 문자 보내줘',500); chk('예약금 문구',await mt()=='예약금 50,000원 박단체',await mt()); await pg.click('#msgGo'); await pg.wait_for_timeout(500); chk('예약금 문자 기록(예약관리 배지)',find(T,'c').get('sms') and len(SENT)==2)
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
    DB[M]['data']['items']+=[I('n1','표혜령','18:30','4',['14'],phone='010-5555-1111'),I('n2','곽휘웅','12:00','3',['15'],phone='010-5555-2222'),I('n3','박지민','18:00','2',['16']),I('n4','박재민','18:30','2',['17'])]; DB[M]['rev']+=1; await rl()
    R=await pg.evaluate("[['김철수','김절수'],['표혜령','표혜영'],['곽휘웅','곽희웅'],['김철수','박민호'],['이영희','이용희']].map(([a,b])=>nameD(a,b))"); chk('발음 거리',R[0]<=1 and R[1]<=1 and R[2]<=1 and R[3]>4 and R[4]<=1,R)
    x=await tell('내일 여섯 시 반 표해영 손님한테 전화할게',500); chk('비슷한 이름은 먼저 물어봄','이 손님인가요' in x and '표혜령' in x and '표해영' in x and not await pg.locator('#telA').count(),x); await shot('v23'); await tell('응',500); chk('응 하면 그 손님',await pg.get_attribute('#telA','href')=='tel:01055551111',await TX())
    x=await tell('내일 곽희웅 예약 한 시로 바꿔줘',500); chk('바꾸기도 비슷한 이름','곽휘웅' in x and '이 손님인가요' in x,x); await pg.click('#py'); await pg.wait_for_timeout(400); x=await TX(); chk('새 시간은 그대로 이해','12:00' in x and '13:00' in x and '바꿀까요' in x and '인원' not in x,x); await pg.click('#no')
    x=await tell('내일 박제민 예약 취소해줘',500); chk('비슷한 이름 둘이면 고르기','이 중에 있나요' in x and '박재민' in x and '박지민' in x and x.index('박재민')<x.index('박지민'),x)
    x=await tell('내일 최불암 예약 취소해줘',500); chk('안 비슷하면 못 찾음','못 찾았어요' in x,x); x=await tell('내일 열두 시 최불암 손님한테 문자 보낼게',500); chk('이름을 못 알아들어도 시간으로 물어봄','곽휘웅' in x and '말한 시간에' in x,x)
    x=await tell('내일 박지민 예약 취소해줘',500); chk('똑같은 이름이 있으면 바로','취소할까요' in x and '박재민' not in x,x); chk('바뀐 예약 없음',all(not z['tnote'] for z in DB[M]['data']['items'] if z['id'][0]=='n')); chk('오류 없음 6',not pg.errs,pg.errs)
    # 13) 자리 옮기기·바꾸기
    D8='2027-01-09'; DB[D8]={'rev':1,'data':{'items':[I('m1','가나다','18:00','4',['12']),I('m2','라마바','18:30','2',['15']),I('m3','사아자','12:00','3',['12']),I('m4','차카타','18:00','8',['R2-1','R2-2'])]}}; await rl()
    x=await tell('토요일 여섯 시 12번 손님 13번으로 옮겨줘',500); chk('옮기기 확인','가나다' in x and '12번' in x and '13번' in x and '옮길까요' in x and find(D8,'m1')['tables']==['12'],x); await shot('v24'); await tell('응',500); chk('옮김',find(D8,'m1')['tables']==['13'] and find(D8,'m3')['tables']==['12'],DB[D8]); await pg.click('#un'); await pg.wait_for_timeout(400); chk('되돌리기',find(D8,'m1')['tables']==['12'])
    x=await tell('토요일 저녁 여섯 시 십이 번이랑 십오 번 바꿔줘',500); chk('서로 바꾸기 확인','서로 바꿀까요' in x and '라마바' in x,x); await pg.click('#yes'); await pg.wait_for_timeout(400); chk('서로 바뀜',find(D8,'m1')['tables']==['15'] and find(D8,'m2')['tables']==['12'],DB[D8])
    x=await tell('토요일 12번 손님 룸 2번으로 옮겨줘',500); chk('여러 팀이면 고름','어느 손님' in x and '라마바' in x and '사아자' in x,x); await pg.locator('[data-p]').filter(has_text='라마바').click(); await pg.wait_for_timeout(300); x=await TX(); chk('찬 자리 경고','차카타' in x and '예약이 있어요' in x and '서로 바꾸려면' in x,x); await pg.click('#no')
    x=await tell('토요일 20번 손님 21번으로 옮겨줘',500); chk('빈 자리에서 옮기기','예약이 없어요' in x,x); x=await tell('토요일 12번 손님 99번으로 옮겨줘',500); chk('없는 자리','배치에 없어요' in x,x)
    x=await tell('토요일 가나다 예약 23번이랑 28번으로 옮겨줘',500); chk('이름으로 말하면 예전대로','23번, 28번' in x and '가나다' in x,x); await pg.click('#no')
    # 14) 뒤로가기
    await rl(); bk=lambda: pg.locator('#bkT').is_visible(); chk('첫 화면엔 뒤로 버튼 없음',not await bk())
    async def back(): await pg.evaluate('history.back()'); await pg.wait_for_timeout(250)
    await tell('오늘 브리핑',300); chk('들어가면 뒤로 버튼',await bk()); await back(); chk('뒤로 → 첫 화면',await pg.locator('.qk').count()==1 and await pg.evaluate('CUR')==0)
    await tell('모레 여섯 시 송강호 네 명',300); await pg.click('#tb'); await pg.wait_for_selector('#tbD[open]'); await pg.wait_for_timeout(100); await back(); chk('창만 닫힘',await pg.locator('dialog[open]').count()==0 and '송강호' in await TX()); await pg.click('#ed'); await pg.wait_for_timeout(100); await back(); chk('고치기에서 뒤로',await pg.locator('#sv').count()==1)
    await tell('룸 몇 개 남았어?',300); await back(); chk('질문에서 뒤로 → 넣던 예약','송강호' in await TX() and await pg.locator('#sv').count()==1); await pg.click('#mic'); await pg.wait_for_timeout(60); await back(); await pg.wait_for_timeout(900); chk('듣다가 뒤로 → 그대로','송강호' in await TX() and await pg.locator('#mic').count()==1)
    await pg.click('#bkT'); await pg.wait_for_timeout(200); chk('화면 뒤로 버튼',await pg.locator('.qk').count()==1 and not await bk()); 
    for i in range(3): await tell('오늘 브리핑',200); await pg.click('#cl') if await pg.locator('#cl').count() else None; await pg.click('#bk'); await pg.wait_for_timeout(150)
    chk('여러 번 오가도 기록이 안 쌓임',await pg.evaluate('CUR')==0 and await pg.evaluate('history.state.d')==0,await pg.evaluate('[CUR,history.state]')); chk('오류 없음 7',not pg.errs,pg.errs)
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
