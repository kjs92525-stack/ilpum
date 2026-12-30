# 예약금 문자 앱 deposit.html (2026-12-21): 폰 전용, '예약금 ○만 확인필' 예약만 모아 문자·입금확인 / '(입완)' 은 반환 대기 → 반환완료(문자 배지도 지움),
# 예약금x·취소·지운 예약 제외, 저장은 rev 확인 PATCH, 예약관리와 같은 문구·설정 (가짜 서버)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
D0=datetime.date.today(); d=lambda n:(D0+datetime.timedelta(days=n)).isoformat()
def it(i,n,tm,pp,req,ph='010-1234-5678',**k): x={"id":i,"c":"x","u":1,"pp":pp,"req":req,"done":False,"name":n,"time":tm,"phone":ph,"tnote":"","tables":["1"]}; x.update(k); return x
DAYS={d(3):{"rev":5,"data":{"items":[it('a','김복수','18:00','10','예약금 5만 확인필'),it('b','일반','19:00','2','창가'),it('c','예약금없음','19:30','8','예약금x 확인필')]}},
      d(9):{"rev":2,"data":{"items":[it('e','단체','12:00','15','예약금 10만 확인필',ph=''),it('f','취소단체','13:00','9','예약금 5만 확인필',tnote='전화 취소'),it('f2','메모취소','14:00','9','예약금 5만 확인필 고객 취소함'),it('f3','노쇼단체','15:00','9','예약금 5만 확인필',tnote='노쇼'),it('f4','안내만','16:00','6','예약금 5만 확인필, 당일 취소 불가 안내',ph=''),it('x1','입금후취소','17:00','10','예약금 10만원 (입완)',tnote='전화 취소')]}},
      d(-2):{"rev":7,"data":{"items":[it('g','다녀감','18:00','9','예약금 5만원 (입완)',sms=1797700000000),it('h','끝남','18:30','9','예약금 5만원 (입완)(반완)'),it('p','지난대기','19:00','8','예약금 5만 확인필')]}}}
