# 통합관리(index.html) 안 예약관리: 왼쪽 메뉴를 누른 뒤(바깥에 키 초점)에도 Alt+W 웨이팅표 열기/닫기, Alt+Q 입장 완료 (가짜 서버)
import asyncio, json, sys
sys.path.insert(0,'tests')
import t87
from playwright.async_api import async_playwright
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':1400,'height':850}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',t87.handler)
    await ctx.add_init_script(f"try{{ if(!localStorage.getItem('ilpum-fr-conf')) localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(t87.S))}); }}catch(e){{}}")
    t87.STORE['waitlist']={'date':__import__('datetime').date.today().isoformat(),'rows':[{'t':'36T','p':'3','done':False},{'t':'14T','p':'2','done':False}]}
    await pg.goto('http://localhost:8765/index.html#res'); await pg.wait_for_timeout(3500)
    fr=None
    for f in pg.frames:
      if f.url.endswith('reserve.html') or 'reserve.html' in f.url: fr=f
    chk('예약관리 화면 열림', fr is not None, [f.url for f in pg.frames])
    await pg.mouse.click(5,400)   # 바깥(통합관리) 쪽을 눌러 키 초점이 바깥에
    await pg.keyboard.press('Alt+KeyW'); await pg.wait_for_timeout(500)
    chk('바깥에서 Alt+W → 웨이팅표 열림', await fr.locator('#wlPad').is_visible())
    await pg.mouse.click(5,400); await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(400)
    chk('바깥에서 Alt+Q → 1번 입장 완료', 'done' in (await fr.locator('#wlPad .wlr').first.get_attribute('class')))
    await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(1000)
    dn=lambda: fr.evaluate("WL.rows.map(r=>r.done)")
    chk('Alt+Q 한 번 더 → 둘 다 입장, 입장 시각 저장', await dn()==[True,True] and all(r.get('x') for r in t87.STORE['waitlist']['rows']), t87.STORE['waitlist'])
    await pg.mouse.click(5,400); await pg.keyboard.press('Alt+KeyZ'); await pg.wait_for_timeout(300)
    chk('바깥에서 Alt+Z → 최근 것(2번)부터 되돌림', await dn()==[True,False])
    await fr.locator('#wlPad input').first.click(); await pg.keyboard.press('Alt+KeyZ'); await pg.wait_for_timeout(1000)
    chk('웨이팅표 안에서 Alt+Z → 1번도 되돌림, 서버 저장', await dn()==[False,False] and not any(r['done'] for r in t87.STORE['waitlist']['rows']))
    await pg.mouse.click(5,400); await pg.keyboard.press('Alt+KeyW'); await pg.wait_for_timeout(300)
    chk('바깥에서 Alt+W → 닫힘', not await fr.locator('#wlPad').is_visible())
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
