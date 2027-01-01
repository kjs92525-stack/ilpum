# 설정 → 구글 드라이브 자동 백업(2027-01-01 사용자): 연결 상태·코드 복사·본사만, 직영점 급여가 든 파일 복원. 구글 코드 자체는 backup_gs.js 로 같이 검사
import asyncio, json, time, os, subprocess
from playwright.async_api import async_playwright
DIST=os.environ.get('DIST','/home/user/ilpum/dist')
URL='https://bdqcrbnbuoujozlpttbe.supabase.co'; BON='0134d989-757a-4b60-9cb3-93245de2cac8'; F1='ad2ffdae-f76b-44cd-a6c6-58514c4e4638'
BK=[]; BS={'on':False}; WHO={'v':'hq'}; CALLS=[]; ITEMS_FOR=[]; RESTORED=[]; NEWROWS={}
STORES={'hq':[{"id":BON,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True,"staff_id":None},{"id":F1,"name":"가맹점 1","is_hq":False,"role":"hq","can_pay":False,"staff_id":None}],
        'owner':[{"id":F1,"name":"가맹점 1","is_hq":False,"role":"owner","can_pay":True,"staff_id":None}]}
async def handler(r):
  u=r.request.url; m=r.request.method; h=r.request.headers
  if 'jsdelivr' in u: return await r.abort()
  if not u.startswith(URL): return await r.continue_()
  J=lambda o,st=200: r.fulfill(status=st,content_type='application/json',body=json.dumps(o))
  if '/auth/v1/token' in u:
    b=json.loads(r.request.post_data); WHO['v']='hq' if b['email']=='ilpum@ilpum.invalid' else 'owner'
    return await J({"access_token":"at","refresh_token":"rt","expires_at":int(time.time())+3600,"user":{"id":"u","email":b['email']}})
  if '/rpc/backup_' in u:
    fn=u.split('/rpc/')[1]; BK.append(fn)
    if fn=='backup_key_new': return await J('ab'*32)
    if fn=='backup_off': BS.clear(); BS.update({"on":False}); return await J('ok')
    return await J(BS)
  if '/rpc/sch_my_stores' in u: return await J(STORES[WHO['v']])
  if '/functions/v1/create-account' in u:
    b=json.loads(r.request.post_data); CALLS.append((b,h.get('authorization')))
    if b['id']=='dup': return await J({"error":"이미 있는 아이디예요"},409)
    return await J({"ok":True})
  if '/rest/v1/res_days' in u and m=='GET': return await J([{"store_id":BON,"id":"2026-10-01","data":{"items":[{"name":"손님"}]},"rev":3}])
  if '/rest/v1/res_days' in u and m=='POST': RESTORED.append(('res_days',u,json.loads(r.request.post_data),h.get('prefer'))); return await r.fulfill(status=201,body='')
  if '/rest/v1/board_msgs' in u and m=='POST': RESTORED.append(('board_msgs',)); return await r.fulfill(status=201,body='')
  if any(t in u for t in ('/rest/v1/wh_items','/rest/v1/wh_orders','/rest/v1/board_notices','/rest/v1/board_msgs')) and m=='GET': return await J([])
  if '/sch_items' in u:
    if m=='POST': RESTORED.append(('sch_items',u,json.loads(r.request.post_data),h.get('prefer'))); return await r.fulfill(status=201,body='')
    if 'offset=' in u: return await J([{"store_id":BON,"kind":"cfg","id":"positions","data":[{"name":"홀"}],"deleted":False,"updated_at":"2026-09-30T00:00:00Z"}])
    if 'updated_at=gt' in u: return await J([])
    ITEMS_FOR.append(u.split('store_id=eq.')[1][:36] if 'store_id=eq.' in u else '')
    return await J([{"kind":"cfg","id":"positions","data":[{"name":"홀","color":"#2F6B3F","req":[0]*7}],"deleted":False,"updated_at":"2026-09-30T00:00:00Z"}])
  if '/rpc/' in u or '/sch_summaries' in u: return await J([])
  await r.fulfill(status=404,body='{}')
