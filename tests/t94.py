# 폰 앱 3개(예약금·전화예약·미도착): 로그인 안 된 폰(아이폰 홈 화면 앱은 저장소가 따로)에서 앱 안에서 바로 로그인 → 자동 로그인, 비밀번호 저장 안 함 (가짜 서버)
import asyncio, json, time
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; SENT=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o,s=200: r.fulfill(status=s,content_type='application/json',body=json.dumps(o))
  if 'grant_type=password' in u:
    b=json.loads(r.request.post_data); SENT.append(b)
    return await J({"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":b['email']}} if b['password']=='right-pw' else {"error":"x"},200 if b['password']=='right-pw' else 400)
  if '/rpc/sch_my_stores' in u: return await J([{"id":"h","name":"일품집 본점","is_hq":True,"role":"hq"}])
  await J([])
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    for f in ('deposit','callin','noshow'):
      ctx=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
      await ctx.route('**/*',handler); await pg.goto(f'http://localhost:8765/{f}.html'); await pg.wait_for_selector('#lgF')
      chk(f+': 앱 안에 로그인 칸, 통합관리로 안 보냄', await pg.locator('#main a[href="index.html"]').count()==0)
      await pg.fill('#lgId','ilpum'); await pg.fill('#lgPw','bad'); await pg.click('#lgB'); await pg.wait_for_function("document.getElementById('lgE').textContent")
      chk(f+': 틀리면 안내', '맞지 않아요' in await pg.inner_text('#lgE') and await pg.is_enabled('#lgB'))
      await pg.fill('#lgPw','right-pw'); await pg.click('#lgB'); await pg.wait_for_selector('#lgF',state='detached'); await pg.wait_for_timeout(700)
      ls=await pg.evaluate("JSON.stringify(localStorage)")
      chk(f+': 맞으면 그 앱 그대로 열림', f in pg.url and '본점' in await pg.inner_text('#ttl') and await pg.locator('#lgF').count()==0, pg.url)
      chk(f+': 토큰만 저장(비밀번호 없음), 아이디 변환', 'right-pw' not in ls and 'refresh_token' in ls and SENT[-1]['email']=='ilpum@ilpum.invalid')
      await pg.reload(); await pg.wait_for_timeout(700); chk(f+': 다시 켜면 자동 로그인', await pg.locator('#lgF').count()==0)
      chk(f+': 오류 없음', not errs, errs)
      if f=='deposit': 
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_selector('#lgF'); await pg.screenshot(path='/tmp/claude-0/s/891019995268/scratchpad/lg.png') if __import__('os').path.isdir('/tmp/claude-0/s/891019995268/scratchpad') else None
      await ctx.close()
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
