// v16: pravilo "Novi posao je uvek prazan", nacrti, bez native alert/confirm, bez duplih mušterija.
(function () {
  'use strict';
  const L = window.TorlacLogic;
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------- Dijalozi i obaveštenja (zamena za alert/confirm) ----------
  let toastTimer;
  function toast(msg, kind) {
    let t = document.getElementById('twtoast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'twtoast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.className = kind === 'err' ? 'err show' : 'show';
    t.textContent = '';
    if (kind !== 'err') { const c = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); c.setAttribute('viewBox', '0 0 24 24'); c.setAttribute('class', 'twcheck'); c.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M5 12.5l4.5 4.5L19 7'); c.append(p); t.append(c); try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* ignore */ } }
    t.append(document.createTextNode(String(msg)));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), kind === 'err' ? 6000 : 3200);
  }
  // Sve preostale pozive alert() prikazujemo kao toast (ne blokira, nije native dijalog).
  window.alert = m => toast(m, /nije|neuspe|greš|neispravn|nemoguće|ne podržava/i.test(String(m)) ? 'err' : '');

  // buttons: [[vrednost, tekst, 'danger'|'ghost'|'']...]; Escape / klik van = 'cancel'
  function ask({ title, text, buttons }) {
    return new Promise(resolve => {
      const prev = document.activeElement;
      const d = document.createElement('dialog');
      d.className = 'twdlg'; d.setAttribute('aria-labelledby', 'twdlgT');
      const h = document.createElement('h2'); h.id = 'twdlgT'; h.textContent = title || '';
      const p = document.createElement('p'); p.textContent = text || '';
      const row = document.createElement('div'); row.className = 'twdlgbtns';
      let done = false;
      const finish = v => {
        if (done) return; done = true;
        d.close(); d.remove();
        document.body.style.overflow = '';
        if (prev && prev.focus) try { prev.focus(); } catch (e) { /* ignore */ }
        resolve(v);
      };
      for (const [val, label, cls] of buttons) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = label; if (cls) b.className = cls;
        b.onclick = () => finish(val);
        row.appendChild(b);
      }
      d.append(h, p, row);
      d.addEventListener('cancel', e => { e.preventDefault(); finish('cancel'); });
      document.body.appendChild(d);
      document.body.style.overflow = 'hidden';
      d.showModal();
      row.querySelector('button:not(.danger)')?.focus();
    });
  }
  const confirmDelete = (title, text) => ask({ title, text, buttons: [['ok', 'Obriši', 'danger'], ['cancel', 'Otkaži', 'ghost']] }).then(v => v === 'ok');
  window.twAsk = ask; window.twToast = toast;
  // Na telefonu se tastatura ne otvara sama — tek kad korisnik dodirne polje.
  const touch = (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } })();
  window.twFocus = el => { if (el && !touch) try { el.focus(); } catch (e) { /* ignore */ } };
  // showModal() sam fokusira prvo polje u prozoru (i otvara tastaturu); na telefonu fokus ide na sam prozor.
  if (touch && window.HTMLDialogElement && HTMLDialogElement.prototype.showModal) {
    const sm = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      if (!this.hasAttribute('tabindex')) this.setAttribute('tabindex', '-1');
      this.setAttribute('autofocus', '');
      const r = sm.apply(this, arguments);
      const a = document.activeElement;
      if (a && a !== this && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && this.contains(a)) { try { this.focus({ preventScroll: true }); } catch (e) { a.blur(); } }
      return r;
    };
  }

  // ---------- Migracija starog nacrta (db.jobDraft) u listu db.drafts ----------
  function migrateLegacyDraft() {
    const d = db.jobDraft;
    if (!d) return;
    db.drafts = db.drafts || [];
    if ((d.cn || d.sn || (d.works && d.works.length)) && !db.drafts.some(x => x.id === 'legacy')) {
      db.drafts.push({
        id: 'legacy', savedAt: Date.now(),
        data: {
          step: 1, cn: d.cn || '', phone: d.phone || '', sn: d.sn || '', address: d.address || '',
          works: d.works || [], measurements: d.measurements || [], rates: d.prices || {}, materials: [], extras: [],
          tasks: [], currency: d.currency || db.settings.currency || 'EUR', due: d.due || ''
        }
      });
    }
    delete db.jobDraft;
    save();
  }
  migrateLegacyDraft();

  // ---------- Novi posao: uvek potpuno prazan, ne dira nacrte ----------
  let snap = '';
  const snapshot = () => JSON.stringify(jw);
  newJob = function () {
    jw = { step: 1, cn: '', phone: '', sn: '', address: '', works: [], measurements: [], rates: {}, materials: [], extras: [], tasks: [], currency: db.settings.currency || 'EUR', due: '' };
    snap = snapshot();
    jobWizard();
  };

  async function closeWizard() {
    jw = null; snap = '';
    const m = $('modal'); if (m.open) m.close();
    render();
  }
  async function saveDraft() {
    if (!jw) return false;
    const id = jw._draft || uid();
    jw._draft = id;
    const before = clone(db.drafts || []);
    const rec = { id, savedAt: Date.now(), data: clone(jw) };
    db.drafts = (db.drafts || []).filter(x => x.id !== id);
    db.drafts.push(rec);
    try { await TorlacStore.save(db); } catch (e) {
      db.drafts = before;
      toast('Nacrt nije sačuvan (nema prostora ili je skladište blokirano). Izvezite rezervnu kopiju.', 'err');
      return false;
    }
    snap = snapshot();
    return true;
  }
  window.twSaveDraftClose = async () => { if (await saveDraft()) { toast('Nacrt je sačuvan. Nalazi se u „Moji poslovi“ → Nacrti.'); closeWizard(); } };
  async function leaveWizard() {
    if (!jw) return;
    if (snapshot() === snap) { closeWizard(); return; }
    if (jw.editId) { // izmena postojećeg posla: nema nacrta, izmene se čuvaju u isti posao
      const e = await ask({ title: 'Sačuvati izmene posla?', text: 'Izmene se upisuju u postojeći posao.', buttons: [['save', 'Sačuvaj izmene'], ['discard', 'Odbaci izmene', 'danger'], ['stay', 'Nastavi uređivanje', 'ghost']] });
      if (e === 'save') commitJob(); else if (e === 'discard') closeWizard();
      return;
    }
    const r = await ask({
      title: 'Imate nesačuvane izmene',
      text: 'Možete sačuvati posao kao nacrt i nastaviti kasnije, ili odbaciti izmene.',
      buttons: [['draft', 'Sačuvaj nacrt'], ['discard', 'Odbaci izmene', 'danger'], ['stay', 'Nastavi uređivanje', 'ghost']]
    });
    if (r === 'draft') window.twSaveDraftClose();
    else if (r === 'discard') closeWizard();
  }
  jobBack = function () {
    if (!jw) return;
    if (jw.step === 1) leaveWizard(); else { jw.step--; jobWizard(); }
  };
  document.getElementById('modal').addEventListener('cancel', e => {
    if (jw && e.target.classList.contains('jobwizard')) { e.preventDefault(); leaveWizard(); }
  });

  // ---------- Dopune čarobnjaka: dugme za nacrt i predlozi postojećih mušterija ----------
  const baseWizard = jobWizard;
  jobWizard = function () {
    baseWizard();
    const form = $('jwForm'); if (!form || !jw) return;
    const btns = form.querySelector('.jwbuttons');
    if (btns) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'twdraftbtn'; b.textContent = 'Sačuvaj kao nacrt';
      b.onclick = () => window.twSaveDraftClose();
      btns.appendChild(b);
    }
    if (jw.step === 1) setupCustomerPicker(form);
  };
  function setupCustomerPicker(form) {
    const nameIn = form.querySelector('[name=cn]'), phoneIn = form.querySelector('[name=phone]');
    if (!nameIn) return;
    const box = document.createElement('div'); box.id = 'twsuggest';
    nameIn.closest('label').before(box);
    const draw = () => {
      box.textContent = '';
      if (jw.client) {
        const c = db.clients.find(x => x.id === jw.client);
        if (c) {
          const p = document.createElement('p'); p.className = 'twpicked';
          p.textContent = 'Izabrana postojeća mušterija: ' + c.name;
          const x = document.createElement('button'); x.type = 'button'; x.className = 'ghost'; x.textContent = 'Ukloni izbor';
          x.onclick = () => { delete jw.client; draw(); };
          box.append(p, x); return;
        }
      }
      const q = (nameIn.value || '').trim().toLocaleLowerCase(), ph = L.normPhone(phoneIn && phoneIn.value);
      if (!q && !ph) return;
      const found = db.clients.filter(c => (q.length >= 2 && c.name.toLocaleLowerCase().includes(q)) || (ph && L.normPhone(c.phone) === ph)).slice(0, 4);
      if (!found.length) return;
      const t = document.createElement('p'); t.className = 'muted'; t.textContent = 'Postojeće mušterije (dodirnite da izaberete):';
      box.append(t);
      for (const c of found) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'twpick';
        b.textContent = c.name + (c.phone ? ' · ' + c.phone : '');
        b.onclick = () => { jw.client = c.id; jw.cn = c.name; jw.phone = c.phone || ''; jobWizard(); };
        box.append(b);
      }
    };
    form.addEventListener('input', e => {
      if (jw.client && e.target === nameIn) { const c = db.clients.find(x => x.id === jw.client); if (!c || c.name !== nameIn.value) delete jw.client; }
      draw();
    });
    draw();
  }

  window.twLeave = leaveWizard; window.twPicker = setupCustomerPicker;

  // ---------- Čuvanje posla: bez duplih mušterija, sa pravim potvrdama ----------
  let committing = false;
  commitJob = async function () {
    if (committing || !jw) return;
    committing = true;
    try {
      const w = jw, next = clone(db), id = uid();
      let client = w.client && next.clients.some(c => c.id === w.client) ? w.client : '';
      if (!client) {
        const p = L.normPhone(w.phone), dup = p && next.clients.find(c => L.normPhone(c.phone) === p);
        if (dup) {
          const r = await ask({
            title: 'Mušterija već postoji',
            text: 'Broj telefona već ima mušterija „' + dup.name + '“. Da li je to ista osoba?',
            buttons: [['use', 'Da, koristi postojeću'], ['new', 'Ne, nova mušterija'], ['cancel', 'Nazad', 'ghost']]
          });
          if (r === 'cancel') return;
          if (r === 'use') client = dup.id;
        }
      }
      if (!client) { client = uid(); next.clients.push({ id: client, name: w.cn.trim(), phone: w.phone || '' }); }
      const sn = w.sn.trim(), ad = (w.address || '').trim();
      const same = (a, b) => (a || '').trim().toLocaleLowerCase() === (b || '').trim().toLocaleLowerCase();
      let siteRec = next.sites.find(s => s.client === client && same(s.name, sn) && same(s.address, ad));
      if (!siteRec) { siteRec = { id: uid(), name: sn, address: w.address || '', client }; next.sites.push(siteRec); }
      const site = siteRec.id, price = jobPricingTotal(w);
      next.jobs.push({ id, name: w.works.join(', '), works: w.works, workPrices: w.rates, currency: w.currency, client, site, notes: '', price, paid: 0, due: w.due, start: w.start || '', days: Number(w.days) || 0, status: 'Ponuda', tasks: w.tasks, photos: [], materials: w.materials, extras: w.extras });
      (next.measurements ??= []).push(...w.measurements.map(row => ({ ...row, id: uid(), site, job: id })));
      if (w._draft) next.drafts = (next.drafts || []).filter(x => x.id !== w._draft);
      const prev = db;
      try { await TorlacStore.save(next); } catch (e) {
        db = prev;
        toast('Posao NIJE sačuvan (nema prostora ili je skladište blokirano). Izvezite rezervnu kopiju.', 'err');
        return;
      }
      db = next; jw = null; snap = '';
      $('modal').close(); openJob(id); toast('Posao je sačuvan.');
    } finally { committing = false; }
  };

  // ---------- Nacrti u „Moji poslovi“ ----------
  window.twOpenDraft = id => {
    const rec = (db.drafts || []).find(x => x.id === id); if (!rec) return;
    jw = clone(rec.data); jw._draft = id; snap = snapshot(); jobWizard();
  };
  window.twDeleteDraft = async id => {
    if (!(await confirmDelete('Obrisati nacrt?', 'Nacrt će biti trajno uklonjen.'))) return;
    db.drafts = (db.drafts || []).filter(x => x.id !== id);
    TorlacStore.save(db).catch(() => toast('Brisanje nacrta nije sačuvano.', 'err'));
    render();
  };
  const draftTitle = r => {
    const d = r.data || {};
    return (d.cn || 'Bez mušterije') + (d.works && d.works.length ? ' · ' + d.works.slice(0, 2).join(', ') : '');
  };
  const baseRender = render;
  render = function () {
    baseRender();
    if (page !== 'Poslovi' || selected) return;
    const list = db.drafts || [];
    if (!list.length) return;
    const host = $('jobList'); if (!host) return;
    const det = document.createElement('details'); det.className = 'twdrafts card'; det.open = true;
    const sum = document.createElement('summary'); sum.textContent = 'Nacrti (' + list.length + ')';
    det.append(sum);
    for (const r of list.slice().sort((a, b) => b.savedAt - a.savedAt)) {
      const row = document.createElement('div'); row.className = 'row twdraftrow';
      const t = document.createElement('span');
      const b = document.createElement('b'); b.textContent = draftTitle(r);
      const s = document.createElement('small'); s.className = 'muted'; s.textContent = ' · ' + new Date(r.savedAt).toLocaleDateString('sr-Latn');
      t.append(b, s);
      const o = document.createElement('button'); o.type = 'button'; o.textContent = 'Otvori'; o.onclick = () => window.twOpenDraft(r.id);
      const x = document.createElement('button'); x.type = 'button'; x.className = 'ghost'; x.textContent = 'Obriši'; x.onclick = () => window.twDeleteDraft(r.id);
      row.append(t, o, x); det.append(row);
    }
    host.before(det);
  };

  // ---------- Brisanje, uvoz, merenja: aplikacioni dijalozi umesto confirm() ----------
  remove = async function (k, id) {
    const linked = (k === 'clients' && (db.jobs.some(j => j.client === id) || db.sites.some(j => j.client === id))) ||
      (k === 'sites' && db.jobs.some(j => j.site === id)) || (k === 'jobs' && db.expenses.some(e => e.job === id));
    if (linked) { toast('Zapis je povezan sa drugim podacima. Prvo uklonite veze.', 'err'); return; }
    if (!(await confirmDelete('Obrisati zapis?', 'Ova radnja se ne može poništiti.'))) return;
    db[k] = db[k].filter(x => x.id !== id); selected = null; save(); render();
  };
  measureDelete = async function (id) {
    if (!(await confirmDelete('Obrisati merenje?', 'Ova radnja se ne može poništiti.'))) return;
    db.measurements = db.measurements.filter(x => x.id !== id); save(); render();
  };
  restore = async function (input) {
    try {
      const d = JSON.parse(await input.files[0].text());
      const v = L.validateBackup(d);
      if (!v.ok) { toast('Neispravna kopija: ' + v.error, 'err'); return; }
      const r = await ask({
        title: 'Zameniti sve podatke?',
        text: 'Kopija sadrži ' + d.jobs.length + ' poslova i ' + d.clients.length + ' mušterija. Trenutni podaci će biti zamenjeni. Pre zamene se automatski preuzima rezervna kopija trenutnih podataka.',
        buttons: [['ok', 'Zameni podatke', 'danger'], ['cancel', 'Otkaži', 'ghost']]
      });
      if (r !== 'ok') return;
      backup();
      db = d; save(); render(); toast('Podaci su vraćeni iz kopije.');
    } catch (e) { toast('Neispravna kopija.', 'err'); }
    finally { input.value = ''; }
  };
})();
