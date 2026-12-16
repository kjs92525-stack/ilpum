"""일용직 월별 실행 취소·다시 실행 및 문서 단축키 (모의 서버)."""
import asyncio, json, shutil, time
from playwright.async_api import async_playwright
import t82 as fixture

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(permissions=['clipboard-read','clipboard-write'],viewport={'width':1500,'height':1050})
        await ctx.clock.install(time="2026-11-15T03:00:00Z")
        await ctx.route('**/*',fixture.handler)
        await ctx.route_web_socket(f'wss://{fixture.HOST}/**',lambda ws:asyncio.ensure_future(ws.close()))
        ses={'mode':'remote','ses':{'access_token':'test','refresh_token':'test','expires_at':int(time.time())+3000,'user':{'email':'test@ilpum.invalid'}}}
        await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(ses))});sessionStorage.setItem('fr-pay','1');")
        pg=await ctx.new_page(); errors=[]; pg.on('pageerror',lambda e:errors.append(str(e)))
        await pg.goto('http://localhost:8765/ilpum-schedule.html?view=daily')
        await pg.locator('.dw-grid').wait_for()
        pg.set_default_timeout(4500)
        press=pg.keyboard.press
        def cell(r,c):
            return pg.locator(f'td[data-dwr="{r}"][data-dwc="{c}"]')
        await cell(1,1).click()
        await pg.keyboard.type('new')
        await press('Control+z')
        assert await cell(1,1).inner_text()=='테스트가'
        await press('Control+y')
        assert await cell(1,1).inner_text()=='new'
        await press('Control+z')
        await cell(1,1).dblclick()
        await pg.fill('.dw-editor','수정')
        await press('Tab')
        await press('Control+z')
        assert await cell(1,1).inner_text()=='테스트가'
        await press('Control+Shift+z')
        assert await cell(1,1).inner_text()=='수정'
        await press('Control+s')
        await pg.wait_for_function('!DW.busy && !DW.drafts.size')
        assert fixture.WRITES[-1]['data']['rows'][1][1]=='수정'
        await press('Control+z')
        assert await cell(1,1).inner_text()=='테스트가'
        await pg.click('[data-dw=redo]')
        await cell(1,1).click()
        await press('Shift+ArrowDown')
        await press('Control+d')
        assert await cell(2,1).inner_text()=='수정'
        await press('Control+z')
        assert await cell(2,1).inner_text()=='선택제외'
        await press('Control+y')
        await press('Control+x')
        assert (await pg.evaluate('navigator.clipboard.readText()')).splitlines()==['수정','수정']
        assert not await cell(1,1).inner_text() and not await cell(2,1).inner_text()
        await press('Control+z')
        assert await cell(2,1).inner_text()=='수정'
        await cell(3,1).click()
        await press('Control+v')
        assert await cell(4,1).inner_text()=='수정'
        assert await pg.is_disabled('[data-dw=redo]')
        await press('Control+z')
        assert not await cell(4,1).inner_text()
        await cell(1,0).click()
        await press('Shift+ArrowRight')
        await press('Control+r')
        assert await cell(1,1).inner_text()=='홀'
        await press('Delete')
        await pg.wait_for_function('!DW.drafts.size')
        await pg.click('[data-dw-month="daily:2026-10"]')
        assert await pg.is_disabled('[data-dw=undo]')
        await pg.click('[data-dw-month="daily:2026-11"]')
        await pg.click('[data-dw=wide]')
        await pg.click('[data-dw=undo]')
        assert await cell(1,1).inner_text()=='홀'
        await press('Control+z')
        assert await cell(1,1).inner_text()=='수정'
        await press('Control+Home')
        assert await pg.inner_text('#dw-range')=='A1:A1'
        await press('Control+End')
        assert await pg.inner_text('#dw-range')=='I3:I3'
        await press('Control+f')
        assert await pg.evaluate('document.activeElement.id')=='dw-search'
        await pg.fill('#dw-search','검색')
        await press('Control+z')
        assert await cell(1,1).inner_text()=='수정'
        assert not errors,errors
        await b.close()
        print('월별 실행 취소·다시 실행·잘라내기·채우기·저장·이동·검색 통과')
asyncio.run(main())
