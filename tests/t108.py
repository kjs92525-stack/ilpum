# 가게 비서 5부: 남은 예약 목록 위에서 다른 날짜 고르기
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
    # 17) 남은 예약 목록 위 날짜 줄(2027-01-01 사용자)
    P=lambda: pg.evaluate("(document.querySelector('.dyl [aria-pressed=true]')||{dataset:{}}).dataset.d||''"); H=lambda: pg.inner_text('.card h2')
    async def day(k): await pg.click(f'[data-d="{k}"]'); await pg.wait_for_timeout(450)
    await pg.click('#rsB'); await pg.wait_for_timeout(500); x=await TX(); chk('오늘이 골라져 있고 2주치',await P()==T and await pg.locator('[data-d]').count()==14 and '김철수 4명' in x and '남은 예약' in x,x); await shot('v60')
    await day(M); x=await TX(); chk('말풍선도 고른 날짜','내일 1월 6일' in await pg.inner_text('.said')); chk('내일 누르면 내일 예약',await P()==M and '내일' in await H() and '김철수 8명' in x and '최반환' in x and '박단체' not in x,x); await shot('v61')
    await pg.locator('[data-r]').first.click(); await pg.wait_for_timeout(350); chk('다른 날 손님도 바꾸기',await pg.locator('#aEd').count()==1); await pg.click('#bk'); await pg.wait_for_timeout(450); chk('돌아오면 보던 날짜',await P()==M,await TX())
    await day('2027-01-07'); chk('예약 없는 날','없어요' in await TX() and await P()=='2027-01-07',await TX())
    await day(T); x=await TX(); chk('오늘로 돌아오면 남은 예약',await P()==T and await pg.get_attribute('[data-st="left"]','aria-pressed')=='true' and '김철수 4명' in x,x)
    DB['2027-02-14']={'rev':1,'data':{'items':[I('z1','먼날손님','18:00','7')]}}; DB['2026-12-30']={'rev':1,'data':{'items':[I('z2','지난손님','18:00','3',done=True)]}}
    await pg.fill('#dyI','2027-02-14'); await pg.wait_for_timeout(450); x=await TX(); chk('달력으로 먼 날짜','먼날손님' in x and await P()=='2027-02-14' and await pg.locator(f'[data-d="{T}"]').count()==1,x); await shot('v62')
    await pg.fill('#dyI','2026-12-30'); await pg.wait_for_timeout(450); x=await TX(); chk('지난 날짜도','지난손님' in x and await P()=='2026-12-30',x)
    await day(T); await pg.click('[data-st=""]'); await pg.wait_for_timeout(300); await day(M); await day(T); chk('전체로 보던 것 유지',await pg.get_attribute('[data-st=""]','aria-pressed')=='true')
    x=await tell('이번 주 예약',500); chk('이번 주 목록에서도 날짜 고르기',await P()=='' and await pg.locator('[data-d]').count()==14,x); await day(M); chk('이번 주 → 하루',await P()==M and '김철수 8명' in await TX(),await TX())
    x=await tell('한 시간 안에 오는 손님',500); await day(M); x=await TX(); chk('시간 조건은 풀림',await P()==M and '최반환' in x,x)
    await pg.click('#bkT'); await pg.wait_for_timeout(400); chk('뒤로가기',await pg.locator('.qk').count()==1,await TX())
    await pg.set_viewport_size({'width':340,'height':740}); await pg.click('#rsB'); await pg.wait_for_timeout(450)
    chk('가로로 안 넘침',await pg.evaluate("document.documentElement.scrollWidth<=innerWidth")); chk('오류 없음',not pg.errs,pg.errs)
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
