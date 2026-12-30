# 미도착 손님 앱 noshow.html (2026-12-21): 오늘 예약 중 시간 지났고 도착 안 한 손님(취소·도착·앞으로 제외), 2시간 넘은 건 '더 보기',
# 전화(tel:) · 문자(취소 안내 문구 tpl3, 가게 폰 웹훅, sms3 기록) · 도착(done) / 따로 설치(manifest 범위 noshow.html) (가짜 서버, 시계 18:00)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
TODAY=datetime.date.today().isoformat()
def it(i,n,tm,pp='4',ph='010-1111-2222',**k): x={"id":i,"c":"x","u":1,"pp":pp,"req":"","done":False,"name":n,"time":tm,"phone":ph,"tnote":"","tables":["5"]}; x.update(k); return x
DAY={"rev":3,"data":{"items":[it('a','늦은손님','17:30'),it('b','조금늦음','17:50',ph=''),it('c','도착함','17:00',done=True),it('d','취소함','17:40',tnote='전화 취소'),
  it('e','앞으로','19:00'),it('f','아주예전','14:00'),it('g','노쇼메모','17:10',req='노쇼')]}}
STORE={'sms':{'hook':'https://trigger.macrodroid.com/abc/ilpum-sns','tpl':'x','acct':'','tpl2':''}}; HOOK=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if 'trigger.macrodroid.com' in u: HOOK.append(u); return await r.fulfill(status=200,body='ok')
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/sch_items' in u:
    if r.request.method=='POST': b=json.loads(r.request.post_data); STORE[b['id']]=b['data']; return await r.fulfill(status=201,body='')
    return await J([{"data":STORE['sms']}])
  if '/rest/v1/res_days' in u:
    q=urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
    if r.request.method=='PATCH':
      b=json.loads(r.request.post_data); 
      if DAY['rev']!=int(q['rev'][0][3:]): return await J([])
      DAY.update(rev=b['rev'],data=b['data']); return await J([{'rev':b['rev']}])
    return await J([DAY] if q['id'][0][3:]==TODAY else [])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
FIX="""(()=>{const _D=Date;const fx=new _D(new _D().getFullYear(),new _D().getMonth(),new _D().getDate(),18,0,0).getTime();class FD extends _D{constructor(...a){if(a.length===0)super(fx);else super(...a);}static now(){return fx;}}window.Date=FD;})();"""
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await ctx.add_init_script(FIX); await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/noshow.html'); await pg.wait_for_timeout(1500)
    names=lambda: pg.evaluate("[...document.querySelectorAll('.card .n')].map(e=>e.textContent)")
    n=await names(); chk('시간 지났고 안 온 손님만(도착·취소·노쇼·앞으로 제외, 2시간 넘은 건 숨김), 최근 순', n==['조금늦음','늦은손님'], n)
    chk('몇 분 지났는지', '30분 지남' in await pg.inner_text('.card[data-id="a"]') and '10분 지남' in await pg.inner_text('.card[data-id="b"]'))
    chk('전화 버튼 = tel: 바로 걸기', await pg.get_attribute('.card[data-id="a"] a.call','href')=='tel:01011112222')
    chk('번호 없으면 전화·문자 없고 도착만', await pg.locator('.card[data-id="b"] a.call, .card[data-id="b"] [data-a="sms"]').count()==0 and await pg.locator('.card[data-id="b"] [data-a="arr"]').count()==1)
    await pg.click('#moreBtn'); await pg.wait_for_timeout(200)
    chk('2시간 넘은 손님 더 보기', '아주예전' in await names())
    await pg.click('#moreBtn'); await pg.wait_for_timeout(200)
    await pg.click('.card[data-id="a"] [data-a="sms"]'); await pg.wait_for_timeout(400)
    tx=await pg.input_value('#smsTxt')
    Y=lambda s: pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.top,r.bottom]}",s)
    g0,x0=await Y('[data-d="go"]'),await Y('#smsTxt'); chk('보내기 버튼이 문자 내용 위', g0[1]<=x0[0], (g0,x0)); chk('키보드가 바로 안 올라옴', await pg.evaluate("document.activeElement.id")!='smsTxt')
    await pg.screenshot(path=__import__('os').environ.get('SHOT92','/dev/null'),type='png') if __import__('os').environ.get('SHOT92') else None
    chk('취소 안내 문구(이름·시간·인원)', '늦은손님님 오늘 17:30 4명' in tx and '취소 도와드리겠습니다' in tx, tx[:80])
    await pg.click('[data-d="go"]'); await pg.wait_for_timeout(700)
    q=urllib.parse.parse_qs(urllib.parse.urlparse(HOOK[-1]).query) if HOOK else {}
    a=[x for x in DAY['data']['items'] if x['id']=='a'][0]
    chk('가게 폰 웹훅 발송 + 문자 기록', q.get('phone')==['01011112222'] and a.get('sms3') and '취소 안내' in await pg.inner_text('.card[data-id="a"]'))
    await pg.click('.card[data-id="b"] [data-a="arr"]'); await pg.wait_for_timeout(700)
    bb=[x for x in DAY['data']['items'] if x['id']=='b'][0]
    chk('도착 → done, 목록에서 빠짐, 다른 예약 그대로', bb['done'] and await names()==['늦은손님'] and len(DAY['data']['items'])==7)
    mf=await pg.evaluate("fetch('noshow.webmanifest').then(r=>r.json())")
    chk('따로 설치(manifest id·범위 noshow.html)', mf['id']=='noshow.html' and mf['scope']=='noshow')
    chk('가로 스크롤 없음', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
