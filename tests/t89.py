# 예약 문자(2026-12-21): 예약 줄 '문자' 버튼(예약금 메모면 진하게) → 처음엔 설정(MacroDroid 웹훅 주소) → 양식 채운 문구 → 보내기 → 웹훅에 번호·문구 전달, '문자 ✓' 기록 (가짜 서버)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
TODAY=datetime.date.today().isoformat()
ITEMS=[{"id":"i1","c":"x","u":1,"pp":"4","req":"예약금 5만 확인필","done":False,"name":"홍길동","time":"18:30","phone":"010-1234-5678","tnote":"","tables":["1"]},
       {"id":"i2","c":"x","u":1,"pp":"2","req":"","done":False,"name":"번호없음","time":"19:00","phone":"","tnote":"","tables":["2"]}]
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
    ctx=await b.new_context(viewport={'width':1366,'height':850}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: None)
    await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/reserve.html'); await pg.wait_for_timeout(2000)
    chk('전화번호 있는 예약에만 문자 버튼', await pg.locator('[data-sms="i1"]').count()==1 and await pg.locator('[data-sms="i2"]').count()==0)
    chk('예약금 메모 예약은 버튼 진하게', 'dep' in (await pg.get_attribute('[data-sms="i1"]','class')))
    await pg.click('[data-sms="i1"]'); await pg.wait_for_timeout(400)
    chk('처음엔 설정 창(웹훅 주소)', await pg.locator('#smsHook').count()==1)
    await pg.fill('#smsHook','https://trigger.macrodroid.com/abc123/ilpum-sms'); await pg.click('[data-d="smssave"]'); await pg.wait_for_timeout(500)
    chk('설정 저장(매장 서버)', (STORE.get('sms') or {}).get('hook','').endswith('ilpum-sms'))
    txt=await pg.input_value('#smsTxt')
    chk('양식 채운 문구', '홍길동님' in txt and '18:30' in txt and '4명' in txt and '[일품집 본점]' in txt, txt)
    await pg.fill('#smsTxt',txt+' 예약금 5만원 입금 부탁드려요.'); await pg.click('[data-d="smsgo"]'); await pg.wait_for_timeout(600)
    q=urllib.parse.parse_qs(urllib.parse.urlparse(HOOK[-1]).query) if HOOK else {}
    chk('가게 폰 웹훅에 번호·문구 전달', q.get('phone')==['01012345678'] and '예약금 5만원' in q.get('msg',[''])[0], HOOK[-1:] )
    chk('보낸 뒤 문자 ✓ 표시·기록', '문자 ✓' in await pg.inner_text('[data-sms="i1"]') and any('"sms"' in s for s in SAVED))
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
