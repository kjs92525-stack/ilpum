# 설날 테마(2027-01-01 사용자): 예약관리만 · 기본 한옥 · 쪽빛·대추색·옥색·원래 색 고르기(기기 저장) · 2027-02-09 까지만 · 다른 화면엔 없음 · 머리줄 두 줄 유지
import asyncio, json, os, sys
from playwright.async_api import async_playwright
STORE=[{"id":"0134d989-757a-4b60-9cb3-93245de2cac8","name":"본점","is_hq":True,"role":"hq","can_pay":True}]
ok=True
def ck(n,g,x=''):
  global ok; ok&=bool(g); print('OK  ' if g else 'FAIL',n,'' if g else x)
async def main():
  SH=os.environ.get('SHOT')
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    async def op(f,when,w=1268,h=836,pre='',dark=False,ses=True):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':w,'height':h},color_scheme='dark' if dark else 'light'); pg=await c.new_page(); pg.er=[]; pg.on('pageerror',lambda e:pg.er.append(str(e)))
      await pg.clock.install(time=when)
      S={"ses":{"access_token":"t","refresh_token":"r","expires_at":1900000000,"user":{"email":"x@ilpum.invalid"}}}
      async def hd(r):
        u=r.request.url
        if 'localhost' in u: return await r.continue_()
        await r.fulfill(status=200,content_type='application/json',body=json.dumps(STORE if 'sch_my_stores' in u else []))
      await pg.route('**/*',hd)
      if ses: await pg.add_init_script(f"if(!localStorage.getItem('ilpum-fr-conf')){{localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))});{pre}}}")
      await pg.goto('http://localhost:8765/'+f); await pg.clock.run_for(1500); await pg.wait_for_timeout(500); return pg
    st="({on:document.documentElement.classList.contains('seol'),v:document.documentElement.dataset.seol||'',art:[...document.querySelectorAll('.seol-art')].filter(e=>e.getClientRects().length).length,btn:!!(document.querySelector('#seolBtn')||{getClientRects:()=>[]}).getClientRects().length,bg:getComputedStyle(document.body).backgroundColor,panel:(document.querySelector('.panel')?getComputedStyle(document.querySelector('.panel')).backgroundColor:''),h:(document.querySelector('header')||{}).offsetHeight})"
    IND='rgb(44, 74, 110)'; HAN='rgb(233, 223, 203)'; eav="document.querySelectorAll('.seol-band svg').length"
    pg=await op('reserve.html','2027-01-01T20:00:00+09:00'); v=await pg.evaluate(st)
    ck('오늘 기본 한옥(처마 그림)',v['on'] and v['v']=='hanok' and v['bg']==HAN and await pg.evaluate(eav)==1 and v['art']>=2 and v['btn'],v); ck('머리줄 두 줄(140 이하)',v['h']<=140,v)
    if SH: await pg.screenshot(path=SH+'/s_in.png')
    for name,val,bg in [('대추색','jujube','rgb(138, 58, 58)'),('옥색','jade','rgb(59, 122, 115)'),('쪽빛','indigo',IND),('한옥','hanok',HAN)]:
      await pg.click('#seolBtn'); 
      if SH and val=='jujube': await pg.screenshot(path=SH+'/s_menu.png')
      await pg.click(f'#seolMenu button:has-text("{name}")'); v=await pg.evaluate(st); ck(name+' 바꾸기',v['v']==val and v['bg']==bg and await pg.is_hidden('#seolMenu') and await pg.evaluate(eav)==(1 if val=='hanok' else 0),v)
    await pg.click('#seolBtn'); await pg.click('#seolMenu button:has-text("원래 색")'); v=await pg.evaluate(st); ck('원래 색(장식 없음·단추는 남음)',not v['on'] and not v['art'] and v['btn'] and v['bg']=='rgb(238, 241, 239)',v)
    await pg.reload(); await pg.clock.run_for(1500); await pg.wait_for_timeout(300); v=await pg.evaluate(st); ck('새로고침해도 고른 색 유지',not v['on'] and v['btn'],v)
    ck('오류 없음',not pg.er,pg.er)
    pg=await op('reserve.html','2027-02-09T23:30:00+09:00'); v=await pg.evaluate(st); ck('2월 9일 밤까지 켜짐',v['on'],v)
    await pg.clock.run_for(41*60*1000); v=await pg.evaluate(st); ck('켜 둔 화면도 2월 10일 되면 저절로 꺼짐',not v['on'] and not v['art'] and not v['btn'],v)
    pg=await op('reserve.html','2027-01-05T12:00:00+09:00',pre="localStorage.setItem('ilpum-theme','navy');"); v=await pg.evaluate(st); ck('남색 고른 기기도 한옥(밝은 판)',v['on'] and v['bg']==HAN and v['panel']=='rgb(255, 254, 250)',v)
    if SH: await pg.screenshot(path=SH+'/s_navy.png')
    pg=await op('reserve.html','2027-02-20T12:00:00+09:00',pre="localStorage.setItem('ilpum-theme','navy');"); v=await pg.evaluate(st); ck('끝나면 남색 테마로 복귀',not v['on'] and v['panel']!='rgb(255, 254, 250)',v)
    pg=await op('reserve.html','2027-01-05T12:00:00+09:00',dark=True); v=await pg.evaluate(st); ck('어두운 화면 기기',v['bg']==HAN and v['panel']=='rgb(255, 254, 250)',v)
    for w,h in [(390,844),(1024,768),(1920,1000)]:
      pg=await op('reserve.html','2027-01-05T12:00:00+09:00',w,h); v=await pg.evaluate(st); ck(f'{w}폭',v['on'] and v['btn'] and not pg.er and v['h']<=140,v); print('   머리줄',v['h'])
      if SH: await pg.screenshot(path=f'{SH}/s_{w}.png')
    pg=await op('reserve.html','2027-01-05T12:00:00+09:00'); await pg.emulate_media(media='print'); ck('인쇄에는 장식 없음',(await pg.evaluate(st))['art']==0 and (await pg.evaluate(st))['bg']!=HAN)
    for f in ['index.html','home.html','ilpum-schedule.html','pay.html','order.html','notice.html','board.html','display.html']:
      pg=await op(f,'2027-01-05T12:00:00+09:00'); v=await pg.evaluate(st); ck(f+' 그대로',not v['on'] and not v['art'] and not v['btn'],v)
    if SH:
      pg=await op('reserve.html','2027-01-05T12:00:00+09:00',ses=False); await pg.screenshot(path=SH+'/s_login.png')
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
