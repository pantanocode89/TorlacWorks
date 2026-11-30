// v30: izmena celog posla (od mušterije do cene), dodavanje radova u postojeći posao, brisanje mušterije.
// Učitava se poslednji.
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const persist = async ok => { try { await TorlacStore.save(db); if (ok) twToast(ok); return true; } catch (e) { twToast('Promena NIJE sačuvana. Izvezite rezervnu kopiju.', 'err'); return false; } };

  // ---------- izmena posla: isti vođeni tok, popunjen podacima posla ----------
  // mode: 'all' = od početka (mušterija, adresa, radovi, mere, materijal, cena); 'add' = dodaj radove
  window.twEditJob = (id, mode) => {
    if (!window.twFinish || !db.jobs.some(j => j.id === id)) return;
    window.twFinish(id, 'mere');
    if (!jw) return;
    jw.sub = null; jw.step = mode === 'add' ? 2 : 1; jw.editMode = mode;
    jobWizard();
    if (mode === 'add') twToast('Izaberi radove koje mušterija dodaje. Postojeći ostaju.');
  };

  window.v20jobMenu = async id => {
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    const c = db.clients.find(x => x.id === j.client) || {};
    const r = await twAsk({ title: j.name, text: (c.name || '') + ' · ' + j.status, buttons: [['all', 'Izmeni posao'], ['add', '+ Dodaj radove'], ['mere', 'Izmeni mere i obračun'], ['status', 'Promeni status'], ['offer', 'Ponuda / PDF'], ['del', 'Obriši posao', 'danger'], ['cancel', 'Zatvori', 'ghost']] });
    if (r === 'all' || r === 'add') window.twEditJob(id, r);
    if (r === 'mere') window.twFinish(id, 'mere');
    if (r === 'offer') offer(id);
    if (r === 'del') remove('jobs', id);
    if (r === 'status') {
      const S = ['Ponuda', 'U toku', 'Pauzirano', 'Završeno'];
      const s = await twAsk({ title: 'Status posla', text: 'Sada: ' + j.status, buttons: S.filter(x => x !== j.status).map(x => [x, x]).concat([['cancel', 'Otkaži', 'ghost']]) });
      if (S.includes(s)) window.v20status(id, s);
    }
  };

  // ---------- brisanje mušterije (i njenih poslova, ako ih ima) ----------
  window.twDeleteClient = async cid => {
    const c = db.clients.find(x => x.id === cid); if (!c) return;
    const jobs = db.jobs.filter(j => j.client === cid), ids = new Set(jobs.map(j => j.id));
    const n = jobs.length;
    const text = n
      ? `${c.name} ima ${n} ${n === 1 ? 'posao' : n < 5 ? 'posla' : 'poslova'}. Brisanjem se trajno brišu i ${n === 1 ? 'taj posao' : 'ti poslovi'}: uplate, troškovi, mere i fotografije. Ovo se ne može vratiti, osim iz rezervne kopije.`
      : `${c.name} i adrese ove mušterije biće trajno obrisani. Ovo se ne može vratiti.`;
    const r = await twAsk({ title: 'Obrisati mušteriju?', text, buttons: [['del', n ? 'Obriši mušteriju i poslove' : 'Obriši mušteriju', 'danger'], ['no', 'Otkaži', 'ghost']] });
    if (r !== 'del') return;
    const snap = JSON.stringify({ c: db.clients, s: db.sites, j: db.jobs, e: db.expenses, m: db.measurements, d: db.jobDraft });
    db.clients = db.clients.filter(x => x.id !== cid);
    db.sites = db.sites.filter(x => x.client !== cid);
    db.jobs = db.jobs.filter(j => !ids.has(j.id));
    db.expenses = db.expenses.filter(e => !ids.has(e.job));
    db.measurements = (db.measurements || []).filter(m => !ids.has(m.job));
    if (db.jobDraft && db.jobDraft.client === cid) db.jobDraft = null;
    if (!(await persist('Mušterija je obrisana.'))) { const o = JSON.parse(snap); db.clients = o.c; db.sites = o.s; db.jobs = o.j; db.expenses = o.e; db.measurements = o.m; db.jobDraft = o.d; render(); return; }
    selected = null; go('Mušterije');
  };

  // ---------- brisanje posla zajedno sa njegovim troškovima i merama (ranije: „Zapis je povezan…“) ----------
  const remove0 = remove;
  remove = async function (k, id) {
    if (k === 'clients') return window.twDeleteClient(id);
    if (k !== 'jobs') return remove0(k, id);
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    const ne = db.expenses.filter(e => e.job === id).length, np = (j.payments || []).length;
    const extra = [np ? np + ' uplat' + (np === 1 ? 'a' : 'e') : '', ne ? ne + ' trošk' + (ne === 1 ? 'a' : 'ova') : ''].filter(Boolean).join(' i ');
    const r = await twAsk({ title: 'Obrisati posao?', text: '„' + j.name + '“' + (extra ? ' sa ' + extra : '') + ', merama i fotografijama biće trajno obrisan. Ovo se ne može vratiti.', buttons: [['del', 'Obriši posao', 'danger'], ['no', 'Otkaži', 'ghost']] });
    if (r !== 'del') return;
    const snap = JSON.stringify({ j: db.jobs, e: db.expenses, m: db.measurements });
    db.jobs = db.jobs.filter(x => x.id !== id); db.expenses = db.expenses.filter(e => e.job !== id); db.measurements = (db.measurements || []).filter(m => m.job !== id);
    if (!(await persist('Posao je obrisan.'))) { const o = JSON.parse(snap); db.jobs = o.j; db.expenses = o.e; db.measurements = o.m; render(); return; }
    selected = null; go('Poslovi');
  };

  // ---------- vidljiva dugmad na ekranu posla i mušterije ----------
  function jobButtons() {
    const id = selected, main = document.querySelector('.v20job .v20main');
    if (!id || !main || document.querySelector('.v30edit') || !db.jobs.some(j => j.id === id)) return;
    const q = JSON.stringify(id).replace(/"/g, '&quot;');
    main.insertAdjacentHTML('afterend', `<div class="v30edit"><button class="v20second" onclick="twEditJob(${q},'all')">Izmeni posao</button><button class="v20second" onclick="twEditJob(${q},'add')">+ Dodaj radove</button></div>`);
  }
  function clientButtons() {
    const page0 = document.querySelector('.v20page.v20job'); if (!page0 || !selected || !db.clients.some(c => c.id === selected)) return;
    page0.querySelectorAll('.v20ghost.danger').forEach(b => { if (/Obriši mušteriju/.test(b.textContent)) b.remove(); });
    if (page0.querySelector('.v30delc')) return;
    const q = JSON.stringify(selected).replace(/"/g, '&quot;');
    page0.insertAdjacentHTML('beforeend', `<button class="v20ghost danger v30delc" onclick="twDeleteClient(${q})">Obriši mušteriju</button>`);
  }
  const render0 = render;
  render = function () {
    render0();
    if (page === 'Poslovi' && selected) jobButtons();
    if (page === 'Mušterije' && selected) clientButtons();
  };
  render();
})();
