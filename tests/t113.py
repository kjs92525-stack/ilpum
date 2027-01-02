# NEW 예약 관리: 포스 화면 인식 표시(2027-01-02 사용자, decisions 78) — 지어낸 이름만. SHOT=폴더 면 사진
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'t111.py'),encoding='utf-8').read().split('async def main()')[0])
ms=lambda hh,mm,dd=9: int(datetime.datetime(2027,1,dd,hh,mm,tzinfo=KST).timestamp()*1000)
def mk(**k): return {"at":ms(18,11),"f":{"1":{"at":ms(18,11),"t":{"2":[ms(17,50),0],"9":[ms(17,20),0],"7":[ms(17,40),0],"14":[ms(17,2),1],"15":[ms(18,5),0],"13":[ms(17,30),0],"6":[ms(18,6),0]},"c":{"5":[ms(17,30),ms(18,10),0]}},"2":{"at":ms(17,30),"t":{"44":[ms(17,0),0]},"c":{}}},**k}
POS=[mk()]; SAVE=[]; WS=[]; PULL=[0]
IT[:]=[R('가온별','18:30',['1']),R('나래솔','18:00',['2'],'2'),R('라온빛','18:00',['5'],done=True,inT='18:00'),R('바론한','18:00',['6'],'6',done=True,inT='18:05'),R('사랑찬','18:30',['7'],'5'),R('누리미','17:00',['13'],done=True,inT='17:00',outT='17:40'),R('도담한','20:30',['14']),R('로운찬','18:30',['20']),R('마루미','19:30',['16'])]
async def h3(r):
  u=r.request.url
  if 'sch_items' in u and r.request.method=='GET' and 'id=eq.pos&' in u: PULL[0]+=1; return await r.fulfill(status=200,content_type='application/json',body=json.dumps([{"id":"pos","data":POS[0]}] if POS[0] else []))
  if 'sch_items' in u and r.request.method=='GET' and 'id=eq.poskey' in u: return await r.fulfill(status=200,content_type='application/json',body=json.dumps([{"id":"poskey","data":{"h":["old1","old2","old3","old4"]}}]))
  if 'sch_items' in u and r.request.method=='POST': SAVE.append(json.loads(r.request.post_data)); return await r.fulfill(status=201,body='')
  return await h(r)
