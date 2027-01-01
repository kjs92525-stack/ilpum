# 설날 테마를 켜도 원래 있던 버튼이 하나도 안 없어지고 전부 눌리는지 (2027-01-01 사용자: "기존의 버튼들 다 있는지 보고 반영해")
# 원래 색 화면과 테마 화면의 버튼·입력칸을 이름으로 대조 + 머리줄·판 윗줄이 처마에 안 가리는지 + 몇 개는 실제로 눌러 봄. 이름은 모두 지어낸 것
import asyncio, json, os
from playwright.async_api import async_playwright
T='2027-01-05'
STORE=[{"id":"0134d989-757a-4b60-9cb3-93245de2cac8","name":"본점","is_hq":True,"role":"hq","can_pay":True}]
def it(i,n,t,tb,pp='4',**k): return dict(dict(id='r%d'%i,c=T,u=1,pp=pp,req='',done=False,name=n,time=t,phone='0100000%04d'%i,tnote='',tables=tb),**k)
IT=[it(1,'가온별','18:00',['1']),it(2,'나래솔','18:30',['2'],'6',req='창가'),it(3,'다온결','18:00',['5']),it(4,'라온빛','18:30',['5']),it(5,'마루한','19:00',['11'],req='예약금 5만원 확인필'),it(6,'바론슬','17:30',['21'],done=True),it(7,'사랑미','19:00',['17'],auto='new'),it(8,'아라찬','18:00',['6'],req='10%')]
S={"ses":{"access_token":"t","refresh_token":"r","expires_at":1900000000,"user":{"email":"x@ilpum.invalid"}}}
ok=True
def ck(n,g,x=''):
  global ok; ok&=bool(g); print('OK  ' if g else 'FAIL',n,'' if g else x)
# 보이는 버튼·입력칸: 이름, 그리고 (화면 안이면) 가운데를 눌렀을 때 진짜 그 버튼이 눌리는지
LIST="""()=>{const o=[];for(const e of document.querySelectorAll('button,input,select,textarea,a[href],summary,[role=button]')){
 if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden'||e.id==='seolBtn')continue;
 e.scrollIntoView({block:'center',inline:'center'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;let hit=null;
 if(x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&!e.disabled){const t=document.elementFromPoint(x,y);hit=!!t&&(e===t||e.contains(t)||t.contains(e)&&t.tagName==='LABEL')}
 o.push([(e.id||'')+'|'+e.className.replace(/\\s+/g,' ')+'|'+(e.placeholder||e.textContent||e.title||'').trim().replace(/\\s+/g,' ').slice(0,40),hit])}for(const s of document.querySelectorAll('*'))if(s.scrollTop||s.scrollLeft){s.scrollTop=0;s.scrollLeft=0}return o}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    async def op(theme,w,h):
      c=await b.new_context(timezone_id='Asia/Seoul',viewport={'width':w,'height':h}); pg=await c.new_page(); pg.er=[]; pg.on('pageerror',lambda e:pg.er.append(str(e))); await pg.clock.install(time=T+'T17:40:00+09:00')
      async def hd(r):
        u=r.request.url
        if 'localhost' in u: return await r.continue_()
        d=[]
        if 'sch_my_stores' in u: d=STORE
        elif '/rest/v1/res_days' in u: d=[{"id":T,"rev":3,"data":{"items":IT}}] if 'select=data' in u else [{"rev":3}]
        await r.fulfill(status=200,content_type='application/json',body=json.dumps(d))
      await pg.route('**/*',hd)
      await pg.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))});localStorage.setItem('ilpum-seol2','{theme}')")
      await pg.goto('http://localhost:8765/reserve.html'); await pg.clock.run_for(2000); await pg.wait_for_timeout(500)
      await pg.evaluate("document.getElementById('nWait').hidden=false"); return pg   # 새 예약 알림 단추도 함께 확인
    for w,h in [(1268,836),(1500,900),(1024,768),(1920,1000),(390,844)]:
      base=await op('off',w,h); A=await base.evaluate(LIST); ck(f'{w}: 예약이 실제로 그려짐',any('가온별' in a[0] for a in A) or await base.locator('text=가온별').count()>0,len(A))
      for th in ['hanok']:
        pg=await op(th,w,h); B=await pg.evaluate(LIST); na=sorted(a[0] for a in A); nb=sorted(x[0] for x in B)
        ck(f'{w} {th}: 버튼·입력칸 {len(na)}개 그대로',na==nb,([x for x in na if x not in nb],[x for x in nb if x not in na]))
        was={a[0] for a in A if a[1] is False}; bad=[x[0] for x in B if x[1] is False and x[0] not in was]; ck(f'{w} {th}: 가려져서 안 눌리는 버튼 없음',not bad,bad)
        g=await pg.evaluate("""()=>{const b=document.querySelector('.seol-band svg path:nth-of-type(1)')?document.querySelector('.seol-band').getBoundingClientRect():null;if(!b||!b.height)return 99;
          const tops=[...document.querySelectorAll('#quick,#main .panel>*')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect().top);return Math.min(...tops)-(b.top+46)}"""); ck(f'{w} {th}: 처마가 판 내용을 안 가림',g>=0,g)
        ov=await pg.evaluate("(()=>{const a=document.getElementById('nWait').getBoundingClientRect(),b=document.getElementById('seolBtn').getBoundingClientRect();return a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom})()"); ck(f'{w} {th}: 새 예약 알림이 원래대로 버튼을 안 가림',not ov)
        ck(f'{w} {th}: 오류 없음',not pg.er,pg.er)
        if os.environ.get('SHOT'): await pg.screenshot(path=f"{os.environ['SHOT']}/b_{th}_{w}.png")
        if th=='hanok' and w==1268:   # 실제로 눌러 보기
          d0=await pg.inner_text('.datenav'); await pg.locator('.datenav button').last.click(); await pg.clock.run_for(800); ck('다음 날 버튼 동작',await pg.inner_text('.datenav')!=d0); await pg.locator('.bar .btn.today').click(); await pg.clock.run_for(800); ck('오늘 예약 버튼 동작',await pg.inner_text('.datenav')==d0,await pg.inner_text('.datenav'))
          await pg.click('#wlBtn'); await pg.clock.run_for(300); ck('웨이팅 버튼 동작',await pg.get_attribute('#wlBtn','aria-pressed')=='true'); await pg.click('#wlBtn')
          await pg.click('button:has-text("2층")'); await pg.clock.run_for(300); ck('2층 버튼 동작',await pg.locator('button:has-text("2층")').first.get_attribute('aria-pressed')=='true')
    await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
