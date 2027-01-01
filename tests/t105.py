# 크리스마스 테마 숨김(2027-01-01 사용자): 전에 켜 둔 기기에서도 모든 화면이 원래 테마, 단추 없음, 남색 고른 기기는 남색 유지
import asyncio, json, time
from playwright.async_api import async_playwright
S={"ses":{"access_token":"t","refresh_token":"r","expires_at":int(time.time())+3000,"user":{"email":"x@ilpum.invalid"}}}
STORE=[{"id":"0134d989-757a-4b60-9cb3-93245de2cac8","name":"본점","is_hq":True,"role":"hq","can_pay":True}]
async def main():
  ok=True
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    async def one(f,th):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':1400,'height':900}); pg=await c.new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)))
      async def h(r):
        u=r.request.url
        if 'localhost' in u: return await r.continue_()
        await r.fulfill(status=200,content_type='application/json',body=json.dumps(STORE if 'sch_my_stores' in u else []))
      await pg.route('**/*',h)
      await pg.add_init_script(f"localStorage.setItem('ilpum-theme-mode','xmas');localStorage.setItem('ilpum-fx','on');localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))});"+(f"localStorage.setItem('ilpum-theme','{th}')" if th else ''))
      await pg.goto('http://localhost:8765/'+f); await pg.wait_for_timeout(1500)
      v=await pg.evaluate("({w:document.documentElement.classList.contains('winter'),n:document.documentElement.classList.contains('th-navy'),art:[...document.querySelectorAll('.winter-art')].filter(e=>e.getClientRects().length).length,btn:[...document.querySelectorAll('#xmasToggle,#xmasFxToggle,#reserveFxToggle')].filter(e=>e.getClientRects().length).length})")
      import os
      if os.environ.get('SHOT'): await pg.screenshot(path=f"{os.environ['SHOT']}/x_{f[:-5]}_{th or 'base'}.png")
      await c.close(); return f,th,v,er
    for f,th,v,er in await asyncio.gather(*[one(f,th) for f in ['index.html','home.html','reserve.html','ilpum-schedule.html','pay.html','order.html','notice.html','board.html'] for th in ['','navy']]):
      g=not v['w'] and not v['art'] and not v['btn'] and v['n']==(th=='navy' and f!='home.html') and not er; ok&=g; print('OK  ' if g else 'FAIL',f,th or '기본','' if g else (v,er))
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
