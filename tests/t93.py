# 웨이팅 줄 waitbar.html (2026-12-21): 예약관리 웨이팅표와 같은 데이터, 가로로 길게(대기만 칩), 추가(T 자동, 다음 번호)·칩 누르면 입장·되돌리기,
# 저장은 서버 최신 표에 내 변경만 얹기, '항상 위' 버튼, 예약관리 웨이팅표에 '가로 줄' 링크 (가짜 서버)
import asyncio, json, time, datetime
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
TODAY=datetime.date.today().isoformat()
STORE={'waitlist':{'date':TODAY,'rows':[{'t':'36T','p':'3','done':True},{'t':'14T','p':'4','done':False},{'t':'7T','p':'2','done':False}]}}; POSTS=[]
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/sch_items' in u:
    if r.request.method=='POST': b=json.loads(r.request.post_data); POSTS.append(b); STORE[b['id']]=b['data']; return await r.fulfill(status=201,body='')
    return await J([{"data":STORE['waitlist']}] if 'id=eq.waitlist' in u else [])
  if '/rest/v1/res_days' in u: return await J([{"rev":1,"data":{"items":[]}}] if 'select=data' in u else [{"rev":1}])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':1100,'height':52}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: None)
    await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
    await pg.goto('http://localhost:8765/waitbar.html'); await pg.wait_for_timeout(1500)
    chips=lambda: pg.evaluate("[...document.querySelectorAll('.chip')].map(c=>c.textContent)")
    c=await chips(); chk('대기만 칩으로(입장한 1번 제외), 번호 그대로', c==['214T4명','37T2명'] and '2팀' in await pg.inner_text('#cnt'), c)
    chk('높이 52px 안에 다 보임(가로 스크롤 없음)', await pg.evaluate("document.documentElement.scrollHeight<=52 && document.documentElement.scrollWidth<=innerWidth"))
    await pg.fill('#inT','29 30'); await pg.press('#inT','Enter'); await pg.keyboard.type('6'); await pg.press('#inP','Enter'); await pg.wait_for_timeout(800)
    rows=STORE['waitlist']['rows']
    chk('추가 → 4번, T 자동, 기존 표에 이어 저장', len(rows)==4 and rows[3]=={'t':'29T 30T','p':'6','done':False} and rows[0]['done'], rows)
    await pg.click('.chip[data-i="1"]'); await pg.wait_for_timeout(700)
    chk('칩 누르면 입장(서버에도), 목록에서 빠짐', STORE['waitlist']['rows'][1]['done'] and '14T' not in ''.join(await chips()))
    await pg.click('#undoBtn'); await pg.wait_for_timeout(700)
    chk('되돌리기', not STORE['waitlist']['rows'][1]['done'] and '14T' in ''.join(await chips()))
    # 예약관리에서 그사이 추가된 줄은 지우지 않음(최신 표에 얹어 저장)
    STORE['waitlist']['rows'].append({'t':'5T','p':'2','done':False})
    await pg.fill('#inT','9'); await pg.press('#inT','Enter'); await pg.keyboard.type('3'); await pg.press('#inP','Enter'); await pg.wait_for_timeout(800)
    rows=STORE['waitlist']['rows']; chk('다른 기기에서 추가한 줄 보존', [r['t'] for r in rows][-2:]==['5T','9T'], [r['t'] for r in rows])
    chk('항상 위 버튼', await pg.locator('#pinBtn').count()==1)
    await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(700)
    chk('Alt+Q → 맨 앞 대기 입장', STORE['waitlist']['rows'][1]['done'])
    await pg.keyboard.press('Alt+KeyW'); await pg.wait_for_timeout(100)
    chk('Alt+W → 테이블 칸', await pg.evaluate("document.activeElement.id")=='inT')
    # 여러 번 되돌리기(Alt+Z): 두 팀 입장 → 두 번 되돌리기
    await pg.click('body'); await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(600); await pg.keyboard.press('Alt+KeyQ'); await pg.wait_for_timeout(600)
    done2=[r['done'] for r in STORE['waitlist']['rows']]
    await pg.keyboard.press('Alt+KeyZ'); await pg.wait_for_timeout(600); await pg.keyboard.press('Alt+KeyZ'); await pg.wait_for_timeout(600)
    d=[r['done'] for r in STORE['waitlist']['rows']]
    chk('Alt+Z 두 번 → 두 팀 모두 되돌림', sum(done2)-sum(d)==2, (done2,d))
    # 테이블만 쓴 칩 → 누르면 인원 채우기(입장 아님)
    STORE['waitlist']['rows'].append({'t':'11T','p':'','done':False}); await pg.evaluate("pull()"); await pg.wait_for_timeout(300)
    n=len(STORE['waitlist']['rows'])-1
    chk('빠진 칸 있는 칩은 점선·인원? 표시', await pg.locator(f'.chip.part[data-i="{n}"]').count()==1 and '인원?' in await pg.inner_text(f'.chip[data-i="{n}"]'))
    await pg.click(f'.chip[data-i="{n}"]'); await pg.wait_for_timeout(200)
    chk('누르면 입장 아니고 인원 칸으로', not STORE['waitlist']['rows'][n]['done'] and await pg.evaluate("document.activeElement.id")=='inP' and await pg.input_value('#inT')=='11T')
    await pg.keyboard.type('5'); await pg.press('#inP','Enter'); await pg.wait_for_timeout(700)
    rr=STORE['waitlist']['rows'][n]; chk('채운 뒤 저장(같은 번호, 새 줄 안 생김)', rr=={'t':'11T','p':'5','done':False} and len(STORE['waitlist']['rows'])==n+1, rr)
    # 칩이 많으면 휠·끌기로 좌우
    for k in range(12): STORE['waitlist']['rows'].append({'t':f'{20+k}T','p':'2','done':False})
    await pg.evaluate("pull()"); await pg.wait_for_timeout(300)
    await pg.mouse.move(400,26); await pg.mouse.wheel(0,400); await pg.wait_for_timeout(200)
    s1=await pg.evaluate("document.getElementById('list').scrollLeft")
    await pg.mouse.move(600,26); await pg.mouse.down(); await pg.mouse.move(300,26,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
    s2=await pg.evaluate("document.getElementById('list').scrollLeft")
    chk('휠·끌기로 좌우 넘김(끌어도 입장 안 됨)', s1>0 and s2>s1 and sum(r['done'] for r in STORE['waitlist']['rows'])==sum(d), (s1,s2))
    h=await pg.evaluate("[...document.querySelectorAll('.chip')].map(c=>{const r=c.getBoundingClientRect(),n=c.querySelector('.no').getBoundingClientRect();return n.top>=r.top&&n.bottom<=r.bottom}).every(Boolean)")
    chk('번호 동그라미가 칩 안에(겹침 없음)', h)
    # 창이 두 줄 높이면 칩이 다음 줄로(여러 줄)
    await pg.set_viewport_size({'width':1100,'height':100}); await pg.wait_for_timeout(300)
    tops=await pg.evaluate("[...new Set([...document.querySelectorAll('.chip')].map(c=>Math.round(c.getBoundingClientRect().top)))].length")
    chk('두 줄 높이 → 칩이 딱 2줄', tops==2, tops)
    clip=await pg.evaluate("(()=>{const L=document.getElementById('list').getBoundingClientRect();return [...document.querySelectorAll('.chip')].every(c=>{const r=c.getBoundingClientRect();return r.top>=L.top-1&&r.bottom<=L.bottom+1})})()")
    chk('두 줄일 때 위아래 안 잘림', clip)
    await pg.mouse.move(400,50); await pg.mouse.wheel(0,400); await pg.wait_for_timeout(200)
    chk('두 줄이어도 휠로 좌우 넘김', await pg.evaluate("document.getElementById('list').scrollLeft")>0)
    await pg.set_viewport_size({'width':1100,'height':52}); await pg.wait_for_timeout(200)
    STORE['waitlist']={'date':'2000-01-01','rows':[{'t':'1T','p':'1','done':False}]}
    await pg.reload(); await pg.wait_for_timeout(1200)
    chk('날짜 바뀌면 비어 있음', await pg.locator('.chip').count()==0)
    chk('오류 없음', not errs, errs)
    # exe 안(?app=1 + webview): 검은 되돌리기 알림 대신 ↶ 버튼
    STORE['waitlist']={'date':await pg.evaluate('todayStr()'),'rows':[{'t':'3T','p':'2','done':False},{'t':'4T','p':'2','done':False}]}
    p3=await ctx.new_page(); await p3.route_web_socket(f'wss://{NEW}/**',lambda ws: None)
    await p3.add_init_script("window.chrome=window.chrome||{}; window.chrome.webview={postMessage(){},addEventListener(){}};")
    await p3.goto('http://localhost:8765/waitbar.html?app=1'); await p3.wait_for_timeout(1500)
    await p3.click('.chip[data-i="0"]'); await p3.wait_for_timeout(500)
    chk('exe: 입장해도 검은 알림 안 뜸, ↶ 버튼 보임', not await p3.locator('#undo').is_visible() and await p3.locator('#undoMini').is_visible())
    await p3.click('#undoMini'); await p3.wait_for_timeout(600)
    chk('exe: ↶ 누르면 되돌림·버튼 숨김', not STORE['waitlist']['rows'][0]['done'] and not await p3.locator('#undoMini').is_visible(), STORE['waitlist']['rows'])
    chk('일반 화면엔 ↶ 버튼 없음', not await pg.locator('#undoMini').is_visible())
    await p3.close()
    # 예약관리 웨이팅표에 '가로 줄' 링크
    p2=await ctx.new_page(); await p2.route_web_socket(f'wss://{NEW}/**',lambda ws: None); await p2.goto('http://localhost:8765/reserve.html'); await p2.wait_for_timeout(1500)
    await p2.click('#wlBtn'); await p2.wait_for_timeout(300)
    chk('예약관리 웨이팅표에 가로 줄 링크', await p2.get_attribute('#wlPad a.wlbar','href')=='waitbar.html')
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
