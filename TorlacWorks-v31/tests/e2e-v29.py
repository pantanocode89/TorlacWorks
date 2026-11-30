from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
# v29: dodir na karticu ne „propada“ na dugmad posla, tastatura se ne otvara sama, Enter = sledeće polje,
# glavne vrste radova prve, mere bez preklapanja i horizontalnog skrola, ponuda sa cenom radova/materijala.
URL = 'http://localhost:4180/index.html'
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True); p = ctx.new_page(); p.set_default_timeout(10000)
    p.add_init_script(LIC); p.on('pageerror', lambda e: errs.append(str(e)))
    pops = []; ctx.on('page', lambda pg: pops.append(pg.url))
    p.goto(URL); p.wait_for_selector('.v25date')
    p.evaluate("""db.clients.push({id:'c1',name:'Pera',phone:'0641234567'});db.sites.push({id:'s1',name:'Stan',address:'Kraljevo, Omladinska 5',client:'c1'});
      db.jobs.push({id:'j1',name:'Moleraj',client:'c1',site:'s1',price:500,currency:'EUR',works:['Moleraj'],workPrices:{Moleraj:500},tasks:[],payments:[],status:'U toku'});go('Poslovi')""")
    p.wait_for_selector('.v18card')
    for _ in range(3):
        p.tap('.v18card'); p.wait_for_timeout(400)
        assert p.evaluate("selected") == 'j1', 'posao nije otvoren'
        assert not pops and p.url.startswith(URL), ('dodir je propao na dugme', pops, p.url)
        p.evaluate("go('Poslovi')"); p.wait_for_selector('.v18card')
    print('dodir na karticu OK')
    p.evaluate("newJob()"); p.wait_for_timeout(300)
    assert p.evaluate("document.activeElement.tagName") not in ('INPUT', 'TEXTAREA'), 'tastatura se otvorila sama'
    p.tap('#modal input[name=cn], #modal .gbody input >> nth=0'); p.keyboard.type('Pera')
    assert p.evaluate("document.activeElement.getAttribute('enterkeyhint')") == 'next'
    p.keyboard.press('Enter'); p.wait_for_timeout(200)
    print('tastatura OK')
    for _ in range(4):
        if p.locator('#modal .gtile').count(): break
        p.click('#modal .gprimary'); p.wait_for_timeout(300)
    tiles = p.locator('#modal .gtile').all_inner_texts()
    assert [t.strip('✓ ').strip() for t in tiles[:3]] == ['Keramika', 'Moleraj', 'Lepak i mrežica'], tiles[:3]
    assert p.locator('#modal .gdivider').inner_text().lower() == 'ostali radovi'
    print('vrste radova OK')
    p.click('#modal .gtile:has-text("Moleraj")'); p.click('#modal .gprimary'); p.wait_for_selector('#modal .v23surfs')
    za = p.locator('#modal .v31s:has-text("Zid A") input'); za.nth(0).fill('4,2'); za.nth(1).fill('2,6'); p.locator('#modal .v31s:has-text("Zid B") input').nth(0).fill('3.5'); p.wait_for_timeout(200)
    tops = p.evaluate("[...document.querySelectorAll('#modal .v31s:first-of-type input')].map(i=>Math.round(i.getBoundingClientRect().top))")
    assert len(set(tops)) == 1, tops
    assert p.evaluate("getComputedStyle(document.querySelector('#modal .v21res')).position") == 'static'
    assert 'm²' in p.inner_text('#modal .v29next')
    assert p.evaluate("document.querySelector('#modal .gfoot').querySelectorAll('button').length") == 1
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#modal').scrollWidth<=document.querySelector('#modal').clientWidth")
    print('mere OK')
    p.evaluate("document.querySelector('#modal').close(); offer('j1')"); p.wait_for_selector('.v18pages img'); p.wait_for_timeout(400)
    bb = p.locator('.v29back').bounding_box(); assert abs(bb['x'] + bb['width'] / 2 - 180) < 3, bb
    print('ponuda OK')
    b.close()
assert not errs, errs
print('e2e-v29 OK')
