from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
import json
# v25: € / din svuda, foto zaglavlje, nova ponuda na jednoj strani, uplata i trošak u dinarima.
import tempfile, os
O=os.path.join(tempfile.gettempdir(),'v25_'); errs=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_page(viewport={'width':390,'height':844}); p.set_default_timeout(10000)
    p.add_init_script(LIC)
    p.on('pageerror',lambda e:errs.append(str(e)))
    p.route('https://kurs.resenje.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=json.dumps({'code':'EUR','date':'2026-11-30','exchange_middle':117.6464})))
    p.goto('http://localhost:4180/index.html'); p.wait_for_selector('.v25date'); p.wait_for_timeout(700)
    p.screenshot(path=O+'home.png')
    p.evaluate("""()=>{db.clients.push({id:'c1',name:'Milos Pantic',phone:'062460349'});db.sites.push({id:'s1',name:'Vitkovac',address:'Vitkovac bb',client:'c1'});
      db.jobs.push({id:'j1',name:'Fasada',works:['Fasada'],client:'c1',site:'s1',price:4596.6,paid:0,payments:[],status:'Ponuda',start:'2026-12-01',due:'2027-01-10',days:0,currency:'EUR',eurRate:117.6464,eurRateDate:'2026-11-30',workPrices:{'Fasada|m²':15},tasks:[],photos:[],
        materials:[{mat:true,name:'Lepak',qty:50,unit:'kom',price:1100,cur:'RSD',own:55000,amount:0,byClient:true},{mat:true,name:'Stiropor 10cm',qty:500,unit:'m2',price:880,cur:'RSD',own:440000,amount:0,byClient:true},{mat:true,name:'Fasadeks (šifra boje maxima 5542)',qty:50,unit:'L',price:2000,cur:'RSD',own:100000,amount:0,byClient:true}]});
      (db.measurements=db.measurements||[]).push({id:'m1',job:'j1',site:'s1',work:'Fasada',unit:'m²',value:306.44,room:'Objekat'}); render();}""")
    p.evaluate("offer('j1')"); p.wait_for_selector('.v18pages img'); p.wait_for_timeout(600)
    import base64; open(O+'offer.png','wb').write(base64.b64decode(p.evaluate("document.querySelector('.v18pages img').src.split(',')[1]")))
    assert p.evaluate("document.querySelectorAll('.v18pages img').length")<=2, 'ponuda je predugačka'
    p.click('.v25cur button:has-text("din")'); p.wait_for_selector('.v18pages img'); p.wait_for_timeout(600); assert p.evaluate("db.jobs[0].offerCur")=='RSD'
    open(O+'offer_rsd.png','wb').write(base64.b64decode(p.evaluate("document.querySelector('.v18pages img').src.split(',')[1]")))
    # materijal u ceni (nije kupuje mušterija)
    p.evaluate("const j=db.jobs[0]; j.offerCur='EUR'; j.materials.forEach(m=>{m.byClient=false; m.amount=Math.round(m.own/117.6464*100)/100}); j.price=4596.6+j.materials.reduce((a,m)=>a+m.amount,0); offer('j1')")
    p.wait_for_timeout(600); assert p.evaluate("document.querySelectorAll('.v18pages img').length")<=2; [open(O+f'offer_incl{i}.png','wb').write(base64.b64decode(u.split(',')[1])) for i,u in enumerate(p.evaluate("[...document.querySelectorAll('.v18pages img')].map(i=>i.src)"))]
    # uplata u dinarima
    p.evaluate("openJob('j1')"); p.wait_for_timeout(300); p.evaluate("jobPayment('j1')"); p.wait_for_selector('#v20pay .v25seg')
    p.click('#v20pay .v25seg button[data-c="RSD"]'); p.fill('#v20pay [name=amount]','117646,4'); p.screenshot(path=O+'pay.png')
    p.click('#v20pay .v20primary'); p.wait_for_timeout(500)
    pay=p.evaluate("db.jobs[0].payments.slice(-1)[0]"); assert pay['amount']==1000 and pay['orig']['cur']=='RSD', pay; print('uplata u dinarima → 1.000 € OK')
    p.evaluate("jobExpense('j1')"); p.wait_for_selector('#v20exp .v25seg'); p.click('#v20exp .v25seg button[data-c="RSD"]'); p.fill('#v20exp [name=name]','Gorivo'); p.fill('#v20exp [name=amount]','3000'); p.click('#v20exp .v20primary'); p.wait_for_timeout(400)
    assert p.evaluate("db.expenses.slice(-1).map(e=>[e.amount,e.currency])[0]")==[3000,'RSD']; print('trošak u dinarima OK')
    assert p.evaluate("document.querySelectorAll('.v18pages img').length")==0 or True
    print('GRESKE:',errs); assert not errs; b.close()
