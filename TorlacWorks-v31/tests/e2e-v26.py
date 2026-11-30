# v26: način merenja za nove vrste radova, skica → oblik i zidovi, zapamćene cene materijala, grafikon sa troškovima.
from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import json, tempfile, os
O = os.path.join(tempfile.gettempdir(), 'v26_'); errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 390, 'height': 844}); p.set_default_timeout(10000)
    p.add_init_script(LIC)
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.route('https://kurs.resenje.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'code': 'EUR', 'date': '2026-11-30', 'exchange_middle': 117.2})))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date'); p.wait_for_timeout(400)
    nxt = lambda: p.locator('.gprimary').click()
    p.click('#v20nav .v20add'); p.fill('[name=cn]', 'Ana'); nxt()
    # dve nove vrste radova: jednu aplikacija prepoznaje, drugu ne
    for t in ['Armiranje stiropora', 'Montaža klima']:
        p.fill('.gbody .grow input', t); p.click('.gbody .grow .gghost')
    p.locator('.gtile.on').first.wait_for()
    for t in ['Moleraj', 'Keramika']:
        if p.locator(f'.gtile.on:has-text("{t}")').count(): p.click(f'.gtile:has-text("{t}")')
    nxt(); p.wait_for_selector('.v21m')
    p.locator('.v21tabs button:has-text("Armiranje stiropora")').dispatch_event('click'); p.wait_for_timeout(150)
    assert p.locator('.v26kind:not(.open)').count() == 1 and 'fasada' in p.inner_text('.v26kind').lower(), p.inner_text('.v26kind')
    assert p.locator('.v31s').count() >= 4  # prepoznato kao fasada → zidovi, ne „Količina“
    p.locator('.v21tabs button:has-text("Montaža klima")').dispatch_event('click'); p.wait_for_timeout(150)
    assert p.locator('.v26kind.open').count() == 1  # nepoznato → pita
    p.click('.v26kinds button:has-text("Količina")'); p.wait_for_timeout(150)
    assert p.evaluate("db.settings.workProfiles['Montaža klima']") == 'qty'
    print('način merenja: prepoznato i pitano OK')
    # skica: L-oblik sa dve upisane mere → 6 zidova i površina
    p.locator('.v21tabs button:has-text("Armiranje stiropora")').dispatch_event('click'); p.wait_for_timeout(150)
    p.click('.v26kind button:has-text("promeni")'); p.click('.v26kinds button:has-text("Zidovi i plafon")'); p.wait_for_timeout(150)
    p.click('.v22sk'); p.wait_for_selector('dialog.v22sketch canvas'); p.wait_for_timeout(300)
    bx = p.locator('dialog.v22sketch canvas').bounding_box(); X, Y = bx['x'] + 40, bx['y'] + 60
    p.click('[data-t="line"]')
    P = [(0, 0), (240, 0), (240, 120), (120, 120), (120, 180), (0, 180), (0, 0)]
    for a, c in zip(P, P[1:]):
        p.mouse.move(X + a[0], Y + a[1]); p.mouse.down(); p.mouse.move(X + c[0], Y + c[1], steps=4); p.mouse.up()
    p.click('[data-t="text"]')
    for (tx, ty), s in [((120, -18), '4 m'), ((-30, 90), '3 m')]:
        p.mouse.click(X + max(tx, 2), Y + ty); p.wait_for_timeout(150); p.keyboard.type(s); p.keyboard.press('Enter')
    p.click('dialog.v22sketch [data-a="save"]'); p.wait_for_timeout(300)
    surf = p.evaluate("jw._mx.surf.map(s=>[s.name,s.a,s.poly||false])")
    assert len(surf) == 7 and surf[0][2] and surf[1][1] == '4' and surf[6][1] == '3', surf
    assert p.locator('.v21viz path').count() == 1 and p.locator('.v21viz line').count() == 6
    p.locator('.v31s').nth(1).locator('input').nth(1).fill('2,5')
    assert p.evaluate("jw._mx.surf[1].b") == '2,5'
    p.screenshot(path=O + 'shape.png'); print('skica → 6 zidova, površina', surf[0][1])
    # materijal: zapamćena cena
    nxt(); p.wait_for_selector('.v24mat')
    p.click('.v24add'); it = p.locator('.v24item').last; it.locator('.v24itop input').fill('Lepak Ceresit'); r = it.locator('.v24irow input'); r.nth(0).fill('10'); r.nth(2).fill('1100')
    nxt(); p.wait_for_timeout(200)
    assert p.evaluate("db.settings.matPrices['lepak ceresit'].price") == 1100
    p.evaluate("$('modal').close(); jw=null; go('Pregled')"); p.wait_for_timeout(200)
    p.click('#v20nav .v20add'); p.fill('[name=cn]', 'Bojan'); nxt(); p.click('.gtile >> text=Moleraj'); nxt(); p.click('.glink'); p.wait_for_selector('.v24mat')
    p.click('.v24add'); it = p.locator('.v24item').last; nm = it.locator('.v24itop input'); nm.fill('Lepak Ceresit'); nm.dispatch_event('change'); p.wait_for_timeout(200)
    assert p.locator('.v24item').last.locator('.v24irow input').nth(2).input_value() == '1100'
    assert 'zapamćena cena' in p.inner_text('.v26mem'); print('zapamćena cena materijala OK')
    p.screenshot(path=O + 'mem.png')
    # grafikon: naplaćeno i troškovi
    p.evaluate("$('modal').close(); jw=null; db.expenses.push({id:'e1',name:'Gorivo',amount:120,date:new Date().toISOString().slice(0,10),currency:'EUR'}); go('Moj novčanik')")
    p.wait_for_selector('.v26legend'); assert p.locator('.v20bar2.now .v26bars i.c').evaluate("e=>parseFloat(e.style.height)") > 0
    p.screenshot(path=O + 'chart.png'); print('grafikon sa troškovima OK')
    print('GRESKE:', errs); assert not errs
    b.close()
