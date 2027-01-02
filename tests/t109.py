# 통합관리 왼쪽 메뉴 설날(한옥) 모양(2027-01-01 사용자): 메뉴 버튼 그대로·본문 안 건드림·예약관리 "원래대로"를 누르면 메뉴도 같이 바뀜·2월 9일까지
import asyncio, json, os
from playwright.async_api import async_playwright
STORE=[{"id":"0134d989-757a-4b60-9cb3-93245de2cac8","name":"본점","is_hq":True,"role":"hq","can_pay":True}]
S={"ses":{"access_token":"t","refresh_token":"r","expires_at":1900000000,"user":{"email":"x@ilpum.invalid"}}}
ok=True; SH=os.environ.get('SHOT')
def ck(n,g,x=''):
  global ok; ok&=bool(g); print('OK  ' if g else 'FAIL',n,'' if g else x)
ST="""()=>{const V=e=>e&&e.getClientRects().length>0,n=document.getElementById('nav'),cs=getComputedStyle(n);return {on:document.documentElement.classList.contains('seol-nav'),res:document.documentElement.classList.contains('seol'),eave:V(document.querySelector('.seol-eave svg')),art:V(document.querySelector('.seol-pouch')),bg:cs.backgroundColor,body:getComputedStyle(document.body).backgroundColor,bar:getComputedStyle(document.querySelector('.bar')).backgroundColor,w:n.offsetWidth,sw:n.scrollWidth-n.clientWidth,
 btn:[...n.querySelectorAll('button')].filter(V).map(b=>b.textContent.trim()),hit:[...n.querySelectorAll('button')].filter(V).every(b=>{b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return b===t||b.contains(t)})}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    async def op(when,w=1500,h=900,pre='',hash='#res',dark=False):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':w,'height':h},color_scheme='dark' if dark else 'light'); pg=await c.new_page(); pg.er=[]; pg.on('pageerror',lambda e:pg.er.append(str(e))); await pg.clock.install(time=when)
      async def hd(r):
        u=r.request.url
        if 'localhost' in u: return await r.continue_()
        await r.fulfill(status=200,content_type='application/json',body=json.dumps(STORE if 'sch_my_stores' in u else []))
      await c.route('**/*',hd)
      await pg.add_init_script(f"if(top===window&&!sessionStorage.x){{sessionStorage.x=1;localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))});{pre}}}")
      await pg.goto('http://localhost:8765/index.html'+hash); await pg.clock.run_for(2500); await pg.wait_for_timeout(900); return pg
    N='2027-01-05T12:00:00+09:00'; OFF="localStorage.setItem('ilpum-seol2','off');"
    o=await op(N,pre=OFF); O=await o.evaluate(ST); ck('원래대로 고른 기기는 메뉴도 원래',not O['on'] and not O['eave'] and not O['art'] and O['bg']=='rgb(31, 77, 58)',O)
    pg=await op(N); v=await pg.evaluate(ST); ck('메뉴 한옥(처마·그림)',v['on'] and not v['res'] and v['eave'] and v['art'] and v['bg']=='rgb(241, 233, 217)',v)
    ck(f"메뉴 버튼 {len(O['btn'])}개 그대로·모두 눌림",v['btn']==O['btn'] and len(O['btn'])>5 and v['hit'],(O['btn'],v['btn'],v['hit'])); ck('폭·본문 그대로',v['w']==O['w'] and v['sw']<=0 and v['body']==O['body'] and v['bar']==O['bar'],(v,O))
    if SH: await pg.evaluate("document.getElementById('nav').scrollTop=0"); await pg.screenshot(path=SH+'/n_res.png')
    f=next(x for x in pg.frames if 'reserve.html' in x.url); await f.click('#tbMore'); await f.click('#seolBtn'); await pg.wait_for_timeout(300); v=await pg.evaluate(ST); ck('예약관리 "원래대로" → 메뉴도 원래',not v['on'] and v['bg']==O['bg'],v)
    await f.click('#tbMore'); await f.click('#seolBtn'); await pg.wait_for_timeout(300); v=await pg.evaluate(ST); ck('"한옥으로" → 메뉴도 한옥',v['on'] and v['eave'],v)
    m=pg.locator('#menu .mi').filter(has_text='근무'); await m.first.click(); await pg.clock.run_for(1500); await pg.wait_for_timeout(600); v=await pg.evaluate(ST); ck('다른 메뉴로 이동·펼침',v['hit'] and await pg.locator('#nav [aria-current=page]').count()>=1 and not pg.er,(v,pg.er))
    if SH: await pg.evaluate("document.getElementById('nav').scrollTop=0"); await pg.screenshot(path=SH+'/n_sch.png')
    await pg.click('#hideBtn'); await pg.clock.run_for(500); await pg.wait_for_timeout(400); ck('메뉴 숨기기',await pg.evaluate("document.body.classList.contains('nav-hidden')")); await pg.click('#tog'); await pg.wait_for_timeout(400); ck('다시 보이기',not await pg.evaluate("document.body.classList.contains('nav-hidden')"))
    for n,k in (('남색',dict(pre="localStorage.setItem('ilpum-theme','navy');")),('어두운 화면',dict(dark=True)),('낮은 창',dict(w=1268,h=600)),('높은 창',dict(w=1920,h=1080)),('휴대폰',dict(w=390,h=844))):
      pg=await op(N,hash='#dash',**k)
      if n=='휴대폰' and await pg.evaluate("document.body.classList.contains('nav-hidden')"): await pg.click('#tog'); await pg.clock.run_for(500); await pg.wait_for_timeout(400)
      v=await pg.evaluate(ST); ck(n,v['on'] and v['bg']=='rgb(241, 233, 217)' and v['hit'] and not pg.er,(v,pg.er))
      if SH: await pg.evaluate("document.getElementById('nav').scrollTop=0"); await pg.screenshot(path=f"{SH}/n_{k.get('w',0)}{'d' if k.get('dark') else 'n' if 'pre' in k else ''}.png")
    pg=await op('2027-02-09T23:30:00+09:00'); v=await pg.evaluate(ST); ck('2월 9일까지',v['on']); await pg.clock.run_for(41*60*1000); v=await pg.evaluate(ST); ck('2월 10일에 저절로 원래',not v['on'] and not v['eave'],v)
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
