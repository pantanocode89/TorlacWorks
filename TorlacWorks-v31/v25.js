// v25: € / din svuda (cena posla, uplate, troškovi, ponuda), foto zaglavlje firme (početna + PDF), uređen vrh početne.
(function () {
  'use strict';
  const L = window.TorlacLogic, I = window.twIcons || {}, N = v => L.parseNum(v);
  const B = window.TW_BRAND || {};
  const rate = () => Number(db.settings.eurRate) || 0;
  const persist = async ok => { try { await TorlacStore.save(db); if (ok) twToast(ok); return true; } catch (e) { twToast('Promena NIJE sačuvana. Izvezite rezervnu kopiju.', 'err'); return false; } };

  // foto zaglavlje (učitava se unapred da bi ga PDF mogao da nacrta)
  if (B.header) { const im = new Image(); im.src = B.header; window.twHeaderImg = im; }

  // ---------- izbor valute: € / din ----------
  function seg(cur, onPick, label) {
    const box = document.createElement('div'); box.className = 'v25seg'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label || 'Valuta');
    for (const [c, t] of [['EUR', '€ evro'], ['RSD', 'din dinar']]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.c = c; b.setAttribute('aria-pressed', c === cur);
      b.onclick = () => { box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); onPick(c); };
      box.append(b);
    }
    return box;
  }
  window.twCurSeg = seg;

  // korak Cena: valuta ponude kao vidljiv izbor
  const wiz0 = jobWizard;
  jobWizard = function () {
    wiz0();
    if (!jw || jw.step !== 4) return;
    const m = $('modal'), sel = [...m.querySelectorAll('select')].find(s => [...s.options].some(o => o.text === 'RSD'));
    if (!sel) return;
    const lab = sel.closest('label'); if (lab) lab.hidden = true;
    m.querySelectorAll('.v20curlink').forEach(x => x.remove());
    const wrap = document.createElement('div'); wrap.className = 'v25curwrap';
    const t = document.createElement('div'); t.className = 'v20lbl'; t.textContent = 'Valuta ponude';
    wrap.append(t, seg(jw.currency, c => { sel.value = c; sel.dispatchEvent(new Event('change')); }, 'Valuta ponude'));
    const gq = m.querySelector('.gbody .gq'); if (gq) gq.after(wrap);
  };

  // uplata: može u dinarima i u evrima; čuva se u valuti posla + originalni iznos
  const pay0 = jobPayment;
  jobPayment = function (id, mode) {
    pay0(id, mode);
    const j = db.jobs.find(x => x.id === id), f = document.getElementById('v20pay'); if (!j || !f) return;
    const jc = j.currency || db.settings.currency || 'EUR'; let pc = jc;
    const lab = f.elements.amount.closest('label');
    const s = seg(jc, c => { pc = c; lab.firstChild.textContent = 'Iznos (' + c + ')'; hint(); }, 'Valuta uplate');
    const h = document.createElement('small'); h.className = 'v25hint';
    const hint = () => { const v = N(f.elements.amount.value); h.textContent = pc !== jc && v ? (rate() ? '≈ ' + money(L.convert(v, pc, jc, rate()), jc) + ' po kursu ' + String(rate()).replace('.', ',') : 'Upiši kurs u Podešavanjima za preračun.') : ''; };
    f.elements.amount.addEventListener('input', hint);
    lab.after(s, h);
    const sub0 = f.onsubmit;
    f.onsubmit = async e => {
      e.preventDefault();
      if (pc === jc) return sub0(e);
      const v = N(f.elements.amount.value); if (!v) return sub0(e);
      const conv = L.convert(v, pc, jc, rate());
      if (conv === null) { twToast('Nema kursa za preračun. Upiši ga u Podešavanjima → Kurs evra.', 'err'); return; }
      const before = new Set(j.payments.map(p => p.id));
      f.elements.amount.value = String(conv).replace('.', ',');
      await sub0(e);
      const p = j.payments.find(x => !before.has(x.id));
      if (p) { p.orig = { amount: v, cur: pc, rate: rate() }; await persist(); render(); }
    };
  };

  // trošak: valuta po izboru
  const exp0 = window.v20expense;
  const expWrap = (jobId, expId) => {
    exp0(jobId, expId);
    const f = document.getElementById('v20exp'); if (!f) return;
    const e0 = db.expenses.find(x => x.id === expId), j = db.jobs.find(x => x.id === (e0 ? e0.job : jobId));
    let pc = (e0 && e0.currency) || (j && j.currency) || db.settings.currency || 'EUR';
    const lab = f.elements.amount.closest('label'); lab.firstChild.textContent = 'Iznos (' + pc + ')';
    lab.after(seg(pc, c => { pc = c; lab.firstChild.textContent = 'Iznos (' + c + ')'; }, 'Valuta troška'));
    const sub0 = f.onsubmit;
    f.onsubmit = async e => {
      e.preventDefault();
      const ids = new Set(db.expenses.map(x => x.id));
      await sub0(e);
      const rec = db.expenses.find(x => (expId ? x.id === expId : !ids.has(x.id)));
      if (rec && rec.currency !== pc) { rec.currency = pc; await persist(); render(); }
    };
  };
  window.v20expense = expWrap; jobExpense = id => expWrap(id);

  // ---------- početna: foto firme i uredan vrh ----------
  function home() {
    const hero = document.querySelector('.v15hero'); if (!hero) return;
    const bg = [...hero.querySelectorAll('img')].find(i => !i.classList.contains('v21twlogo'));
    if (bg && B.header && !bg.classList.contains('v25bg')) { bg.src = B.header; bg.alt = 'Fotografija firme'; bg.classList.add('v25bg'); }
    const g = hero.querySelector('.v15greet'); if (!g || g.querySelector('.v25date')) return;
    const run = db.jobs.filter(j => j.status === 'U toku').length, plan = db.jobs.filter(j => j.status === 'Ponuda' && !j.pending).length;
    const todo = db.jobs.filter(j => j.pending === 'obracun').length;
    const d = new Date(), date = d.toLocaleDateString('sr-Latn', { weekday: 'long', day: 'numeric', month: 'long' });
    g.innerHTML = `<div class="v25date">${I.calendar || ''}<span>${date.charAt(0).toUpperCase() + date.slice(1)}</span></div>`;
    const sheet = document.querySelector('.v15sheet'), nb = sheet && sheet.querySelector('.v15new');
    if (nb && !sheet.querySelector('.v25stats')) nb.insertAdjacentHTML('afterend', `<div class="v25stats"><button onclick="go('Poslovi')"><b>${run}</b><small>u toku</small></button><button onclick="go('Poslovi')"><b>${plan}</b><small>${plan === 1 ? 'ponuda' : 'ponude'}</small></button><button onclick="${todo ? "document.querySelector('.v24todo')&&document.querySelector('.v24todo').scrollIntoView({behavior:'smooth',block:'center'})" : "go('Raspored')"}"><b>${todo}</b><small>za obračun</small></button></div>`);
  }
  const render0 = render;
  render = function () { render0(); if (page === 'Pregled') home(); };
  render();
})();
