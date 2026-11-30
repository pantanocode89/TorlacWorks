from playwright.sync_api import sync_playwright
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from e2e_lic import LIC
# v31: font (TrueType, „i“ sa tačkom), izolacija, mere po površinama, materijal kupuje mušterija,
# detalji mera, pregled završenog posla, grafikon po mesecima, ponuda (plan, obrazloženje na dnu).
URL = 'http://localhost:4180/index.html'
errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={'width': 360, 'height': 760}, has_touch=True, is_mobile=True); p = ctx.new_page(); p.set_default_timeout(10000)
    p.add_init_script(LIC); p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(URL); p.wait_for_selector('.v25date')
    assert p.evaluate("document.fonts.check('700 16px Inter')")
    assert p.evaluate("fetch('fonts/inter-Bold.woff').then(r=>r.arrayBuffer()).then(b=>{const v=new DataView(b);return v.getUint32(4)===0x00010000})"), 'font nije TrueType'
    print('font OK')
    # izolacija: stiropor, tiplovanje i lepak/mrežica odmah uključeni
    p.evaluate("newJob()"); p.wait_for_timeout(300); p.locator('#modal .gbody input').first.fill('Test'); p.click('#modal .gprimary'); p.wait_for_timeout(300)
    p.click('#modal .gtile:has-text("Izolacija")'); p.click('#modal .gprimary'); p.wait_for_selector('#modal .v31s')
    a = p.locator('#modal .v31s:has-text("Strana A") input'); a.nth(0).fill('10'); a.nth(1).fill('6'); p.locator('#modal .v31s:has-text("Strana B") input').nth(0).fill('8'); p.wait_for_timeout(200)
    txt = p.inner_text('#modal .v21res')
    for w in ['Lepljenje stiropora', 'Tiplovanje', 'Lepak i mrežica']: assert w in txt, txt
    vals = p.evaluate("[...document.querySelectorAll('#modal .v31s input')].map(i=>i.value)")
    assert vals[:8] == ['10', '6', '8', '6', '10', '6', '8', '6'], vals  # naspramne strane i visina sami
    p.click('#modal .v29next'); p.wait_for_selector('#modal .v24mat')
    assert 'Stiropor' in p.inner_text('#modal .v24mat')
    print('izolacija i površine OK')
    p.evaluate("document.querySelector('#modal').close()")
    # materijal kupuje mušterija → nema liste za kupovinu
    p.evaluate("""db.clients.push({id:'c1',name:'Pera'});db.sites.push({id:'s1',name:'Kraljevo',client:'c1'});
      db.jobs.push({id:'j1',name:'Keramika',client:'c1',site:'s1',price:900,paid:900,currency:'EUR',works:['Keramika'],tasks:[{name:'Priprema',days:'1'}],payments:[{id:'p',amount:900,date:'2026-05-20',type:'Završna uplata'}],status:'Završeno',start:'2026-05-10',finished:'2026-05-18',
        materials:[{mat:true,name:'Lepak 25kg',qty:8,unit:'kesa',price:900,cur:'RSD',own:7200,amount:61,byClient:true}]});
      db.measurements=[{job:'j1',work:'Keramika (pod)',unit:'m²',value:14.7,room:'Kupatilo',grp:'g1',src:{surf:[{kind:'flat',name:'Pod',a:'4,2',b:'3,5',on:true}]}}];
      openJob('j1')""")
    p.wait_for_selector('.v31done')
    assert 'Lista za kupovinu' not in p.inner_text('#app') and 'kupuje mušterija' in p.inner_text('#app')
    assert '14,70 m²' in p.inner_text('.v31done')
    p.click('.v31mrow'); p.wait_for_selector('.v31dlg'); assert '4,20 × 3,50 m' in p.inner_text('.v31dlg'); p.click('.v31dlg .v31x')
    print('materijal, pregled i detalji OK')
    p.evaluate("go('Moj novčanik')"); p.wait_for_selector('.v31cnav'); p.click('.v31cnav button >> nth=0'); p.wait_for_timeout(200)
    assert 'maj' in p.inner_text('.v31cnav') and p.locator('.v26bars i.p[style*="height:1"], .v26bars i.p[style*="height:9"]').count() >= 1
    print('grafikon po mesecima OK')
    p.evaluate("setTimeout(()=>offer('j1'),0)"); p.wait_for_selector('.v18pages img'); p.wait_for_timeout(300)
    assert p.locator('.v18pages img').count() <= 2
    print('ponuda OK')
    b.close()
assert not errs, errs
print('e2e-v31 OK')
