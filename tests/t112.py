# 원래 예약 관리 — 포스기 크기(1024·1280·1366)에서 테이블이 한눈에(decisions 76). t111 과 같은 지어낸 자료. SHOT=폴더 면 사진
import asyncio, json, os, datetime
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; F1='0134d989-757a-4b60-9cb3-93245de2cac8'
KST=datetime.timezone(datetime.timedelta(hours=9)); D0=datetime.datetime(2027,1,9,18,12,tzinfo=KST); T='2027-01-09'; T2='2027-01-10'
n=[0]
def R(name,tm,tb,pp='4',**k): n[0]+=1; return {"id":f"r{n[0]}","c":"2027-01-02","u":1,"pp":pp,"req":"","done":False,"name":name,"time":tm,"phone":"","tnote":"","tables":tb,**k}
IT=[R('가온별','18:30',['1'],phone='010-0000-1234'),R('나래솔','18:00',['2'],'2'),R('다온결','18:30',['3','4'],'7',req='창가 부탁'),R('라온빛','18:00',['5'],done=True,inT='17:30'),R('마루미','19:30',['5']),R('바론한','18:00',['6'],'6',done=True,inT='18:05',req='10%'),
 R('사랑찬','18:30',['7'],'5',req='예약금 5만원 확인필'),R('아라별','18:30',['8'],'5',req='예약금 5만원 (입완)'),R('자온솔','18:30',['11'],auto='new'),R('차오결','18:30',['12']),R('하람빛','19:00',['12'],'3'),R('누리미','17:30',['13'],done=True),R('도담한','20:30',['14']),
 R('로운찬','18:30',['20'],c=T),R('미르별','18:00',['23','22'],'8',done=True,inT='18:02'),R('보담솔','18:30',['29','30'],'8'),R('새별결','18:30',['R4-1','R4-2','R4-3','R4-4'],'14'),R('아람빛','18:00',['42'],'6',done=True,inT='17:58'),R('온새미','18:00',['43'],'5'),R('한별한','19:00',[],'4'),R('해솔찬','18:30',['50'],tnote='전화취소')]
