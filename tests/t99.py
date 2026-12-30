# 가게 비서 4부: 단골 알아보기(전화번호·이름으로 지난 예약 기록)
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
    # 16) 단골 알아보기
    P='010-9999-1111'; DB['2026-11-03']={'rev':1,'data':{'items':[I('p1','김단골','18:00','4',['6'],phone=P,req='창가 / 아기의자1',done=True),I('p0','딴사람','18:00','2',['7'],phone='010-2222-0000')]}}; DB['2026-12-01']={'rev':1,'data':{'items':[I('p2','김단골','19:00','4',['R1-1'],phone=P,req='창가')]}}; DB['2026-12-20']={'rev':1,'data':{'items':[I('p3','김단골','18:00','6',['7'],phone=P,tnote='노쇼'),I('p4','김단골','12:00','2',['8'],phone='010-3333-0000')]}}
    DB[M]['data']['items'].append(I('p5','김단골부인','18:30','5',['14'],phone=P)); CFG['calls']={'rows':[{'n':'01099991111','t':int(__import__('datetime').datetime.fromisoformat('2027-01-05T17:27:00+09:00').timestamp()*1000)}]}; await rl()
    st=lambda: pg.inner_text('.st3')
    x=await tell('방금 전화 온 사람 누구야?',450); s3=re.sub(r'\s+',' ',await st()); chk('방금 온 전화 → 손님 기록','김단골님' in x and s3=='2 방문 1 노쇼 0 취소' and '3분 전 온 전화' in x and '다른 이름: 김단골부인' in x,(s3,x)); chk('요약','마지막 방문 2026년 12월 1일' in x and '보통 4명' in x and '창가 2번' in x and '앞으로 예약' in x and '딴사람' not in x,x); await shot('v40')
    for q in ('010-9999-1111 누구야','공일공 구구구구 일일일일 단골이야?'): x=await tell(q,450); chk(q,'김단골님' in x and '손님 기록' in x,x)
    n=len(HQ); await tell('010-9999-1111 누구야',300); chk('5분 안에는 다시 안 받음',len(HQ)==n,(n,len(HQ)))
    x=await tell('010-0000-0000 누구야',450); chk('모르는 번호','처음 보는 번호' in x and '010-0000-0000' in x,x); await pg.click('#wNew'); await pg.wait_for_timeout(200); chk('모르는 번호로 예약 넣기','010-0000-0000' in await TX() and await pg.locator('#hm').count()==1,await TX()); await pg.click('#hm')
    x=await tell('김단골 손님 몇 번 왔어?',450); chk('이름으로: 번호가 둘이면 고름','어느 손님' in x and '010-9999-1111' in x and '010-3333-0000' in x,x); await pg.locator('[data-w]').filter(has_text='9999').click(); await pg.wait_for_timeout(400); chk('고르면 기록',re.sub(r'\s+',' ',await st())=='2 방문 1 노쇼 0 취소')
    x=await tell('없는분 단골이야?',450); chk('없는 이름','기록이 없는 손님' in x,x)
    await tell('010-9999-1111 누구야',400); await pg.click('#wNew'); await pg.wait_for_timeout(450); x=await TX(); chk('이 손님으로 예약 넣기','김단골' in x and P in x and await pg.locator('#sv').count()==1,x); chk('예약 화면 단골 줄','2번 오신 손님' in await pg.inner_text('#reg') and '노쇼 1번' in await pg.inner_text('#reg') and 'w' in (await pg.get_attribute('#reg','class')),await pg.inner_text('#reg')); await shot('v41'); await pg.click('#hm')
    await tell('모레 일곱 시 네 명 010-9999-1111',500); chk('이름을 몰라도 알려줌','김단골' in await pg.inner_text('#regN')); await pg.click('#regN'); await pg.wait_for_timeout(300); chk('이름 넣기',await pg.locator('#regN').count()==0 and '김단골' in await TX()); await pg.click('#reg'); await pg.wait_for_timeout(400); await pg.click('#bk'); await pg.wait_for_timeout(200); chk('보고 돌아오면 넣던 예약',await pg.locator('#sv').count()==1 and '김단골' in await TX()); await pg.click('#hm')
    await tell('내일 예약 알려줘',400); await pg.locator('[data-r]').filter(has_text='김단골부인').click(); await pg.wait_for_timeout(450); chk('손님 화면에도','2번 오신 손님' in await pg.inner_text('#rgL'),await TX()); x=await tell('이 손님 몇 번 왔어?',450); chk('이 손님이라고 해도','김단골님' in x,x)
    for q,e in (('오늘 누구 쉬어?','쉬는 사람'),('다음 손님 누구야?','다음 손님'),('방금 온 번호로 전화할게','전화를 걸까요'),('내일 여섯 시 김철수 예약 일곱 시로 바꿔줘','바꿀까요')): x=await tell(q,450); chk('다른 말은 그대로: '+q,e in x,x)
    chk('가로로 안 넘침',await pg.evaluate("document.documentElement.scrollWidth<=innerWidth")); chk('오류 없음',not pg.errs,pg.errs)
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
