# v27: faze sa danima → radni dani; ponuda i PDF dugmad; rad bez interneta (servisni radnik); PWA manifest.
from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import json
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True); p = ctx.new_page(); p.set_default_timeout(10000)
    p.add_init_script(LIC)
    p.on('pageerror', lambda e: errs.append(str(e)))
    ctx.route('https://kurs.resenje.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'code': 'EUR', 'date': '2026-11-30', 'exchange_middle': 117.2})))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date'); p.wait_for_timeout(300)
    nxt = lambda: p.locator('.gprimary').click()
    p.click('#v20nav .v20add'); p.fill('[name=cn]', 'Faze Test'); p.fill('[name=phone]', '0641112233'); nxt()
    p.click('.gtile >> text=Moleraj'); nxt()
    za = p.locator('.v31s:has-text("Zid A") input'); za.nth(0).fill('4'); za.nth(1).fill('2,5'); p.locator('.v31s:has-text("Zid B") input').nth(0).fill('3'); nxt(); p.wait_for_selector('.v24mat'); nxt()
    p.wait_for_selector('.v27ph')
    for chip, days in [('Zaštita i priprema', '1'), ('Gletovanje', '2'), ('Krečenje', '1,5')]:
        p.click(f'.v27chips button:has-text("{chip}")'); p.locator('.v27row input[inputmode=decimal]').last.fill(days)
    assert p.input_value('.gbody label:has-text("Radnih dana") input') == '5', p.input_value('.gbody label:has-text("Radnih dana") input')
    p.fill('.gbody label:has-text("Početak radova") input', '2026-12-18'); p.dispatch_event('.gbody label:has-text("Početak radova") input', 'input')
    p.wait_for_timeout(100)
    assert '22. dec' in p.inner_text('.gsched'), p.inner_text('.gsched')
    print('faze 1 + 2 + 1,5 dana → 5 radnih dana, 18–22. dec')
    p.locator('.gbody input[inputmode=decimal]').nth(0).fill('5'); nxt(); p.click('text=Sačuvaj posao'); p.wait_for_selector('.v20head')
    assert [t['name'] for t in p.evaluate("db.jobs[0].tasks")] == ['Zaštita i priprema', 'Gletovanje', 'Krečenje (2 ruke)']
    # Pošalji ponudu → pregled → PDF
    p.click('.v20main .v20primary'); p.wait_for_selector('.v18pages img')
    with p.expect_download() as d: p.click('.v18offbar button:has-text("Sačuvaj PDF")')
    assert d.value.suggested_filename.endswith('.pdf')
    with p.expect_download() as d: p.click('.v18offbar button:has-text("Pošalji na Viber")')
    assert d.value.suggested_filename.endswith('.pdf'); print('Pošalji ponudu → pregled → PDF i Viber (preuzimanje) OK')
    # bez interneta: servisni radnik služi aplikaciju
    p.evaluate("navigator.serviceWorker.ready.then(()=>1)"); p.wait_for_timeout(1500)
    p.reload(); p.wait_for_selector('.v25date'); p.wait_for_timeout(800)
    ctx.set_offline(True); p.reload(); p.wait_for_selector('.v25date', timeout=15000)
    assert p.evaluate("db.jobs.length") == 1; print('radi bez interneta, podaci su tu')
    ctx.set_offline(False)
    m = p.evaluate("fetch('manifest.json').then(r=>r.json())")
    assert m['display'] == 'standalone' and any(i['sizes'] == '512x512' for i in m['icons']); print('manifest OK')
    # roundRect zamena za starije telefone
    assert p.evaluate("(()=>{const c=document.createElement('canvas').getContext('2d'); c.beginPath(); c.roundRect(0,0,10,10,3); return true})()")
    print('GRESKE:', errs); assert not errs
    b.close()