TM=[R('슬찬별','12:00',['1'],'2'),R('윤슬솔','18:00',['1'],'4'),R('시나결','18:30',['10'],'6')]
DAYS={T:IT,T2:TM}; PUT=[]; FR=['']
async def h(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  J=lambda o: r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u and FR[0]: return await J([{"id":"ad2ffdae-f76b-44cd-a6c6-58514c4e4638","name":"가맹점","is_hq":False,"role":FR[0],"can_pay":True}])
  if '/rpc/sch_my_stores' in u: return await J([{"id":F1,"name":"본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rest/v1/res_days' in u:
    if r.request.method!='GET': PUT.append(json.loads(r.request.post_data)); return await J([{"rev":4}])
    if 'id=eq.2' not in u: return await J([{"id":k,"data":{"items":v}} for k,v in DAYS.items()])
    k=u.split('id=eq.2')[1][:9]; v=DAYS.get('2'+k); 
    return await J([] if v is None else [{"id":'2'+k,"rev":3,"data":{"items":v}}])
  fp=os.environ.get('FONTS')
  if fp and 'nanum-square-round' in u: return await r.fulfill(path=fp+'/'+u.split('/')[-1],headers={'access-control-allow-origin':'*'})
  if r.request.method!='GET' and '/rest/v1/' in u: return await J([{}])
  return await J([])
S={"ses":{"access_token":"t","refresh_token":"r","expires_at":1900000000,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,'' if c else x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium'); D=os.environ.get('SHOT')
    async def opn(w,hh,page='reserve-next.html',**k):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':w,'height':hh},**k); pg=await c.new_page(); pg.set_default_timeout(4000); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
      await pg.clock.install(time=D0); await pg.route('**/*',h); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: asyncio.ensure_future(ws.close()))
      await pg.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})"); await pg.goto('http://localhost:8765/'+page); await pg.wait_for_timeout(1500); return c,pg
    async def part1():
     c,pg=await opn(1268,836); cell=lambda t: pg.locator(f'#boardPanel .cell[data-cell="{t}"]'); it=lambda nm: pg.evaluate("n=>items(ui.date).find(x=>x.name===n)||null",nm); W=pg.wait_for_timeout
     async def shot(k):
       if D: await pg.screenshot(path=f'{D}/t111-{k}.png')
     chk('처음엔 한 층씩(1층)', await cell('1').is_visible() and await cell('R4-4').count()==0); await pg.click('[data-floor="2"]'); await W(100); chk('2층 누르면 2층만', await cell('R4-4').is_visible() and await cell('1').count()==0); await shot('f2'); await pg.click('[data-nxall]'); await W(100)
     await shot('a'); chk('1·2층이 한 화면에, 명단은 닫힘', await cell('1').is_visible() and await cell('R4-4').is_visible() and not await pg.locator('#listPanel').is_visible())
     # 도착 → 저장·도착 시각, 두 번 눌러도 창 안 뜸
     q=await cell('1').locator('[data-arrck]').bounding_box(); await pg.mouse.dblclick(q['x']+30,q['y']+14); await W(900); x=await it('가온별')
     chk('도착 누르면 도착·도착 시각, 두 번 눌러도 그대로', x['done'] and x.get('inT')=='18:12' and not await pg.evaluate('dlg.open'),x); chk('서버에 저장', any(z.get('inT')=='18:12' for w in PUT for z in w.get('data',{}).get('items',[])))
     chk('방금 도착한 칸엔 나감 없음, 20분 지난 칸엔 있음', await cell('1').locator('[data-nxout]').count()==0 and await cell('5').locator('[data-nxout]').count()==1)
     await pg.click('#toastAct'); await W(200); x=await it('가온별'); chk('도착 되돌리기', not x['done'] and not x.get('inT'),x)
     await cell('5').locator('[data-nxout]').click(); await W(900); x=await it('라온빛'); tx=await cell('5').inner_text(); chk('나감 → 흔적 남고 비워짐', x.get('outT')=='18:12' and '나감 라온빛' in tx or '마루미' in tx,(x,tx))
     await shot('b'); await cell('5').locator('[data-nxback]').click(); await W(900); x=await it('라온빛'); chk('흔적 누르면 다시 식사 중', not x.get('outT') and x['done'])
     # 챙길 것
     async def rows(): return await pg.locator('#listPanel [data-row]:visible').count()
     for k,e in (('late',2),('dup',4),('none',1),('new',1)):
       await pg.click(f'[data-care={k}]'); await W(150); r=await rows(); chk(f'챙길 것 {k} → 그 손님만', r==e,r)
     await pg.click('[data-nxclose]'); await pg.click('[data-nxp=list]'); await W(150); chk('명단 열면 전체 목록·입력칸', await rows()>=18 and await pg.locator('#qName').is_visible()); await shot('c')
     await pg.click('#listPanel [data-f=dep]'); await W(100); chk('예약금 탭·입금확인 그대로', await pg.locator('#listPanel [data-depok]:visible').count()==1); await pg.click('#listPanel [data-depok]'); await W(150); chk('입금확인 → 입완','입완' in (await it('사랑찬'))['req']); await pg.click('#listPanel [data-f=all]'); await pg.click('[data-nxclose]'); await W(150)
     await cell('11').locator('[data-ckok]').click(); await W(200); chk('네이버 확인', not (await it('자온솔')).get('auto'))
     # 칸 누르면 원래 수정 창 · 저장해도 도착 시각 유지
     await cell('6').click(position={'x':30,'y':50}); await W(200); chk('칸 → 원래 수정 창', await pg.evaluate('dlg.open') and await pg.input_value('#fName')=='바론한'); await shot('d'); fit=lambda: pg.evaluate("[...dlg.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>dlg.getBoundingClientRect().right+1).length"); chk('수정 창 안 넘침', await fit()==0); await pg.fill('#fReq','10% 생일'); await pg.click('[data-d=save]'); await W(300); x=await it('바론한'); chk('수정 저장해도 도착 시각 유지', x['req']=='10% 생일' and x.get('inT')=='18:05',x)
     # 한 줄로 새 예약
     await pg.fill('#gq','푸른별 7시 4명 창가'); await W(500); chk('검색칸에 새 예약 줄', '19:00 푸른별 4명 창가' in await pg.locator('.nxnew').inner_text()); await shot('e'); await pg.keyboard.press('Enter'); await W(400)
     v=await pg.evaluate("['qName','qTime','qPP','qTables','qReq'].map(i=>document.getElementById(i).value)"); chk('칸 채우고 자리 추천까지', v[0]=='푸른별' and v[2]=='4' and v[3] and v[4]=='창가',v); await shot('f')
     await pg.click('[data-act=qadd]'); await W(300); x=await it('푸른별'); chk('추가 → 저장, 명단 닫히고 지금으로', x and x['time']=='19:00' and not await pg.locator('#listPanel').is_visible() and await pg.evaluate('followNow'),x)
     await pg.fill('#gq','가온별 7시 3명'); await W(400); await pg.keyboard.press('Enter'); await W(300); await pg.click('[data-act=qadd]'); await W(300); chk('같은 이름이면 물어봄', await pg.evaluate('dlg.open')); await pg.click('[data-d=close]'); await pg.click('[data-nxclose]')
     await pg.fill('#gq','1234'); await W(500); chk('전화번호로 찾기','가온별' in await pg.locator('#gres').inner_text()); await pg.fill('#gq','윤슬솔'); await W(500); await pg.keyboard.press('Enter'); await W(700); chk('다른 날 예약 찾아가기', await pg.evaluate('ui.date')==T2); await pg.fill('#gq','')
     # 다른 날짜
     await pg.click('#prevD'); await W(300); await pg.click('#nextD'); await W(500); tx=await cell('1').inner_text(); chk('내일은 자리마다 첫 손님 + 뒤 손님','슬찬별' in tx and '18:00' in tx,tx); await shot('g'); await pg.click('[data-nxt="1080"]'); await W(200); chk('시간 누르면 그 시간','윤슬솔' in await cell('1').inner_text()); await pg.click('[data-nxnow]'); await W(150); chk('하루 전체로','슬찬별' in await cell('1').inner_text())
     await pg.click('#todayBtn'); await W(500)
     # 꾹 눌러 이동(원래 기능)
     await pg.evaluate('mvMs=300'); q=await cell('1').bounding_box(); await pg.mouse.move(q['x']+35,q['y']+55); await pg.mouse.down(); await W(450); q2=await cell('41').bounding_box(); await pg.mouse.move(q2['x']+30,q2['y']+30,steps=6); await shot('h'); await pg.mouse.up(); await W(300); x=await it('가온별'); chk('꾹 눌러 1층 → 2층 이동', x['tables']==['41'],x)
     await pg.keyboard.press('Control+z'); await W(300); chk('Ctrl+Z 되돌리기',(await it('가온별'))['tables']==['1'])
     # 더보기: 원래 단추
     await pg.click('#nxMore'); await W(150); await shot('i'); vis=await pg.evaluate("['xlsxBtn','resRedo','trashBtn','dedupeBtn','nxLed','nxCxl'].filter(i=>document.getElementById(i).offsetParent)"); chk('더보기에 엑셀·다시 실행·휴지통·중복 정리·배치 수정·취소', len(vis)==6,vis)
     await pg.click('#trashBtn'); await W(150); chk('휴지통', '휴지통' in await pg.locator('#dlgBody').inner_text() and await fit()==0); await pg.click('[data-d=close]'); chk('인쇄는 더보기 밖', await pg.locator('#nxMenu').is_hidden() and await pg.locator('#printBtn').is_visible()); await pg.click('#printBtn'); await W(200); chk('인쇄 창', await pg.evaluate('dlg.open') and await fit()==0); await shot('l'); await pg.keyboard.press('Escape'); await cell('12').click(position={'x':30,'y':30}); await pg.wait_for_timeout(200); chk('겹친 칸 → 테이블 창', '차오결' in await pg.locator('#dlgBody').inner_text() and await fit()==0); await shot('m'); await pg.keyboard.press('Escape')
     pg.on('dialog',lambda d: asyncio.ensure_future(d.accept())); await pg.click('#nxMore'); await pg.click('#nxLed'); await W(250); chk('배치 수정 화면', await pg.evaluate('!!layoutEdit') and await pg.locator('.cell.ed').count()>20); await shot('j'); await pg.evaluate("layoutEdit=null;render()"); await W(100)
     await pg.keyboard.press('Alt+w'); await W(300); chk('웨이팅표 Alt+W', await pg.locator('#wlPad').is_visible()); await shot('k'); await pg.keyboard.press('Alt+w')
     chk('오류 없음', not pg.errs, pg.errs); await c.close()
    async def part2():
     for w,hh,nm in ((1068,836,'메뉴 열린 PC'),(1136,640,'낮은 노트북'),(1920,1000,'큰 모니터'),(820,1100,'태블릿'),(390,800,'폰')):
       c,pg=await opn(w,hh); o=await pg.evaluate("[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]"); chk(f'{nm} 밖으로 안 넘침', o[0]<=0 and o[1]<=0 and not pg.errs,(o,pg.errs)); ys=await pg.evaluate("['nxAdd','resUndo','printBtn','battBtn','nxMore'].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().top))"); chk(f'{nm} 위쪽 단추 한 줄(폰은 날짜 줄까지 두 줄)', max(ys)-min(ys)<(60 if w<500 else 6),ys); (await pg.screenshot(path=f'{D}/t111-{w}.png')) if D else None; await c.close()
     # 통합관리 왼쪽 메뉴: 예약 관리 바로 밑, 단축키도 새 화면으로
     c,pg=await opn(1500,900,'index.html'); L=await pg.evaluate("[...document.querySelectorAll('#menu .mi')].filter(b=>!b.hidden).map(b=>b.textContent.trim())"); chk('메뉴: 예약 관리 바로 밑 NEW 예약 관리', 'NEW 예약 관리' in L and L.index('NEW 예약 관리')==L.index('예약 관리')+1,L)
     await pg.click('#menu [data-m=resn]'); await pg.wait_for_timeout(1800); fr=next((f for f in pg.frames if 'reserve-next.html' in f.url),None); chk('누르면 새 화면', fr and await fr.locator('.nb .cell').count()>25)
     if D: await pg.screenshot(path=f'{D}/t111-menu.png')
     h1=await pg.evaluate("document.querySelector('#main>.bar').offsetHeight"); chk('새 예약 관리에서만 맨 윗줄 얇게', h1==40,h1)
     await fr.evaluate("storeBox.innerHTML='<select style=\"font:inherit;padding:4px 6px\"><option>일품집 본점</option></select>'")
     await fr.evaluate("items(ui.date).find(x=>x.name==='사랑찬').req+=' 유아의자 2개'; dayDoc(ui.date).items.push({id:'zz1',time:'20:30',name:'나중별',pp:'4',tables:['2','8','3','13','6'],c:'2027-01-02',u:1},{id:'zz2',time:'20:30',name:'나중별',pp:'4',tables:['R4-1','43'],c:'2027-01-02',u:1})")
     nm=''
     for w,hh in ((1520,700),(1366,768),(1366,650),(1180,620),(1024,650),(1024,640),(1024,768)):
       if (w,hh)==(1024,640): await pg.click('#tog'); nm=' 메뉴 숨김'      # 오케이포스(1024×768, 사용자): 인터넷 창 높이를 뺀 것 / F11 전체화면
       elif w!=1024: nm=''
       await pg.set_viewport_size({'width':w,'height':hh}); await fr.evaluate("nWait.hidden=false; nWaitTxt.textContent='새 예약이 있어요 · 가온별님 외 3건 확정 대기 중 (확정했으면 누르세요)'"); await pg.wait_for_timeout(300)
       for k in ('1','2','all')[:3 if w>1400 else 2]:
         await fr.click('[data-nxall]' if k=='all' else f'[data-floor="{k}"]'); await pg.wait_for_timeout(150)
         bad=await fr.evaluate('''()=>{ const out=[]; for(const c of document.querySelectorAll('.nb .cell')){ const q=[...c.children].filter(e=>!e.matches('.a')&&e.getClientRects().length).map(e=>{ if(e.matches('.o,.ft')||!e.textContent) return [e.className,e.getBoundingClientRect()]; const r=document.createRange(); r.selectNodeContents(e); return [e.className,r.getBoundingClientRect()]; }), b=c.getBoundingClientRect(); for(let i=0;i<q.length;i++){ if(q[i][1].bottom>b.bottom+1) out.push(c.dataset.cell+' 잘림 '+q[i][0]); for(let j=i+1;j<q.length;j++){ const x=q[i][1],y=q[j][1]; if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>2&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>3) out.push(c.dataset.cell+' '+q[i][0]+'×'+q[j][0]); } } } const B=boardPanel; if(B.scrollHeight>B.clientHeight+2) out.push('스크롤 '+(B.scrollHeight-B.clientHeight)); return out; }''')
         chk(f'{w}×{hh}{nm} {k}층 글자 안 겹침', not [x for x in bad if '스크롤' not in x],bad); print('   ',bad if bad else '') if [x for x in bad if '스크롤' in x] else None
         if D: await pg.screenshot(path=f'{D}/t111-m{w}-{k}.png')
     await pg.set_viewport_size({'width':1500,'height':900}); await pg.wait_for_timeout(200); await pg.evaluate('setNav(true)'); await pg.wait_for_timeout(300)
     await fr.click('[data-floor="1"]'); q=await fr.locator('.cell[data-cell="1"]').bounding_box(); await pg.mouse.move(q['x']+40,q['y']+40); await pg.mouse.down(); await pg.wait_for_timeout(1000); await pg.mouse.up(); await fr.click('#mvBar [data-floor="2"]'); await pg.wait_for_timeout(150); await fr.click('.cell[data-cell="41"]'); await pg.wait_for_timeout(300); x=await fr.evaluate("items(ui.date).find(x=>x.name==='가온별').tables"); chk('한 층씩 볼 때도 1층 → 2층 자리 이동', x==['41'],x)
     await pg.focus('#menu [data-m=resn]'); await pg.keyboard.press('Alt+w'); await pg.wait_for_timeout(300); chk('바깥에서 Alt+W 도 새 화면 웨이팅표', await fr.locator('#wlPad').is_visible())
     await pg.click('#menu [data-m=res]'); await pg.wait_for_timeout(1500); chk('예약 관리로 돌아가기', any(f.url.endswith('/reserve.html') for f in pg.frames) and not pg.errs,pg.errs); await c.close()
     # 원래 화면은 그대로
     c,pg=await opn(1500,900,'reserve.html'); chk('원래 예약 관리엔 안 섞임', await pg.evaluate("!window.__NX&&!document.getElementById('nxTop')&&!!document.getElementById('tRange')") and not pg.errs,pg.errs); await c.close()
    async def one(w,hh):      # 원래 예약 관리: 포스기 크기에서 현황판이 한눈에(2027-01-02 사용자, decisions 76)
      c,pg=await opn(w,hh,'index.html#res'); await pg.wait_for_timeout(900)
      if await pg.evaluate("document.querySelector('#menu').getBoundingClientRect().right>50"): await pg.evaluate('setNav(false)')
      await pg.wait_for_timeout(500); fr=next(f for f in pg.frames if 'reserve.html' in f.url); big=w>1400
      chk(f'{w}×{hh} 통합관리 윗줄은 그대로(오른쪽 끝)', await pg.evaluate("(()=>{const q=[...document.querySelectorAll('#main>.bar .lk')].filter(e=>e.offsetParent); return q.length>0&&innerWidth-q.at(-1).getBoundingClientRect().right<40})()"))
      await fr.click('#tbMore'); await pg.wait_for_timeout(150); m=await fr.evaluate("['xlsxBtn','importIn','dedupeBtn','resRedo','trashBtn','seolBtn'].filter(i=>{const e=document.getElementById(i),x=(i==='importIn'?e.closest('label'):e).getBoundingClientRect(); return x.width>40&&x.right<=innerWidth&&x.bottom<=innerHeight&&(document.elementFromPoint(x.x+9,x.y+9)||{}).closest?.('#tbMenu')})"); one1=await fr.evaluate("(()=>{const q=[...document.querySelector('header .bar').children].filter(e=>e.offsetParent&&e.id!=='tbMenu'&&e.getBoundingClientRect().width>1).map(e=>{const r=e.getBoundingClientRect();return (r.top+r.bottom)/2});return [Math.max(...q)-Math.min(...q),document.querySelector('body>header').offsetHeight]})()")
      chk(f'{w}×{hh} 윗줄 한 줄 + 더보기에 나머지 단추', len(m)==6 and one1[0]<14 and one1[1]<80,(m,one1)); await fr.click('#trashBtn'); await pg.wait_for_timeout(200); chk(f'{w}×{hh} 더보기 → 휴지통', '휴지통' in await fr.locator('#dlgBody').inner_text() and await fr.evaluate('tbMenu.hidden')); await fr.evaluate('dlg.close()')
      for k in ('1','2'):
        await fr.evaluate("k=>document.querySelector(`#boardPanel [data-floor=\"${k}\"]`).click()",k); await pg.wait_for_timeout(150)
        v=await fr.evaluate("""()=>{ const H=innerHeight,W=innerWidth,cs=[...document.querySelectorAll('#boardPanel .cell[data-cell]')],r=e=>e.getBoundingClientRect();
          const bar=document.querySelector('.bar29'),fl=document.querySelector('#boardPanel .floor');
          return {n:cs.length,out:cs.filter(e=>r(e).bottom>H||r(e).right>W||r(e).height<44).length,sc:boardPanel.scrollHeight-boardPanel.clientHeight,w:document.documentElement.scrollWidth-W,
            btn:[...document.querySelectorAll('header .bar .btn,header .battg,#gq')].filter(e=>e.offsetParent&&(r(e).right>W+1||r(e).left<0)).map(e=>e.id||e.textContent.trim()),
            hid:['printBtn','resUndo','tbMore','wlBtn','battBtn','todayBtn','prevD','nextD'].filter(i=>!document.getElementById(i).offsetParent),
            cut:cs.filter(e=>!e.classList.contains('empty')&&[...e.querySelectorAll('.cn,.ci,.dn,.memo,.depb,.ckok')].some(x=>r(x).bottom>r(e).bottom+1||r(x).top<r(e).top)).map(e=>e.dataset.cell),
            hide:cs.filter(e=>{const a=e.querySelector('.ckb.on'),b=e.querySelector('.cn'); if(!a||!b) return 0; const g=document.createRange(); g.selectNodeContents(b); const x=g.getBoundingClientRect(),y=r(a); return x.right>y.left+1&&x.bottom>y.top+2&&x.top<y.bottom}).map(e=>e.dataset.cell),
            gap:bar?Math.round(r(bar.querySelector('.cell')).top-Math.max(...[...fl.querySelectorAll('.cell')].map(e=>r(e).bottom))):99}; }""")
        if big: chk(f'{w}×{hh} {k}층: 넓은 모니터는 원래대로', v['w']==0 and not v['hid'] and not v['btn'] and await fr.evaluate("getComputedStyle(document.querySelector('#reserveBrand')).display!='none'&&getComputedStyle(document.body).minWidth=='1200px'") and v['gap']>=40,v)
        else: chk(f'{w}×{hh} {k}층: 테이블 전부 한 화면·단추 다 있음·글자 안 잘림', v['n']>15 and not v['out'] and v['sc']<=1 and v['w']==0 and not v['btn'] and not v['hid'] and not v['cut'] and not v['hide'] and v['gap']>=18,v)
      await fr.click('#boardPanel [data-floor="1"]'); await pg.wait_for_timeout(150)
      await fr.click('.cell[data-cell="1"] .ckb'); await pg.wait_for_timeout(300); chk(f'{w}×{hh} 칸에서 도착 체크', await fr.evaluate("!!items(ui.date).find(x=>x.name==='가온별').done"))
      await fr.click('.cell[data-cell="20"] .cn'); await pg.wait_for_timeout(250); chk(f'{w}×{hh} 칸 누르면 창', await fr.evaluate('dlg.open')); await fr.evaluate('dlg.close()')
      if os.environ.get('SHOT'): await pg.screenshot(path=f"{D}/t112-{w}x{hh}.png")
      chk(f'{w}×{hh} 오류 없음', not pg.errs, pg.errs); await c.close()
    await asyncio.gather(one(1024,768),one(1024,640),one(1280,680)); await asyncio.gather(one(1366,650),one(1366,768),one(1920,940))
    await b.close()
  print('모두 통과' if ok else '실패 있음')
asyncio.run(main())
