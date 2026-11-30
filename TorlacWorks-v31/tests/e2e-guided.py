from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_context(viewport={'width':390,'height':844}).new_page()
    p.add_init_script(LIC)
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.on('dialog',lambda d:(errs.append('NATIVE '+d.message),d.dismiss()))
    p.add_init_script("localStorage.twIntroSeen='1'")
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v15new')
    shot=lambda n: (p.wait_for_timeout(350), p.screenshot(path=f'/tmp/s{n}.png'))
    nxt=lambda: p.locator('.gprimary').click()
    p.click('.v15new'); shot(1)
    p.fill('[name=cn]','Petar Petrović'); p.fill('[name=phone]','064 555 1234'); p.fill('[name=sn]','Beograd, Ulica 1'); nxt()
    p.click('.gtile >> text=Moleraj'); shot(2); nxt()
    p.fill('input >> nth=0','5,5') if False else None
    za=p.locator('.v31s:has-text("Zid A") input'); za.nth(0).fill('5,5'); za.nth(1).fill('2,6'); p.locator('.v31s:has-text("Zid B") input').nth(0).fill('3.2')
    # v21: otvori se dodaju dugmićima; "Drugo" = 1 × 3 m = 3 m²
    p.click('.v21open button:has-text("Drugo")'); o=p.locator('.v21orow input'); o.nth(0).fill('1'); o.nth(1).fill('3'); shot(3)
    print('rezultat:',p.inner_text('.v21big')); assert p.inner_text('.v21big')=='59,84 m²'
    nxt(); p.wait_for_selector('.v24mat')  # v24: materijal je poseban korak — 200 € kao jedna stavka
    p.click('.v24add'); it=p.locator('.v24item').last; it.locator('.v24itop input').fill('Materijal'); r=it.locator('.v24irow input'); r.nth(0).fill('1'); r.nth(2).fill('200'); it.locator('.v24cur button[aria-label="Cena u EUR"]').click()
    nxt(); p.wait_for_selector('.gseg')
    p.locator('.gbody input[inputmode=decimal]').nth(0).fill('4'); shot(4)
    print('ukupno:',p.inner_text('.gtotal')); nxt(); shot(5)
    p.click('text=Sačuvaj posao'); p.wait_for_function("db.jobs.length===1")
    j=p.evaluate("db.jobs[0]"); print('posao:',j['name'],j['price'],len(p.evaluate("db.measurements")))
    # paušal bez mera
    p.evaluate("go('Pregled')"); p.click('.v15new'); p.fill('[name=cn]','Ana'); nxt(); p.click('.gtile >> text=Keramika'); nxt()
    p.click('.glink'); nxt(); p.locator('.gbody input[inputmode=decimal]').nth(0).fill('1500'); nxt(); nxt()
    p.wait_for_timeout(800); print("STATE",p.evaluate("jw&&[jw.step,jw.cn,jw.works,jw.pmode,jw.extras]"), p.locator("dialog.twdlg h2").all_inner_texts()); p.screenshot(path="/tmp/dbg.png")
    p.wait_for_function("db.jobs.length===2",timeout=3000); print('paušal cena:',p.evaluate("db.jobs[1].price"))
    print('GRESKE:',[e for e in errs if 'TUNNEL' not in e]); b.close()
