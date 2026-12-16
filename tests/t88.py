"""일용직 원장 여분 행 입력·자동 확장·재접속·붙여넣기 (모의 서버)."""
import asyncio, json, shutil, time
from playwright.async_api import async_playwright
import t82 as fixture

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':1500,'height':1050})
        await ctx.clock.install(time="2026-11-15T03:00:00Z")
        await ctx.route('**/*',fixture.handler)
        await ctx.route_web_socket(f'wss://{fixture.HOST}/**',lambda ws:asyncio.ensure_future(ws.close()))
        ses={'mode':'remote','ses':{'access_token':'test','refresh_token':'test','expires_at':int(time.time())+3000,'user':{'email':'test@ilpum.invalid'}}}
        await ctx.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(ses))});sessionStorage.setItem('fr-pay','1');")
        pg=await ctx.new_page(); errors=[]; pg.on('pageerror',lambda e:errors.append(str(e)))
        await pg.goto('http://localhost:8765/ilpum-schedule.html?view=daily')
        await pg.locator('.dw-grid').wait_for()
        rows=pg.locator('.dw-grid tbody tr')
        assert await rows.count()==23
        assert await pg.evaluate('dwSheet().rows.length')==3
        await pg.click('[data-dw=wide]')
        cell=pg.locator('[data-dwr="3"][data-dwc="1"]')
        await cell.dblclick()
        editor=pg.locator('.dw-editor')
        await editor.fill('신규직원')
        await editor.press('Enter')
        assert await editor.get_attribute('aria-label')=='B5 수정'
        assert await rows.count()==24
        await editor.dispatch_event('keydown', {'key':'ArrowRight','isComposing':True})
        assert await editor.get_attribute('aria-label')=='B5 수정'
        await editor.press('ArrowUp')
        assert await pg.inner_text('#dw-range')=='B4:B4'
        for key,ref in [('ArrowRight','C4'),('ArrowDown','C5'),('ArrowLeft','B5')]:
            await pg.keyboard.press(key)
            assert await pg.inner_text('#dw-range')==f'{ref}:{ref}'
        await pg.keyboard.press('ArrowUp')
        await pg.keyboard.press('F2')
        await editor.fill('신규직원2')
        await editor.press('ArrowRight')
        assert await pg.inner_text('#dw-range')=='C4:C4'
        await pg.wait_for_function('DW.drafts.size===0',timeout=7000)
        saved=fixture.WRITES[-1]['data']['rows']
        assert len(saved)==4 and saved[3][1]=='신규직원2'
        await pg.reload()
        await cell.wait_for()
        assert await cell.inner_text()=='신규직원2'
        assert await rows.count()==24
        await pg.click('[data-dwr="23"][data-dwc="1"]')
        await pg.keyboard.press('Delete')
        assert await pg.evaluate('DW.drafts.size')==0
        await pg.dblclick('[data-dwr="23"][data-dwc="1"]')
        await editor.fill('마지막칸')
        await editor.press('Enter')
        assert await editor.get_attribute('aria-label')=='B25 수정'
        await editor.press('Escape')
        await pg.evaluate("DW.a={r:24,c:1}; DW.b={r:26,c:1}; dwPasteRows([['추가']])")
        assert await pg.evaluate('dwSheet().rows.slice(24).map(row=>row[1])')==['추가']*3
        assert await rows.count()==47
        assert not errors,errors
        await b.close()
        print('여분 행 입력 및 자동 저장·복원 통과')
asyncio.run(main())
