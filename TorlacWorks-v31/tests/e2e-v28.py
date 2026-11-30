from playwright.sync_api import sync_playwright
import sys, os, datetime; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import code
# v28: licenca vezana za uređaj — ekran za aktivaciju, link, istek (samo pregled), upozorenje, generator.
URL = 'http://localhost:4180/index.html'
GEN = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'licenca-generator.html'))
today = datetime.date.today()
def d(n): return (today + datetime.timedelta(days=n)).isoformat()
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def page(init=None):
        p = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); p.set_default_timeout(10000)
        p.on('pageerror', lambda e: errs.append(str(e)))
        if init: p.add_init_script(init)
        return p

    # 1) bez licence: samo ekran za aktivaciju
    p = page()
    p.goto(URL); p.wait_for_selector('#twgate')
    dev = p.locator('.twg-id b').inner_text()
    assert len(dev) == 9 and dev[4] == '-', dev
    assert p.locator('.v25date').count() == 0, 'aplikacija ne sme da se učita bez licence'
    p.click('#twgSend'); p.wait_for_timeout(300)
    assert 'kopiran' in p.locator('#twgStatus').inner_text() or 'ID' in p.locator('#twgStatus').inner_text()
    p.click('.twg-more summary'); p.fill('#twgCode', 'pogresno'); p.click('#twgActivate'); p.wait_for_selector('.twg-warn')
    assert 'nije ispravan' in p.locator('.twg-warn').inner_text()
    p.fill('#twgCode', 'Dodirni link:\nhttps://x.app/#aktiviraj=' + code(dev, 'Veluks gradnja')); p.click('#twgActivate')
    p.wait_for_selector('.v25date')
    assert p.locator('#twgate').count() == 0
    p.goto(URL); p.wait_for_selector('.v25date')  # ostaje aktivno posle ponovnog otvaranja
    p.evaluate("go('Podešavanja')"); p.wait_for_selector('.v28lic')
    t = p.locator('.v28lic').inner_text(); assert 'Trajna licenca' in t and dev in t and 'Veluks gradnja' in t, t
    p.context.close()

    # 2) aktivacija dodirom na link
    p = page("localStorage.setItem('twDevice','LINK-2345')")
    p.goto(URL + '#aktiviraj=' + code('LINK-2345', 'Veluks gradnja', d(200))); p.wait_for_selector('.v25date')
    assert 'aktiviraj' not in p.url, p.url
    p.wait_for_selector('#twtoast.show', timeout=3000); assert 'aktivirana' in p.locator('#twtoast').inner_text()
    p.context.close()

    # 3) link za drugi uređaj
    p = page("localStorage.setItem('twDevice','MINE-2345')")
    p.goto(URL + '#aktiviraj=' + code('OTHR-2345', 'X')); p.wait_for_selector('#twgate')
    assert 'drugi uređaj' in p.locator('.twg-warn').inner_text(); assert p.locator('#twgCopyCode').count() == 1
    p.context.close()

    # 4) istekla licenca: pregled radi, novi posao ne
    p = page("localStorage.setItem('twDevice','OLDD-2345');localStorage.setItem('twLicense',%r)" % code('OLDD-2345', 'Veluks gradnja', '2026-01-31'))
    p.goto(URL); p.wait_for_selector('.v25date')
    assert 'Licenca je istekla' in p.locator('.v28banner').inner_text()
    p.evaluate("setTimeout(()=>newJob(),0)"); p.wait_for_selector('dialog.twdlg')
    assert 'istekla' in p.locator('dialog.twdlg').inner_text().lower()
    assert not p.evaluate("!!document.querySelector('#modal[open]')"), 'čarobnjak ne sme da se otvori'
    p.click('dialog.twdlg button:has-text("Zatvori")')
    p.evaluate("go('Poslovi')"); p.wait_for_timeout(200)
    p.evaluate("go('Podešavanja')"); p.wait_for_selector('.v28lic'); assert 'Istekla 31.01.2026.' in p.locator('.v28lic').inner_text()
    p.context.close()

    # 5) ističe uskoro: upozorenje
    p = page("localStorage.setItem('twDevice','SOON-2345');localStorage.setItem('twLicense',%r)" % code('SOON-2345', 'V', d(5)))
    p.goto(URL); p.wait_for_selector('.v28banner')
    assert 'ističe' in p.locator('.v28banner').inner_text() and 'Još 5 dana' in p.locator('.v28banner').inner_text()
    p.context.close()

    # 6) sat vraćen unazad
    p = page("localStorage.setItem('twDevice','CLCK-2345');localStorage.setItem('twLicSeen','2099-01-01');localStorage.setItem('twLicense',%r)" % code('CLCK-2345', 'V', d(30)))
    p.goto(URL); p.wait_for_selector('.v28banner'); assert 'istekla' in p.locator('.v28banner').inner_text()
    p.context.close()

    # 7) generator pravi link koji otključava aplikaciju
    g = page(); g.goto(GEN)
    g.fill('#req', 'TorlacWorks — zahtev za aktivaciju\nFirma: Veluks gradnja\nIme: Vecko Sokolović\nID uređaja: GENR-2345')
    assert g.input_value('#dev') == 'GENR-2345' and g.input_value('#firm') == 'Veluks gradnja'
    g.click('#seg button[data-m="12"]'); g.fill('#url', 'http://localhost:4180/index.html'); g.click('#make'); g.wait_for_selector('#out', state='visible')
    msg = g.input_value('#msg'); link = msg.strip().split('\n')[-1]
    assert link.startswith('http://localhost:4180/index.html#aktiviraj='), link
    assert 'važi do' in msg
    assert 'GENR-2345' in g.locator('#log').inner_text()
    p = page("localStorage.setItem('twDevice','GENR-2345')"); p.goto(link); p.wait_for_selector('.v25date')
    p.evaluate("go('Podešavanja')"); p.wait_for_selector('.v28lic'); assert 'Važi do' in p.locator('.v28lic').inner_text()
    b.close()
assert not errs, errs
print('e2e-v28 OK')
