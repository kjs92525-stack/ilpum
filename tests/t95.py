# 근무표 자료가 1000줄을 넘어도 전부 받기(서버는 한 번에 1000줄까지만) + 로그인이 풀리면 옛 화면 대신 로그인 화면 (2026-12-29, 가짜 서버)
import asyncio, json, time, datetime, urllib.parse
from playwright.async_api import async_playwright
NEW='bdqcrbnbuoujozlpttbe.supabase.co'; HQ='0134d989-757a-4b60-9cb3-93245de2cac8'
D0=datetime.date.today(); T0=datetime.datetime.now(datetime.timezone.utc)
ts=lambda m:(T0-datetime.timedelta(minutes=m)).isoformat()
R=lambda k,i,d,m=9999:{"kind":k,"id":i,"data":d,"deleted":False,"updated_at":ts(m)}
ST=[{"id":f"s{i}","name":f"직원{i}","pos":"홀","type":"regular","off":[],"order":i} for i in range(5)]
ROWS=[R('staff',s['id'],s) for s in ST]+[R('dc',f"{(D0-datetime.timedelta(days=n)).isoformat()}|s{i}",{"st":"off"}) for n in range(10,510) for i in range(5)]
ROWS[7]['updated_at']=ts(1)                                               # 앞쪽 줄이 가장 최근에 바뀜
KEY=f"{D0.isoformat()}|s1"; ROWS.append(R('dc',KEY,{"st":"off"},5))        # 오늘 바꾼 휴무는 맨 뒤(1000줄 밖)
GETS=[]; FAIL={'auth':False}
async def handler(r):
  u=r.request.url
  if 'localhost' in u: return await r.continue_()
  if NEW not in u: return await r.fulfill(status=404,body='{}')
  J=lambda o,s=200: r.fulfill(status=s,content_type='application/json',body=json.dumps(o))
  if 'grant_type=refresh_token' in u: return await J({"error":"invalid_grant"},400)
  if '/rpc/sch_my_stores' in u: return await J([{"id":HQ,"name":"일품집 본점","is_hq":True,"role":"hq","can_pay":True}])
  if '/rpc/sch_open_store' in u: return await J([])
  if '/rest/v1/sch_items' in u and r.request.method=='GET':
    if FAIL['auth']: return await J({"message":"JWT expired"},401)
    q=urllib.parse.parse_qs(urllib.parse.urlparse(u).query); rows=ROWS
    if 'updated_at' in q: rows=sorted([x for x in ROWS if x['updated_at']>q['updated_at'][0][3:].replace('Z','+00:00')],key=lambda x:x['updated_at'])
    else: GETS.append(u)
    if q.get('order')==['kind,id']: rows=sorted(rows,key=lambda x:(x['kind'],x['id']))
    f=int(q.get('offset',['0'])[0]); return await J(rows[f:f+1000])
  await J([])
S={"ses":{"access_token":"tok","refresh_token":"r","expires_at":int(time.time())+10**8,"user":{"email":"x@ilpum.invalid"}}}
async def main():
  ok=True
  def chk(n,c,x=''):
    nonlocal ok; ok&=bool(c); print('OK  ' if c else 'FAIL',n,x)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
    ctx=await b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await ctx.route('**/*',handler); await ctx.add_init_script(f"if(!sessionStorage.getItem('sd')){{ sessionStorage.setItem('sd','1'); localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(S))}); }}")
    await pg.goto('http://localhost:8765/ilpum-schedule.html'); await pg.wait_for_timeout(2000)
    n=await pg.evaluate("Object.keys(APP.D.dc).length"); chk('1000줄 넘는 자료 전부 받음', n==2501 and await pg.evaluate("Object.keys(APP.D.staff).length")==5, n)
    chk('방금 바꾼 휴무가 폰에 보임', await pg.evaluate(f"!!APP.D.dc[{json.dumps(KEY)}]"))
    chk('요청은 필요한 만큼만(3번)', len(GETS)==3, len(GETS))
    ROWS.append(R('dc',f"{D0.isoformat()}|s2",{"st":"off"},-1)); await pg.evaluate("poll(true)"); await pg.wait_for_timeout(400)
    chk('그 뒤 바뀐 것도 받음', await pg.evaluate(f"!!APP.D.dc['{D0.isoformat()}|s2']"))
    p2=await ctx.new_page(); p2.on('pageerror',lambda e:errs.append(str(e))); await p2.goto('http://localhost:8765/index.html#dash'); await p2.wait_for_timeout(2500)
    n=await p2.evaluate("dashItems?Object.keys(dashItems.items.dc).length:null"); chk('오늘 현황도 전부 받음', n==2502, n); await p2.close()
    FAIL['auth']=True; await pg.evaluate("poll(true)"); await pg.wait_for_timeout(500); await pg.evaluate("pollNextAt=0; poll(true)"); await pg.wait_for_timeout(400)
    chk('로그인이 풀리면 로그인 화면', await pg.locator('#lgForm').count()==1)
    chk('오류 없음', not errs, errs); await b.close()
  print('전체 OK' if ok else '실패 있음')
asyncio.run(main())
