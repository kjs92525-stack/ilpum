"""한글 첫 글자 조합과 삭제 후 스크롤 유지 (모의 서버)."""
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
        await pg.evaluate("""()=>{
          const s=dwSheet();
          while(s.rows.length<100) s.rows.push(s.widths.map(()=>'값'));
          render();
        }""")
        await pg.set_viewport_size({'width':1000,'height':740})
        cell=pg.locator('[data-dwr="80"][data-dwc="8"]')
        await cell.click()
        grid=pg.locator('.dw-scroll')
        pos='el=>[el.scrollTop,el.scrollLeft]'
        before=await grid.evaluate(pos)
        assert min(before)>0,before
        await pg.keyboard.press('Delete')
        assert await grid.evaluate(pos)==before
        assert await cell.inner_text()==''
        assert await pg.evaluate('document.activeElement.matches(".dw-ready")')
        # 첫 물리 키가 영문으로 보고돼도 실제 조합 문자열만 사용한다.
        await pg.keyboard.down('g')
        await pg.keyboard.up('g')
        assert await pg.input_value('.dw-editor')=='g'
        await pg.keyboard.press('Escape')
        await pg.keyboard.press('ArrowLeft')
        await pg.locator('.dw-ready').dispatch_event('keydown',{'key':'g','code':'KeyG'})
        cdp=await ctx.new_cdp_session(pg)
        for text in ['ㅎ','하','한']:
            await cdp.send('Input.imeSetComposition',dict(text=text,selectionStart=1,selectionEnd=1))
            assert await pg.input_value('.dw-editor')==text
        await cdp.send('Input.insertText',dict(text='한'))
        await pg.keyboard.insert_text('글')
        await pg.keyboard.press('ArrowDown')
        assert await pg.evaluate("dwSheet().rows[80][7]")=='한글'
        await pg.keyboard.press('Shift+ArrowRight')
        before=await grid.evaluate(pos)
        await pg.keyboard.press('Backspace')
        assert await grid.evaluate(pos)==before
        assert await pg.evaluate('dwSheet().rows[81].slice(7)')==['','']
        await pg.wait_for_function('DW.drafts.size===0',timeout=7000)
        rows=fixture.WRITES[-1]['data']['rows']
        assert rows[80][7:]==['한글',''] and rows[81][7:]==['','']
        assert not errors,errors
        await b.close()
        print('한글 조합·영문 입력·삭제 위치 유지·자동 저장 통과')
asyncio.run(main())
