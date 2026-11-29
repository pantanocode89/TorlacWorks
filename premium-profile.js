/* Configurable business profile; application branding stays separate. */
(() => {
  'use strict';
  const app=()=>window.TorlacApp, esc=value=>app().esc(value);
  const profile=()=>app().db.settings||{};
  function view(){const p=profile();return `<h1>Podešavanja</h1><p class="muted">Podaci firme se koriste u ponudama. Torlac Works identitet ostaje isti.</p><section class="card"><h2>Poslovni profil</h2><form id="businessProfile"><label>Ime i prezime<input name="person" value="${esc(p.person||'')}"></label><label>Naziv firme<input name="name" value="${esc(p.name||'')}"></label><div class="formgrid"><label>Telefon<input name="phone" type="tel" inputmode="tel" value="${esc(p.phone||'')}"></label><label>Email<input name="email" type="email" value="${esc(p.email||'')}"></label></div><label>Adresa<input name="address" value="${esc(p.address||'')}"></label><label>Mesto<input name="city" value="${esc(p.city||'')}"></label><div class="formgrid"><label>PIB (opciono)<input name="pib" value="${esc(p.pib||'')}"></label><label>Matični broj (opciono)<input name="registrationNumber" value="${esc(p.registrationNumber||'')}"></label></div><label>Bankovni račun (opciono)<input name="bankAccount" value="${esc(p.bankAccount||'')}"></label><div class="formgrid"><label>Podrazumevana valuta<select name="currency">${['RSD','EUR','BAM','CHF'].map(currency=>`<option ${currency===(p.currency||'RSD')?'selected':''}>${currency}</option>`).join('')}</select></label><label>Rok plaćanja (dani)<input name="paymentTerms" type="number" min="0" value="${esc(p.paymentTerms??'')}"></label></div><label>Važenje ponude (dani)<input name="offerValidity" type="number" min="0" value="${esc(p.offerValidity??'')}"></label><label class="workcheck"><input name="reducedMotion" type="checkbox" ${p.reducedMotion?'checked':''}> Smanji animacije</label><div class="dialog-actions"><button>Sačuvaj poslovni profil</button><button type="button" onclick="theme()">Promeni temu</button></div></form></section><section class="card"><h2>Podaci i fotografije</h2><p class="muted">Lokalni podaci nisu automatski cloud backup.</p><button onclick="backup()">Izvezi kompletnu kopiju</button><label>Uvezi i spoji kopiju<input type="file" accept="application/json,.json" onchange="restore(this)"></label><button onclick="migratePhotos()">Prebaci stare fotografije</button></section><section class="card"><h2>O aplikaciji</h2><p>Torlac Works by Milos Pantic · Powered by Torlac Solutions</p><p class="muted">Verzija lokalne PWA aplikacije. Podaci ostaju na uređaju dok ih ne izvezete ili obrišete u pregledaču.</p></section>`}
  const baseRender=window.render;
  window.render=function(){
    baseRender();
    if(app().page==='Podešavanja'){
      document.getElementById('app').innerHTML=view();
      const form=document.getElementById('businessProfile');
      form.onsubmit=event=>{
        event.preventDefault();
        const data=Object.fromEntries(new FormData(form));
        data.reducedMotion=form.elements.reducedMotion.checked;
        const db=app().db;
        if(data.currency!==db.settings.currency&&(db.jobs.length||db.expenses.length)){
          const modal=document.getElementById('modal');
          modal.innerHTML='<h2>Valuta nije promenjena</h2><p>Postoje finansijski zapisi u postojećoj valuti. Promena bez konverzije bi pomešala iznose.</p><button onclick="$(\'modal\').close()">U redu</button>';
          modal.showModal();
          return;
        }
        db.settings={...db.settings,...data};
        document.documentElement.classList.toggle('reduce-motion',data.reducedMotion);
        app().save();
        window.render();
      };
    }
  };
  document.documentElement.classList.toggle('reduce-motion',!!profile().reducedMotion);
  window.render();
})();
