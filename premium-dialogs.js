/* Safe replacements for destructive legacy actions. */
(() => {
  'use strict';
  const app=()=>window.TorlacApp;
  const labels={jobs:'posao',clients:'mušteriju',sites:'objekat',expenses:'trošak'};
  window.remove=async (kind,id)=>{
    const db=app().db,item=(db[kind]||[]).find(row=>row.id===id);
    if(!item)return;
    const hasLinks=(kind==='clients'&&(db.jobs.some(job=>job.client===id)||db.sites.some(site=>site.client===id)))||(kind==='sites'&&db.jobs.some(job=>job.site===id))||(kind==='jobs'&&(db.expenses.some(expense=>expense.job===id)||(db.measurements||[]).some(measurement=>measurement.job===id)));
    if(hasLinks){const modal=document.getElementById('modal');modal.innerHTML='<h2>Zapis je povezan</h2><p>Ovaj zapis ima povezane poslovne podatke i ne može bezbedno da se obriše. Arhivirajte posao ili uklonite veze prvo.</p><button onclick="$(\'modal\').close()">U redu</button>';modal.showModal();return}
    if(!await TorlacUI.confirm({title:`Obrisati ${labels[kind]||'zapis'}?`,message:'Ova radnja se ne može vratiti iz aplikacije. Pre brisanja izvezite rezervnu kopiju ako je potrebna.',confirmText:'Obriši',danger:true}))return;
    db[kind]=db[kind].filter(row=>row.id!==id);app().save();window.render();
  };
  window.settings=event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget)),db=app().db;if(data.currency!==db.settings.currency&&(db.jobs.length||db.expenses.length)){const modal=document.getElementById('modal');modal.innerHTML='<h2>Valuta nije promenjena</h2><p>Ne menjajte podrazumevanu valutu dok postoje finansijski zapisi. To bi pomešalo stare iznose bez konverzije.</p><button onclick="$(\'modal\').close()">U redu</button>';modal.showModal();return}db.settings={...db.settings,...data};app().save();window.render()};
})();
