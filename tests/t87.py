# 예약관리 웨이팅 관리표(2026-12-20): 오른쪽 위 '웨이팅' → 포스트잇 표(번호·테이블·인원), 쓰면 다음 번호 자동, 번호 누르면 줄 긋기,
# 서버(sch_items cfg waitlist) 저장·다시 열어도 그대로·열림 기억, 많으면 스크롤, 닫기 (가짜 서버)
import asyncio, json, time
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
STORE={}; POSTS=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/sch_items' in u:
    if r.request.method=='POST':
      b=json.loads(r.request.post_data or '{}'); POSTS.append(b); STORE[b.get('id')]=b.get('data'); return await r.fulfill(status=201,body='')
    if 'id=eq.waitlist' in u: return await J([{"data":STORE['waitlist']}] if 'waitlist' in STORE else [])
    return await J([])
  if '/rest/v1/res_days' in u:
    if r.request.method=='GET': return await J([{"rev":3,"data":{"items":[]}}] if 'select=data' in u else [{"rev":3}])
    return await J([{"rev":4}])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':1366,'height':800}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: None)
    await ctx.add_init_script(f"try{{ if(!localStorage.getItem('ilpum-fr-conf')) localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))}); }}catch(e){{}}")
    await pg.goto('http://localhost:8765/reserve.html'); await pg.wait_for_timeout(2000)
    chk('오른쪽 위 웨이팅 버튼, 처음엔 표 닫힘', await pg.locator('#wlBtn').is_visible() and not await pg.locator('#wlPad').is_visible())
    await pg.click('#wlBtn'); await pg.wait_for_timeout(300)
    pad=await pg.locator('#wlPad').bounding_box()
    chk('누르면 오른쪽 위에 포스트잇 표', await pg.locator('#wlPad').is_visible() and pad['x']+pad['width']>1300 and pad['y']<200, pad)
    chk('처음엔 1번 빈 줄 하나', await pg.locator('#wlPad .wlr').count()==1 and (await pg.locator('#wlPad .wlno').first.inner_text())=='1')
    await pg.fill('#wlPad input[data-i="0"][data-k="t"]','36'); await pg.wait_for_timeout(100)
    chk('쓰면 2번 줄 자동 추가', await pg.locator('#wlPad .wlr').count()==2 and (await pg.locator('#wlPad .wlno').nth(1).inner_text())=='2')
    await pg.press('#wlPad input[data-i="0"][data-k="t"]','Enter'); await pg.keyboard.type('3')
    chk('테이블 숫자 뒤에 T 자동(36 → 36T)', await pg.input_value('#wlPad input[data-i="0"][data-k="t"]')=='36T')
    await pg.press('#wlPad input[data-i="0"][data-k="p"]','Enter'); await pg.keyboard.type('14'); await pg.press('#wlPad input[data-i="1"][data-k="t"]','Enter'); await pg.keyboard.type('4+6')
    await pg.wait_for_timeout(1200)
    d=STORE.get('waitlist') or {}
    chk('서버에 저장(번호 순서·테이블·인원)', [(r['t'],r['p']) for r in d.get('rows',[])]==[('36T','3'),('14T','4+6')], d)
    chk('버튼에 대기 2팀', '2' in await pg.inner_text('#wlBtn') and '대기 2팀' in await pg.inner_text('#wlPad .wlh'))
    await pg.click('#wlPad .wlno >> nth=0'); await pg.wait_for_timeout(400)
    chk('번호 누르면 줄 긋기(입장 완료)', 'done' in (await pg.locator('#wlPad .wlr').first.get_attribute('class')) and STORE['waitlist']['rows'][0]['done'] and '대기 1팀' in await pg.inner_text('#wlPad .wlh'))
    ln=await pg.evaluate("(()=>{const r=document.querySelector('#wlPad .wlr.done'),a=getComputedStyle(r,'::after'),rb=r.getBoundingClientRect();return [a.content!=='none', parseFloat(a.borderTopWidth)>=2, a.top]})()")
    chk('입장한 줄은 글씨 가운데를 가로지르는 줄', ln[0] and ln[1], ln)
    await pg.reload(); await pg.wait_for_timeout(2000)
    chk('다시 열어도 표가 떠 있고 내용 그대로', await pg.locator('#wlPad').is_visible() and await pg.input_value('#wlPad input[data-i="1"][data-k="p"]')=='4+6')
    for i in range(2,18):
      await pg.fill(f'#wlPad input[data-i="{i}"][data-k="t"]',f'{i+1}T'); await pg.wait_for_timeout(30)
    m=await pg.evaluate("(()=>{const b=document.querySelector('#wlPad .wlbody'),p=document.getElementById('wlPad');return [b.scrollHeight>b.clientHeight+5, p.getBoundingClientRect().height<=innerHeight*.47]})()")
    chk('많아지면 표 안에서 스크롤(현황 안 가림)', m==[True,True], m)
    chk('번호 1부터 쭉(19번 빈 줄까지)', (await pg.locator('#wlPad .wlno').last.inner_text())=='19')
    # 길 때 70번 넘게: 칸 계속 늘어나고, 다시 그려도 스크롤이 위로 안 튐
    for i in range(18,75):
      await pg.fill(f'#wlPad input[data-i="{i}"][data-k="t"]',f'{i+1}T')
    st=await pg.evaluate("document.querySelector('#wlPad .wlbody').scrollTop")
    chk('76번 칸까지 늘어나고 스크롤이 아래에 머묾', (await pg.locator('#wlPad .wlno').last.inner_text())=='76' and st>1000, st)
    await pg.wait_for_timeout(900)
    chk('75팀 서버 저장', len(STORE['waitlist']['rows'])==75)
    # 단축키: Alt+Q = 가장 앞 대기 입장 완료(1번은 이미 완료 → 2번), Alt+W = 닫기/열기
    await pg.locator('#wlPad .wlbody').click(position={'x':5,'y':5}); await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(300)
    chk('Alt+Q → 가장 앞 대기(2번) 입장 완료', 'done' in (await pg.locator('#wlPad .wlr').nth(1).get_attribute('class')))
    await pg.keyboard.press('Alt+KeyW'); await pg.wait_for_timeout(200)
    chk('Alt+W → 닫기', not await pg.locator('#wlPad').is_visible())
    await pg.keyboard.press('Alt+KeyW'); await pg.wait_for_timeout(300)
    chk('Alt+W → 다시 열기', await pg.locator('#wlPad').is_visible())
    await pg.click('#wlPad [data-wl="close"]'); await pg.wait_for_timeout(200)
    chk('닫기', not await pg.locator('#wlPad').is_visible() and await pg.get_attribute('#wlBtn','aria-pressed')=='false')
    await pg.set_viewport_size({'width':390,'height':844}); await pg.click('#wlBtn'); await pg.wait_for_timeout(300)
    bb=await pg.locator('#wlPad').bounding_box()
    chk('폰에서도 화면 안에', bb['x']>=0 and bb['x']+bb['width']<=390, bb)
    # 어제 날짜로 저장된 웨이팅은 오늘 열면 비어 있음(1번부터)
    # 빈 줄 없애기(가운데 빈 줄 → 버튼 → 당겨짐, 서버 저장)
    TODAY_WL=await pg.evaluate('wlToday()')
    STORE['waitlist']={'date':TODAY_WL,'rows':[{'t':'1T','p':'2','done':True},{'t':'','p':'','done':False},{'t':'3T','p':'4','done':False},{'t':'','p':'','done':False},{'t':'5T','p':'','done':False}]}
    await pg.evaluate("wlToggle(true)"); await pg.wait_for_timeout(300); await pg.evaluate("wlPull()"); await pg.wait_for_timeout(800)
    chk('빈 줄 있으면 \'빈 줄 없애기\' 버튼', await pg.locator('#wlPad [data-wl="gap"]').count()==1)
    await pg.click('#wlPad [data-wl="gap"]'); await pg.wait_for_timeout(500)
    rr=STORE['waitlist']['rows']; chk('빈 줄 없어지고 순서 유지·저장', [r['t'] for r in rr]==['1T','3T','5T'] and rr[0]['done'], rr)
    chk('다 지우면 버튼 사라짐', await pg.locator('#wlPad [data-wl="gap"]').count()==0)
    STORE['waitlist']={'date':'2000-01-01','rows':[{'t':'9T','p':'2','done':False}]}
    await pg.evaluate("wlPull()"); await pg.wait_for_timeout(400)
    chk('날짜 바뀌면 자동 초기화', await pg.locator('#wlPad .wlr').count()==1 and await pg.input_value('#wlPad input[data-i="0"][data-k="t"]')=='')
    r=await pg.evaluate("['29 30','29,30','룸1','36T','12번','7'].map(wlT)")
    chk('T 붙이는 규칙(29 30→29T 30T, 룸1·36T·12번 그대로)', r==['29T 30T','29T,30T','룸1','36T','12번','7T'], r)
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
if __name__=="__main__": asyncio.run(main())
