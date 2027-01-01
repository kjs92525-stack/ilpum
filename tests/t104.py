# 예약 현황판(2027-01-01 사용자): 칸에서 바로 도착 체크 · 꾹 눌러 자리 이동(끌기/눌러 고르기/층 바꾸기/겹침 묻기/되돌리기). 지어낸 이름만
import asyncio, json, time, datetime, os
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; F1='0134d989-757a-4b60-9cb3-93245de2cac8'
T=(datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))).date().isoformat()
def R(i,n,tm,tb,**k): return {"id":i,"c":T,"u":1,"pp":"4","req":"","done":False,"name":n,"time":tm,"phone":"","tnote":"","tables":tb,**k}
IT=[R('a','가손님','18:00',['1']),R('b','나손님','18:30',['2'],req='10%'),R('c','다손님','18:00',['3','4']),R('d','라손님','18:00',['5']),R('e','마손님','18:30',['5']),R('f','바손님','18:00',['6'],req='예약금 5만원'),R('g','사손님','18:00',['11'],auto='new'),R('h','아손님','18:30',['12','13'],auto='chg',req='창가로 부탁드려요')]
PUT=[]
async def h(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":F1,"name":"본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/res_days' in u:
    if r.request.method!='GET': PUT.append(r.request.post_data); return await J([{"rev":4}])
    return await J([{"id":T,"rev":3,"data":{"items":IT}}] if 'select=data' in u else [{"rev":3}])
  return await J([])
S={"ses":{"access_token":"t","refresh_token":"r","expires_at":int(time.time())+3000,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,'' if c else x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    async def opn(**k):
      c=await b.new_context(timezone_id='Asia/Seoul',**k); pg=await c.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
      await pg.route('**/*',h); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: asyncio.ensure_future(ws.close()))
      await pg.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})")
      await pg.goto('http://localhost:8765/reserve.html'); await pg.wait_for_timeout(1500); await pg.evaluate("followNow=false;ui.t=1080;ui.floor=FLOORS.find(f=>floorHas(f,'1')).key;renderBoard()"); global MS; MS=await pg.evaluate('mvMs'); await pg.evaluate('mvMs=450'); return c,pg
    c,pg=await opn(viewport={'width':1500,'height':900}); D=os.environ.get('SHOT')
    tb=lambda n: pg.evaluate("n=>(items(ui.date).find(x=>x.name===n).tables||[]).join()",n)
    done=lambda n: pg.evaluate("n=>!!items(ui.date).find(x=>x.name===n).done",n)
    cell=lambda t: pg.locator(f'#boardPanel .cell[data-cell="{t}"]')
    async def mid(t): q=await cell(t).bounding_box(); return q['x']+q['width']*.6,q['y']+q['height']*.7
    async def hold(t): x,y=await mid(t); await pg.mouse.move(x,y); await pg.mouse.down(); await pg.wait_for_timeout(560)
    async def go(x,y): await pg.mouse.move(x,y,steps=6)
    if D: await pg.evaluate("saveItem(ui.date,{...editableItem(ui.date,'f'),done:true},null)"); await pg.screenshot(path=D+'/r1.png'); await pg.evaluate("saveItem(ui.date,{...editableItem(ui.date,'f'),done:false},null)")
    # ① 도착 체크
    await cell('1').locator('[data-arrck]').click(); await pg.wait_for_timeout(200)
    chk('칸의 네모를 누르면 도착, 창은 안 뜸', await done('가손님') and not await pg.evaluate("dlg.open"))
    chk('칸에 ✓ 도착, 왼쪽 목록도 체크', '✓ 도착' in await cell('1').inner_text() and await pg.evaluate("document.querySelector('[data-done=\"a\"]')?.checked!==false"))
    await pg.click('#toastAct'); await pg.wait_for_timeout(200); chk('되돌리기', not await done('가손님'))
    await cell('4').locator('[data-arrck]').click(); await pg.wait_for_timeout(200); chk('두 자리 예약은 한 번에 도착','✓ 도착' in await cell('3').inner_text() and '✓ 도착' in await cell('4').inner_text())
    await cell('4').locator('[data-arrck]').click(); await pg.wait_for_timeout(200); chk('한 번 더 누르면 해제', not await done('다손님'))
    x,y=await mid('1'); await pg.mouse.click(x,y); await pg.wait_for_timeout(200); chk('예약 하나뿐인 칸 → 바로 수정 창', await pg.evaluate("dlg.open") and await pg.input_value('#fName')=='가손님')
    if D: await pg.screenshot(path=D+'/r7.png')
    await pg.click('[data-farr]'); await pg.wait_for_timeout(150); chk('수정 창에서 도착 → 저장되고 창 닫힘', await done('가손님') and not await pg.evaluate("dlg.open")); await pg.mouse.click(x,y); await pg.click('[data-farr]'); await pg.wait_for_timeout(100); chk('다시 누르면 해제, 창은 그대로', not await done('가손님') and await pg.evaluate("dlg.open")); await pg.click('#dlgBody [data-d="add"]'); await pg.wait_for_timeout(150); chk('이 자리에 예약 추가', '예약 추가' in await pg.inner_text('#dlgBody h3') and await pg.input_value('#fTables')=='1' and await pg.input_value('#fName')==''); await pg.click('#dlgBody [data-d="close"]')
    await pg.evaluate("saveItem(ui.date,{...editableItem(ui.date,'a'),req:'예약금 4만원 확인필',sms:Date.now(),outT:'23:50'},null)"); await pg.mouse.click(x,y); await pg.fill('#fReq','예약금 4만원 확인필 창가'); await pg.click('[data-fdep="ok"]'); await pg.wait_for_timeout(150); v=[await pg.input_value('#fReq'),await pg.evaluate("editableItem(ui.date,'a').req")]; chk('수정 창 입금확인: 바로 저장, 적던 글 유지', all('입완' in z for z in v) and '창가' in v[0] and '창가' not in v[1] and await pg.locator('[data-fdep="ok"]').count()==0, v)
    await pg.click('#dlgBody [data-d="save"]'); await pg.wait_for_timeout(150); v=await pg.evaluate("(x=>[x.req,x.outT,!!x.sms])(editableItem(ui.date,'a'))"); chk('저장해도 나감·문자 표시 유지', '창가' in v[0] and v[1:]==['23:50',True], v)
    await pg.evaluate("saveItem(ui.date,{...editableItem(ui.date,'a'),outT:'',sms:undefined,req:''},null);saveItem(ui.date,{id:'k',c:ui.date,u:1,pp:'2',req:'',done:false,name:'점심손님',time:'12:00',phone:'',tnote:'',tables:['1']},null)"); await pg.mouse.click(x,y); await pg.wait_for_timeout(150); chk('예약 두 건인 칸은 테이블 창(도착 단추 있음)', await pg.locator('#dlgBody [data-parr]').count()==2)
    await pg.click('[data-parr="a"]'); await pg.wait_for_timeout(150); chk('테이블 창 도착', await done('가손님')); await pg.click('[data-parr="a"]'); await pg.click('#dlgBody [data-d="close"]'); await pg.evaluate("saveItem(ui.date,{...editableItem(ui.date,'k'),deleted:true},null)")
    x2,y2=await mid('7'); await pg.mouse.click(x2,y2); await pg.wait_for_timeout(150); chk('빈 칸은 예전처럼', await pg.locator('#dlgBody [data-add-t="7"]').count()==1); await pg.click('#dlgBody [data-d="close"]')
    # 확인 안 한 네이버 자동 입력
    chk('확인 안 한 예약만 확인 단추', await pg.locator('#boardPanel .ckok').count()==3 and await cell('11').locator('.ckok').count()==1 and await cell('1').locator('.ckok').count()==0)
    await cell('11').locator('.ckok').click(); await pg.wait_for_timeout(200); au=lambda n: pg.evaluate("n=>items(ui.date).find(x=>x.name===n).auto||''",n)
    chk('칸에서 바로 확인, 창은 안 뜸', await au('사손님')=='' and not await pg.evaluate("dlg.open") and await cell('11').locator('.ckok').count()==0 and not await done('사손님')); await pg.click('#toastAct'); await pg.wait_for_timeout(200); chk('확인 되돌리기', await au('사손님')=='new')
    x,y=await mid('13'); await pg.mouse.click(x,y-30); await pg.wait_for_timeout(200); await pg.click('[data-fauto]'); await pg.wait_for_timeout(200); chk('누르면 두 자리 모두 확인됨', await au('아손님')=='' and await pg.locator('#boardPanel .ckok').count()==1 and await pg.locator('[data-fauto]').count()==0); await pg.click('#dlgBody [data-d="close"]')
    # 예약 수정 창에서도 도착·확인 (적던 글자 유지)
    await pg.click('[data-row="g"] [data-edit]'); await pg.fill('#fReq','적던 글'); await pg.click('[data-farr]'); await pg.wait_for_timeout(150); v=[await done('사손님'),await pg.input_value('#fReq'),await pg.inner_text('[data-farr]'),await pg.evaluate("dlg.open")]; chk('수정 창 도착: 바로 저장, 적던 글 그대로', v==[True,'적던 글','✓ 도착',True], v)
    if D: await pg.screenshot(path=D+'/r4.png')
    await pg.click('[data-fauto]'); await pg.wait_for_timeout(150); chk('수정 창 확인', await au('사손님')=='' and await pg.locator('[data-fauto]').count()==0)
    await pg.click('[data-farr]'); await pg.wait_for_timeout(100); await pg.click('#dlgBody [data-d="save"]'); await pg.wait_for_timeout(200); v=await pg.evaluate("(x=>[x.req,!!x.done])(items(ui.date).find(x=>x.id==='g'))"); chk('이어서 저장', v==['적던 글',False], v)
    chk('새 예약 창에는 없음', await pg.evaluate("(openForm(null,'9'),document.querySelectorAll('.fst').length)")==0); await pg.click('#dlgBody [data-d="close"]')
    # 0.8초를 채워야 이동 (짧게·0.5초는 예전처럼 창)
    chk('누르는 시간 0.8초', MS==800, MS); await pg.evaluate("mvMs=800"); x,y=await mid('1'); await pg.mouse.move(x,y); await pg.mouse.down(); await pg.wait_for_timeout(500); v=[await pg.locator('#mvBar').count(),await pg.locator('.cell.mv-hold').count()]
    if D: await pg.screenshot(path=D+'/r6.png')
    await pg.mouse.up(); await pg.wait_for_timeout(200); chk('0.5초는 이동 아님(줄만 차오름), 떼면 예약 창', v==[0,1] and await pg.evaluate("dlg.open") and await pg.locator('.mv-hold').count()==0, v); await pg.click('#dlgBody [data-d="close"]')
    await pg.mouse.move(x,y); await pg.mouse.down(); await pg.wait_for_timeout(950); chk('0.8초면 이동 시작', await pg.locator('#mvBar').count()==1); await pg.mouse.up(); await pg.keyboard.press('Escape'); await pg.evaluate("mvMs=450")
    # ② 끌어서 이동
    await hold('1'); chk('꾹 누르면 이동 시작(안내·빈자리 표시)', await pg.is_visible('#mvBar') and '가손님' in await pg.inner_text('#mvBar') and await pg.locator('.cell.mv-ok').count()>3 and 'mv-ok' not in (await cell('2').get_attribute('class')))
    await go(*await mid('7'));
    if D: await pg.screenshot(path=D+'/r2.png')
    await pg.mouse.up(); await pg.wait_for_timeout(250); chk('빈자리에 놓으면 바로 옮김, 창 안 뜸', await tb('가손님')=='7' and not await pg.evaluate("dlg.open") and not await pg.locator('#mvBar,#mvGhost').count(), await tb('가손님'))
    await pg.click('#toastAct'); await pg.wait_for_timeout(200); chk('이동 되돌리기', await tb('가손님')=='1')
    # ③ 눌러서 고르기 · 그만두기
    await hold('3'); await pg.mouse.up(); await pg.wait_for_timeout(200); chk('제자리에서 떼면 고르기 상태', await pg.is_visible('#mvBar') and not await pg.evaluate("dlg.open"))
    x,y=await mid('8'); await pg.mouse.click(x,y); await pg.wait_for_timeout(200); chk('두 자리 예약은 누른 자리만 바뀜', await tb('다손님')=='8,4', await tb('다손님'))
    await hold('8'); await pg.mouse.up(); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150); chk('Esc 로 그만둠', not await pg.locator('#mvBar').count() and await tb('다손님')=='8,4')
    await hold('8'); await pg.mouse.up(); await pg.click('#mvBar [data-mvx]'); await pg.wait_for_timeout(150); chk('취소 단추', not await pg.locator('#mvBar').count())
    await hold('8'); await go(*await mid('4')); await pg.mouse.up(); await pg.wait_for_timeout(150); chk('같은 예약의 다른 자리에는 안 옮김', await tb('다손님')=='8,4')
    await hold('8'); await go(300,500); await pg.mouse.up(); await pg.wait_for_timeout(150); chk('판 밖에 놓으면 그대로', await tb('다손님')=='8,4' and not await pg.locator('#mvBar').count())
    # 칸 안이면 어디든(글자·네모 위도) 꾹 누르기, 네모는 안 눌린 걸로
    for sel in ['[data-arrck]','.cn','.no','.ci']:
      q=await cell('1').locator(sel).bounding_box(); await pg.mouse.move(q['x']+q['width']/2,q['y']+q['height']/2); await pg.mouse.down(); await pg.wait_for_timeout(560); v=await pg.is_visible('#mvBar'); await pg.mouse.up(); await pg.wait_for_timeout(120); w=await pg.locator('#mvBar').count(); await pg.keyboard.press('Escape'); chk('꾹 누르기 '+sel, v and w==1 and not await done('가손님'), [v,w])
    # ④ 다른 예약이 있는 자리
    await hold('1'); await go(*await mid('2')); await pg.mouse.up(); await pg.wait_for_timeout(250); chk('예약 있는 자리는 물어봄', '나손님' in await pg.inner_text('#dlgBody') and await tb('가손님')=='1')
    await pg.click('[data-d="mvswap"]'); await pg.wait_for_timeout(200); chk('서로 자리 바꾸기', await tb('가손님')=='2' and await tb('나손님')=='1')
    await pg.click('#toastAct'); await pg.wait_for_timeout(200); chk('바꾸기는 한 번에 되돌림', await tb('가손님')=='1' and await tb('나손님')=='2')
    await hold('1'); await go(*await mid('2')); await pg.mouse.up(); await pg.wait_for_timeout(200); await pg.click('#dlgBody [data-d="close"]'); chk('취소하면 그대로', await tb('가손님')=='1')
    # ⑤ 겹친 칸
    await hold('5'); await pg.mouse.up(); await pg.wait_for_timeout(200); chk('겹친 칸은 누구를 옮길지 물어봄', '누구를 옮길까요' in await pg.inner_text('#dlgBody')); await pg.click('[data-mvpick="e"]'); await pg.wait_for_timeout(150)
    x,y=await mid('9'); await pg.mouse.click(x,y); await pg.wait_for_timeout(200); chk('고른 예약만 옮겨 겹침 풀림', await tb('마손님')=='9' and await tb('라손님')=='5' and 'st-dup' not in await cell('5').get_attribute('class'))
    # ⑥ 다른 층
    o=await pg.evaluate("(()=>{ const f=FLOORS.find(f=>f.key!==ui.floor); return [f.key,floorTables(f).find(t=>!mvBusy({id:'',time:'18:00'},t).length)]; })()")
    await pg.evaluate("document.getElementById('toast').classList.remove('on')"); await pg.wait_for_timeout(400); await cell('6').scroll_into_view_if_needed(); await hold('6'); q=await pg.locator(f'#mvBar [data-floor="{o[0]}"]').bounding_box(); await go(q['x']+10,q['y']+10); await pg.wait_for_timeout(500); await go(*await mid(o[1])); await pg.mouse.up(); await pg.wait_for_timeout(200); chk('층 단추 위로 끌면 층이 바뀌고 그 층에 놓음', await tb('바손님')==o[1], [o,await tb('바손님')])
    await pg.wait_for_timeout(900); chk('서버에 저장 보냄', PUT and '"바손님"' in json.dumps(json.loads(PUT[-1]),ensure_ascii=False))
    # 끝으로 끌면 스크롤
    await pg.evaluate("ui.floor=FLOORS.find(f=>floorHas(f,'1')).key;renderBoard();document.getElementById('boardPanel').scrollTop=0;document.getElementById('toast').classList.remove('on')"); await pg.wait_for_timeout(300)
    await hold('5'); await pg.mouse.up(); await pg.keyboard.press('Escape'); await hold('5'); q=await pg.evaluate("(()=>{ const e=document.querySelector('#boardPanel .cell[data-cell=\"30\"]'); return [e.getBoundingClientRect().top,innerHeight]; })()")
    await go(700,890); await pg.wait_for_timeout(700)
    if D: await pg.screenshot(path=D+'/r2.png')
    q2=await pg.evaluate("document.querySelector('#boardPanel .cell[data-cell=\"30\"]').getBoundingClientRect().top"); chk('아래 끝으로 끌면 스크롤됨', q2<q[0]-40 or q[0]<q[1]-60,[q,q2]); await go(*await mid('30')); await pg.mouse.up(); await pg.wait_for_timeout(200); chk('스크롤 뒤에도 놓은 자리로', await tb('라손님')=='30', await tb('라손님'))
    # ⑦ 앞날은 체크 칸 없음
    await pg.evaluate("(()=>{ const d=ds(new Date(Date.now()+864e5)); days[d]={items:[{...items(ui.date)[0],id:'z',name:'내일손님',tables:['1']}],rev:0}; ui.date=d; ui.floor=FLOORS.find(f=>floorHas(f,'1')).key; render(); })()"); chk('내일 예약에는 체크 칸 없음', '내일손님' in await cell('1').inner_text() and await cell('1').locator('[data-arrck]').count()==0)
    chk('오류 없음', not pg.errs, pg.errs); await c.close()
    # ⑧ 터치 태블릿
    c,pg=await opn(viewport={'width':1180,'height':820},has_touch=True); cell=lambda t: pg.locator(f'#boardPanel .cell[data-cell="{t}"]'); cd=await c.new_cdp_session(pg)
    async def tch(k,x=0,y=0): await cd.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[] if k=='touchEnd' else [{'x':x,'y':y}]})
    await cell('1').scroll_into_view_if_needed(); a=await mid('1'); z=await mid('7'); await tch('touchStart',*a); await pg.wait_for_timeout(560)
    for i in range(1,7): await tch('touchMove',a[0]+(z[0]-a[0])*i/6,a[1]+(z[1]-a[1])*i/6)
    await tch('touchEnd'); await pg.wait_for_timeout(300); v=await pg.evaluate("items(ui.date).find(x=>x.name==='가손님').tables.join()"); chk('터치로도 꾹 눌러 옮김', v=='7', v)
    if D: await pg.screenshot(path=D+'/r3.png')
    chk('터치 오류 없음', not pg.errs, pg.errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
