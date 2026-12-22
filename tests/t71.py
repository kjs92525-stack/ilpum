# 태블릿 배터리 교체 알림: 상단 맨 오른쪽 '배터리', 누른 날+2일 저녁 7시에 빨간색 (가짜 서버)
import asyncio, json, time, datetime, sys, shutil
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; F1='ad2ffdae-f76b-44cd-a6c6-58514c4e4638'
TODAY=datetime.date.today().isoformat()
def item(i,name,tm,tb,req="",u=0): return {"id":"i%d"%i,"c":TODAY,"u":1790900000000+i,"pp":"4","req":req,"done":False,"name":name,"time":tm,"phone":"010-1111-2222","tnote":"","tables":tb}
ITEMS=[item(1,"할인손님","18:00",["3"],"10% 이벤트"),item(2,"붙여씀","18:30",["4"],"생일 10%할인"),item(3,"메모없음","19:00",["5"]),
       item(4,"백퍼","19:30",["7"],"100% 환불"),item(5,"열명","20:00",["8"],"10명 단체"),item(6,"전각","18:00",["9"],"10 ％"),item(7,"도착손님","18:15",["10"],"10%"),item(8,"예약금도","18:20",["11"],"예약금 5만원(입완) 10%")]
ITEMS[6]["done"]=True
MODE={'v':'grid'}
SRV={'batt':None,'posts':[]}
GRID={"floors":[{"key":"1","name":"1층","groups":[{"title":"홀","cols":[[3,4,5],[7,8],[9,10],[11,12],[13,14]]}]}]}
FREE={"floors":[{"key":"1","mode":"free","name":"홀","tables":[{"id":str(i),"x":20+(i-3)*100,"y":60,"w":100,"h":100,"shape":"round"} for i in (3,4,5,7,8,9,10,11,12,13,14)]}]}
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o,st=200: r.fulfill(status=st,content_type='application/json',body=json.dumps(o))
  if '/rpc/sch_my_stores' in u: return await J([{"id":F1,"name":"유천점","is_hq":False,"role":"owner","can_pay":True}])
  if '/rest/v1/sch_items' in u and r.request.method=='POST':
    if 'naver_wait_ok' in r.request.post_data: SRV['ok']=json.loads(r.request.post_data)['data']; return await J([])
    SRV['posts'].append(json.loads(r.request.post_data)); SRV['batt']=SRV['posts'][-1]['data']['at']; SRV['data']=SRV['posts'][-1]['data']; return await J([])
  if '/rest/v1/sch_items' in u and 'naver_wait_ok' in u: return await J([{"id":k,"data":SRV[s]} for k,s in (('naver_wait','wait'),('naver_wait_ok','ok')) if SRV.get(s)])
  if '/rest/v1/sch_items' in u and 'id=eq.battery' in u: return await J([{"data":SRV.get('data') or {"at":SRV['batt']}}] if SRV['batt'] else [])
  if '/rest/v1/sch_items' in u: return await J([{"data":GRID if MODE['v']=='grid' else FREE}])
  if '/rest/v1/res_days' in u:
    if r.request.method=='GET': return await J([{"id":TODAY,"rev":3,"data":{"items":ITEMS}}] if 'select=data' in u else [{"rev":3}])
    return await J([{"rev":4}])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+3000,"user":{"email":"x@ilpum.invalid"}}}
