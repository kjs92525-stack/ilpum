"""출근한 알바를 버튼으로 일용직 명단에 등록 + 고정알바(직원) 명단 표시 (가짜 서버, 지어낸 이름만)."""
import asyncio, copy, json, os, re, shutil, time, urllib.parse
from playwright.async_api import async_playwright
BON='0134d989-757a-4b60-9cb3-93245de2cac8'; HOST='bdqcrbnbuoujozlpttbe.supabase.co'; BAD=[]
def chk(n,ok,x=''):
    print(('OK ' if ok else 'FAIL ')+n,'' if ok else str(x)[:500]); BAD.append(n) if not ok else None
H=['근무형태','성함','주민번호','신고가능여부','신고금액','근무일','계좌번호','연락처','비고(근무일자 등)']
def sheet(name,rows): return {'name':name,'widths':[90,130,140,100,100,100,220,140,250],'styles':{},'rows':[H]+[[p,n,'000000-0000000','가능','120,000','3','은행 '+n,'010-0000-0000','메모'] for p,n in rows]}
DB={}; PAY=True; ROLE='hq'; T=[0]
def putrow(kind,i,data): T[0]+=1; DB[(kind,i)]={'kind':kind,'id':i,'data':copy.deepcopy(data),'deleted':False,'updated_at':f'2026-12-31T00:00:{T[0]:02d}.000001+00:00'}
def seed():
    DB.clear(); T[0]=0
    putrow('pay','daily:2026-11',sheet('11월',[('홀','가나다'),('주방','라마바'),('주차','정영호'),('홀','사아자'),('홀','차카타'),('홀','차카파'),('홀','하하하'),('홀','오전에')])); putrow('pay','daily:2026-12',sheet('12월',[('홀','차카파'),('홀','하하호')]))
    def sp(i,n,d,pos='홀',**k): putrow('spot',i,{'id':i,'name':n,'date':d,'pos':pos,'memo':'',**k})
    sp('a','가나다','2026-12-31'); sp('b','라마바','2026-12-31','주방',sh={'k':'pm'}); sp('c','처음온','2026-12-31'); sp('d','사아자','2026-12-05'); sp('e','차카타','2026-12-31'); sp('f','하하하','2026-12-31'); sp('g','???','2026-12-31',vac=True)
    base={'active':True,'type':'regular','pos':'주차','off':[]}
    putrow('staff','s1',{**base,'id':'s1','name':'영호','order':0,'dw':True,'dwName':'정영호'}); putrow('staff','s2',{**base,'id':'s2','name':'고정직원','order':1})
async def handler(route):
    q=route.request; u=urllib.parse.unquote(q.url)
    if 'localhost' in u: return await route.continue_()
    async def j(v,st=200): await route.fulfill(status=st,content_type='application/json',body=json.dumps(v))
    if HOST not in u: return await route.abort()
    if '/rpc/sch_my_stores' in u: return await j([{'id':BON,'name':'일품집 본점','is_hq':True,'role':ROLE,'can_pay':PAY}])
    if '/rest/v1/sch_items' in u:
        m=re.search(r'&id=eq\.([^&]+)',u)
        if q.method=='GET':
            if m: r=DB.get(('pay',m[1])); return await j([r] if r else [])
            g=re.search(r'updated_at=gt\.([^&]+)',u); return await j([r for r in DB.values() if (PAY or r['kind']!='pay') and (not g or r['updated_at']>g[1].replace(' ','+'))])
        b=json.loads(q.post_data)
        for w in (b if isinstance(b,list) else [b]): putrow(w['kind'],w['id'],w['data'])
        return await route.fulfill(status=201,body='')
    await j([])