async def login(pg,uid):
  await pg.goto(f'file://{DIST}/ilpum-schedule.html'); await pg.wait_for_timeout(600)
  await pg.fill('#lgEmail',uid); await pg.fill('#lgPw','pw12345678'); await pg.press('#lgPw','Enter'); await pg.wait_for_timeout(1200)
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print(('OK  ' if c else 'FAIL'),n,'' if c else x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':1200,'height':900}); await ctx.grant_permissions(['clipboard-read','clipboard-write']); pg=await ctx.new_page(); errs=[]; dl=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog',lambda d:(dl.append(d.message),asyncio.ensure_future(d.accept()))); await pg.route('**/*',handler); await login(pg,'ilpum')
    txt=lambda: pg.inner_text('#gbk')
    async def view(): await pg.evaluate("APP.gbk=undefined;APP.view='set';render()"); await pg.wait_for_timeout(400)
    await view(); chk('처음: 연결 안 됨 + 순서 펼쳐짐','아직 연결 안 됨' in await txt() and await pg.is_visible('[data-a="gbkcopy"]'),await txt()); SH=os.environ.get('SHOT')
    if SH: await pg.locator('#gbk').screenshot(path=SH+'/gbk1.png')
    await pg.click('[data-a="gbkcopy"]'); await pg.wait_for_timeout(300)
    code=await pg.evaluate("navigator.clipboard.readText().catch(()=>'')")
    if not code: code=await pg.evaluate("BACKUP_GS.replace('__URL__',Conf.url).replace('__ANON__',Conf.key).replace('__KEY__','ab'.repeat(32))"); print('   (이 환경은 붙여넣기를 못 읽어 만든 코드로 확인)')
    open('/tmp/bk_code.js','w',encoding='utf-8').write(code)
    chk('복사한 코드: 주소·비밀 값 채워짐, 문법 맞음, start 가 맨 앞','ab'*32 in code and URL in code and '__' not in code.replace('__proto__','') and subprocess.run(['node','--check','/tmp/bk_code.js']).returncode==0 and code.index('function start(')<code.index('function daily('),code[:200])
    chk('화면 글자·저장소에는 비밀 값 없음','ab'*32 not in await pg.inner_text('body') and 'ab'*32 not in await pg.evaluate("JSON.stringify(localStorage)"))
    iso=lambda h: time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime(time.time()-h*3600))
    BS.update({"on":True,"saved_at":iso(5),"saved":{"ok":True,"res":1234,"sch":50,"pay":7,"err":""}}); await view(); s=await txt(); chk('켜짐: 마지막 백업·건수','● 켜짐' in s and '1,234팀' in s and '급여 7건' in s and not await pg.is_visible('[data-a="gbkcopy"]'),s)
    if SH: await pg.locator('#gbk').screenshot(path=SH+'/gbk2.png')
    await pg.click('#gbk summary'); n=len(dl); await pg.click('[data-a="gbkcopy"]'); await pg.wait_for_timeout(200); chk('켜진 상태에서 다시 복사는 물어봄',len(dl)==n+1 and '끊기고' in dl[-1])
    BS.update({"saved_at":iso(60)}); await view(); chk('이틀 넘게 안 되면 빨간 글','백업이 멈췄어요' in await txt(),await txt())
    await pg.click('[data-a="gbkoff"]'); await pg.wait_for_timeout(400); chk('연결 끊기','backup_off' in BK and '아직 연결 안 됨' in await txt())
    o={"app":"ilpum","version":1,"tables":{"sch_items":[{"store_id":BON,"kind":"pay","id":"a","data":{}},{"store_id":F1,"kind":"pay","id":"b","data":{}},{"store_id":F1,"kind":"dc","id":"c","data":{}}],"res_days":[],"board_msgs":[]}}
    await pg.set_input_files('#bkFile',files=[{'name':'b.json','mimeType':'application/json','buffer':json.dumps(o).encode()}]); await pg.wait_for_timeout(900)
    got=[x['id'] for r in RESTORED if r[0]=='sch_items' for x in r[2]]; chk('드라이브 파일 복원: 못 쓰는 매장 급여만 건너뜀',got==['a','c'],got); chk('오류 없음',not errs,errs); await ctx.close()
    c2=await b.new_context(viewport={'width':390,'height':844}); p2=await c2.new_page(); await p2.route('**/*',handler); await login(p2,'ilpum'); await p2.evaluate("APP.view='set';render()"); await p2.wait_for_timeout(400); chk('휴대폰에서 옆으로 안 넘침',await p2.evaluate("(e=>e.scrollWidth<=e.clientWidth+1)(document.querySelector('#gbk'))")); await c2.close()
    c3=await b.new_context(); p3=await c3.new_page(); await p3.route('**/*',handler); await login(p3,'suseong'); await p3.evaluate("APP.view='set';render()"); await p3.wait_for_timeout(300); chk('점주에게는 안 보임',await p3.locator('#gbk').count()==0)
    await b.close()
  r=subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'backup_gs.js')],capture_output=True,text=True); print(r.stdout,r.stderr); ok&='전체 OK' in r.stdout
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
