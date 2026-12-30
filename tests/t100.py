"""스케줄엔 있는데 일용직 명단에 없는 당일알바 찾기 (가짜 서버, 지어낸 이름만)."""
import asyncio, json, os, shutil, time
from playwright.async_api import async_playwright
import t82 as fixture
BAD=[]
def chk(n,ok,x=''):
    print(('OK ' if ok else 'FAIL ')+n,'' if ok else str(x)[:400]); BAD.append(n) if not ok else None
def spot(i,name,date,pos='홀',**k): fixture.ROWS.append({'kind':'spot','id':i,'data':{'id':i,'name':name,'date':date,'pos':pos,'memo':'6.5',**k}})
spot('s1','테스트가','2026-11-03'); spot('s2','지난달직원','2026-11-04','주방'); spot('s3','지난달직원','2026-11-21','주방'); spot('s4','새사람','2026-11-02','2층홀')
spot('s5','테스트나','2026-11-05','주차'); spot('s6','???','2026-11-06',vac=True); spot('s7','시월사람','2026-10-06'); spot('s8',' 새사람 ','2026-11-02'); spot('s9','선택제외','2026-11-07')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1400,'height':1000}); await ctx.clock.install(time='2026-11-15T03:00:00Z'); await ctx.route('**/*',fixture.handler)
        await ctx.route_web_socket(f'wss://{fixture.HOST}/**',lambda ws:asyncio.ensure_future(ws.close()))
        ses={'mode':'remote','ses':{'access_token':'test','refresh_token':'test','expires_at':int(time.time())+3000,'user':{'email':'test@ilpum.invalid'}}}
        await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(ses))});sessionStorage.setItem('fr-pay','1');")
        pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); shot=os.environ.get('SHOT100')
        await pg.goto('http://localhost:8765/ilpum-schedule.html?view=daily'); await pg.locator('.dw-grid').wait_for()
        T=lambda: pg.inner_text('#dw-miss'); rows=lambda: pg.evaluate("dwSheet().rows.map(r=>r.slice())")
        x=await T(); chk('명단에 없는 사람만(빈자리·다른 달·있는 사람 제외)','없는 알바 3명' in x and all(n in x for n in ('지난달직원','새사람','테스트나')) and '시월사람' not in x and '선택제외' not in x and '???' not in x,x)
        await pg.click('[data-dw="miss"]'); x=await T(); chk('날짜·지난달 정보·비슷한 이름','2일 근무: 4일, 21일' in x and '2026년 10월 명단의 정보' in x and '비슷한 이름이 있어요: 테스트가' in x,x); chk('같은 날 두 번은 하루','2층홀 1일 근무: 2일' in x or '홀 1일 근무: 2일' in x,x)
        if shot: await pg.screenshot(path=shot+'a.png')
        await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(200); chk('폰에서도 보이고 옆으로 안 넘침',await pg.locator('#dw-miss').is_visible() and await pg.evaluate("document.querySelector('#dw-miss').scrollWidth<=document.querySelector('#dw-miss').clientWidth+1"))
        if shot: await pg.screenshot(path=shot+'b.png')
        await pg.set_viewport_size({'width':1400,'height':1000})
        P=lambda n: pg.check(f'.dw-miss li:has-text("{n}") input'); chk('처음엔 아무도 체크 안 됨, 버튼 꺼짐',await pg.locator('[data-miss-pick]:checked').count()==0 and await pg.locator('[data-dw="missgo"]').is_disabled())
        await pg.click('[data-dw="missall"]'); x=await T(); chk('전체 선택','선택한 3명 등록' in x and '전체 해제' in x,x); await pg.click('[data-dw="missall"]'); chk('전체 해제',await pg.locator('[data-miss-pick]:checked').count()==0 and await pg.locator('[data-dw="missgo"]').is_disabled())
        await P('지난달직원'); chk('체크한 수','선택한 1명 등록' in await T()); await pg.evaluate('render()'); chk('화면이 새로 그려져도 체크 유지','선택한 1명 등록' in await T()); await pg.click('[data-dw="missgo"]'); R=await rows(); L=R[-1]
        chk('지난달 정보 가져와 추가(신고금액·근무일·비고는 비움)',L[0]=='주방' and L[1]=='지난달직원' and L[3]=='불가능' and L[6]=='현찰' and L[4]=='' and L[5]=='' and L[8]=='',L); chk('목록에서 빠짐','없는 알바 2명' in await T(),await T())
        await pg.click('[data-dw="undo"]'); chk('실행 취소',len(await rows())==3 and '없는 알바 3명' in await T()); await pg.click('[data-dw="redo"]'); chk('다시 실행',len(await rows())==4)
        await pg.click('.dw-miss li:has-text("테스트나") [data-dw="missskip"]'); x=await T(); chk('같은 사람 빼기','없는 알바 1명' in x and '테스트나 되돌리기' in x,x)
        await P('새사람'); await pg.click('[data-dw="missgo"]'); R=await rows(); chk('처음 온 사람은 이름·근무형태만',R[-1][:3]==['홀','새사람',''] ,R[-1]); x=await T(); chk('다 확인함','모두 확인됐어요' in x,x)
        await pg.click('[data-dw="missback"]'); chk('되돌리기','없는 알바 1명' in await T())
        await pg.click('[data-dw="missskip"]'); await ctx.clock.run_for(4000); await pg.wait_for_timeout(500); w=[q for q in fixture.WRITES if q['id']=='daily:2026-11']; chk('자동 저장(뺀 사람 포함)',w and w[-1]['data'].get('skip')==['테스트나'] and len(w[-1]['data']['rows'])==5,w[-1:] )
        chk('다른 달 원장·스케줄은 안 건드림',all(q['id']=='daily:2026-11' for q in fixture.WRITES),[q['id'] for q in fixture.WRITES])
        # 표에서 이름을 지우면 다시 나옴
        await pg.evaluate("()=>{const s=dwDraft();s.rows[4][1]='';dwDirty()}"); await ctx.clock.run_for(600); await pg.wait_for_timeout(100); x=await T(); chk('이름을 지우면 다시 찾음','새사람' in x and '없는 알바 1명' in x,x)
        await pg.click('[data-dw-month="daily:2026-10"]'); x=await T(); chk('다른 달로 가면 그 달로','10월 스케줄' in x and '시월사람' in x,x)
        chk('화면 오류 없음',not errs,errs); await b.close()
asyncio.run(main()); print('전체 OK' if not BAD else '실패: '+', '.join(BAD)); raise SystemExit(bool(BAD))