STORE={'sms':{'hook':'https://trigger.macrodroid.com/abc/ilpum-sns','tpl':'','acct':'테스트은행 000'}}; HOOK=[]; PATCH=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if 'trigger.macrodroid.com' in u: HOOK.append(u); return await r.fulfill(status=200,body='ok')
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/sch_items' in u:
    if r.request.method=='POST': b=json.loads(r.request.post_data); STORE[b['id']]=b['data']; return await r.fulfill(status=201,body='')
    return await J([{"data":STORE['sms']}] if 'id=eq.sms' in u else [])
  if '/rest/v1/res_days' in u:
    q=urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
    if r.request.method=='PATCH':
      day=q['id'][0][3:]; rev=int(q['rev'][0][3:]); b=json.loads(r.request.post_data); PATCH.append((day,b))
      if DAYS[day]['rev']!=rev: return await J([])
      DAYS[day]={'rev':b['rev'],'data':b['data']}; return await J([{'rev':b['rev']}])
    if 'id' in q and q['id'][0].startswith('eq.'):
      day=q['id'][0][3:]; return await J([DAYS[day]] if day in DAYS else [])
    return await J([{'id':k,**v} for k,v in sorted(DAYS.items())])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/deposit.html'); await pg.wait_for_timeout(1500)
    names=lambda: pg.evaluate("[...document.querySelectorAll('.card .n')].map(e=>e.textContent)")
    n=await names()
    chk('입금 대기: 확인필 예약만(예약금x·취소·노쇼·메모 취소·일반 제외, 취소 불가 안내는 남김), 날짜순', n==['김복수','단체','안내만'], n)
    chk('번호 없는 예약은 문자 버튼 없고 입금확인만', await pg.locator('.card:has-text("단체") [data-a="sms"]').count()==0 and await pg.locator('.card:has-text("단체") [data-a="ok"]').count()==1)
    chk('탭 숫자는 오늘 이후만(입금 대기 3 · 반환 대기 0)', '3' in await pg.inner_text('[data-tab="need"]') and await pg.locator('[data-tab="back"] b').count()==0)
    await pg.click('.card:has-text("김복수") [data-a="sms"]'); await pg.wait_for_timeout(400)
    txt=await pg.input_value('#smsTxt')
    Y=lambda s: pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.top,r.bottom]}",s)
    await pg.screenshot(path='/tmp/claude-0/s/891019995268/scratchpad/dp1.png') if __import__('os').path.isdir('/tmp/claude-0/s/891019995268/scratchpad') else None
    g0,x0=await Y('[data-d="go"]'),await Y('#smsTxt'); chk('보내기 버튼이 문자 내용 위', g0[1]<=x0[0], (g0,x0)); chk('키보드가 바로 안 올라옴', await pg.evaluate("document.activeElement.id")!='smsTxt')
    await pg.set_viewport_size({'width':390,'height':400}); await pg.evaluate("document.querySelector('#dlg').scrollTop=9999"); await pg.wait_for_timeout(150); g1=await Y('[data-d="go"]'); chk('키보드로 화면이 좁고 내려도 보내기가 보임', 0<=g1[0] and g1[1]<=200, g1); await pg.set_viewport_size({'width':390,'height':844})
    chk('예약관리와 같은 문구(10명·50,000원·계좌)', '김복수 / 18:00 / 10명' in txt and '50,000원' in txt and '테스트은행 000' in txt, txt[:80])
    await pg.click('[data-d="go"]'); await pg.wait_for_timeout(700)
    qq=urllib.parse.parse_qs(urllib.parse.urlparse(HOOK[-1]).query) if HOOK else {}
    chk('웹훅으로 발송 + 문자 배지 저장', qq.get('phone')==['01012345678'] and DAYS[d(3)]['data']['items'][0].get('sms') and '✉ 문자' in await pg.inner_text('.card:has-text("김복수")'))
    DAYS[d(3)]['rev']=6   # 다른 기기가 그사이 저장한 상황 → 다시 받아 합쳐 저장
    await pg.click('.card:has-text("김복수") [data-a="ok"]'); await pg.wait_for_timeout(900)
    a=[x for x in DAYS[d(3)]['data']['items'] if x['id']=='a'][0]
    chk('입금확인 → 예약금 5만원 (입완), 다른 예약 그대로, 목록에서 빠짐', a['req']=='예약금 5만원 (입완)' and len(DAYS[d(3)]['data']['items'])==3 and await names()==['단체','안내만'], a['req'])
    chk('오늘 이전 기록은 숨김 + 지난 기록 1건 보기 버튼', '지난대기' not in await names() and '1건' in await pg.inner_text('#pastBtn'))
    await pg.click('#pastBtn'); await pg.wait_for_timeout(200)
    chk('지난 기록 보기 → 지난대기 보임', (await names())[0]=='지난대기')
    await pg.click('#pastBtn'); await pg.wait_for_timeout(200)
    await pg.click('[data-tab="back"]'); await pg.wait_for_timeout(200)
    n=await names(); chk('반환 대기: 오늘 이후 (입완)만(지난 건 숨김)', n==['김복수'], n)
    await pg.click('#pastBtn'); await pg.wait_for_timeout(200)
    n=await names(); chk('반환 대기 지난 기록 보기: (반완) 제외', n==['다녀감','김복수'], n)
    chk('입금 후 취소된 예약은 반환 대기 맨 아래 접힌 버튼(1건)', '입금후취소' not in await names() and '1건' in await pg.inner_text('#cxlBtn'))
    await pg.click('#cxlBtn'); await pg.wait_for_timeout(200)
    chk('펼치면 취소 표시 + 반환계좌·반환완료', await pg.locator('.card.cxl:has-text("입금후취소") [data-a="acct"]').count()==1 and await pg.locator('.card.cxl:has-text("입금후취소") [data-a="back"]').count()==1)
    await pg.click('.card.cxl:has-text("입금후취소") [data-a="back"]'); await pg.wait_for_timeout(800)
    xx=[x for x in DAYS[d(9)]['data']['items'] if x['id']=='x1'][0]
    chk('취소 예약 반환완료 → (입완)(반완), 목록에서 빠짐', xx['req']=='예약금 10만원 (입완)(반완)' and await pg.locator('#cxlBtn').count()==0)
    chk('반환 대기: 반환완료 왼쪽에 반환계좌 버튼', await pg.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(e=>e.textContent.includes('다녀감'));const bs=[...c.querySelectorAll('.acts button')].map(b=>b.dataset.a);return bs.join(',')})()")=='acct,back')
    await pg.click('.card:has-text("다녀감") [data-a="acct"]'); await pg.wait_for_timeout(400)
    tx=await pg.input_value('#smsTxt')
    chk('반환계좌 요청 문구(이름·예약금·계좌 요청)', '다녀감님' in tx and '50,000원' in tx and '반환받으실 계좌' in tx, tx[:90])
    n=len(HOOK); await pg.click('[data-d="go"]'); await pg.wait_for_timeout(700)
    g=[x for x in DAYS[d(-2)]['data']['items'] if x['id']=='g'][0]
    chk('보내면 웹훅 발송 + 반환계좌 표시', len(HOOK)>n and g.get('sms2') and '✉ 반환계좌' in await pg.inner_text('.card:has-text("다녀감")'))
    await pg.click('.card:has-text("다녀감") [data-a="back"]'); await pg.wait_for_timeout(800)
    g=[x for x in DAYS[d(-2)]['data']['items'] if x['id']=='g'][0]
    chk('반환완료 → (입완)(반완), 문자 표시 둘 다 지움', g['req']=='예약금 5만원 (입완)(반완)' and 'sms' not in g and 'sms2' not in g, g)
    chk('가로 스크롤 없음(폰)', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
