"""예약 수정 임시 보관과 연속 실행 취소 (모의 서버)."""
import asyncio, json, shutil
from playwright.async_api import async_playwright
import t80

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=shutil.which('chromium') or '/opt/pw-browsers/chromium-1194/chrome-linux/chrome')
        pg = await browser.new_page()
        pg.set_default_timeout(5000)
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.route('**/*', t80.handler)
        await pg.route_web_socket(f'wss://{t80.NEW}/**', lambda ws: None)
        await pg.add_init_script(f"localStorage.setItem('ilpum-fr-conf',{json.dumps(json.dumps(t80.S))})")
        await pg.goto('http://localhost:8765/reserve.html')
        done = pg.locator('[data-done=i1]')
        edit = pg.locator('[data-edit=i1]')
        await done.click()
        assert await done.is_checked()
        assert '홍길동' in await pg.inner_text('#toast')
        await pg.keyboard.press('Control+z')
        assert not await done.is_checked()
        await edit.click()
        await pg.fill('#fReq','아기 의자 두 개')
        await pg.mouse.click(2,2)
        await edit.click()
        assert await pg.input_value('#fReq') == '아기 의자 두 개'
        await pg.click('[data-d=save]')
        await done.click()
        await pg.click('#resUndo')
        assert not await done.is_checked()
        await pg.keyboard.press('Control+z')
        await edit.click()
        assert await pg.input_value('#fReq') == '아기의자'
        await pg.click('[data-d=close]')
        await pg.keyboard.press('Control+y')
        await pg.keyboard.press('Control+Shift+z')
        assert await done.is_checked()
        await edit.click()
        assert await pg.input_value('#fReq') == '아기 의자 두 개'
        await pg.click('[data-d=close]')
        await pg.click('#resUndo')
        await pg.click('#resRedo')
        assert await done.is_checked()
        await pg.click('#resUndo')
        await pg.click('#resUndo')
        await edit.click()
        await pg.fill('#fReq','취소할 내용')
        await pg.keyboard.press('Escape')
        await edit.click()
        assert await pg.input_value('#fReq') == '취소할 내용'
        await pg.click('[data-d=close]')
        await edit.click()
        assert await pg.input_value('#fReq') == '아기의자'
        await pg.click('[data-d=close]')
        await pg.click('[data-del=i1]')
        await pg.click('[data-d=yes]')
        assert await pg.is_disabled('#resRedo')
        assert not await edit.count()
        await pg.keyboard.press('Control+z')
        assert await edit.count() == 1
        await pg.fill('#qName','새손님')
        await pg.fill('#qTime','1830')
        await pg.click('[data-act=qadd]')
        assert await pg.locator('.res',has_text='새손님').count() == 1
        await pg.keyboard.press('Control+z')
        assert not await pg.locator('.res',has_text='새손님').count()
        await pg.keyboard.press('Control+y')
        assert await pg.locator('.res',has_text='새손님').count() == 1
        assert not errors, errors
        await browser.close()

asyncio.run(main())