async def run(b,shot=None):
  ctx=await b.new_context(viewport={'width':1500,'height':900}); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
  await pg.route('**/*',handler); await pg.route_web_socket(f'wss://{NEW}/**',lambda ws: asyncio.ensure_future(ws.close()))
  await pg.add_init_script(f"try{{ localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))}); }}catch(e){{}}")
  await pg.goto('http://localhost:8765/reserve.html'); await pg.wait_for_timeout(2500)
  if shot: await pg.screenshot(path=shot)
  return ctx,pg,errs
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx,pg,errs=await run(b, '/tmp/batt.png' if len(sys.argv)>1 else None)
    for width in (390, 960, 1366, 1920, 1500):
      await pg.set_viewport_size({'width':width,'height':900})
      await pg.locator('#battBtn').scroll_into_view_if_needed()
      aligned=await pg.locator('#battBtn').evaluate("""btn=>{
        const bar=btn.closest('.bar'), rect=btn.getBoundingClientRect();
        const edge=bar.getBoundingClientRect().right-parseFloat(getComputedStyle(bar).paddingRight);
        return Math.abs(edge-rect.right)<1 && rect.bottom<=document.querySelector('#main').getBoundingClientRect().top &&
          document.elementFromPoint(rect.x+5,rect.y+10)?.closest('button')===btn;
      }""")
      chk(f'{width}px 상단 오른쪽 배터리 버튼',aligned)
    lv=await pg.evaluate("(()=>{const w=()=>parseFloat(document.querySelector('#battBtn .bfill').style.width);localStorage.setItem('ilpum-battery',String(Date.now()-60000));battPaint();const a=w();localStorage.setItem('ilpum-battery',String(Date.now()-1.6*864e5));battPaint();const b=w(),c=document.getElementById('battBtn').className;return [a,b,c]})()")
    chk('배터리 칸이 점점 줄어듦 (막 누름 > 하루 반 지남, 색 바뀜)', lv[0]>lv[1] and lv[0]>=60 and ('low' in lv[2] or 'mid' in lv[2]), str(lv))
    due=await pg.evaluate("(()=>{localStorage.setItem('ilpum-battery',String(new Date(2026,9,12,18,0).getTime()));const d=battDue();return [d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes()]})()")
    chk('12일 오후 6시에 누르면 14일 저녁 7시', due==[10,14,19,0], str(due))
    await pg.evaluate("localStorage.setItem('ilpum-battery',String(Date.now()-3*864e5)); battPaint()")
    chk('기한 지나면 빨간색', await pg.evaluate("document.getElementById('battBtn').classList.contains('due')") and '교체' in await pg.inner_text('#battBtn'))
    await pg.click('#battBtn'); await pg.wait_for_timeout(300)
    chk('누르면 오늘/어제 고르는 창', await pg.is_visible('[data-batt="0"]') and await pg.is_visible('[data-batt="1"]'))
    await pg.click('[data-batt="0"]'); await pg.wait_for_timeout(300)
    st=await pg.evaluate("[document.getElementById('battBtn').classList.contains('due'), Date.now()-(+localStorage.getItem('ilpum-battery'))]")
    chk('오늘 → 다시 보통 색 + 지금 시각 기록', (not st[0]) and st[1]<5000, str(st))
    await pg.click('#battBtn'); await pg.wait_for_timeout(300); await pg.click('[data-batt="1"]'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("(()=>{const d=battDue(),e=new Date();e.setDate(e.getDate()+1);return [d.getDate()===e.getDate(),d.getHours()]})()")
    chk('어제 뺐어요 → 내일 저녁 7시 (어제+2일)', r==[True,19], str(r))
    await pg.evaluate("localStorage.setItem('ilpum-battery','123')")
    await pg.click('#battBtn'); await pg.wait_for_timeout(300); await pg.click('#dlgBody [data-d="close"]'); await pg.wait_for_timeout(300)
    chk('닫기 누르면 기록 안 바뀜', await pg.evaluate("localStorage.getItem('ilpum-battery')")=='123')
    chk('누르면 서버에 저장 (cfg battery)', SRV['posts'] and SRV['posts'][-1]['id']=='battery' and SRV['posts'][-1]['kind']=='cfg' and SRV['posts'][-1]['store_id']==F1, str(SRV['posts'][-1:]))
    last=SRV['posts'][-1]['data']
    chk('누가·언제 기록이 서버에 감 (최근 3개 이하, 아이디 x)', len(last.get('hist',[]))==2 and last['hist'][0]['by']=='x' and last['by']=='x', str(last))
    await pg.click('#battBtn'); await pg.wait_for_timeout(300)
    tx=await pg.inner_text('#dlgBody')
    chk('창에 마지막 교체·최근 기록 표시 (이름 없이 날짜만)', '마지막 교체' in tx and '최근 교체 기록' in tx and '· x' not in tx and not await pg.is_visible('#battWho') and tx.count('오전')+tx.count('오후')>=3, tx)
    await pg.click('[data-batt="0"]'); await pg.wait_for_timeout(300)
    await pg.click('#battBtn'); await pg.wait_for_timeout(300); await pg.click('[data-batt="0"]'); await pg.wait_for_timeout(300)
    last=SRV['posts'][-1]['data']
    chk('기록은 3개까지', len(last['hist'])==3, str(last['hist']))
    # 옆 컴퓨터: 서버에 기록이 있으면 새로 열 때 가져옴
    SRV['batt']=int(time.time()*1000)-1.5*864e5; SRV['data']={"at":SRV['batt'],"hist":[{"at":SRV['batt'],"by":"옆PC","t":SRV['batt']}]+last['hist'][:2]}
    SRV['wait']={"at":int(time.time()*1000)-60000,"pend":[{"n":"홍길동","t":int(time.time()*1000)-90000,"d":""}]}
    ctx2,pg2,errs2=await run(b)
    v=await pg2.evaluate("+localStorage.getItem('ilpum-battery')")
    chk('다른 컴퓨터가 서버 기록을 가져옴', abs(v-SRV['batt'])<1, str(v))
    await pg2.click('#battBtn'); await pg2.wait_for_timeout(300); tx=await pg2.inner_text('#dlgBody')
    chk('다른 컴퓨터 창에도 옆 컴퓨터 기록 날짜가 보임', tx.count('오전')+tx.count('오후')>=3 and '옆PC' not in tx, tx); await pg2.click('#dlgBody [data-d="close"]')
    chk('재촉 알림 1분 전 → 검색칸 밑에 "새 예약이 있어요"', await pg2.is_visible('#nWait') and '새 예약' in await pg2.inner_text('#nWait'))
    y=await pg2.evaluate("(()=>{const a=document.getElementById('nWait').getBoundingClientRect(),q=document.getElementById('gq').getBoundingClientRect();return a.top>=q.bottom&&Math.abs(a.left-q.left)<40})()")
    chk('검색칸 바로 밑 위치', y)
    chk('예약 목록을 가리지 않음', await pg2.evaluate("(()=>{const a=document.getElementById('nWait').getBoundingClientRect(),l=document.getElementById('listPanel').getBoundingClientRect();return a.bottom<=l.top+2})()"))
    chk('깜빡임(애니메이션)·누를 수 있음', await pg2.evaluate("(()=>{const s=getComputedStyle(document.getElementById('nWait'));return s.animationName!=='none'&&s.pointerEvents!=='none'})()"))
    await pg2.click('#nWait'); await pg2.wait_for_timeout(200)
    chk('누르면 닫힘', not await pg2.is_visible('#nWait'))
    chk('누른 이름 서버 저장(모든 기기)', [x['n'] for x in (SRV.get('ok') or {}).get('rows',[])]==['홍길동'], SRV.get('ok'))
    await pg2.evaluate("waitApply({at:Date.now()-30000,pend:[{n:'홍길동',t:Date.now(),d:''}]})"); chk('누른 손님은 재촉 알림이 또 와도 안 뜸', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now()-20000,pend:[{n:'홍길동',t:Date.now(),d:''},{n:'김새로',t:Date.now(),d:''}]})"); chk('다른 손님 신청이면 다시 뜸', await pg2.is_visible('#nWait') and '김새로님' in await pg2.inner_text('#nWait'))
    await pg2.evaluate("WAITOK=[]")
    await pg2.evaluate("dayDoc(ds(new Date())).items.push({id:'zz1',name:'배도착',time:'23:59',pp:'2',tables:[],done:true}); waitApply({at:Date.now(),pend:[{n:'배도착',t:Date.now(),d:''}]})"); chk('이미 도착한 손님은 안 뜸', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now()-60000,done:Date.now(),pend:[{n:'홍길동',t:Date.now(),d:''}]})"); chk('확정 알림 들어오면 꺼짐', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now()-20*60000,pend:[{n:'홍길동',t:Date.now(),d:''}]})"); chk('15분 지나면 꺼짐', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now(),pend:[{n:'홍길동',t:Date.now(),d:''}]})"); chk('새 재촉 알림이 오면 보임', await pg2.is_visible('#nWait'))
    chk('누구 예약인지 이름이 보임', '홍길동님' in await pg2.inner_text('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now()})"); chk('누구 예약인지 모르면 안 뜸', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("waitApply({at:Date.now(),pend:[{n:'김철수',t:Date.now(),d:'2099-01-01'}]})"); chk('다른 날 예약 대기면 안 뜸', not await pg2.is_visible('#nWait'))
    await pg2.evaluate("battApply(%d)"%(int(time.time()*1000)-60000)); w=await pg2.evaluate("parseFloat(document.querySelector('#battBtn .bfill').style.width)")
    chk('받은 기록으로 배터리 칸 갱신', w>=80, str(w)); await ctx2.close()
    chk('오류 없음', not errs, str(errs)); await ctx.close(); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
