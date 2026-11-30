# v21: uvod pre aplikacije, Vecko profil, početna bez Alata, mere po vrsti radova, Danas, preporuka.
from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
errs = []
with sync_playwright() as pw:
    # 1) uvod: bez webdriver zastavice, kao na pravom telefonu
    b = pw.chromium.launch(args=['--disable-blink-features=AutomationControlled'])
    p = b.new_page(viewport={'width': 390, 'height': 844}); p.on('pageerror', lambda e: errs.append(str(e)))
    p.add_init_script(LIC)
    p.goto('http://localhost:4180/index.html'); p.wait_for_timeout(250)
    assert p.evaluate("!!document.getElementById('intro') && getComputedStyle(document.getElementById('intro')).display !== 'none'"), 'uvod nije prvi'
    assert p.evaluate("document.elementFromPoint(195,420).closest('#intro') !== null"), 'aplikacija se vidi pre uvoda'
    p.wait_for_timeout(1900); assert float(p.evaluate("getComputedStyle(document.querySelector('.v21i-author')).opacity")) > 0.2, 'founded by se ne vidi'
    p.wait_for_function("!document.getElementById('intro')", timeout=6000); print('uvod: znak → ime → founded by → aplikacija')
    b.close()
    # 2) aplikacija
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 390, 'height': 844})
    p.add_init_script(LIC)
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: (errs.append('NATIVE'), d.dismiss()))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date')
    s = p.evaluate("db.settings"); assert (s['person'], s['name'], s['phone']) == ('Vecko Sokolović', 'Veluks gradnja', '0637173781'), s
    assert p.locator('.v15sheet .v25stats button').count() == 3 and 'Dobar' not in p.inner_text('.v15hero')  # v25: datum + brojke, bez pozdrava
    assert p.locator('.v20tools, .v15tiles').count() == 0 and 'Alati' not in p.inner_text('.v15sheet')
    assert p.locator('.v15sheet .v21sched').count() == 1 and p.locator('.v15sheet .v21sign').count() == 0
    assert p.locator('.v15brand img[src*="torlac-solutions"], .v15brand svg').count() == 0  # samo TorlacWorks, bez TS znaka
    assert p.evaluate("(()=>{const i=document.querySelector('.v15brand img.v21twlogo');const r=i&&i.getBoundingClientRect(); return !!i && i.naturalWidth>0 && r.height>20 && r.height<40 && r.top<60})()"), 'TW logo'
    print('početna: Vecko, TW logo, bez Alata, Raspored, potpis')
    nxt = lambda: p.locator('.gprimary').click()
    p.click('#v20nav .v20add'); p.fill('[name=cn]', 'Jovan'); p.fill('[name=phone]', '063 222 3333'); p.fill('[name=sn]', 'Novi Sad'); nxt()
    for t in ['Moleraj', 'Fasada', 'Krov']: p.click(f'.gtile >> text={t}')
    nxt(); p.wait_for_selector('.v21m')
    za = p.locator('.v31s:has-text("Zid A") input'); za.nth(0).fill('4'); za.nth(1).fill('2,5'); p.locator('.v31s:has-text("Zid B") input').nth(0).fill('3')
    assert p.inner_text('.v21big') == '47,00 m²'  # 35 zidovi + 12 plafon
    p.click('.v23s:has-text("Plafon") .v23tog'); assert p.inner_text('.v21big') == '35,00 m²'
    p.click('.v23s:has-text("Plafon") .v23tog');
    # v23: svaki zid posebno — Zid C je kosina 4 × 2,0 umesto 4 × 2,5 (−2 m²)
    e=p.locator('.v31s:has-text("Zid C") input'); e.nth(1).fill('2'); assert p.inner_text('.v21big') == '45,00 m²', p.inner_text('.v21big')
    e.nth(1).fill('2,5'); p.click('.v21open button:has-text("Vrata")'); assert p.inner_text('.v21big') == '45,16 m²'
    # direktan unos (npr. poznata kvadratura plafona)
    p.click('.gseg button:has-text("Upiši m² direktno")'); d = p.locator('.gbody input[inputmode=decimal]'); d.nth(0).fill('20'); d.nth(1).fill('55,5')
    assert p.inner_text('.v21big') == '75,50 m²'
    p.click('.v29more .gghost >> nth=0'); assert p.locator('.v21srow').count() == 1
    p.locator('.v21tabs button:has-text("Fasada")').dispatch_event('click'); p.wait_for_timeout(100)
    p.click('.gseg button:has-text("Po merama")')
    fa = p.locator('.v31s:has-text("Strana A") input'); fa.nth(0).fill('10'); fa.nth(1).fill('6'); p.locator('.v31s:has-text("Strana B") input').nth(0).fill('8')
    for _ in range(3): p.click('.v21open button:has-text("Prozor")')
    assert p.inner_text('.v21big') == '210,96 m²', p.inner_text('.v21big')
    p.locator('.v21tabs button:has-text("Krov")').dispatch_event('click'); p.wait_for_timeout(100)
    k = p.locator('.gbody input[inputmode=decimal]'); k.nth(0).fill('10'); k.nth(1).fill('5,5')
    assert p.inner_text('.v21big') == '110,00 m²'
    nxt(); p.wait_for_selector('.v24mat'); nxt(); p.wait_for_timeout(300)  # v24: preko koraka Materijal
    rows = p.evaluate("jw.measurements.map(r => [r.work, r.unit, r.value])")
    assert rows == [['Moleraj', 'm²', 75.5], ['Fasada', 'm²', 210.96], ['Krov', 'm²', 110]], rows
    print('mere: moleraj (plafon/zidovi/otvori/direktno), fasada, krov →', rows)
    pr = p.locator('.gbody input[inputmode=decimal]'); pr.nth(0).fill('5'); pr.nth(1).fill('10'); pr.nth(2).fill('8'); nxt(); p.wait_for_timeout(300)
    p.click('text=Sačuvaj posao'); p.wait_for_function("db.jobs.length===1")
    assert p.evaluate("db.jobs[0].price") == 5.0 * 75.5 + 10 * 210.96 + 8 * 110
    # Danas radiš + preporuka
    p.click('.v20second >> text=Počni radove'); p.wait_for_timeout(200); p.evaluate("go('Pregled')"); p.wait_for_timeout(300)
    assert p.locator('.v21today').count() == 1 and 'Jovan' in p.inner_text('.v21today')
    p.evaluate("const j=db.jobs[0]; j.payments.push({id:'pp',amount:j.price,date:'2026-11-30',type:'Završna uplata'}); j.paid=j.price; openJob(j.id)")
    p.click('.v20second >> text=Završi radove'); p.wait_for_timeout(300)
    assert p.locator('.v21praise a[href^="sms:"]').count() == 1; print('Danas radiš i molba za preporuku OK')
    # ponuda: zaglavlje i podnožje se iscrtavaju bez greške
    p.evaluate("offer(db.jobs[0].id)"); p.wait_for_selector('.v18pages img'); print('ponuda OK')
    print('GRESKE:', errs); assert not errs
    b.close()
