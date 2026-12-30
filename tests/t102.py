"""일용직 한 달 금액 계산 서랍: 사람별 출근일·금액 설정·특정일 변경·총합·신고금액에 넣기 (가짜 서버, 지어낸 이름만)."""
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
        S=os.environ.get('SHOT102'); shot=lambda pg,k: pg.screenshot(path=S.replace('.png',k+'.png')) if S else asyncio.sleep(0)
        seed(); ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for(); D=lambda: pg.inner_text('#dBody'); F=lambda: pg.inner_text('#dFoot')
        w=lambda: pg.wait_for_timeout(300)
        async def put(sel,v): await pg.fill(sel,v); await pg.press(sel,'Tab'); await w()
        day=lambda n: f'.dwc-days li:has(b:text-is("{n}"))'
        cal=lambda n: f'[data-d="2026-12-{n:02d}"]'
        await pg.click('[data-dwc="start"]'); await w(); x=await D(); chk('명단 4명과 총합','4명 중 0명 확인함' in x and x.count('확인 전')==3 and '스케줄 기록 없음' in x,x); await shot(pg,'a')
        chk('빠진 근무 표시','근무 14건 중 13건' in x and '딴사람 11일' in x,x)
        await pg.click('.dwc-list button:has-text("가나다")'); await w(); x=await D()
        chk('출근한 날 5일(휴가 제외), 메모 금액 합',await pg.locator('.dwc-days li').count()==5 and '250,000원' in x and '금액 없는 날 2일: 5일, 7일' in x and '오후 평일' in x and await pg.locator('.dwc-cal .on').count()==3 and await pg.locator('.dwc-cal .bad').count()==2,x)
        await pg.click('[data-dwc="ok"]'); await w(); chk('금액 빠진 날이 있으면 안 넣음',J()['rows'][1][4]=='' and 'calc' not in J())
        await pg.click('[data-dwc="missoff"]'); await w(); x=await D(); chk('금액 없는 날 한 번에 안 나옴','3일 근무' in x and '금액 없는 날' not in x and await pg.locator('.dwc-cal .x').count()==2,x)
        await pg.click('[data-dwc="alloff"]'); await w(); chk('모두 안 나옴',(await D()).count('안 나옴')>=5 and '0일 근무' in await D()); await pg.click(cal(1)); await w(); chk('나온 날만 누르기','1일 근무' in await D() and '110,000원' in await D()); await pg.click('[data-dwc="allon"]'); await w(); chk('모두 출근','5일 근무' in await D())
        x=await pg.inner_text('[data-dwc="fill"]'); chk('지난 메모 금액 찾기','종일 평일 11만' in x and '오후 평일 6만' in x and '오후 주말 7만' in x and '종일 주말' not in x,x); await pg.click('[data-dwc="fill"]'); await w()
        x=await D(); chk('오후 평일 채워짐','310,000원' in x and '금액 없는 날 1일' in x,x)
        await put('[data-dwc-rate="fe"]','13'); x=await D(); chk('종일 주말 13만','440,000원' in x and '금액 없는 날' not in x,x); await shot(pg,'b')
        await put(day('7일 (월)')+' input','7.5'); x=await pg.inner_text(day('7일 (월)')); chk('특정일만 변경','직접 고침 (원래 60,000원)' in x and '455,000원' in await D(),x)
        await pg.click(day('8일 (화)')+' [data-dwc="off"]'); await w(); x=await D(); chk('안 나온 날 빼기','385,000원' in x and '4일 근무' in x,x); await pg.click(cal(8)); await w(); chk('원래대로','455,000원' in await D())
        await pg.click(cal(20)); await w(); chk('빠진 날짜 추가(일요일 오후 7만)','525,000원' in await D(),await D())
        await pg.click(cal(7)); await w(); await pg.click(cal(7)); await w(); chk('뺐다 넣어도 고친 금액 유지','525,000원' in await D())
        await pg.click('[data-dwc="kind"]'); await w(); chk('추가한 날 종일로','585,000원' in await D()); await pg.click('[data-dwc="kind"]'); await w(); await pg.click(cal(21)); await w(); await pg.click(cal(21)); await w(); chk('추가한 날 다시 누르면 사라짐','525,000원' in await D() and await pg.locator('.dwc-cal .x').count()==0)
        await put(day('5일 (토)')+' input','abc'); chk('이상한 금액은 무시','525,000원' in await D()); await put(day('5일 (토)')+' input','130,000'); chk('원 단위로도','525,000원' in await D())
        await pg.click('[data-dwc="ok"]'); await run(ctx,pg); r=J()['rows']; chk('확인하면 신고금액에 저장',r[1][4]=='525,000' and r[2][4]=='' and r[1][8]=='메모',r); chk('계산 기록 저장',J()['calc']['가나다']['ok']==525000 and J()['calc']['가나다']['r']['fe']==130000,J().get('calc')); chk('표에도 바로','525,000' in await pg.inner_text('.dw-grid'))
        chk('다음 사람으로','라마바' in await pg.inner_text('#dTitle')); x=await D(); chk('지난달 설정 이어받기(금요일도 주말, 시급 메모 2시간)','2026년 11월 설정을 가져왔어요' in x and '212,000원' in x and '늦게 옴' in x and "'마바'" in x,x)
        await pg.click('[data-dwc="we"][data-w="5"]'); await w(); chk('주말 요일 바꾸기','202,000원' in await D()); await pg.click('[data-dwc="ok"]'); await run(ctx,pg); chk('지난달 자료는 그대로',J()['rows'][2][4]=='202,000' and DB[('pay','daily:2026-11')]['data']['calc']['라마바']['we']==[5,6,0])
        x=await D(); chk('짧게 적힌 이름 합침',J()['rows'][2][4]=='202,000',J()['rows'][2]); chk('고정알바(직원, 토요일만)는 명단 이름으로, 기록 없는 사람은 건너뜀','정영호' in await pg.inner_text('#dTitle') and await pg.locator('.dwc-days li').count()==4,x)
        await pg.click('[data-dwc="list"]'); await w(); x=await D(); chk('명단에 확인 표시','4명 중 2명 확인함' in x and '신고금액 525,000' in x,x); await shot(pg,'c')
        v=await pg.evaluate("['2.4 2시간 / 6시-8시','2시간','6.5만','시급 1.1',''].map(m=>(dwcWritten({sh:{k:'pm'},ruleIds:[]},'2026-12-08',2,m)||{}).v||0)"); chk('설명이 붙은 메모 금액',v==[24000,0,65000,55000,0],v)
        # 화면을 새로 열어도 그대로, 스케줄이 바뀌면 알려줌
        await ctx.close(); putrow('spot','y1',{'id':'y1','name':'가나다','date':'2026-12-22','pos':'홀','memo':'11'}); ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for(); await pg.click('[data-dwc="start"]'); await w(); x=await D(); chk('확인 뒤 스케줄이 바뀌면 표시','확인 뒤 금액이 달라졌어요' in x and '4명 중 1명 확인함' in x and '635,000원' in x,x)
        await pg.keyboard.press('Escape'); await w(); await pg.click('.dw-grid td[data-dwr="1"][data-dwc="1"]'); await w(); await pg.click('[data-dwc="one"]'); await w(); chk('표에서 이름을 골라 바로 열기','가나다' in await pg.inner_text('#dTitle'))
        await pg.set_viewport_size({'width':390,'height':844}); await w(); chk('폰에서 옆으로 안 넘침',await pg.evaluate("(b=>b.scrollWidth<=b.clientWidth+1)(document.querySelector('#dBody'))") and await pg.locator('[data-dwc="ok"]').is_visible()); await shot(pg,'m'); await pg.evaluate("document.querySelector('.dwc-days').scrollIntoView()"); await shot(pg,'n')
        chk('오류 없음',not pg.errs,pg.errs); await ctx.close()
        # 성을 빼고 적은 이름: 저절로 합침 / 헷갈리면 안 합침 / 떼기
        seed(); d=DB[('pay','daily:2026-12')]['data']; d['skip']=[]; d['rows'].append(['홀','김도레','','가능','','','','','']); d['rows'].append(['홀','미파','','가능','','','','','']); d['rows'].append(['홀','박솔라','','가능','','','','','']); d['rows'].append(['홀','최시도','','가능','','','','',''])
        for q,(n,a) in enumerate([('도레','03'),('김도레','04'),('이미파','05'),('솔라','07'),('이솔라','08'),('시도','09'),('최시도','09')]): putrow('spot',f'n{q}',{'id':f'n{q}','name':n,'date':f'2026-12-{a}','pos':'홀','memo':'6','sh':{'k':'pm'}})
        putrow('staff','s9',{'id':'s9','name':'도레','type':'regular','pos':'홀','off':[0,1,2,3,4,5],'active':False,'noSwap':True,'order':9})
        ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for(); x=await pg.inner_text('#dw-miss'); chk('성 없이 적은 이름 합침(양쪽 방향)','마바 → 라마바' in x and '도레 → 김도레' in x and '이미파 → 미파' in x,x); chk('헷갈리거나 같은 날 둘 다 일하면 안 합침','→ 박솔라' not in x and '→ 최시도' not in x and '없는 알바 4명' in x,x)
        await pg.click('[data-dwc="start"]'); await w(); x=await D(); chk('안 합친 근무는 빠진 근무로 표시','솔라 7일' in x and '이솔라 8일' in x and '시도 9일' in x and '도레 3일' not in x,x)
        await pg.click('.dwc-list button:has-text("김도레")'); await w(); x=await D(); chk('합친 날이 계산에','2일 근무' in x and '120,000원' in x and "'도레'" in x,x); chk('퇴사 직원도 성 없이 찾기','직원 목록의' in x and '직원으로 일한 날 4일' in x,x)
        await pg.click('[data-dwc="split"]'); await w(); x=await D(); chk('다른 사람이면 떼기','1일 근무' in x and '60,000원' in x and "합쳤어요" not in x,x); await run(ctx,pg); await pg.keyboard.press('Escape'); await w(); x=await pg.inner_text('#dw-miss'); chk('뗀 사람은 명단에 없는 사람으로','없는 알바 5명' in x and '도레 → ' not in x and J()['alias']=={'도레':''},x); chk('오류 없음3',not pg.errs,pg.errs); await ctx.close()
        # 시간으로 적은 고정알바(5시반~9시), 퇴사 처리된 직원, 쉬는 날 금액 메모, 휴무지급
        seed(); st={'k':'t','s':'17:30','e':'21:00'}; reg={'active':True,'type':'regular','pos':'주차','off':[0,6],'noSwap':True}
        putrow('pay','daily:2026-12',sheet('12월',[('주차','시간맨'),('주차','퇴사맨')])); putrow('staff','s1',{**reg,'id':'s1','name':'시간맨','order':0,'dw':True,'wk':{str(i):{'sh':st} for i in range(1,6)}}); putrow('staff','s2',{**reg,'id':'s2','name':'퇴사맨','order':1,'active':False,'wk':{str(i):{'sh':{'k':'pm'}} for i in range(1,6)}})
        for d,v in (('01',{'st':'off'}),('05',{'memo':'5'}),('06',{'st':'paidoff'}),('21',{'memo':'4.2'})): putrow('dc',f'2026-12-{d}|s1',v)
        for d in range(16,32): putrow('dc',f'2026-12-{d}|s2',{'st':'off'})
        putrow('spot','z1',{'id':'z1','name':'퇴사맨','date':'2026-12-15','pos':'주차','memo':'4.8','sh':{'k':'pm'}})
        ctx,pg=await opn('daily'); await pg.locator('.dw-grid').wait_for(); await pg.click('[data-dwc="start"]'); await w(); x=await D(); chk('퇴사 직원 확인 필요 표시','직원으로 일한 날 10일 확인 필요' in x,x); await pg.click('.dwc-list button:has-text("시간맨")'); await w(); x=await D()
        chk('시간 근무 빠짐없이(평일 22 + 메모날 + 휴무지급)','24일 근무' in x and '5시반~9시 평일' in x and await pg.locator('[data-dwc-rate="t17:30-21:00w"]').count()==1 and '쉬는 날인데 금액이 적혀' in x and '휴무지급' in x,x); await shot(pg,'t')
        await put('[data-dwc-rate="fw"]','9'); chk('종일 금액으로 어림하지 않음','금액 없는 날 22일' in await D(),await D())
        x=await pg.inner_text('[data-dwc="fill"]'); chk('직원 메모에서도 금액 찾기','5시반~9시 평일 4.2만' in x,x); await pg.click('[data-dwc="fill"]'); await w(); await put('[data-dwc-rate="fe"]','7'); x=await D(); chk('합계(22×4.2 + 5 + 7)','1,044,000원' in x and '금액 없는 날' not in x,x); await pg.click('[data-dwc="ok"]'); await run(ctx,pg); chk('저장',J()['rows'][1][4]=='1,044,000')
        x=await D(); chk('퇴사 직원 물어보기','직원으로 일한 날 10일' in x and '1일 근무' in x,x); await shot(pg,'u'); await pg.click('[data-dwc="ok"]'); await w(); chk('고르기 전에는 확인 안 됨',J()['rows'][2][4]=='120,000'); await pg.click('[data-dwc="stadd"]'); await w(); await put('[data-dwc-rate="pw"]','4.8'); x=await D(); chk('넣은 뒤 합계','11일 근무' in x and '528,000원' in x and '아직 안 들어갔어요' not in x,x)
        await pg.click('[data-dwc="ok"]'); await run(ctx,pg); chk('퇴사 직원 저장',J()['rows'][2][4]=='528,000'); chk('오류 없음2',not pg.errs,pg.errs); await ctx.close()
        ctx,pg=await opn('daily',at='2027-01-01T03:00:00Z'); await pg.click('[data-dw="newmonth"]'); await pg.click('[data-dw="createmonth"]'); await run(ctx,pg,1500); chk('새 달에 계산은 안 따라옴','calc' not in DB[('pay','daily:2027-01')]['data']); await ctx.close()
        ctx,pg=await opn('daily',pay='0'); chk('금액을 숨기면 버튼 없음',await pg.locator('[data-dwc]:visible[data-dwc="start"]').count()==0); await ctx.close()
        await b.close()
asyncio.run(main()); print('전체 OK' if not BAD else '실패: '+', '.join(BAD)); raise SystemExit(bool(BAD))
