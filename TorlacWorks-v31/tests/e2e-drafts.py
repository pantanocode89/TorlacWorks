from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_context(viewport={'width':390,'height':844}).new_page()
    p.add_init_script(LIC)
    p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:(errs.append('NATIVE'),d.dismiss()))
    p.add_init_script("localStorage.twIntroSeen='1'")
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v15new')
    nxt=lambda: p.locator('.gprimary').click()
    def make(name,ph):
        p.evaluate("go('Pregled')"); p.click('.v15new'); p.fill('[name=cn]',name); p.fill('[name=phone]',ph); nxt()
        p.click('.gtile >> text=Moleraj'); nxt(); p.click('.glink'); nxt(); nxt(); nxt()  # v24: + korak Materijal
        p.click('dialog.twdlg >> text=Sačuvaj bez cene')  # v20: posao bez cene traži potvrdu
    p.click('.v15new'); p.fill('[name=cn]','Draft Dan'); p.locator('.gicon').nth(1).click()
    p.wait_for_selector('dialog.twdlg'); p.click('text=Sačuvaj nacrt'); p.wait_for_timeout(300)
    p.click('.v15new'); assert p.input_value('[name=cn]')==''; print('prazan OK')
    p.locator('.gicon').nth(1).click(); p.wait_for_timeout(200); assert p.locator('dialog.twdlg').count()==0
    p.evaluate("go('Poslovi')"); p.click('.twdrafts >> text=Otvori'); print('nacrt ime:',p.input_value('[name=cn]'))
    p.locator('.gicon').nth(1).click(); p.wait_for_timeout(200); print('izlaz bez izmena, dialog:',p.locator('dialog.twdlg').count())
    make('Marko','064 111 2222'); p.wait_for_function("db.jobs.length===1")
    make('Marko M.','+381 64 111 2222'); p.wait_for_selector('dialog.twdlg'); print(p.inner_text('dialog.twdlg h2'))
    p.click('text=Da, koristi'); p.wait_for_function("db.jobs.length===2"); print('klijenata',p.evaluate("db.clients.length"))
    print('GRESKE',errs); b.close()
