# v24: otvori se menjaju, sačuvana prostorija se menja, mere na terenu → obračun kod kuće,
# korak Materijal (din/€) sa kursom NBS (mok), PDF, beleška, brisanje fotografije.
from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import json
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 390, 'height': 844}); p.set_default_timeout(10000)
    p.add_init_script(LIC)
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    p.route('https://kurs.resenje.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'},
            body=json.dumps({'code': 'EUR', 'date': '2026-11-30', 'exchange_middle': 117.2})))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date'); p.wait_for_timeout(500)
    assert p.evaluate("db.settings.eurRate") == 117.2, 'kurs nije preuzet'
    nxt = lambda: p.locator('.gprimary').click()
    p.click('#v20nav .v20add'); p.fill('[name=cn]', 'Petar Teren'); p.fill('[name=phone]', '065 111 2222'); nxt()
    p.click('.gtile >> text=Moleraj'); nxt(); p.wait_for_selector('.v31s')
    za = p.locator('.v31s:has-text("Zid A") input'); za.nth(0).fill('4'); za.nth(1).fill('2,5'); p.locator('.v31s:has-text("Zid B") input').nth(0).fill('3')
    p.click('.v21open button:has-text("Vrata")')
    o = p.locator('.v24orow input'); o.nth(0).fill('1'); o.nth(1).fill('2')  # vrata 1 × 2 m umesto 0,9 × 2,05
    assert p.inner_text('.v21big') == '45,00 m²', p.inner_text('.v21big')  # 35 + 12 − 2
    p.click('.v24orow button[aria-label="Više: Vrata"]'); assert p.inner_text('.v21big') == '43,00 m²'
    p.click('.v21quick button:has-text("Kuhinja")'); p.click('.v29more .gghost >> nth=0')  # sačuvaj prostoriju
    assert p.locator('.v24grp').count() == 1
    p.click('.v24edit'); assert p.locator('.v24grp').count() == 0 and p.input_value('.v31s:has-text("Zid A") input >> nth=0') == '4'
    print('otvori i izmena sačuvane prostorije OK')
    # na terenu: samo mere
    p.click('.v24home'); p.wait_for_timeout(600)
    j = p.evaluate("db.jobs[0]"); assert j['pending'] == 'obracun' and j['price'] == 0
    assert p.evaluate("db.measurements.filter(m=>m.job===db.jobs[0].id).length") == 1
    p.evaluate("go('Pregled')"); p.wait_for_selector('.v24todo'); print('mere sačuvane, na početnoj „Za obračun“')
    # kod kuće: materijal
    p.click('.v24todo button'); p.wait_for_selector('.v24mat')
    p.click('.v24sugbtn'); assert p.locator('.v24item').count() == 1  # boja
    it = p.locator('.v24item').first.locator('.v24irow input'); it.nth(2).fill('1172')  # cena u dinarima po litru
    p.click('.v24add'); last = p.locator('.v24item').last
    last.locator('.v24itop input').fill('Zaštitna folija'); r = last.locator('.v24irow input'); r.nth(0).fill('2'); r.nth(2).fill('5')
    last.locator('.v24cur button[aria-label="Cena u EUR"]').click()
    qty = float(p.evaluate("jw.matList[0].qty").replace(',', '.'))
    exp = round(qty * 1172 / 117.2 + 10, 2)
    assert abs(p.evaluate("jw.materials.filter(m=>m.mat).reduce((a,m)=>a+m.amount,0)") - exp) < 0.01
    print('materijal: din → € po kursu OK', exp)
    nxt(); p.wait_for_timeout(300)
    assert '6' in p.get_attribute('.gdots', 'aria-label')
    p.locator('.gbody input[inputmode=decimal]').nth(0).fill('8'); nxt(); p.wait_for_timeout(300)
    p.click('.gfoot .gprimary'); p.wait_for_timeout(700)
    j = p.evaluate("db.jobs[0]"); assert 'pending' not in j, j
    assert abs(j['price'] - (43 * 8 + exp)) < 0.01, j['price']
    assert len(p.evaluate("db.jobs")) == 1 and j['eurRate'] == 117.2
    print('obračun sačuvan u istom poslu:', j['price'])
    # PDF
    p.evaluate("offer(db.jobs[0].id)"); p.wait_for_selector('.v18pages img'); print('ponuda OK')
    # beleška i brisanje fotografije
    p.evaluate("openJob(db.jobs[0].id)"); p.fill('.v20notes', 'Šifra boje 5542'); p.click('.v24note'); p.wait_for_timeout(300)
    assert p.evaluate("db.jobs[0].notes") == 'Šifra boje 5542'
    p.evaluate("db.jobs[0].photos.push({src:'data:image/png;base64,iVBORw0KGgo=',group:'pre'}); render()")
    p.click('.v24pe'); p.click('.v24ph button'); p.click('dialog.twdlg >> text=Obriši'); p.wait_for_timeout(300)
    assert p.evaluate("db.jobs[0].photos.length") == 0; print('beleška i brisanje fotografije OK')
    # dani se ne preskaču sami
    assert p.evaluate("TorlacLogic.addWorkdays('2027-01-01', 9)") == '2027-01-09'
    print('GRESKE:', errs); assert not [e for e in errs if 'iVBOR' not in e and 'image' not in e.lower()]
    b.close()
