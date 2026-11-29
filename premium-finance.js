/* Finance dashboard based only on recorded payments and expenses. */
(() => {
  'use strict';
  const app=()=>window.TorlacApp;
  const esc=value=>app().esc(value);
  const money=(value,currency)=>app().money(value,currency);
  let range='year';
  const stamp=item=>String(item.date||item.paidDate||item.createdAt||item.due||'').slice(0,10);
  const inRange=date=>{
    if(!date)return false;
    const now=new Date(),value=new Date(`${date}T00:00:00`);
    if(range==='today')return date===now.toISOString().slice(0,10);
    if(range==='week'){const start=new Date(now);start.setDate(now.getDate()-6);return value>=new Date(start.toDateString())&&value<=now}
    if(range==='month')return value.getFullYear()===now.getFullYear()&&value.getMonth()===now.getMonth();
    return value.getFullYear()===now.getFullYear();
  };
  const payments=()=>app().db.jobs.flatMap(job=>(job.payments||[]).map(payment=>({...payment,jobId:job.id,currency:job.currency||app().db.settings.currency||'RSD',amount:payment.type==='Povraćaj novca'?-(Number(payment.amount)||0):(Number(payment.amount)||0)})));
  function view(){
    const db=app().db,currency=db.settings.currency||'RSD';
    const received=payments().filter(item=>item.currency===currency&&inRange(stamp(item))).reduce((sum,item)=>sum+item.amount,0);
    const expenses=db.expenses.filter(item=>(item.currency||currency)===currency&&inRange(stamp(item)));
    const costs=expenses.reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    const agreed=db.jobs.filter(job=>(job.currency||currency)===currency).reduce((sum,job)=>sum+(Number(job.price)||0),0);
    const paidAll=payments().filter(item=>item.currency===currency).reduce((sum,item)=>sum+item.amount,0);
    const categories={};
    expenses.forEach(item=>{const category=item.category||'Ostalo';categories[category]=(categories[category]||0)+(Number(item.amount)||0)});
    const maximum=Math.max(1,...Object.values(categories));
    const jobRows=db.jobs.filter(job=>(job.currency||currency)===currency).map(job=>{
      const paid=(job.payments||[]).reduce((sum,item)=>sum+(item.type==='Povraćaj novca'?-(Number(item.amount)||0):(Number(item.amount)||0)),0);
      const cost=db.expenses.filter(item=>item.job===job.id).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
      return {job,paid,cost};
    });
    return `<h1>Moj novčanik</h1><label class="wallet-filter">Period<select onchange="financeRange(this.value)">${[['today','Danas'],['week','Ova nedelja'],['month','Ovaj mesec'],['year','Ova godina']].map(([value,label])=>`<option value="${value}" ${range===value?'selected':''}>${label}</option>`).join('')}</select></label><div class="grid"><div class="card"><span class="muted">Naplaćeno</span><div class="value">${money(received,currency)}</div></div><div class="card"><span class="muted">Troškovi</span><div class="value">${money(costs,currency)}</div></div><div class="card"><span class="muted">Za naplatu</span><div class="value">${money(Math.max(0,agreed-paidAll),currency)}</div></div><div class="card"><span class="muted">Neto priliv</span><div class="value">${money(received-costs,currency)}</div></div></div><section class="card"><h2>Troškovi po kategorijama</h2>${Object.entries(categories).map(([name,value])=>`<div class="finance-bar"><span>${esc(name)}</span><i><b style="width:${value/maximum*100}%"></b></i><strong>${money(value,currency)}</strong></div>`).join('')||'<p class="muted">Nema evidentiranih troškova za izabrani period.</p>'}</section><section class="card"><h2>Rezultat po poslovima</h2>${jobRows.map(({job,paid,cost})=>`<button class="moreitem" onclick="TorlacApp.openJob('${job.id}')">${esc(job.name)} · naplaćeno ${money(paid,currency)} · trošak ${money(cost,currency)} · neto ${money(paid-cost,currency)}</button>`).join('')||'<p class="muted">Nema poslova u izabranoj valuti.</p>'}</section>`;
  }
  window.financeRange=value=>{range=value;window.render()};
  const baseRender=window.render;
  window.render=function(){baseRender();if(app().page==='Moj novčanik')document.getElementById('app').innerHTML=view()};
  window.render();
})();

