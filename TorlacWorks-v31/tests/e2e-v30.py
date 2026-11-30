from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
# v30: izmena celog posla, dodavanje radova, brisanje mušterije i posla sa troškovima.
URL = 'http://localhost:4180/index.html'
errs = []
SEED = """db.clients.push({id:'c1',name:'Pera Perić',phone:'0641111111'},{id:'c2',name:'Mika',phone:''});
db.sites.push({id:'s1',name:'Kraljevo, Omladinska 5',address:'',client:'c1'},{id:'s2',name:'Čačak',address:'',client:'c2'});
db.jobs.push({id:'j1',name:'Moleraj',client:'c1',site:'s1',price:400,currency:'EUR',works:['Moleraj'],workPrices:{'Moleraj|m²':8},tasks:[],payments:[],status:'Ponuda'},
             {id:'j2',name:'Keramika',client:'c2',site:'s2',price:300,currency:'EUR',works:['Keramika'],workPrices:{},extras:[{name:'Paušal',amount:300}],tasks:[],payments:[{id:'p1',amount:100,date:'2026-11-30',type:'Avans'}],paid:100,status:'U toku'});
db.measurements=(db.measurements||[]).concat([{id:'m1',job:'j1',site:'s1',work:'Moleraj',unit:'m²',value:50,room:'Soba'}]);
db.expenses.push({id:'e1',name:'Boja',amount:40,job:'j2',date:'2026-11-30',currency:'EUR'});"""
def finish(p):
    for _ in range(12):
        if not p.evaluate("document.querySelector('#modal').open"): return True
        if p.locator('dialog.twdlg').count():
            p.locator('dialog.twdlg button').first.click(); p.wait_for_timeout(300); continue
        p.click('#modal .gprimary'); p.wait_for_timeout(350)
    return False
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 390, 'height': 844}); p.set_default_timeout(10000)
    p.add_init_script(LIC); p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(URL); p.wait_for_selector('.v25date'); p.evaluate(SEED)
    # izmena celog posla
    p.evaluate("openJob('j1')"); p.wait_for_selector('.v30edit')
    p.click('.v30edit button:has-text("Izmeni posao")'); p.wait_for_selector('#modal [name=cn]')
    assert p.input_value('#modal [name=cn]') == 'Pera Perić'
    p.fill('#modal [name=phone]', '0649999999')
    assert finish(p), 'izmena nije sačuvana'
    assert p.evaluate("db.jobs.length") == 2 and p.evaluate("db.clients.find(c=>c.id==='c1').phone") == '0649999999'
    assert p.evaluate("db.measurements.filter(m=>m.job==='j1').length") >= 1, 'mere su izgubljene'
    print('izmena posla OK')
    # dodaj radove
    p.evaluate("openJob('j1')"); p.wait_for_selector('.v30edit'); p.click('.v30edit button:has-text("Dodaj radove")')
    p.wait_for_selector('#modal .gtile'); assert p.locator('#modal .gtile.on').count() == 1
    p.click('#modal .gtile:has-text("Keramika")')
    assert finish(p)
    w = p.evaluate("db.jobs.find(j=>j.id==='j1').works"); assert w == ['Moleraj', 'Keramika'], w
    assert p.evaluate("db.jobs.length") == 2
    print('dodavanje radova OK')
    # zatvaranje izmene sa promenama pita da sačuva
    p.evaluate("twEditJob('j1','all')"); p.wait_for_selector('#modal [name=cn]'); p.fill('#modal [name=cn]', 'Pera P.')
    p.click('#modal .gtop .gicon >> nth=-1'); p.wait_for_selector('dialog.twdlg')
    assert 'Sačuvati izmene' in p.inner_text('dialog.twdlg'); p.click('dialog.twdlg button:has-text("Odbaci")'); p.wait_for_timeout(300)
    assert p.evaluate("db.clients.find(c=>c.id==='c1').name") == 'Pera Perić' and not p.evaluate("db.jobDraft")
    print('odbacivanje izmene OK')
    # brisanje posla sa troškom
    p.evaluate("setTimeout(()=>remove('jobs','j2'),0)"); p.wait_for_selector('dialog.twdlg'); assert 'uplat' in p.inner_text('dialog.twdlg')
    p.click('dialog.twdlg button:has-text("Obriši posao")'); p.wait_for_timeout(400)
    assert p.evaluate("db.jobs.some(j=>j.id==='j2')") is False and p.evaluate("db.expenses.length") == 0
    print('brisanje posla OK')
    # brisanje mušterije sa poslom
    p.evaluate("go('Mušterije'); v20openClient('c1')"); p.wait_for_selector('.v30delc'); p.click('.v30delc'); p.wait_for_selector('dialog.twdlg')
    assert '1 posao' in p.inner_text('dialog.twdlg'); p.click('dialog.twdlg button:has-text("Obriši mušteriju")'); p.wait_for_timeout(400)
    assert p.evaluate("db.clients.some(c=>c.id==='c1')") is False and p.evaluate("db.jobs.some(j=>j.client==='c1')") is False and p.evaluate("db.measurements.some(m=>m.job==='j1')") is False
    p.evaluate("go('Mušterije'); v20openClient('c2')"); p.wait_for_selector('.v30delc'); p.click('.v30delc'); p.wait_for_selector('dialog.twdlg'); p.click('dialog.twdlg button:has-text("Obriši mušteriju")'); p.wait_for_timeout(400)
    assert p.evaluate("db.clients.length") == 0
    p.reload(); p.wait_for_selector('.v25date'); assert p.evaluate("db.clients.length") == 0, 'brisanje nije sačuvano'
    print('brisanje mušterije OK')
    b.close()
assert not errs, errs
print('e2e-v30 OK')
