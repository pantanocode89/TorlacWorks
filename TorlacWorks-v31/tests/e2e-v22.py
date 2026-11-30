from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
# v22: početna, podsetnik 3 dana, kalendar sa crvenim slovima, gips sa dodatnim stavkama, skica.
import tempfile, os
errs=[]; out=os.path.join(tempfile.gettempdir(),'v22_')
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_page(viewport={'width':390,'height':844}); p.set_default_timeout(8000)
    p.add_init_script(LIC)
    p.on('pageerror',lambda e:errs.append(str(e))); p.on('console',lambda m: m.type=='error' and errs.append(m.text)); p.on('response',lambda r: r.status>=400 and print('404',r.url))
    import json; p.route('https://kurs.resenje.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=json.dumps({'code':'EUR','date':'2026-11-30','exchange_middle':117.2})))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v15sheet .v15owed'); p.wait_for_timeout(600)
    p.evaluate("""()=>{db.clients.push({id:'c1',name:'Jovan Jovanović',phone:'063 222 3333'},{id:'c2',name:'Ana Petrović',phone:'064 1'});db.sites.push({id:'s1',name:'Novi Sad',address:'Bulevar 12',client:'c1'},{id:'s2',name:'Zemun',client:'c2'});
      db.jobs.push({id:'j1',name:'Moleraj',client:'c1',site:'s1',price:900,paid:300,payments:[],status:'U toku',start:'2026-11-26',days:5,currency:'EUR',tasks:[],photos:[],materials:[]},
                   {id:'j2',name:'Keramika',client:'c2',site:'s2',price:1500,paid:0,payments:[],status:'Ponuda',start:'2026-12-02',days:6,currency:'EUR',tasks:[],photos:[],materials:[{name:'Lepak',bought:false}]}); render();}""")
    p.wait_for_timeout(300); p.screenshot(path=out+'home.png')
    p.evaluate("()=>{v22remind()}"); p.wait_for_selector('dialog.twdlg'); assert 'Za 2 dana' in p.inner_text('dialog.twdlg h2'); p.screenshot(path=out+'remind.png'); p.click('dialog.twdlg >> text=U redu')
    p.evaluate("go('Raspored')"); p.wait_for_timeout(300); p.screenshot(path=out+'cal.png', full_page=True)
    p.click('.v22next'); p.click('.v22c[aria-label^="19. decembar"]'); p.wait_for_timeout(300); p.screenshot(path=out+'cal_dec.png', full_page=True)
    t=p.inner_text('.v22daypanel'); assert 'Sveti Nikola' in t and 'crveno slovo' in t.lower(), t; print('19. dec: Sveti Nikola, ne radi se')
    nxt=lambda: p.locator('.gprimary').click()
    p.click('#v20nav .v20add'); p.fill('[name=cn]','Marko'); nxt(); p.click('.gtile >> text=Gipsani radovi'); nxt(); p.wait_for_timeout(300)
    ins=p.locator('.gbody input[inputmode=decimal]'); ins.nth(0).fill('4'); ins.nth(1).fill('3'); ins.nth(2).fill('2,6')
    p.click('.v22opts .v21part:has-text("Pregradni zid")'); p.fill('[data-ok="pregr"]','3,5'); p.click('.v22opts .v21part:has-text("Izolacija")')
    p.wait_for_timeout(200); p.screenshot(path=out+'gips.png', full_page=True); r=p.inner_text('.v21res'); assert 'spušten plafon · 12,00 m²' in r and 'Pregradni zid · 9,10 m²' in r, r; print('gips OK')
    p.click('.v22sk'); p.wait_for_selector('dialog.v22sketch canvas'); p.wait_for_timeout(300)
    box=p.locator('dialog.v22sketch canvas').bounding_box(); x,y=box['x'],box['y']
    p.click('[data-t="line"]')
    for a,b2 in [((60,80),(300,82)),((300,82),(302,300)),((302,300),(60,298)),((60,298),(60,80))]:
        p.mouse.move(x+a[0],y+a[1]); p.mouse.down(); p.mouse.move(x+b2[0],y+b2[1],steps=5); p.mouse.up()
    p.click('[data-t="text"]'); p.mouse.click(x+150,y+60); p.wait_for_timeout(150); p.keyboard.type('4,00 m'); p.keyboard.press('Enter')
    p.mouse.click(x+310,y+190); p.wait_for_timeout(150); p.keyboard.type('3,00 m'); p.keyboard.press('Enter')
    p.screenshot(path=out+'sketch.png'); p.click('dialog.v22sketch [data-a="save"]'); p.wait_for_timeout(300)
    assert p.evaluate("jw.sketches.length")==1; print('skica sačuvana')
    p.screenshot(path=out+'gips2.png')
    assert p.evaluate("document.body.classList.contains('dark')"), 'tamna tema nije podrazumevana'
    # sačuvaj posao i proveri da je skica uz posao
    nxt(); p.wait_for_selector('.v24mat'); nxt(); p.wait_for_timeout(300); pr=p.locator('.gbody input[inputmode=decimal]'); pr.nth(0).fill('10'); pr.nth(1).fill('12'); nxt(); p.wait_for_timeout(300)
    p.click('text=Sačuvaj posao'); p.wait_for_timeout(800)
    assert p.evaluate("db.jobs.find(j=>j.name.includes('Gips')).photos.filter(x=>x.group==='skica').length")==1; print('skica je uz posao')
    print('GRESKE:',errs); assert not errs; b.close()
