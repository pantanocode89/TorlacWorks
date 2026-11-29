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
