# v20: profil firme, migracija uplata, ekran posla, uplate, troškovi, Nazad, Novac, Mušterije.
# Pokretanje: python3 -m http.server 4180 (u korenu), pa python3 tests/e2e-v20.py
from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import json
errs = []
LEGACY = {  # podaci kao u v19 kod Vecka: profil upisan, "paid" bez liste uplata
  'jobs': [{'id': 'j1', 'name': 'Moleraj', 'works': ['Moleraj'], 'client': 'c1', 'site': 's1', 'price': 1000, 'paid': 300, 'status': 'U toku',
            'currency': 'EUR', 'due': '2026-01-10', 'tasks': [], 'photos': [], 'materials': []}],
  'clients': [{'id': 'c1', 'name': 'Petar Perić', 'phone': '064 555 6666'}], 'sites': [{'id': 's1', 'name': 'Zemun', 'address': 'Glavna 5', 'client': 'c1'}],
  'expenses': [], 'settings': {'person': 'Vecko Sokolović', 'name': 'Veluks gradnja', 'currency': 'EUR'}}
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    p.add_init_script(LIC)
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: (errs.append('NATIVE'), d.dismiss()))
    p.add_init_script("localStorage.twIntroSeen='1'")
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date')
    p.evaluate("d => TorlacStore.save(d)", LEGACY); p.reload(); p.wait_for_selector('.v25date')
    s = p.evaluate("db.settings")
    assert s['person'] == 'Vecko Sokolović' and s['name'] == 'Veluks gradnja' and s['phone'] == '0637173781', s
    j = p.evaluate("db.jobs[0]")
    assert j['paid'] == 300 and len(j['payments']) == 1 and j['payments'][0]['type'] == 'Ranije evidentirano', j
    print('migracija OK: profil sačuvan, paid → 1 uplata bez datuma')
    # profil se više ne prepisuje: promena imena preživi ponovno pokretanje
    p.evaluate("go('Podešavanja')"); p.fill('#v20profile [name=person]', 'Marko Marković'); p.click('#v20profile .v20primary'); p.wait_for_timeout(300)
    p.reload(); p.wait_for_selector('.v25date'); assert p.evaluate("db.settings.person") == 'Marko Marković'; print('profil ostaje posle reload-a')
    assert p.locator('.v25date').count() == 1
    # početna: posao u toku bez roka u budućnosti se vidi u "Na redu", istekao rok crveno
    assert p.locator('.v15sheet .v15row').count() == 1 and 'rok istekao' in p.inner_text('.v15sheet .v15row')
    # ekran posla
    p.click('.v15sheet .v15row'); p.wait_for_selector('.v20head')
    assert p.inner_text('.v20head h1') == 'Petar Perić'
    assert 'Rok istekao' in p.inner_text('.v20when')
    assert p.locator('.v20contact a').count() == 4
    assert p.get_attribute('.v20contact a[href^="viber"]', 'href') == 'viber://chat?number=%2B381645556666'
    # uplata sa datumom
    p.click('.v20primary >> text=Dodaj uplatu'); p.wait_for_selector('#v20pay')
    p.click('#v20rest'); assert p.input_value('#v20pay [name=amount]') == '700'
    p.fill('#v20pay [name=amount]', '200,50'); p.click('#v20pay .v20primary'); p.wait_for_timeout(400)
    assert p.evaluate("db.jobs[0].paid") == 500.5 and p.locator('.v20sec:has-text("Uplate") .v20row').count() == 2
    # brisanje uplate traži potvrdu
    p.locator('.v20sec:has-text("Uplate") .v20row').first.click(); p.click('dialog.twdlg >> text=Obriši uplatu'); p.wait_for_timeout(300)
    assert p.evaluate("db.jobs[0].paid") == 300; print('uplata dodata i obrisana, paid se računa iz liste')
    # stari obrazac "Ukupno uplaćeno" postaje ispravka
    p.evaluate("db.jobs[0].paid = 350; render()")
    pays = p.evaluate("db.jobs[0].payments"); assert pays[-1]['type'] == 'Ispravka' and pays[-1]['amount'] == 50, pays
    # Nazad zatvara modal, pa vraća na početnu
    p.click('.v20quick button:has-text("Trošak")'); p.wait_for_selector('#v20exp')
    p.go_back(); p.wait_for_timeout(300); assert not p.evaluate("$('modal').open") and p.evaluate("selected") == 'j1'
    p.go_back(); p.wait_for_timeout(300); assert p.evaluate("page") == 'Pregled'; print('Nazad: modal pa početna')
    # status kroz glavnu akciju
    p.evaluate("openJob('j1')"); p.click('.v20second >> text=Završi radove'); p.wait_for_timeout(300)
    assert p.evaluate("db.jobs[0].status") == 'Završeno' and 'Naplati ostatak' in p.inner_text('.v20main')
    # mušterija kao profil
    p.click('#v20nav button:has-text("Mušterije")'); p.click('.v20client'); p.wait_for_selector('.v20head')
    assert '650,00' in p.inner_text('.v20money'); p.click('text=Novi posao za ovu mušteriju')
    assert p.input_value('[name=cn]') == 'Petar Perić'; p.locator('.gicon').nth(1).click(); p.wait_for_timeout(200)
    if p.locator('dialog.twdlg').count(): p.click('dialog.twdlg >> text=Odbaci izmene')
    # Novac: tekući mesec, stare uplate bez datuma posebno
    p.click('#v20nav button:has-text("Novac")'); p.wait_for_selector('.v20chart')
    assert p.locator('.v20bar2').count() == 6 and p.locator('.v20bar2.now').count() == 1
    assert 'pre uvođenja datuma' in p.inner_text('.v20note'); print('Novac OK')
    # troškovi: prazno stanje pa unos
    p.click('text=Svi troškovi'); p.wait_for_selector('.v20emptybox'); p.click('.v20emptybox .v20primary')
    p.click('#v20exp .v20chips button:has-text("Prevoz")'); p.fill('#v20exp [name=amount]', '15'); p.click('#v20exp .v20primary'); p.wait_for_timeout(300)
    assert p.evaluate("db.expenses.length") == 1 and p.locator('.v20row').count() == 1
    # novi korisnik: bez profila ponuda pita za ime
    p.evaluate("db.settings.person=''; db.settings.name=''; openJob('j1')"); p.click('.v20quick button:has-text("Ponuda")')
    p.wait_for_selector('dialog.twdlg'); assert 'Ko izdaje ponudu' in p.inner_text('dialog.twdlg h2'); p.click('dialog.twdlg >> text=Nastavi bez imena')
    p.wait_for_selector('.v18pages img'); print('ponuda bez profila pita, pa se pravi')
    # nema spoljnih fontova
    assert p.evaluate("[...document.styleSheets].every(s=>!s.href||s.href.startsWith(location.origin))")
    assert p.evaluate("document.fonts.check('700 20px Inter')")
    for w in (320, 768, 1440):
        p.set_viewport_size({'width': w, 'height': 900}); p.evaluate("openJob('j1')"); p.wait_for_timeout(200)
        over = p.evaluate("document.documentElement.scrollWidth > innerWidth"); assert not over, ('horizontalni skrol na', w)
    print('bez horizontalnog skrola na 320/768/1440')
    print('GRESKE:', errs); assert not errs
    b.close()