names=lambda: [r[1] for r in DB[('pay','daily:2026-12')]['data']['rows'][1:]]
async def main():
    global PAY,ROLE
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium',args=['--no-sandbox'])
        async def opn(view,pay='1',at='2026-12-31T03:00:00Z'):
            ctx=await b.new_context(viewport={'width':1400,'height':1000},timezone_id='Asia/Seoul'); await ctx.clock.install(time=at); await ctx.route('**/*',handler); await ctx.route_web_socket(f'wss://{HOST}/**',lambda ws:asyncio.ensure_future(ws.close()))
            ses={'mode':'remote','ses':{'access_token':'t','refresh_token':'t','expires_at':4102444800,'user':{'email':'test@ilpum.invalid'}}}
            await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(ses))});sessionStorage.setItem('fr-pay','{pay}');")
            pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e))); await pg.goto('http://localhost:8765/ilpum-schedule.html?view='+view); await pg.locator('.side,.mbar').first.wait_for(state='attached'); await pg.wait_for_timeout(700); return ctx,pg
        async def run(ctx,pg,ms=4000): await ctx.clock.run_for(ms); await pg.wait_for_timeout(500)
        seed(); ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for(); M=lambda: pg.inner_text('#dw-miss'); x=await M()
        chk('찾기 목록에 고정알바(명단 이름으로)도, 일반 직원은 제외','정영호' in x and '고정직원' not in x and '없는 알바 7명' in x,x); await run(ctx,pg,120000); chk('저절로 등록되지 않음',names()==['차카파','하하호'],names())
        await pg.click('[data-dw="miss"]'); x=await M(); L=await pg.inner_text('.dw-miss li:has-text("라마바")'); chk('출근 전 표시(낮 12시, 17시 출근)',x.count('아직 출근 전')==1 and '아직 출근 전' in L,x)
        for q in ('가나다','정영호'): await pg.check(f'.dw-miss li:has-text("{q}") input')
        await pg.screenshot(path=os.environ['SHOT101']) if os.environ.get('SHOT101') else None
        await pg.click('[data-dw="missgo"]'); await run(ctx,pg); n=names(); chk('체크한 사람만 등록·저장',n[:2]==['차카파','하하호'] and sorted(n[2:])==sorted(['가나다','정영호']),n)
        r=[x for x in DB[('pay','daily:2026-12')]['data']['rows'] if x[1]=='정영호'][0]; chk('정보 가져옴, 금액·근무일·비고는 비움',r[0]=='주차' and r[2]=='000000-0000000' and r[6]=='은행 정영호' and r[4]==r[5]==r[8]=='',r)
        x=await M(); chk('나머지는 목록에, 체크는 풀림','없는 알바 5명' in x and '등록할 사람을 체크하세요' in x,x); await pg.click('[data-dw="undo"]'); chk('실행 취소','없는 알바 7명' in await M()); await pg.click('[data-dw="redo"]')
        await pg.check('.dw-miss li:has-text("차카타") input'); await pg.click('[data-dw-month="daily:2026-11"]'); await pg.click('[data-dw-month="daily:2026-12"]'); chk('달을 바꾸면 체크 해제',await pg.locator('[data-miss-pick]:checked').count()==0)
        await pg.set_viewport_size({'width':390,'height':844}); await pg.check('.dw-miss li:has-text("차카타") input'); await pg.wait_for_timeout(150); chk('폰에서 옆으로 안 넘침',await pg.locator('[data-dw="missgo"]').is_visible() and await pg.evaluate("document.querySelector('#dw-miss').scrollWidth<=document.querySelector('#dw-miss').clientWidth+1"))
        await pg.screenshot(path=os.environ['SHOT101'].replace('.png','m.png')) if os.environ.get('SHOT101') else None
        await pg.set_viewport_size({'width':1400,'height':1000})
        # 직원 창에서 표시
        await pg.evaluate("dStaff('s2')"); await pg.check('#sfDw'); await pg.fill('#sfDwName','김고정'); await pg.screenshot(path=os.environ['SHOT101'].replace('.png','s.png')) if os.environ.get('SHOT101') else None
        await pg.click('[data-a="staffsave"]'); await run(ctx,pg,1500); s=DB[('staff','s2')]['data']; chk('직원 창 저장',s.get('dw') is True and s.get('dwName')=='김고정' and s['name']=='고정직원',s); chk('찾기 목록에 바로','김고정' in await M())
        await pg.evaluate("dStaff('s2')"); await pg.uncheck('#sfDw'); await pg.fill('#sfDwName',''); await pg.click('[data-a="staffsave"]'); await run(ctx,pg,1500); chk('표시 끄기','dw' not in DB[('staff','s2')]['data'] and '김고정' not in await M()); chk('오류 없음',not pg.errs,pg.errs); await ctx.close()
        # 새 달을 만들면 지난달의 '뺀 사람'은 안 따라옴
        seed(); DB[('pay','daily:2026-12')]['data']['skip']=['정영호']; ctx,pg=await opn('daily',at='2027-01-01T03:00:00Z'); await pg.click('[data-dw="newmonth"]'); await pg.click('[data-dw="createmonth"]'); await run(ctx,pg,1500); J=DB[('pay','daily:2027-01')]['data']; x=await M(); chk('새 달 1일','skip' not in J and '1월' in x and '정영호' in x and '골라서 등록' in x,(x,J.get('skip'))); await ctx.close()
        await b.close()
asyncio.run(main()); print('전체 OK' if not BAD else '실패: '+', '.join(BAD)); raise SystemExit(bool(BAD))
