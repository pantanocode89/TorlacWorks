from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import base64
errs=[]
PNG="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_context(viewport={'width':390,'height':844}).new_page()
    p.add_init_script(LIC)
    p.on('pageerror',lambda e:errs.append(str(e))); p.on('dialog',lambda d:(errs.append('NATIVE'),d.dismiss()))
    p.add_init_script("localStorage.twIntroSeen='1'")
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v15new')
    nxt=lambda: p.locator('.gprimary').click()
    # guided flow sa keramikom, materijalom, rasporedom
    p.click('.v15new'); p.fill('[name=cn]','Jovan Jovanović'); p.fill('[name=phone]','063 222 3333'); p.fill('[name=sn]','Novi Sad'); nxt()
    p.click('.gtile >> text=Keramika'); nxt()
    ins=p.locator('.gbody input[inputmode=decimal]'); ins.nth(0).fill('4'); ins.nth(1).fill('2,5'); p.click('text=Dodaj još jednu'); nxt()
    # v24: procena materijala je u posebnom koraku Materijal
    p.wait_for_selector('.v24mat'); p.click('.v24sugbtn'); print('linije:',p.locator('.v24item .v24itop input').evaluate_all("a=>a.map(x=>x.value)"))
    p.locator('.v24item').first.locator('.v24irow input').nth(2).fill('30'); p.locator('.v24item').first.locator('.v24cur button[aria-label="Cena u EUR"]').click(); nxt()
    p.locator('.gbody input[inputmode=decimal]').nth(0).fill('0')  # nema uticaja
    p.fill('.gbody label:has-text("Početak radova") input','2026-12-07'); p.fill('.gbody label:has-text("Radnih dana") input','3')
    print('raspored:',p.inner_text('.gsched')); p.screenshot(path='/tmp/t4.png')
    print('materijal u jw:',p.evaluate("JSON.stringify(jw.materials)"))
    nxt(); p.click('text=Sačuvaj posao'); p.wait_for_function("db.jobs.length===1")
    print('start/days:',p.evaluate("[db.jobs[0].start,db.jobs[0].days,db.jobs[0].due]"))
    # drugi posao se preklapa
    p.evaluate("go('Pregled')"); p.click('.v15new'); p.fill('[name=cn]','Ana'); nxt(); p.click('.gtile >> text=Moleraj'); nxt(); p.click('.glink'); nxt()
    p.fill('.gbody label:has-text("Početak radova") input','2026-12-08'); p.fill('.gbody label:has-text("Radnih dana") input','2')
    print('sudar:',p.inner_text('.gsched'))
    p.evaluate("closeWizardForce=1"); 
    # podaci za kartice, naplatu, ponudu
    p.evaluate("""()=>{ const j=db.jobs[0]; j.status='U toku'; j.paid=100; j.due='2026-11-01'; j.tasks=[{name:'Priprema',done:true},{name:'Keramika',done:false}]; j.photos=[{src:'%s',group:'pre'},{src:'%s',group:'posle'}];
      for(let i=0;i<40;i++) j.materials.push({name:'Stavka '+i,amount:10+i}); db.settings.person='Vecko Sokolović'; }""" % (PNG,PNG))
    p.evaluate("document.getElementById('modal').open&&document.getElementById('modal').close(); jw=null; go('Poslovi')")
    p.wait_for_selector('.v18card'); p.wait_for_timeout(900); p.screenshot(path='/tmp/t_cards.png')
    print('karte:',p.locator('.v18card').count(), p.locator('.v18dot').first.get_attribute('class'))
    p.evaluate("go('Pregled')"); p.wait_for_selector('.v18remind'); p.wait_for_timeout(900); p.screenshot(path='/tmp/t_home.png')
    print('sms:',p.locator('.v18remind a').nth(1).get_attribute('href')[:60])
    p.evaluate("offer(db.jobs[0].id)"); p.wait_for_selector('.v18pages img'); p.wait_for_timeout(500)
    print('stranica ponude:',p.locator('.v18pages img').count(), p.evaluate("db.jobs[0].offerNo"))
    p.locator('.v18pages img').first.screenshot(path='/tmp/t_offer1.png')
    r=p.evaluate("""async()=>{const f=offerFile(db.jobs[0].id);const t=await f.slice(0,8).text();return [f.name,f.size,t.slice(0,5)]}"""); print('pdf:',r)
    p.evaluate("openJob(db.jobs[0].id)"); p.evaluate("album(db.jobs[0].id)"); p.wait_for_selector('#modal .v15-primary'); p.click('#modal .v15-primary')
    p.wait_for_selector('.v18cmp'); print('pre/posle OK'); p.keyboard.press('Escape')
    print('GRESKE:',[e for e in errs if 'TUNNEL' not in e]); b.close()
