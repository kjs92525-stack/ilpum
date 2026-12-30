"""주차 9시 퇴근 · 입사일 전에는 근무로 안 나옴 · 급여 불러오기 시간 (가짜 서버, 지어낸 이름만)."""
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
    putrow('pay','daily:2026-11',{**sheet('11월',[('홀','가나다'),('홀','라마바')]),'calc':{'라마바':{'r':{'pw':60000,'pe':70000},'we':[5,6,0],'ok':1}}}); putrow('pay','daily:2026-12',sheet('12월',[('홀','가나다'),('홀','라마바'),('홀','차카타'),('주차','정영호')]))
    for r in DB[('pay','daily:2026-12')]['data']['rows'][1:]: r[4]=r[5]=''
    n=[0]
    def sp(who,d,**k): n[0]+=1; putrow('spot',f'x{n[0]}',{'id':f'x{n[0]}','name':who,'date':d,'pos':'홀','memo':'',**k})
    pm={'k':'pm'}
    sp('가나다','2026-11-02',sh=pm,memo='6'); sp('가나다','2026-12-01',memo='11'); sp('가나다','2026-12-05'); sp('가나다','2026-12-07',sh=pm); sp('가나다','2026-12-08',sh=pm,memo='6.5+0.5'); sp('가나다','2026-12-12',sh=pm,memo='7'); sp('가나다','2026-12-14',sh=pm,vac=True)
    sp('라마바','2026-12-02',sh=pm); sp('라마바','2026-12-04',sh=pm,memo='늦게 옴'); sp('라마바','2026-12-09',sh={'k':'t','s':'18:00','e':'20:00'},memo='시급 1.1')
    sp('마바','2026-12-10',sh=pm,memo='6'); sp('딴사람','2026-12-11'); DB[('pay','daily:2026-12')]['data']['skip']=[]
    base={'active':True,'type':'regular','pos':'주차','off':[0,1,2,3,4,5]}
    putrow('staff','s1',{**base,'id':'s1','name':'영호','order':0,'dw':True,'dwName':'정영호'})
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
J=lambda: DB[('pay','daily:2026-12')]['data']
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
        seed(); pm={'k':'pm'}; T=lambda s,e='': {'k':'t','s':s,'e':e}; reg={'active':True,'type':'regular','off':[],'noSwap':True}
        putrow('pay','daily:2026-12',sheet('12월',[('주차','주차맨')])); DB[('pay','daily:2026-12')]['data']['rows'][1][4:6]=['','']
        for q,(n,d,pos,sh) in enumerate([('주차맨','01','주차',pm),('주차맨','02','주차',T('17:00','21:00')),('주차맨','03','주차',T('17:30')),('주차맨','04','주차',T('17:30','22:00')),('주차맨','07','주차',T('17:30','21:00')),('주차맨','08','주차',T('17:30','20:00'))]): putrow('spot',f'p{q}',{'id':f'p{q}','name':n,'date':f'2026-12-{d}','pos':pos,'memo':'','sh':sh})
        putrow('staff','k1',{**reg,'id':'k1','name':'주차직원','pos':'주차','order':0}); putrow('staff','k2',{**reg,'id':'k2','name':'홀직원','pos':'홀','order':1}); putrow('staff','k3',{**reg,'id':'k3','name':'새직원','pos':'홀','order':2,'join':'2027-01-01'})
        putrow('spot','n1',{'id':'n1','name':'새직원','date':'2026-12-20','pos':'홀','memo':''}); putrow('pay','staff:k1',{'k':'hour','v':10000}); putrow('pay','staff:k2',{'k':'hour','v':10000})
        ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for()
        h=await pg.evaluate("(()=>{ const S=APP.D.store,p=posStore(S,'주차'),q=posStore(S,'홀'),t=(s,e)=>({k:'t',s,e:e||''}); return [hoursOf(p,null),hoursOf(p,{k:'pm'}),hoursOf(p,t('17:30')),hoursOf(p,t('17:30','22:00')),hoursOf(p,t('17:30','20:00')),spanOf(p,null)[1],spanOf(p,{k:'pm'})[1],hoursOf(q,null),hoursOf(q,{k:'pm'}),hoursOf(q,t('17:30')),spanOf(q,null)[1]]; })()")
        chk('주차만 9시 퇴근, 다른 포지션은 그대로',h==[9,4,3.5,3.5,2.5,1260,1260,10,5,4.5,1320],h)
        c=await pg.evaluate("(()=>{ const D=APP.D,R=resolve(D,pd('2026-12-10')); return R.list.map(x=>[x.name,costOf(D,x,'2026-12-10',4).c]); })()"); chk('시급 계산에 반영',['주차직원',90000] in c and ['홀직원',100000] in c,c)
        n=await pg.evaluate("['2026-12-20','2026-12-31','2027-01-01','2027-01-04'].map(k=>resolve(APP.D,pd(k)).list.filter(x=>x.name==='새직원').map(x=>x.type).join())"); chk('입사일 전에는 직원 근무 없음, 당일알바 기록은 유지',n==['spot','','regular','regular'],n)
        await pg.click('[data-dwc="start"]'); await pg.click('.dwc-list button:has-text("주차맨")'); await pg.wait_for_timeout(300); x=await pg.inner_text('#dBody')
        chk('일용직 계산: 주차 5시반은 모두 한 칸(9시까지), 5시~9시는 오후',sorted(await pg.locator('.dwc-rate tr th:first-child').all_inner_texts())==sorted(['','종일','오후','5시반~8시','5시반~9시','시급']) and '6일 근무' in x,x)
        await pg.fill('[data-dwc-rate="h"]','1.2'); await pg.press('[data-dwc-rate="h"]','Tab'); await pg.wait_for_timeout(300); x=await pg.inner_text('#dBody'); chk('시급 × 9시까지 시간(3.5×3 + 2.5)','156,000원' in x and '1일, 2일' in x,x)
        chk('105만원 안쪽이면 뺀 금액 안 보임','· 근무일 ' not in x)
        await pg.fill('[data-dwc-rate="h"]','10'); await pg.press('[data-dwc-rate="h"]','Tab'); await pg.wait_for_timeout(300); x=await pg.inner_text('#dBody'); chk('105만원 뺀 금액(130만-105만)','1,300,000원' in x and '신고금액 1,050,000원 · 근무일 250,000원' in x,x)
        await pg.fill('[data-dwc-rate="pw"]','5'); await pg.press('[data-dwc-rate="pw"]','Tab'); await pg.wait_for_timeout(300)
        ok=lambda: pg.click('[data-dwc="ok"]'); cells=lambda: pg.evaluate("[dwSheet().rows[1][4],dwSheet().rows[1][5]]"); again=lambda: pg.evaluate("DWC.r=1,dwcShow()")
        async def change(sel,value):
            await pg.fill(sel,value); await pg.press(sel,'Tab'); await pg.wait_for_timeout(300)
        async def confirm(expected,label):
            await ok(); await pg.wait_for_timeout(300)
            v=await cells(); chk(label,v==expected,v)
            chk('확인 상태 유지',await pg.locator('.dwc-list em.ok').count()==1)
        chk('초과 시 두 칸 안내','두 칸에 나눠 넣기' in await pg.inner_text('[data-dwc="ok"]'))
        await confirm(['1,050,000','350,000'],'140만원 분리 입력')
        await pg.wait_for_timeout(2600); saved=DB[('pay','daily:2026-12')]['data']
        chk('두 칸과 실제 총액 저장',saved['rows'][1][4:6]==['1,050,000','350,000'] and saved['calc']['주차맨']['ok']==1400000,saved)
        chk('목록에 총액과 초과액 표시','1,400,000원' in await pg.inner_text('#dBody') and '근무일 350,000원' in await pg.inner_text('#dBody'))
        await pg.evaluate("dwDraft().rows[1][5]='1';dwcShow()")
        chk('초과액이 바뀌면 재확인',await pg.locator('.dwc-list em.bad').count()==1)
        await pg.evaluate("dwDraft().rows[1][5]='350,000'")
        await again(); await change('[data-dwc-rate="h"]','7'); await change('[data-dwc-rate="pw"]','7')
        await confirm(['1,050,000',''],'정확히 105만원이면 초과액 제거')
        await pg.evaluate("dwDraft().rows[1][5]='직접 적은 글'")
        await again(); await change('[data-dwc-day="2026-12-01"]','70001')
        await confirm(['1,050,000','1'],'105만 1원은 1원만 초과')
        await again(); await change('[data-dwc-day="2026-12-01"]','90000')
        await confirm(['1,050,000','20,000'],'초과액 재계산')
        await again(); await change('[data-dwc-day="2026-12-01"]','69999')
        await confirm(['1,049,999','직접 적은 글'],'105만원 미만이면 원래 근무일 복원')
        await pg.evaluate("dwDraft().rows[1][5]='105만원 빼면 350,000원'")
        await again(); await confirm(['1,049,999',''],'예전 자동 문구 제거')
        await pg.evaluate("closeDrawer();dStaff('k3')"); chk('입사일 안내','이 날부터 근무로 나와요' in await pg.inner_text('#dBody')); chk('오류 없음',not pg.errs,pg.errs); await ctx.close()
        # 급여 화면: 같은 엔진으로 불러올 때 주차 시간
        ctx=await b.new_context(timezone_id='Asia/Seoul'); await ctx.route('**/*',handler); pg=await ctx.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e))); await pg.goto('http://localhost:8765/pay.html'); await pg.wait_for_timeout(500)
        items={}
        for r in DB.values(): items.setdefault(r['kind'],{})[r['id']]=r['data']
        v=await pg.evaluate('''items=>{ const D=Core.buildD(items,'x'); pay.rates={}; pay.drates={}; const W=workFromNew(D,'2026-12'),h=(n,d)=>(W[n]&&W[n]['2026-12-'+d]||{}).hours; const o=[h('주차맨','01'),h('주차맨','03'),h('주차맨','04'),h('주차맨','08'),h('주차직원','10'),h('홀직원','10')===undefined,Object.keys(W['새직원']||{}).length]; pay.drates={'주차직원':100000}; o.push(workFromNew(D,'2026-12')['주차직원']['2026-12-10'].hours===undefined); return o; }''',items)
        chk('급여 불러오기: 주차 오후 4·5시반 3.5·종일 9, 홀은 기준 그대로, 입사 전은 당일알바 1일만, 일급은 안 깎음',v==[4,3.5,3.5,2.5,9,True,1,True],v); chk('급여 오류 없음',not pg.errs,pg.errs); await ctx.close()
        await b.close()
asyncio.run(main()); print('전체 OK' if not BAD else '실패: '+', '.join(BAD)); raise SystemExit(bool(BAD))
