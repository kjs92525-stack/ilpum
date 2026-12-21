# 전화 예약 앱 callin.html (2026-12-21): 익시오 '대화 내용' 공유 → 이름·날짜·시간·인원·번호 자동 채움 → 확인 후 저장(res_days 에 추가, rev 확인)
# 통화 보정: '22일'만 말해도 날짜, '성함이요' 다음 대답이 이름, 말 바꾸면 나중 말 / 설치용 manifest(share_target)·아이콘 (가짜 서버)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
D0=datetime.date.today()
def next_day(n):
  d=D0.replace(day=1)
  try:
    x=D0.replace(day=n)
    if x>=D0: return x.isoformat()
  except ValueError: pass
  m=(D0.month%12)+1; y=D0.year+(1 if D0.month==12 else 0); return datetime.date(y,m,n).isoformat()
DAYS={}; WRITES=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o,s=200: r.fulfill(status=s,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/res_days' in u:
    q=urllib.parse.parse_qs(urllib.parse.urlparse(u).query); m=r.request.method
    if m=='GET': day=q['id'][0][3:]; return await J([DAYS[day]] if day in DAYS else [])
    b=json.loads(r.request.post_data); WRITES.append((m,b))
    if m=='POST': DAYS[b['id']]={'rev':b['rev'],'data':b['data']}; return await J([{'rev':b['rev']}],201)
    day=q['id'][0][3:]; DAYS[day]={'rev':b['rev'],'data':b['data']}; return await J([{'rev':b['rev']}])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
TALK="일품집 김지수\n010-4016-5456\n수신 전화 22초\n네 안녕하세요\n네 안녕하세요\n예약 좀 할려고 하는데요\n22일 8시 5명이요\n성함이요\n이상하네요\n김지수요\n알겠습니다\n알겠습니다"
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/callin.html?text='+urllib.parse.quote(TALK)); await pg.wait_for_timeout(1500)
    v=lambda s: pg.input_value(s)
    got=[await v('#fName'),await v('#fPhone'),await v('#fDate'),await v('#fTime'),await v('#fPP')]
    chk('익시오 통화 공유 → 이름·번호·날짜(22일)·시간(8시=20:00)·인원 채움', got==['김지수','010-4016-5456',next_day(22),'20:00','5'], got)
    chk('통화 내용 같이 보임', '22일 8시 5명이요' in await pg.inner_text('.talk'))
    cases=[("네 예약하려고요\n토요일 저녁 7시에 4명이요\n아 잠깐만요 5명으로 할게요\n7시 말고 7시 반이요\n성함이 어떻게 되세요\n박민수입니다",{'time':'19:30','pp':'5','name':'박민수'}),
           ("상대방: 내일 6시 반에 어른 4명 아이 2명이요\n나: 성함이요?\n상대방: 이영희요",{'time':'18:30','pp':'4+2','name':'이영희'}),
           ("예약할게요 30일 12시 3명이요 이름은 최가은이요",{'time':'12:00','pp':'3','name':'최가은'})]
    for t,exp in cases:
      r=await pg.evaluate("t=>callParse(t,'"+D0.isoformat()+"')",t)
      chk(f"해석 {exp}", all(r[k]==exp[k] for k in exp) and r['date'], r)
    yd=(D0-datetime.timedelta(days=1)); r=await pg.evaluate("t=>callParse(t,'"+D0.isoformat()+"').date", f"{yd.month}월 {yd.day}일 6시 4명 홍길동요")
    chk('어제 날짜를 말해도 내년으로(전화 예약은 항상 오늘 이후)', r==yd.replace(year=yd.year+1).isoformat(), r)
    r=await pg.evaluate("t=>callParse(t,'"+D0.isoformat()+"').date", "1월 1일 6시 4명")
    chk('1월 1일 → 오늘 이후 가장 가까운 1월 1일', r>=D0.isoformat() and r.endswith('-01-01'), r)
    await pg.fill('#fTables','33 34'); await pg.click('#saveBtn'); await pg.wait_for_timeout(800)
    d=next_day(22); it=(DAYS.get(d) or {}).get('data',{}).get('items',[{}])[-1]
    chk('저장 → 그날 예약에 추가(테이블·번호 포함)', it.get('name')=='김지수' and it.get('time')=='20:00' and it.get('pp')=='5' and it.get('tables')==['33','34'] and it.get('phone')=='010-4016-5456', it)
    chk('저장 완료 화면', '예약을 저장했어요' in await pg.inner_text('main'))
    # 같은 날 같은 이름이면 경고
    await pg.goto('http://localhost:8765/callin.html?text='+urllib.parse.quote(TALK)); await pg.wait_for_timeout(1500)
    chk('같은 날 같은 이름 예약 있으면 경고', '이미 있어요' in await pg.inner_text('#dup'))
    # 설치용 manifest·아이콘
    mf=await pg.evaluate("fetch('callin.webmanifest').then(r=>r.json())")
    chk('manifest 공유받기(share_target text)·아이콘', mf['share_target']['params']['text']=='text' and mf['share_target']['action']=='callin.html' and any(i['sizes']=='512x512' for i in mf['icons']))
    st=await pg.evaluate("fetch('callin-512.png').then(r=>r.status)")
    chk('아이콘 파일', st==200)
    chk('가로 스크롤 없음', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