/* Stone, graphite and copper presentation layer for the three core screens. */
(() => {
  'use strict';
  const app=()=>window.TorlacApp,esc=value=>app().esc(value),money=(value,currency)=>app().money(value,currency);
  const date=value=>value?new Date(`${value}T12:00:00`).toLocaleDateString('sr-Latn',{day:'numeric',month:'short'}):'Bez roka';
  function home(){const db=app().db,currency=db.settings.currency||'RSD',current=db.jobs.filter(job=>!['Završeno','Otkazano','Arhivirano'].includes(job.status)),due=current.reduce((total,job)=>total+Math.max(0,(Number(job.price)||0)-(Number(job.paid)||0)),0),next=[...current].filter(job=>job.due).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,2),client=id=>db.clients.find(item=>item.id===id)?.name||'Mušterija';return `<section class="stone-home"><p class="stone-kicker">TORLAC WORKS · TERENSKI ALAT</p><div class="stone-head"><div><h1>Dobro jutro.</h1><p>Poslovi, mere i novac — bez papira.</p></div><button onclick="go('Podešavanja')" aria-label="Podešavanja">⚙</button></div><button class="stone-new" onclick="newJob()"><b>＋</b><span><strong>Novi posao</strong><small>Mušterija, mere, cena i ponuda</small></span><i>›</i></button><section class="stone-money"><span>Za naplatu</span><strong>${money(due,currency)}</strong><button onclick="go('Moj novčanik')">Otvori novčanik →</button></section><section class="stone-next"><div><h2>Na redu</h2><button onclick="go('Poslovi')">Svi poslovi</button></div>${next.map(job=>`<button class="stone-job" onclick="TorlacApp.openJob('${job.id}')"><span><b>${esc(job.name)}</b><small>${esc(client(job.client))}</small></span><time>${date(job.due)}</time></button>`).join('')||'<p class="muted">Nema zakazanih poslova. Dodaj prvi kada budeš spreman.</p>'}</section><nav class="stone-nav"><button onclick="go('Poslovi')">Poslovi</button><button onclick="go('Mušterije')">Mušterije</button><button onclick="go('Moj novčanik')">Novčanik</button></nav></section>`}
  const baseRender=window.render;window.render=function(){baseRender();if(app().page==='Pregled')document.getElementById('app').innerHTML=home()};
  const baseWizard=window.jobWizard;window.jobWizard=function(){baseWizard();if(typeof jw==='undefined'||jw.step!==5)return;const row=(jw.measurements||[]).find(item=>item.unit==='m²')||(jw.measurements||[])[0],values=row?.v||[],length=Number(values[0])||0,width=Number(values[1])||0,area=Number(row?.value)||0,ratio=Math.min(1.8,Math.max(.55,Math.max(length,1)/Math.max(width,1)));const drawing=`<section class="pricing-studio"><div class="price-plan-head"><span>CENA POSLA</span><b>${area?`${area.toFixed(2)} ${esc(row.unit)}`:'Dodaj merenje za tlocrt'}</b></div><svg class="room-plan" viewBox="0 0 300 190" role="img" aria-label="Tlocrt prostorije"><rect x="${100-(70*ratio/2)}" y="45" width="${70*ratio}" height="88" rx="3"></rect><path d="M48 25H252M48 18v14M252 18v14M48 154H252M48 147v14M48 154v-21M252 154v-21"></path><text x="150" y="18">${length?`${length.toFixed(2)} m`:'dužina'}</text><text x="260" y="95">${width?`${width.toFixed(2)} m`:'širina'}</text><text x="150" y="94">${area?`${area.toFixed(2)} m²`:'—'}</text></svg><p>Obračun rada, materijala i dodatnih stavki.</p></section>`;const target=document.getElementById('jwTotal')?.closest('.card');if(target&&!document.querySelector('.pricing-studio'))target.insertAdjacentHTML('beforebegin',drawing)};
  window.render();
})();