def sock(ws):
  WS.append(ws)
  def on(m):
    d=json.loads(m)
    if d['event']=='phx_join': ws.send(json.dumps({"topic":d['topic'],"event":"phx_reply","payload":{"status":"ok"},"ref":d['ref']})); ws.topic=d['topic']
  ws.on_message(on)
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,'' if c else x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium'); D=os.environ.get('SHOT')
    async def opn(page,w=1100,hh=760):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':w,'height':hh},permissions=['clipboard-read','clipboard-write']); pg=await c.new_page(); pg.set_default_timeout(4000); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
      await pg.clock.install(time=D0); await pg.route('**/*',h3); await pg.route_web_socket(f'wss://{NEW}/**',sock)
      await pg.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))})"); await pg.goto('http://localhost:8765/'+page); await pg.wait_for_timeout(1500); return c,pg
    c,pg=await opn('reserve-next.html'); W=pg.wait_for_timeout; await pg.click('[data-floor="1"]'); await W(150)
    cell=lambda t: pg.locator(f'#boardPanel .cell[data-cell="{t}"]'); cls=lambda t: cell(t).get_attribute('class'); tx=lambda t: cell(t).inner_text(); it=lambda nm: pg.evaluate("n=>items(ui.date).find(x=>x.name===n)||null",nm)
    if D: await pg.screenshot(path=f'{D}/t113-a.png')
    chk('예약 없는 손님 = 회색 · 몇 분째, 이름·금액 없음','n-pos' in await cls('9') and '52분째' in await tx('9') and 'warn' not in await cls('9'),await tx('9'))
    chk('대략인 시간은 분+', '70분+' in await tx('14') and '20:30' in await tx('14'),await tx('14'))
    chk('30분 전부터 앉으면 예약 그대로 + 앉았어요·도착','나래솔' in await tx('2') and '앉았어요 · 도착' in await tx('2') and not (await it('나래솔'))['done'] and await cell('2').locator('.a').count()==0,await tx('2'))
    chk('그보다 일찍 앉은 다른 손님 = 회색 + 다음 예약, 30분 안이면 주황','n-pos' in await cls('7') and 'warn' in await cls('7') and '18:30' in await tx('7'),await tx('7'))
    chk('나감 누른 손님이 포스에 남아 있으면 회색 아님','n-pos' not in await cls('13'),await cls('13'))
    chk('도착한 손님은 그대로 초록','n-in' in await cls('6') and '바론한' in await tx('6'),await tx('6'))
    chk('포스가 비워지면 계산 끝 · 나감(자동 아님)','계산 끝 · 나감' in await tx('5') and not (await it('라온빛')).get('outT'),await tx('5'))
    a=await pg.locator('[data-floor="1"] small').inner_text(); chk('빈자리 수에서 포스 손님 뺌(34 - 앉은 자리 7)', '27' in a,a)
    chk('포스 표시·2층은 몇 분 전 모습인지','포스'==await pg.inner_text('#nxPos') and '42분 전' in await pg.get_attribute('#nxPos','title'),await pg.get_attribute('#nxPos','title'))
    await cell('2').locator('[data-arrck]').click(); await W(300); x=await it('나래솔'); chk('앉았어요 · 도착 누르면 도착', x['done'] and x.get('inT')=='18:12' and not await pg.evaluate('dlg.open'),x)
    # 회색 칸 끌기 → 가까운 다음 예약
    await pg.evaluate('mvMs=300')
    async def drag(a,bb):
      q=await cell(a).bounding_box(); await pg.mouse.move(q['x']+30,q['y']+45); await pg.mouse.down(); await W(480); q2=await cell(bb).bounding_box(); await pg.mouse.move(q2['x']+30,q2['y']+30,steps=6); await pg.mouse.up(); await W(300)
    await drag('7','27'); x=await it('사랑찬'); chk('회색 칸 끌면 다음 예약이 옮겨짐', x['tables']==['27'] and 'n-pos' in await cls('7'),x)
    await drag('9','26'); chk('다음 예약 없는 회색 칸은 안 움직임', not await pg.evaluate('!!MV') and 'n-pos' in await cls('9')); await pg.evaluate("dlg.open&&dlg.close()")
    await drag('20','15'); chk('회색 칸에 놓으면 한 번 물어봄', await pg.evaluate('dlg.open') and '지금 손님이 있어요' in await pg.inner_text('#dlgBody') and (await it('로운찬'))['tables']==['20'])
    await pg.click('[data-d=mvgo]'); await W(300); chk('그래도 옮기기', (await it('로운찬'))['tables']==['15'])
    # 실시간
    d=mk(); d['f']['1']['t']['28']=[ms(18,12),0]; WS[-1].send(json.dumps({"topic":getattr(WS[-1],'topic',''),"event":"postgres_changes","payload":{"data":{"type":"UPDATE","table":"sch_items","record":{"kind":"cfg","id":"pos","data":d}}}})); await W(300)
    chk('포스에서 앉으면 바로 회색','n-pos' in await cls('28'),await cls('28'))
    await pg.evaluate("ui.t=toMin('19:00');followNow=false;renderBoard()"); await W(100); chk('다른 시간을 볼 때는 포스 표시 안 함', await pg.locator('.n-pos').count()==0); await pg.evaluate("document.querySelector('[data-nxnow]')?.click()"); await W(200)
    # 연결
    await pg.click('#nxMore'); await pg.click('#nxPosBtn'); await W(100); chk('포스 연결 창·받기 링크', await pg.locator('#dlgBody a[href="ilpum-pos.exe"]').is_visible()); (await pg.screenshot(path=f'{D}/t113-b.png')) if D else None
    await pg.click('[data-pos=new]'); await W(300); k=await pg.evaluate('navigator.clipboard.readText()'); s=next(z for z in SAVE if z['id']=='poskey')
    import hashlib; chk('코드는 복사만, 서버엔 해시만·최근 4개', k.startswith('IP') and len(k)==50 and s['data']['h'][0]==hashlib.sha256(k.encode()).hexdigest() and len(s['data']['h'])==4 and k not in json.dumps(SAVE) and k not in await pg.inner_text('#dlgBody'),s)
    await pg.click('[data-pos=off]'); await W(300); chk('연결 끊기 → 해시 비우고 회색 없어짐', SAVE[-2]['data']=={"h":[]} and await pg.locator('.n-pos').count()==0 and await pg.locator('#nxPos').count()==0)
    chk('오류 없음', not pg.errs,pg.errs); await c.close()
    POS[0]=mk(at=ms(17,50)); c,pg=await opn('reserve-next.html'); chk('오래 소식 없으면 회색 없애고 포스 꺼짐', await pg.locator('.n-pos').count()==0 and await pg.inner_text('#nxPos')=='포스 꺼짐' and not pg.errs,pg.errs); await c.close()
    PULL[0]=0; POS[0]=mk(); c,pg=await opn('reserve.html'); chk('원래 예약 관리는 그대로(포스 안 읽음)', PULL[0]==0 and await pg.locator('.n-pos,#nxPos').count()==0 and not pg.errs,pg.errs); await c.close()
    await b.close(); print('모두 통과' if ok else '실패 있음')
asyncio.run(main())
