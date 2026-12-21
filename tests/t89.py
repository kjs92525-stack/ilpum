# 예약 문자(2026-12-21): PC 는 입금확인만, 폰·태블릿에서 '문자' 버튼(예약금 메모면 진하게) → 처음엔 설정(MacroDroid 웹훅 주소) → 양식 채운 문구 → 보내기 → 웹훅에 번호·문구 전달, '문자 ✓' 기록 (가짜 서버)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
TODAY=datetime.date.today().isoformat()
ITEMS=[{"id":"i1","c":"x","u":1,"pp":"4","req":"예약금 5만 확인필","done":False,"name":"홍길동","time":"18:30","phone":"010-1234-5678","tnote":"","tables":["1"]},
       {"id":"i2","c":"x","u":1,"pp":"2","req":"","done":False,"name":"번호없음","time":"19:00","phone":"","tnote":"","tables":["2"]},
       {"id":"i3","c":"x","u":1,"pp":"12","req":"예약금 10만 확인필","done":False,"name":"단체","time":"19:30","phone":"","tnote":"","tables":["3"]},
       {"id":"i4","c":"x","u":1,"pp":"8","req":"예약금 5만원 (입완)","done":True,"name":"입금됨","time":"20:00","phone":"010-2222-3333","tnote":"","tables":["4"]},
       {"id":"i5","c":"x","u":1,"pp":"3","req":"창가 자리","done":False,"name":"일반","time":"17:00","phone":"010-3333-4444","tnote":"","tables":["5"]}]
