"""일용직 원장 열 너비·행 높이(2026-11-29): 머리글 가장자리를 끌면 바뀌고 자동 저장, 끈 뒤 열 선택 안 됨, 두 번 누르면 원래대로 (가짜 서버)."""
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
        # 열(B) 넓히기
        th=pg.locator('[data-dw-col="1"]'); w0=(await th.bounding_box())['width']
        h=await pg.locator('[data-rzc="1"]').bounding_box()
        await pg.mouse.move(h['x']+h['width']/2,h['y']+h['height']/2); await pg.mouse.down()
        await pg.mouse.move(h['x']+h['width']/2+80,h['y']+h['height']/2,steps=5); await pg.mouse.up()
        w1=(await th.bounding_box())['width']
        assert w1>w0+60, (w0,w1)
        assert await pg.evaluate('dwRange()') is None or await pg.evaluate('dwRange().c0')!=1 or await pg.evaluate('dwRange().r1')!=2, '끈 뒤 열 선택되면 안 됨'
        # 행(2행) 높이 키우기
        tr=pg.locator('[data-dw-row="1"]'); h0=(await tr.bounding_box())['height']
        r=await pg.locator('[data-rzr="1"]').bounding_box()
        await pg.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2); await pg.mouse.down()
        await pg.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2+50,steps=5); await pg.mouse.up()
        h1=(await tr.bounding_box())['height']
        assert h1>h0+35, (h0,h1)
        # 자동 저장
        await pg.wait_for_function("DW.drafts.size===0", timeout=6000)
        last=[x for x in fixture.WRITES if x['id']=='daily:2026-11'][-1]['data']
        assert last['widths'][1]>fixture.SHEET['widths'][1]+60 and last['heights']['1']>=h0+35, (last['widths'],last.get('heights'))
        # 다시 열어도 그대로
        await pg.reload(); await pg.locator('.dw-grid').wait_for()
        assert abs((await pg.locator('[data-dw-col="1"]').bounding_box())['width']-w1)<3
        # 두 번 누르면 원래 너비
        await pg.locator('[data-rzc="1"]').dblclick()
        assert abs((await pg.locator('[data-dw-col="1"]').bounding_box())['width']-w0)<3
        # 일반 머리글 클릭은 여전히 열 선택
        await pg.wait_for_timeout(400)
        await pg.locator('[data-dw-col="2"]').click(position={'x':10,'y':10})
        assert await pg.evaluate('dwRange().c0')==2
        assert not errors, errors
        print('전체 OK: 일용직 열 너비·행 높이')
        await b.close()
asyncio.run(main())