STORE={}; HOOK=[]; SAVED=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if 'trigger.macrodroid.com' in u: HOOK.append(u); return await r.fulfill(status=200,body='ok')
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/sch_items' in u:
    if r.request.method=='POST': b=json.loads(r.request.post_data or '{}'); STORE[b.get('id')]=b.get('data'); return await r.fulfill(status=201,body='')
    if 'id=eq.sms' in u: return await J([{"data":STORE['sms']}] if 'sms' in STORE else [])
    return await J([])
  if '/rest/v1/res_days' in u:
    if r.request.method=='GET': return await J([{"rev":3,"data":{"items":ITEMS}}] if 'select=data' in u else [{"rev":3}])
    SAVED.append(r.request.post_data or ''); return await J([{"rev":4}])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    # PC(마우스): 입금확인만, 문자 버튼 안 보임
    c0=await b.new_context(viewport={'width':1366,'height':850}); await c0.route('**/*',handler); await c0.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    p0=await c0.new_page(); await p0.route_web_socket(f'wss://{NEW}/**',lambda ws: None); await p0.goto('http://localhost:8765/reserve.html'); await p0.wait_for_timeout(2000)
    chk('PC: 입금확인 보이고 문자 버튼은 숨김', await p0.locator('[data-depok="i1"]').is_visible() and not await p0.locator('[data-sms="i1"]').is_visible())
    # 예약금 탭(도착한 예약도) · 현황판 테이블 창 입금확인/반환완료 (2026-12-21)
    await p0.click('[data-f="dep"]'); await p0.wait_for_timeout(200)
    rows=await p0.evaluate("[...document.querySelectorAll('.res')].map(r=>r.dataset.row)")
    chk('예약금 탭: 예약금 메모 있는 예약만(도착 포함, 일반 제외)', sorted(rows)==['i1','i3','i4'], rows)
    chk('예약금 탭 숫자 = 손 볼 것(입금확인 2 + 반환 1)', '예약금 3' in await p0.inner_text('.filters'))
    chk('도착한 입완 예약에도 반환완료 버튼', await p0.locator('.res[data-row="i4"] [data-depback="i4"]').count()==1)
    await p0.click('.cell[data-pick="4"]'); await p0.wait_for_timeout(300)
    chk('현황판 테이블 창에 반환완료', await p0.locator('#dlg [data-pdepback="i4"]').count()==1)
    n=len(SAVED); await p0.click('#dlg [data-pdepback="i4"]'); await p0.wait_for_timeout(600)
    chk('테이블 창 반환완료 → (입완)(반완)', len(SAVED)>n and '(입완)(반완)' in SAVED[-1])
    await p0.keyboard.press('Escape'); await p0.click('.cell[data-pick="3"]'); await p0.wait_for_timeout(300)
    chk('현황판 테이블 창에 입금확인', await p0.locator('#dlg [data-pdepok="i3"]').count()==1)
    await c0.close()
    ctx=await b.new_context(viewport={'width':1280,'height':850},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: None)
    await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/reserve.html'); await pg.wait_for_timeout(2000)
    chk('문자 버튼은 예약금+확인필+번호 있는 예약만', await pg.locator('[data-sms]').count()==1 and await pg.locator('[data-sms="i1"]').count()==1)
    chk('입금확인 버튼은 확인필 예약만(i1·i3)', sorted([await e.get_attribute('data-depok') for e in await pg.locator('[data-depok]').all()])==['i1','i3'])
    r=await pg.evaluate("[depWon('예약금 5만 확인필'),depWon('예약금 10만 확인필'),depWon('예약금 50,000원 확인필'),depDone('예약금 5만 확인필'),depDone('아기의자, 예약금 10만원(확인필)'),depDone('예약금 50000원 확인필')]")
    chk('금액·입완 규칙', r==['50,000원','100,000원','50,000원','예약금 5만원 (입완)','아기의자, 예약금 10만원 (입완)','예약금 5만원 (입완)'], r)
    chk('예약금 메모 예약은 버튼 진하게', 'dep' in (await pg.get_attribute('[data-sms="i1"]','class')))
    await pg.click('[data-sms="i1"]'); await pg.wait_for_timeout(400)
    chk('처음엔 설정 창(웹훅 주소)', await pg.locator('#smsHook').count()==1)
    await pg.fill('#smsHook','https://trigger.macrodroid.com/abc123/ilpum-sms'); await pg.fill('#smsAcct','테스트은행 000-000 테스트'); await pg.click('[data-d="smssave"]'); await pg.wait_for_timeout(500)
    chk('설정 저장(매장 서버)', (STORE.get('sms') or {}).get('hook','').endswith('ilpum-sms'))
    txt=await pg.input_value('#smsTxt')
    import datetime as _d; td=_d.date.today(); wd='월화수목금토일'[td.weekday()]
    chk('가게 문구에 날짜·요일·이름·인원·예약금·계좌 자동', f'{str(td.year)[2:]}년 {td.month}월 {td.day}일 {wd}요일' in txt and '홍길동 / 18:30 / 4명' in txt and '예약금 50,000원 입금해주시면' in txt and '테스트은행 000-000 테스트' in txt and '안녕하세요 일품집 입니다' in txt, txt)
    await pg.fill('#smsTxt',txt+' 예약금 5만원 입금 부탁드려요.'); await pg.click('[data-d="smsgo"]'); await pg.wait_for_timeout(600)
    q=urllib.parse.parse_qs(urllib.parse.urlparse(HOOK[-1]).query) if HOOK else {}
    chk('가게 폰 웹훅에 번호·문구 전달', q.get('phone')==['01012345678'] and '예약금 5만원' in q.get('msg',[''])[0], HOOK[-1:] )
    chk('보낸 뒤 문자 ✓ 표시·기록', '문자 ✓' in await pg.inner_text('[data-sms="i1"]') and any('"sms"' in s for s in SAVED))
    await pg.click('[data-depok="i3"]'); await pg.wait_for_timeout(400)
    chk('입금확인 → 메모 예약금 10만원 (입완), 버튼 사라짐', any('예약금 10만원 (입완)' in s for s in SAVED) and await pg.locator('[data-depok="i3"]').count()==0)
    chk('문자 보냄 배지(✉ 문자 시각)', '✉ 문자' in await pg.inner_text('.res[data-row="i1"]'))
    chk('입완 예약(i4)은 문자·입금확인 없고 반환완료 버튼', await pg.locator('[data-sms="i4"],[data-depok="i4"]').count()==0 and await pg.locator('[data-depback="i4"]').count()==1)
    await pg.click('[data-depback="i4"]'); await pg.wait_for_timeout(400)
    chk('반환완료 → (입완)(반완), 버튼 사라짐', any('예약금 5만원 (입완)(반완)' in s for s in SAVED) and await pg.locator('[data-depback="i4"]').count()==0)
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
