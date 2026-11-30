// v20: profil firme, novi ekran posla, uplate sa datumom, donja navigacija, Novac, Mušterije, Troškovi,
// Podešavanja, brzi izbor datuma, upozorenje za cenu 0, dugme Nazad pregledača. Učitava se poslednji.
(function () {
  'use strict';
  const L = window.TorlacLogic;
  const today = () => L.toISO(new Date());
  const CUR = () => db.settings.currency || 'EUR';
  const owed = j => Math.max(0, Math.round(((Number(j.price) || 0) - (Number(j.paid) || 0)) * 100) / 100);
  const jobById = id => db.jobs.find(j => j.id === id);
  const client = id => db.clients.find(c => c.id === id) || {};
  const site = id => db.sites.find(s => s.id === id) || {};
  const safeImg = s => typeof s === 'string' && /^(data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+|blob:[^\s"'()]+)$/.test(s);
  const q = s => "'" + String(s) + "'"; // id-jevi su provereni (validateBackup), ovo je samo navodnik za onclick
  const firm = () => { const n = String(db.settings.name || '').trim(); return n && n !== 'TorlacWorks' ? n : ''; };
  const hasProfile = () => !!(String(db.settings.person || '').trim() || firm());
  const STAT = { 'U toku': 'run', 'Završeno': 'done', 'Pauzirano': 'pause', 'Ponuda': 'offer' };
  const STATUSES = ['Ponuda', 'U toku', 'Pauzirano', 'Završeno'];
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>'),
    jobs: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    users: svg('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>'),
    wallet: svg('<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
    sms: svg('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    viber: svg('<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5"/>'),
    map: svg('<path d="M3 11 22 2l-9 19-2-8z"/>'),
    camera: svg('<path d="M3 8a2 2 0 0 1 2-2h2l2-3h6l2 3h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/>'),
    image: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    back: svg('<path d="M15 18 9 12l6-6"/>'),
    receipt: svg('<path d="M5 3v18l3-2 2 2 2-2 2 2 2-2 3 2V3l-3 2-2-2-2 2-2-2-2 2z"/><path d="M9 9h6M9 13h6"/>'),
    box: svg('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    ruler: svg('<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
    doc: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    cash: svg('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    play: svg('<path d="M7 4v16l13-8z"/>'),
    flag: svg('<path d="M4 21V4M4 4h13l-2 4 2 4H4"/>'),
    calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'),
    calc: svg('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8"/>'),
    download: svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    upload: svg('<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>'),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    chevron: svg('<path d="m9 6 6 6-6 6"/>')
  };
  window.twIcons = I;

  // ---------- upis sa pravom potvrdom (pravilo 4) ----------
  async function persist(ok) {
    try { await TorlacStore.save(db); if (ok) twToast(ok); return true; }
    catch (e) { twToast('Promena NIJE sačuvana (nema prostora ili je skladište blokirano). Izvezite rezervnu kopiju.', 'err'); return false; }
  }
  const quiet = () => TorlacStore.save(db).catch(() => twToast('Čuvanje nije uspelo. Izvezite rezervnu kopiju.', 'err'));

  // ---------- migracije (neporušavajuće) ----------
  function syncPayments(j) {
    let changed = false;
    if (!Array.isArray(j.payments)) { j.payments = L.migratePayments(j); changed = true; }
    const t = L.paidTotal(j.payments), p = Math.round((Number(j.paid) || 0) * 100) / 100;
    if (p !== t) { // "Ukupno uplaćeno" je promenjeno kroz stari obrazac Izmeni: razlika postaje ispravka sa datumom
      j.payments.push({ id: uid(), amount: Math.round((p - t) * 100) / 100, date: today(), type: 'Ispravka', method: '' });
      changed = true;
    }
    if (j.paid !== L.paidTotal(j.payments)) { j.paid = L.paidTotal(j.payments); changed = true; }
    return changed;
  }
  function migrate() {
    let changed = false;
    for (const j of db.jobs) if (syncPayments(j)) changed = true;
    const s = db.settings;
    if (!s.profileV20) {
      // v19 je upisivao Veckov broj direktno u ponudu; čuvamo ga u njegovom profilu da ponude ostanu iste.
      if (!s.phone && s.person === 'Vecko Sokolović') s.phone = '063 717 3781';
      s.profileV20 = 1; changed = true;
    }
    // v21: aplikacija dolazi personalizovana (profile.js). Popunjava SAMO prazna polja, nikad ne prepisuje izmene.
    const P = window.TW_PROFILE || {};
    if (!s.profileV21) {
      if (!String(s.person || '').trim() && P.person) s.person = P.person;
      if ((!String(s.name || '').trim() || s.name === 'TorlacWorks') && P.name) s.name = P.name;
      if ((!s.phone || (P.phone && s.phone.replace(/\s/g, '') === P.phone)) && P.phone) s.phone = P.phone;
      s.profileV21 = 1; changed = true;
    }
    if (changed) quiet();
  }
  migrate();
  window.twSignature = () => `<a class="v21sign" href="https://torlacsolutions.com" target="_blank" rel="noopener"><img src="torlac-solutions-logo.svg" alt="" width="20" height="27"><span><b>Torlac Solutions</b><small>Founded by Milos Pantic</small></span></a>`;
  window.twContactLine = () => db.settings.phone ? 'Telefon i Viber: ' + db.settings.phone : '';

  // ---------- istorija: dugme Nazad pregledača i telefona ----------
  let popping = false, depth = 0;
  const key = () => page + '|' + (selected || '');
  function push() {
    if (popping) return false;
    if (history.state && history.state.k === key()) return false;
    history.pushState({ k: key(), page, selected }, ''); depth++; return true;
  }
  try { history.replaceState({ k: key(), page, selected }, ''); } catch (e) { /* ignore */ }
  window.addEventListener('popstate', e => {
    const top = document.querySelector('dialog.twdlg[open], dialog.v18view[open]');
    const m = $('modal');
    if (top || m.open) {
      history.pushState({ k: key(), page, selected }, ''); depth++;
      if (top) { if (top.classList.contains('twdlg')) top.dispatchEvent(new Event('cancel', { cancelable: true })); else top.close(); }
      else if (jw && m.classList.contains('jobwizard')) window.twLeave();
      else m.close();
      return;
    }
    depth = Math.max(0, depth - 1);
    const st = e.state || { page: 'Pregled', selected: null };
    popping = true;
    try { page = st.page || 'Pregled'; selected = st.selected || null; render(); window.scrollTo(0, 0); } finally { popping = false; }
  });
  const hideToast = () => { const t = document.getElementById('twtoast'); if (t) t.classList.remove('show'); };
  const go0 = go;
  go = function (p) { hideToast(); go0(p); if (push()) window.scrollTo(0, 0); };
  const open0 = openJob;
  openJob = function (id) { open0(id); if (push()) window.scrollTo(0, 0); };
  window.v20openClient = id => { hideToast(); page = 'Mušterije'; selected = id; render(); if (push()) window.scrollTo(0, 0); };
  window.v20back = fallback => { if (depth > 0) history.back(); else go(fallback || 'Pregled'); };

  // ---------- zaglavlje i donja navigacija ----------
  const header = document.querySelector('main > header');
  function drawHeader() {
    if (!header) return;
    const f = firm() || db.settings.person || 'TorlacWorks';
    header.innerHTML = `<span class="v20firm">${esc(f)}</span><button class="v20icon" onclick="go('Podešavanja')" aria-label="Podešavanja">${I.gear}</button>`;
    document.title = f === 'TorlacWorks' ? 'TorlacWorks' : f + ' · TorlacWorks';
  }
  const nav = document.createElement('nav'); nav.id = 'v20nav'; nav.setAttribute('aria-label', 'Glavna navigacija');
  document.body.appendChild(nav);
  function drawNav() {
    const at = page === 'Moj novčanik' || page === 'Troškovi' ? 'Novac' : page;
    const item = (p, label, icon, action) => `<button type="button" class="${at === p ? 'on' : ''}" ${at === p ? 'aria-current="page"' : ''} onclick="${action}">${icon}<span>${label}</span></button>`;
    nav.innerHTML = item('Pregled', 'Početna', I.home, "go('Pregled')") + item('Poslovi', 'Poslovi', I.jobs, "go('Poslovi')") +
      `<button type="button" class="v20add" onclick="edit('jobs')" aria-label="Novi posao">${I.plus}</button>` +
      item('Mušterije', 'Mušterije', I.users, "go('Mušterije')") + item('Novac', 'Novac', I.wallet, "go('Moj novčanik')");
  }

  // ---------- brzi izbor datuma (Danas / Sutra / Ponedeljak) ----------
  function enhanceDates(root) {
    if (!root) return;
    root.querySelectorAll('input[type=date]:not([data-v20])').forEach(inp => {
      inp.dataset.v20 = '1';
      const box = document.createElement('div'); box.className = 'v20chips v20datechips';
      const set = iso => { inp.value = iso; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); refreshDates(); };
      for (const p of L.datePresets(today())) {
        const b = document.createElement('button'); b.type = 'button'; b.dataset.iso = p.iso; b.textContent = p.label;
        b.onclick = () => set(p.iso); box.append(b);
      }
      const clr = document.createElement('button'); clr.type = 'button'; clr.className = 'v20clr'; clr.textContent = 'Bez datuma';
      clr.onclick = () => set(''); box.append(clr);
      const said = document.createElement('small'); said.className = 'v20datesaid'; said.setAttribute('aria-live', 'polite');
      (inp.closest('label') || inp).after(box, said);
      inp._v20 = { box, said, clr };
    });
    refreshDates();
  }
  function refreshDates() {
    document.querySelectorAll('input[type=date][data-v20]').forEach(inp => {
      const u = inp._v20; if (!u) return;
      u.box.querySelectorAll('button[data-iso]').forEach(b => b.setAttribute('aria-pressed', b.dataset.iso === inp.value));
      u.clr.hidden = !inp.value || inp.required;
      u.said.textContent = inp.value ? L.shortDate(inp.value, true) + (inp.value === today() ? ' · danas' : '') : '';
    });
  }
  document.addEventListener('input', e => { if (e.target && e.target.type === 'date') refreshDates(); });
  // Programske promene (npr. rok izračunat iz početka) ne šalju događaj, pa osvežavamo i posle klika/unosa.
  document.addEventListener('input', () => setTimeout(refreshDates, 0));

  // ---------- vođeni tok: valuta, datumi, cena 0 ----------
  const wiz0 = jobWizard;
  jobWizard = function () {
    wiz0();
    if (!jw) return;
    const m = $('modal');
    enhanceDates(m);
    if (jw.step === 4) {
      const sel = [...m.querySelectorAll('select')].find(s => [...s.options].some(o => o.text === 'RSD'));
      const lab = sel && sel.closest('label');
      if (lab && jw.currency === CUR()) {
        lab.hidden = true;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'glink v20curlink';
        b.textContent = 'Valuta: ' + jw.currency + ' · promeni';
        b.onclick = () => { lab.hidden = false; b.remove(); sel.focus(); };
        lab.after(b);
      }
    }
    if (jw.step === 4) {
      const body = m.querySelector('.gbody'), tl = body && body.querySelector('.gtl'), tot = body && body.querySelector('.gtotal');
      const anchor = body && (body.querySelector('.gseg') || body.querySelector('.gq'));
      if (tl && tot && anchor) { const box = document.createElement('div'); box.className = 'v20sum'; box.append(tl, tot); anchor.after(box); }
    }
    if (jw.step === 5) {
      const body = m.querySelector('.gbody'), sub = body && body.querySelector('.gsub');
      const tl = body && body.querySelector('.gtl'), tot = body && body.querySelector('.gtotal');
      if (sub && tl && tot) {
        const box = document.createElement('div'); box.className = 'v20sum';
        box.append(tl, tot);
        if (!(jobPricingTotal(jw) > 0)) {
          const w = document.createElement('p'); w.className = 'v20warn';
          w.append('Cena nije upisana. ');
          const b = document.createElement('button'); b.type = 'button'; b.className = 'glink'; b.textContent = 'Upiši cenu';
          b.onclick = () => { jw.step = 4; jobWizard(); };
          w.append(b); box.append(w);
        }
        sub.after(box);
      }
    }
  };
  const commit0 = commitJob;
  commitJob = async function () {
    if (jw && !jw._measuresOnly && !(jobPricingTotal(jw) > 0)) {
      const r = await twAsk({ title: 'Cena nije upisana', text: 'Posao će biti sačuvan sa cenom 0. Cenu možeš dodati i kasnije, preko Izmeni.', buttons: [['price', 'Upiši cenu'], ['save', 'Sačuvaj bez cene', 'ghost']] });
      if (r === 'price') { jw.step = 4; jobWizard(); return; }
      if (r !== 'save') return;
    }
    return commit0();
  };

  // ---------- uplate ----------
  function chips(name, list, value) {
    return `<div class="v20chips" role="radiogroup" data-name="${name}">${list.map(t => `<button type="button" role="radio" aria-checked="${t === value}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
  }
  function wireChips(root) {
    root.querySelectorAll('.v20chips[data-name]').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]'); if (!b) return;
      g.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b));
      g.dispatchEvent(new CustomEvent('pick', { detail: b.dataset.v }));
    }));
  }
  const chipVal = (root, name) => { const b = root.querySelector(`.v20chips[data-name="${name}"] [aria-checked="true"]`); return b ? b.dataset.v : ''; };
  function openModal(html) {
    const m = $('modal'); m.className = 'v20modal'; m.innerHTML = html;
    m.addEventListener('close', () => m.classList.remove('v20modal'), { once: true });
    if (!m.open) m.showModal();
    enhanceDates(m); wireChips(m);
    const f = m.querySelector('input:not([type=date]):not([type=file])'); if (f) setTimeout(() => twFocus(f), 30);
    return m;
  }
  jobPayment = function (id, mode) {
    const j = jobById(id); if (!j) return;
    const rest = owed(j), c = j.currency || CUR();
    const type = mode === 'rest' ? 'Završna uplata' : (Number(j.paid) || 0) > 0 ? 'Delimična uplata' : 'Avans';
    const m = openModal(`<h2>Nova uplata</h2><p class="muted">${esc(client(j.client).name || '')} · ${esc(j.name)}${rest > 0 ? ' · za naplatu ' + money(rest, c) : ''}</p>
<form id="v20pay" novalidate><label>Iznos (${esc(c)})<input name="amount" inputmode="decimal" autocomplete="off" value="${mode === 'rest' && rest ? String(rest).replace('.', ',') : ''}"></label>
${rest > 0 ? `<button type="button" class="v20link" id="v20rest">Ceo ostatak: ${money(rest, c)}</button>` : ''}
<div class="v20lbl">Vrsta</div>${chips('type', L.PAY_TYPES, type)}
<label>Datum uplate<input type="date" name="date" value="${today()}" required></label>
<div class="v20lbl">Način plaćanja</div>${chips('method', ['Gotovina', 'Na račun', 'Drugo'], 'Gotovina')}
<p class="v20err" id="v20payerr" role="alert"></p>
<button class="v20primary">Sačuvaj uplatu</button><button type="button" class="v20ghost" onclick="$('modal').close()">Otkaži</button></form>`);
    const f = m.querySelector('#v20pay'), amt = f.elements.amount;
    const r = m.querySelector('#v20rest'); if (r) r.onclick = () => { amt.value = String(rest).replace('.', ','); const b = f.querySelector('[data-v="Završna uplata"]'); if (b) b.click(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = L.parseNum(amt.value), d = f.elements.date.value;
      if (!v) { m.querySelector('#v20payerr').textContent = 'Upiši iznos uplate.'; amt.focus(); return; }
      if (!L.fromISO(d)) { m.querySelector('#v20payerr').textContent = 'Izaberi datum uplate.'; return; }
      const p = { id: uid(), amount: Math.round(v * 100) / 100, date: d, type: chipVal(f, 'type') || 'Delimična uplata', method: chipVal(f, 'method') };
      const before = j.payments.slice();
      j.payments.push(p); j.paid = L.paidTotal(j.payments);
      if (!(await persist())) { j.payments = before; j.paid = L.paidTotal(before); return; }
      m.close(); openJob(id);
      twToast(owed(j) === 0 && (Number(j.price) || 0) > 0 ? 'Uplata je sačuvana. Posao je naplaćen u celosti.' : 'Uplata je sačuvana.');
    };
  };
  window.v20payMenu = async (id, pid) => {
    const j = jobById(id), p = j && j.payments.find(x => x.id === pid); if (!p) return;
    const r = await twAsk({ title: 'Obrisati uplatu?', text: money(p.amount, j.currency) + ' · ' + (p.date ? L.shortDate(p.date) : 'bez datuma') + ' · ' + (p.type || ''), buttons: [['del', 'Obriši uplatu', 'danger'], ['cancel', 'Otkaži', 'ghost']] });
    if (r !== 'del') return;
    const before = j.payments.slice();
    j.payments = j.payments.filter(x => x.id !== pid); j.paid = L.paidTotal(j.payments);
    if (!(await persist('Uplata je obrisana.'))) { j.payments = before; j.paid = L.paidTotal(before); }
    render();
  };

  // ---------- troškovi ----------
  function expenseForm(jobId, expId) {
    const e = db.expenses.find(x => x.id === expId) || {};
    const jid = expId ? e.job || '' : jobId || '';
    const live = db.jobs.filter(j => j.status !== 'Završeno' || j.id === jid);
    const m = openModal(`<h2>${expId ? 'Izmeni trošak' : 'Novi trošak'}</h2>
<form id="v20exp" novalidate>${chips('kind', ['Materijal', 'Prevoz', 'Alat', 'Radnik', 'Ostalo'], '')}
<label>Opis<input name="name" autocomplete="off" value="${esc(e.name || '')}" placeholder="npr. Lepak 10 kesa"></label>
<label>Iznos (${esc(CUR())})<input name="amount" inputmode="decimal" autocomplete="off" value="${e.amount != null ? String(e.amount).replace('.', ',') : ''}"></label>
<label>Datum<input type="date" name="date" value="${esc(e.date || today())}" required></label>
<label>Posao (opciono)<select name="job"><option value="">Bez posla</option>${live.map(j => `<option value="${esc(j.id)}" ${j.id === jid ? 'selected' : ''}>${esc(client(j.client).name || '—')} · ${esc(j.name)}</option>`).join('')}</select></label>
<p class="v20err" id="v20experr" role="alert"></p>
<button class="v20primary">Sačuvaj trošak</button><button type="button" class="v20ghost" onclick="$('modal').close()">Otkaži</button></form>`);
    const f = m.querySelector('#v20exp');
    f.querySelector('.v20chips').addEventListener('pick', ev => { if (!f.elements.name.value.trim() || ['Materijal', 'Prevoz', 'Alat', 'Radnik', 'Ostalo'].includes(f.elements.name.value)) f.elements.name.value = ev.detail; f.elements.amount.focus(); });
    f.onsubmit = async ev => {
      ev.preventDefault();
      const name = f.elements.name.value.trim(), amount = L.parseNum(f.elements.amount.value), date = f.elements.date.value, job = f.elements.job.value;
      if (!name || !amount) { m.querySelector('#v20experr').textContent = 'Upiši opis i iznos.'; return; }
      const j = jobById(job), currency = j ? j.currency || CUR() : CUR();
      const before = db.expenses.slice();
      const rec = { ...e, id: e.id || uid(), name, amount: Math.round(amount * 100) / 100, date: L.fromISO(date) ? date : today(), job, currency: e.currency || currency };
      db.expenses = db.expenses.filter(x => x.id !== rec.id).concat(rec);
      if (!(await persist(expId ? 'Trošak je izmenjen.' : 'Trošak je sačuvan.'))) { db.expenses = before; return; }
      m.close(); if (jobId && page === 'Poslovi' && selected) openJob(jobId); else render();
    };
  }
  jobExpense = id => expenseForm(id);
  window.v20expense = (jobId, expId) => expenseForm(jobId, expId);
  window.v20expMenu = async id => {
    const e = db.expenses.find(x => x.id === id); if (!e) return;
    const r = await twAsk({ title: e.name, text: money(e.amount, e.currency) + (e.date ? ' · ' + L.shortDate(e.date) : ''), buttons: [['edit', 'Izmeni'], ['del', 'Obriši trošak', 'danger'], ['cancel', 'Zatvori', 'ghost']] });
    if (r === 'edit') expenseForm(e.job, id);
    if (r === 'del') { const before = db.expenses.slice(); db.expenses = db.expenses.filter(x => x.id !== id); if (!(await persist('Trošak je obrisan.'))) db.expenses = before; render(); }
  };

  // ---------- akcije posla ----------
  window.v20status = async (id, s) => {
    const j = jobById(id); if (!j) return;
    const before = { status: j.status, start: j.start, finished: j.finished };
    j.status = s;
    if (s === 'U toku' && !j.start) j.start = today();
    if (s === 'Završeno') j.finished = today();
    const msg = { 'U toku': 'Radovi su počeli.', 'Završeno': 'Posao je završen.', 'Pauzirano': 'Posao je pauziran.', 'Ponuda': 'Posao je vraćen u ponudu.' }[s];
    if (!(await persist(msg))) Object.assign(j, before);
    render();
  };
  window.v20jobMenu = async id => {
    const j = jobById(id); if (!j) return;
    const r = await twAsk({ title: j.name, text: (client(j.client).name || '') + ' · ' + j.status, buttons: [['edit', 'Izmeni podatke posla'], ['status', 'Promeni status'], ['offer', 'Ponuda / PDF'], ['del', 'Obriši posao', 'danger'], ['cancel', 'Zatvori', 'ghost']] });
    if (r === 'edit') editAllJob(id);
    if (r === 'offer') offer(id);
    if (r === 'del') remove('jobs', id);
    if (r === 'status') {
      const s = await twAsk({ title: 'Status posla', text: 'Sada: ' + j.status, buttons: STATUSES.filter(x => x !== j.status).map(x => [x, x]).concat([['cancel', 'Otkaži', 'ghost']]) });
      if (STATUSES.includes(s)) window.v20status(id, s);
    }
  };
  window.v20task = async (id, i) => {
    const t = jobById(id).tasks[i]; t.done = !t.done; t.status = t.done ? 'završeno' : 'u toku';
    if (!(await persist())) t.done = !t.done;
    render();
  };
  window.v20addTask = async (ev, id) => {
    ev.preventDefault();
    const inp = ev.target.elements.task, n = inp.value.trim(); if (!n) return;
    const j = jobById(id); (j.tasks ??= []).push({ name: n, description: '', start: '', end: '', status: 'u toku', notes: '', done: false });
    if (!(await persist())) j.tasks.pop();
    render(); const again = document.querySelector('.v20taskadd input'); twFocus(again);
  };
  window.v20notes = async (id, ta) => {
    const j = jobById(id); if (!j || j.notes === ta.value) return;
    const before = j.notes; j.notes = ta.value;
    if (!(await persist('Beleška je sačuvana.'))) j.notes = before;
  };
  window.v20photo = async (input, id) => {
    const j = jobById(id); if (!j || !input.files.length) return;
    const group = j.status === 'Završeno' ? 'posle' : j.status === 'U toku' || j.status === 'Pauzirano' ? 'tokom' : 'pre';
    const before = j.photos.slice();
    try {
      for (const file of input.files) {
        const im = await createImageBitmap(file), c = document.createElement('canvas'), s = Math.min(1, 1200 / im.width);
        c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        j.photos.push({ src: c.toDataURL('image/jpeg', 0.72), group, date: today() });
      }
    } catch (e) { twToast('Fotografija nije učitana.', 'err'); }
    finally { input.value = ''; }
    const n = j.photos.length - before.length;
    if (n && !(await persist(n === 1 ? 'Fotografija je dodata.' : n + ' fotografije su dodate.'))) j.photos = before;
    render();
  };
  // Ponuda traži ime firme: bez njega ponuda nema potpis izvođača.
  const offer0 = offer;
  offer = async function (id) {
    if (!hasProfile()) {
      const r = await twAsk({ title: 'Ko izdaje ponudu?', text: 'Upiši svoje ime, firmu i telefon jednom u Podešavanjima — pojaviće se na svakoj ponudi.', buttons: [['set', 'Upiši profil firme'], ['go', 'Nastavi bez imena', 'ghost']] });
      if (r === 'set') { go('Podešavanja'); return; }
      if (r !== 'go') return;
    }
    offer0(id); window.scrollTo(0, 0);
  };
  window.v20newFor = cid => {
    const c = db.clients.find(x => x.id === cid); edit('jobs');
    if (c && jw) { jw.client = c.id; jw.cn = c.name; jw.phone = c.phone || ''; jobWizard(); }
  };

  // ---------- kontakt ----------
  function contactBar(c, s, j) {
    const tel = L.dialable(c.phone), vb = L.viberNumber(c.phone), addr = [s.address, s.name].filter(Boolean).join(', ');
    const a = [];
    if (tel) a.push(`<a href="tel:${tel}">${I.phone}<span>Pozovi</span></a>`, `<a href="sms:${tel}${j && owed(j) > 0 && j.status === 'Završeno' ? '?&body=' + encodeURIComponent(remindText(j)) : ''}">${I.sms}<span>SMS</span></a>`);
    if (vb) a.push(`<a href="viber://chat?number=${encodeURIComponent(vb)}">${I.viber}<span>Viber</span></a>`);
    if (addr && addr !== 'Objekat') a.push(`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}" target="_blank" rel="noopener">${I.map}<span>Navigacija</span></a>`);
    return a.length ? `<div class="v20contact">${a.join('')}</div>` : '';
  }
  const remindText = j => `Poštovani ${client(j.client).name || ''}, podsećam Vas na preostali iznos od ${money(owed(j), j.currency)} za radove „${j.name}“. Hvala, ${db.settings.person || db.settings.name || ''}`.trim();

  // ---------- ekran posla ----------
  function when(j) {
    const t = today();
    if (j.start && j.days && L.fromISO(j.start)) {
      const st = L.toISO(L.nextWorkday(L.fromISO(j.start))), e = L.addWorkdays(st, j.days);
      return `Radovi ${L.shortDate(st, true)} – ${L.shortDate(e, true)}`;
    }
    if (j.due && L.fromISO(j.due)) {
      const d = L.daysBetween(t, j.due);
      if (j.status === 'Završeno') return 'Rok ' + L.shortDate(j.due);
      return d < 0 ? `<b class="v20late">Rok istekao pre ${-d} ${-d === 1 ? 'dan' : 'dana'}</b>` : d === 0 ? '<b>Rok je danas</b>' : `Rok ${L.shortDate(j.due, true)} · za ${d} ${d === 1 ? 'dan' : 'dana'}`;
    }
    return 'Bez roka';
  }
  function mainActions(j) {
    const id = q(j.id), rest = owed(j), c = client(j.client), tel = L.dialable(c.phone);
    const P = (label, icon, act) => `<button class="v20primary" onclick="${act}">${icon}${label}</button>`;
    const S = (label, icon, act) => `<button class="v20second" onclick="${act}">${icon}${label}</button>`;
    if (j.status === 'Ponuda') return P('Pošalji ponudu', I.doc, `offer(${id})`) + S('Počni radove', I.play, `v20status(${id},'U toku')`);
    if (j.status === 'U toku') return P('Dodaj uplatu', I.cash, `jobPayment(${id})`) + S('Završi radove', I.flag, `v20status(${id},'Završeno')`);
    if (j.status === 'Pauzirano') return P('Nastavi radove', I.play, `v20status(${id},'U toku')`) + S('Dodaj uplatu', I.cash, `jobPayment(${id})`);
    if (rest > 0) return P('Naplati ostatak · ' + money(rest, j.currency), I.cash, `jobPayment(${id},'rest')`) +
      (tel ? `<a class="v20second" href="sms:${tel}?&body=${encodeURIComponent(remindText(j))}">${I.sms}Podseti SMS-om</a>` : '');
    return `<div class="v20paid">${I.check}<span>Naplaćeno u celosti</span></div>` + S('Novi posao za ovu mušteriju', I.plus, `v20newFor(${q(j.client)})`);
  }
  function jobView(id) {
    const j = jobById(id);
    if (!j) { selected = null; return; }
    const c = client(j.client), s = site(j.site), cc = j.currency || CUR(), qid = q(id);
    const price = Number(j.price) || 0, paid = Number(j.paid) || 0, rest = owed(j), pct = price > 0 ? Math.min(100, Math.round(paid / price * 100)) : 0;
    const costs = db.expenses.filter(e => e.job === id), costSum = costs.filter(e => (e.currency || CUR()) === cc).reduce((a, e) => a + (Number(e.amount) || 0), 0);
    const tasks = j.tasks || [], done = tasks.filter(t => t.done).length;
    const pics = (j.photos || []).filter(p => p && safeImg(p.src));
    const mats = (j.materials || []), bought = mats.filter(x => x && x.bought).length;
    const meas = (db.measurements || []).filter(x => x.job === id);
    const pays = (j.payments || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const quick = (label, icon, act) => `<button onclick="${act}">${icon}<span>${label}</span></button>`;
    const sec = (title, extra, body) => `<section class="v20sec"><div class="v20sech"><h2>${title}</h2>${extra || ''}</div>${body}</section>`;
    const add = (label, act) => `<button class="v20link" onclick="${act}">${label}</button>`;
    $('app').innerHTML = `<div class="v20page v20job">
<div class="v20bar"><button class="v20back" onclick="v20back('Poslovi')">${I.back}Nazad</button><button class="v20icon" onclick="v20jobMenu(${qid})" aria-label="Još opcija za posao">${I.more}</button></div>
<section class="v20head">
  <span class="v20st"><i class="v18dot s-${STAT[j.status] || 'offer'}"></i>${esc(j.status)}</span>
  <h1>${esc(c.name || 'Bez mušterije')}</h1>
  <p class="v20what">${esc(j.name)}${s.name && s.name !== 'Objekat' ? ' · ' + esc(s.name) : ''}${s.address ? ' · ' + esc(s.address) : ''}</p>
  <p class="v20when">${I.calendar}<span>${when(j)}</span></p>
  <div class="v20money"><div><small>${rest > 0 ? 'Za naplatu' : 'Ugovoreno'}</small><strong>${money(rest > 0 ? rest : price, cc)}</strong></div>
  ${rest > 0 ? `<div class="r"><small>Ugovoreno</small><b>${money(price, cc)}</b></div>` : ''}</div>
  ${price > 0 ? `<div class="v20meter" role="img" aria-label="Uplaćeno ${pct} odsto"><i style="width:${pct}%"></i></div><small class="v20paidline">Uplaćeno ${money(paid, cc)} · ${pct}%</small>` : `<p class="v20warn dark">Cena nije upisana. <button class="v20link" onclick="editAllJob(${qid})">Upiši cenu</button></p>`}
</section>
${contactBar(c, s, j)}
<div class="v20main">${mainActions(j)}</div>
<div class="v20quick">
  <label class="v20cam">${I.camera}<span>Slikaj</span><input class="v20file" type="file" accept="image/*" capture="environment" onchange="v20photo(this,${qid})"></label>
  ${j.status === 'Ponuda' ? quick('Avans', I.cash, `jobPayment(${qid})`) : quick('Ponuda', I.doc, `offer(${qid})`)}
  ${quick('Trošak', I.receipt, `jobExpense(${qid})`)}${quick('Materijal', I.box, `jobMaterial(${qid})`)}${quick('Merenje', I.ruler, `jobMeasureQuick(${qid})`)}
</div>
${sec('Uplate', add('+ Uplata', `jobPayment(${qid})`), pays.length ? `<div class="v20rows">${pays.map(p => `<button class="v20row" onclick="v20payMenu(${qid},${q(p.id)})"><span><b>${esc(p.type || 'Uplata')}</b><small>${p.date ? L.shortDate(p.date, true) : 'bez datuma'}${p.method ? ' · ' + esc(p.method) : ''}</small></span><strong class="${p.type === 'Povraćaj' || p.amount < 0 ? 'neg' : ''}">${p.type === 'Povraćaj' ? '−' : ''}${money(p.amount, cc)}</strong></button>`).join('')}</div>` : '<p class="v20empty">Još nema uplata. Avans upiši čim ga dobiješ.</p>')}
${sec(`Faze radova${tasks.length ? ` <span class="v20count">${done}/${tasks.length}</span>` : ''}`, tasks.length ? add('Detalji', `phases(${qid})`) : '',
  (tasks.length ? `<div class="v20meter thin"><i style="width:${Math.round(done / tasks.length * 100)}%"></i></div><div class="v20tasks">${tasks.map((t, i) => `<button class="v20task ${t.done ? 'done' : ''}" role="checkbox" aria-checked="${!!t.done}" onclick="v20task(${qid},${i})"><i>${I.check}</i><span>${esc(t.name)}</span></button>`).join('')}</div>` : '') +
  `<form class="v20taskadd" onsubmit="v20addTask(event,${qid})"><input name="task" placeholder="Dodaj fazu, npr. Priprema podloge" aria-label="Nova faza" autocomplete="off"><button aria-label="Dodaj fazu">${I.plus}</button></form>`)}
${sec(`Fotografije${pics.length ? ` <span class="v20count">${pics.length}</span>` : ''}`, pics.length ? add('Album', `album(${qid})`) : '',
  (pics.length ? `<div class="v20thumbs">${pics.slice(-6).reverse().map(p => `<button onclick="album(${qid})" aria-label="Otvori album"><img src="${p.src}" alt="" loading="lazy"></button>`).join('')}</div>` : `<p class="v20empty">${j.status === 'Završeno' ? 'Slikaj završen posao — dobro dođe za preporuke i pre/posle.' : 'Slikaj stanje pre radova — kasnije praviš pre/posle za mušteriju.'}</p>`) +
  `<label class="v20gallery">${I.image}Dodaj iz galerije<input class="v20file" type="file" accept="image/*" multiple onchange="v20photo(this,${qid})"></label>`)}
${sec('Troškovi', add('+ Trošak', `jobExpense(${qid})`), (costs.length ? `<div class="v20rows">${costs.map(e => `<button class="v20row" onclick="v20expMenu(${q(e.id)})"><span><b>${esc(e.name)}</b><small>${e.date ? L.shortDate(e.date) : ''}</small></span><strong>${money(e.amount, e.currency || cc)}</strong></button>`).join('')}</div>` : '<p class="v20empty">Nema troškova za ovaj posao.</p>') +
  (price > 0 ? `<div class="v20profit"><span>Zarada posle troškova</span><b>${money(price - costSum, cc)}</b></div>` : ''))}
${mats.length ? (mats.some(m => m.byClient) ? sec('Materijal', '', `<p class="v20empty">Materijal kupuje mušterija · ${mats.length} ${mats.length === 1 ? 'stavka' : 'stavki'} na ponudi</p>`) : sec('Materijal', add('Lista za kupovinu', `jobMaterial(${qid})`), `<p class="v20empty">${mats.length} ${mats.length === 1 ? 'stavka' : 'stavki'} · kupljeno ${bought}</p>`)) : ''}
${meas.length ? sec('Merenja', add('+ Merenje', `jobMeasureQuick(${qid})`), `<div class="v20rows">${meas.map(x => `<div class="v20row static"><span><b>${esc(x.room || 'Merenje')}</b><small>${esc(x.work || '')}</small></span><strong>${(Number(x.value) || 0).toFixed(2).replace('.', ',')} ${esc(x.unit)}</strong></div>`).join('')}</div>`) : ''}
${sec('Beleške', '', `<textarea class="v20notes" placeholder="Šifra boje, gde je ključ, dogovor sa mušterijom…" onchange="v20notes(${qid},this)" aria-label="Beleške">${esc(j.notes || '')}</textarea>`)}
</div>`;
  }

  // ---------- lista poslova ----------
  let jobFilter = '';
  const FILTERS = [['', 'Svi'], ['Ponuda', 'Ponude'], ['U toku', 'U toku'], ['naplata', 'Za naplatu'], ['Završeno', 'Završeni']];
  function jobsFiltered() {
    const qq = (jobQuery || '').toLocaleLowerCase();
    return db.jobs.filter(j => (!jobFilter || (jobFilter === 'naplata' ? owed(j) > 0 && j.status !== 'Ponuda' : j.status === jobFilter)) &&
      [j.name, client(j.client).name, site(j.site).name].join(' ').toLocaleLowerCase().includes(qq))
      .sort((a, b) => (a.status === 'Završeno') - (b.status === 'Završeno') || String(b.id).localeCompare(String(a.id)));
  }
  window.v20jobFilter = f => { jobFilter = f; render(); };
  window.v20jobSearch = v => { jobQuery = v; const h = $('jobList'); if (h) h.innerHTML = listHtml(); };
  const listHtml = () => { const a = jobsFiltered(); return a.length ? jobs(a) : `<p class="v20empty center">${db.jobs.length ? 'Nema poslova za ovaj izbor.' : ''}</p>`; };
  function jobsPage() {
    const drafts = document.querySelector('#app .twdrafts');
    const count = f => f === '' ? db.jobs.length : f === 'naplata' ? db.jobs.filter(j => owed(j) > 0 && j.status !== 'Ponuda').length : db.jobs.filter(j => j.status === f).length;
    $('app').innerHTML = `<div class="v20page"><div class="v20titlerow"><h1>Poslovi</h1><button class="v20pill" onclick="go('Raspored')">${I.calendar}Raspored</button></div>${db.jobs.length ? `
<label class="v20search">${I.search}<input type="search" placeholder="Traži mušteriju, posao, mesto" value="${esc(jobQuery)}" oninput="v20jobSearch(this.value)" aria-label="Pretraga poslova"></label>
<div class="v20chips v20filter" role="tablist">${FILTERS.map(([k, t]) => `<button type="button" role="tab" aria-selected="${jobFilter === k}" onclick="v20jobFilter('${k}')">${t}<span>${count(k)}</span></button>`).join('')}</div>` : ''}
<div id="v20drafts"></div><div id="jobList">${db.jobs.length ? listHtml() : emptyJobs()}</div></div>`;
    if (drafts) $('v20drafts').append(drafts);
  }
  const emptyJobs = () => `<div class="v20emptybox">${I.jobs}<h2>Još nema poslova</h2><p>Upiši mušteriju, mere i cenu — za minut imaš ponudu spremnu za Viber.</p><button class="v20primary" onclick="edit('jobs')">${I.plus}Novi posao</button></div>`;

  // ---------- mušterije ----------
  function clientStats(cid) {
    const js = db.jobs.filter(j => j.client === cid), cc = CUR(), mine = js.filter(j => (j.currency || cc) === cc);
    return { js, price: mine.reduce((a, j) => a + (Number(j.price) || 0), 0), paid: mine.reduce((a, j) => a + (Number(j.paid) || 0), 0), rest: mine.reduce((a, j) => a + owed(j), 0), other: js.length - mine.length };
  }
  let clientQuery = '';
  window.v20clientSearch = v => { clientQuery = v; const h = $('v20clients'); if (h) h.innerHTML = clientRows(); };
  function clientRows() {
    const qq = clientQuery.toLocaleLowerCase();
    const list = db.clients.filter(c => [c.name, c.phone].join(' ').toLocaleLowerCase().includes(qq))
      .map(c => ({ c, s: clientStats(c.id) })).sort((a, b) => b.s.rest - a.s.rest || a.c.name.localeCompare(b.c.name, 'sr'));
    if (!list.length) return `<p class="v20empty center">${db.clients.length ? 'Nema mušterije sa tim imenom.' : ''}</p>`;
    return list.map(({ c, s }) => `<button class="v20client" onclick="v20openClient(${q(c.id)})"><span class="v20avatar">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</span>
<span class="v20cmain"><b>${esc(c.name)}</b><small>${s.js.length} ${s.js.length === 1 ? 'posao' : s.js.length > 1 && s.js.length < 5 ? 'posla' : 'poslova'}${c.phone ? ' · ' + esc(c.phone) : ''}</small></span>
${s.rest > 0 ? `<span class="v20due">${money(s.rest, CUR())}</span>` : ''}${I.chevron}</button>`).join('');
  }
  function clientsPage() {
    $('app').innerHTML = `<div class="v20page"><div class="v20titlerow"><h1>Mušterije</h1><button class="v20pill" onclick="edit('clients')">${I.plus}Dodaj</button></div>
${db.clients.length ? `<label class="v20search">${I.search}<input type="search" placeholder="Traži ime ili telefon" value="${esc(clientQuery)}" oninput="v20clientSearch(this.value)" aria-label="Pretraga mušterija"></label><div id="v20clients" class="v20list">${clientRows()}</div>`
    : `<div class="v20emptybox">${I.users}<h2>Još nema mušterija</h2><p>Mušterija se dodaje sama kada upišeš novi posao.</p><button class="v20primary" onclick="edit('jobs')">${I.plus}Novi posao</button></div>`}</div>`;
  }
  function clientView(cid) {
    const c = db.clients.find(x => x.id === cid); if (!c) { selected = null; clientsPage(); return; }
    const s = clientStats(cid), cc = CUR(), sites = db.sites.filter(x => x.client === cid);
    $('app').innerHTML = `<div class="v20page v20job">
<div class="v20bar"><button class="v20back" onclick="v20back('Mušterije')">${I.back}Nazad</button><button class="v20icon" onclick="edit('clients',${q(cid)})" aria-label="Izmeni mušteriju">${svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>')}</button></div>
<section class="v20head"><span class="v20st">${I.user}Mušterija</span><h1>${esc(c.name)}</h1>
<p class="v20what">${c.phone ? esc(c.phone) : 'Telefon nije upisan'}${sites.length ? ' · ' + sites.map(x => esc(x.address || x.name)).filter(x => x && x !== 'Objekat').slice(0, 2).join(', ') : ''}</p>
<div class="v20money"><div><small>Za naplatu</small><strong>${money(s.rest, cc)}</strong></div><div class="r"><small>Ugovoreno · uplaćeno</small><b>${money(s.price, cc)} · ${money(s.paid, cc)}</b></div></div>
${s.other ? `<small class="v20paidline">+ ${s.other} posao u drugoj valuti (nije u zbiru)</small>` : ''}</section>
${contactBar(c, sites[0] || {}, null)}
<div class="v20main"><button class="v20primary" onclick="v20newFor(${q(cid)})">${I.plus}Novi posao za ovu mušteriju</button></div>
<section class="v20sec"><div class="v20sech"><h2>Poslovi <span class="v20count">${s.js.length}</span></h2></div>${s.js.length ? jobs(s.js.slice().reverse()) : '<p class="v20empty">Još nema poslova.</p>'}</section>
${c.notes ? `<section class="v20sec"><div class="v20sech"><h2>Beleške</h2></div><p>${esc(c.notes)}</p></section>` : ''}
${s.js.length ? '' : `<button class="v20ghost danger" onclick="remove('clients',${q(cid)})">Obriši mušteriju</button>`}</div>`;
  }

  // ---------- troškovi ----------
  function expensesPage() {
    const list = db.expenses.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const groups = {};
    for (const e of list) { const k = (e.date || '').slice(0, 7) || 'bez'; (groups[k] ??= []).push(e); }
    const mName = k => { if (k === 'bez') return 'Bez datuma'; const d = L.fromISO(k + '-01'); return d.toLocaleDateString('sr-Latn', { month: 'long', year: 'numeric' }); };
    $('app').innerHTML = `<div class="v20page"><div class="v20bar"><button class="v20back" onclick="v20back('Moj novčanik')">${I.back}Novac</button></div>
<div class="v20titlerow"><h1>Troškovi</h1><button class="v20pill" onclick="v20expense('')">${I.plus}Dodaj</button></div>
${list.length ? Object.entries(groups).map(([k, rows]) => {
      const tot = {}; rows.forEach(e => { const c = e.currency || CUR(); tot[c] = (tot[c] || 0) + (Number(e.amount) || 0); });
      return `<section class="v20sec"><div class="v20sech"><h2>${esc(mName(k))}</h2><span class="v20sum2">${Object.entries(tot).map(([c, v]) => money(v, c)).join(' · ')}</span></div><div class="v20rows">${rows.map(e => {
        const j = jobById(e.job);
        return `<button class="v20row" onclick="v20expMenu(${q(e.id)})"><span><b>${esc(e.name)}</b><small>${e.date ? L.shortDate(e.date) : ''}${j ? ' · ' + esc(client(j.client).name || j.name) : ''}</small></span><strong>${money(e.amount, e.currency)}</strong></button>`;
      }).join('')}</div></section>`;
    }).join('') : `<div class="v20emptybox">${I.receipt}<h2>Nema troškova</h2><p>Upiši materijal, gorivo ili radnika — videćeš koliko ti stvarno ostaje od posla.</p><button class="v20primary" onclick="v20expense('')">${I.plus}Dodaj trošak</button></div>`}</div>`;
  }

  // ---------- novac ----------
  let moneyCur = '', chartOff = 0;
  window.v20moneyCur = c => { moneyCur = c; render(); };
  window.v20chartMove = d => { chartOff = Math.max(0, chartOff + d); render(); };
  function moneyPage() {
    const used = [...new Set([CUR(), ...db.jobs.map(j => j.currency || CUR()), ...db.expenses.map(e => e.currency || CUR())])];
    const cc = used.includes(moneyCur) ? moneyCur : CUR();
    const endD = new Date(); endD.setDate(1); endD.setMonth(endD.getMonth() - chartOff * 6);
    const endISO = endD.getFullYear() + '-' + String(endD.getMonth() + 1).padStart(2, '0') + '-01';
    const { months, undated } = L.monthSeries(db.jobs, db.expenses, cc, endISO, 6);
    const now = L.monthSeries(db.jobs, db.expenses, cc, today(), 1).months[0], max = Math.max(1, ...months.map(m => Math.max(m.paid, m.cost, 0)));
    const debtors = db.jobs.filter(j => (j.currency || CUR()) === cc && owed(j) > 0 && j.status !== 'Ponuda').sort((a, b) => owed(b) - owed(a));
    const totalOwed = debtors.reduce((a, j) => a + owed(j), 0);
    const year = new Date().getFullYear(), yearPaid = db.jobs.filter(j => (j.currency || CUR()) === cc).reduce((a, j) => a + (j.payments || []).filter(p => (p.date || '').startsWith(year + '-')).reduce((s, p) => s + (p.type === 'Povraćaj' ? -1 : 1) * (Number(p.amount) || 0), 0), 0);
    const monthName = new Date().toLocaleDateString('sr-Latn', { month: 'long' });
    // v26: naplaćeno i troškovi jedno pored drugog
    const bars = months.map((m, i) => {
      const hp = Math.max(0, m.paid) / max * 100, hc = Math.max(0, m.cost) / max * 100, last = !chartOff && i === months.length - 1;
      const short = v => money(v, cc).replace(/,00(?=\D*$)/, '');
      return `<div class="v20bar2 v26pair ${last ? 'now' : ''}" tabindex="0" aria-label="${m.label}: naplaćeno ${money(m.paid, cc)}, troškovi ${money(m.cost, cc)}"><span class="v20tip">${money(m.paid, cc)}<small>troškovi ${money(m.cost, cc)}</small></span><span class="v26bars"><i class="p" style="height:${m.paid > 0 ? Math.max(hp, 3) : 0}%"></i><i class="c" style="height:${m.cost > 0 ? Math.max(hc, 3) : 0}%"></i></span><em>${m.label}</em></div>`;
    }).join('');
    $('app').innerHTML = `<div class="v20page"><h1>Novac</h1>
${used.length > 1 ? `<div class="v20chips v20filter">${used.map(c => `<button type="button" aria-selected="${c === cc}" onclick="v20moneyCur('${c}')">${c}</button>`).join('')}</div>` : ''}
<section class="v20head compact"><div class="v20money"><div><small>Za naplatu</small><strong>${money(totalOwed, cc)}</strong></div><div class="r"><small>${debtors.length ? `kod ${debtors.length} ${debtors.length === 1 ? 'posla' : 'poslova'}` : 'niko ne duguje'}</small></div></div></section>
<div class="v20stats"><div><small>Naplaćeno · ${esc(monthName)}</small><b>${money(now.paid, cc)}</b></div><div><small>Troškovi · ${esc(monthName)}</small><b>${money(now.cost, cc)}</b></div><div class="wide"><small>Ostaje ti ovog meseca</small><b class="${now.net < 0 ? 'neg' : ''}">${money(now.net, cc)}</b></div></div>
<section class="v20sec"><div class="v20sech"><h2>Naplaćeno i troškovi</h2><span class="v20sum2">${year}: ${money(yearPaid, cc)}</span></div><div class="v26legend"><span><i class="p"></i>naplaćeno</span><span><i class="c"></i>troškovi</span></div><div class="v20chart" role="group" aria-label="Naplaćeno i troškovi po mesecima">${bars}</div>
<div class="v31cnav"><button type="button" class="v20link" onclick="v20chartMove(1)" aria-label="Ranijih 6 meseci">‹ ranije</button><span>${esc(months[0].label)} – ${esc(months[5].label)} ${months[5].key.slice(0, 4)}</span><button type="button" class="v20link" onclick="v20chartMove(-1)" ${chartOff ? '' : 'disabled'} aria-label="Kasnijih 6 meseci">kasnije ›</button></div>
${undated ? `<p class="v20note">${money(undated, cc)} je upisano pre uvođenja datuma uplata i nije prikazano po mesecima.</p>` : ''}</section>
${debtors.length ? `<section class="v20sec"><div class="v20sech"><h2>Ko duguje</h2></div><div class="v20rows">${debtors.map(j => {
      const c = client(j.client), tel = L.dialable(c.phone);
      return `<div class="v20row debt"><button class="v20rowmain" onclick="openJob(${q(j.id)})"><span><b>${esc(c.name || '—')}</b><small>${esc(j.name)} · ${esc(j.status)}</small></span><strong>${money(owed(j), cc)}</strong></button>${tel ? `<a class="v20mini" href="sms:${tel}?&body=${encodeURIComponent(remindText(j))}" aria-label="Pošalji podsetnik SMS-om">${I.sms}</a>` : ''}</div>`;
    }).join('')}</div></section>` : ''}
<button class="v20rowlink" onclick="go('Troškovi')">${I.receipt}<span>Svi troškovi</span>${I.chevron}</button></div>`;
  }

  // ---------- podešavanja ----------
  function settingsPage() {
    const s = db.settings, locked = db.jobs.length || db.expenses.length;
    const last = s.lastBackup ? L.shortDate(s.lastBackup) + ' (' + L.daysBetween(s.lastBackup, today()) + ' dana)' : 'nikad';
    const f = (n, label, ph, type, extra) => `<label>${label}<input name="${n}" type="${type || 'text'}" value="${esc(n === 'name' ? firm() : s[n] || '')}" placeholder="${ph || ''}" ${extra || ''}></label>`;
    $('app').innerHTML = `<div class="v20page v20settings"><h1>Podešavanja</h1>
<section class="v20sec"><div class="v20sech"><h2>Profil firme</h2></div><p class="v20note">Ime, firma i telefon pojavljuju se na svakoj ponudi.</p>
<form id="v20profile" novalidate>${f('person', 'Ime i prezime', 'npr. Marko Marković', 'text', 'autocomplete="name"')}${f('name', 'Naziv firme (opciono)', 'npr. Marković gradnja')}
${f('phone', 'Telefon i Viber', '06x xxx xxxx', 'tel', 'inputmode="tel" autocomplete="tel"')}${f('email', 'Email (opciono)', '', 'email', 'autocomplete="email"')}
${f('address', 'Adresa (opciono)', '')}${f('pib', 'PIB (opciono)', '', 'text', 'inputmode="numeric"')}
<label>Valuta<select name="currency" ${locked ? 'disabled' : ''}>${L.CURRENCIES.map(c => `<option ${c === CUR() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
${locked ? '<p class="v20note">Valuta se ne menja dok postoje poslovi ili troškovi. Za pojedinačni posao valuta se bira u koraku Cena.</p>' : ''}
<p class="v20err" id="v20proferr" role="alert"></p><button class="v20primary">Sačuvaj profil</button></form></section>
<section class="v20sec"><div class="v20sech"><h2>Rezervna kopija</h2></div><p class="v20note">Sve: poslovi, mušterije, uplate, troškovi i fotografije u jednom fajlu. Poslednja kopija: <b>${esc(last)}</b>.</p>
<button class="v20primary" onclick="backup()">${I.download}Sačuvaj rezervnu kopiju</button>
<label class="v20second">${I.upload}Vrati iz kopije<input class="v20file" type="file" accept=".json,application/json" onchange="restore(this)"></label></section>
<section class="v20sec"><div class="v20sech"><h2>Izgled</h2></div><button class="v20rowlink" onclick="theme();render()">${I.moon}<span>${document.body.classList.contains('dark') ? 'Svetla tema' : 'Tamna tema'}</span>${I.chevron}</button></section>
<div class="v21twabout"><img src="${document.body.classList.contains('dark') ? 'torlacworks-logo-light.png' : 'torlacworks-logo.png'}" alt="TorlacWorks"></div>${window.twSignature()}</div>`;
    $('v20profile').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target), next = {};
      for (const k of ['person', 'name', 'phone', 'email', 'address', 'pib']) next[k] = String(fd.get(k) || '').trim();
      if (!next.person && !next.name) { $('v20proferr').textContent = 'Upiši ime ili naziv firme.'; return; }
      if (!locked && fd.get('currency')) next.currency = fd.get('currency');
      const before = { ...db.settings };
      db.settings = { ...db.settings, ...next };
      if (!(await persist('Profil je sačuvan.'))) { db.settings = before; return; }
      render();
    };
  }
  const backup0 = backup;
  backup = function () { backup0(); db.settings.lastBackup = today(); quiet(); if (page === 'Podešavanja' || page === 'Pregled') setTimeout(render, 300); };

  // ---------- početna ----------
  function homeExtras() {
    const sheet = document.querySelector('.v15sheet'); if (!sheet) return;
    const hero = document.querySelector('.v15hero');
    if (hero && !hero.querySelector('.v20herogear')) hero.insertAdjacentHTML('beforeend', `<button class="v20herogear" onclick="go('Podešavanja')" aria-label="Podešavanja">${I.gear}</button>`);
    const h = [...sheet.querySelectorAll('h2')].find(x => x.textContent === 'Na redu');
    if (h) {
      while (h.nextElementSibling && (h.nextElementSibling.matches('.v15row') || h.nextElementSibling.matches('.v15empty'))) h.nextElementSibling.remove();
      const t = today(), rank = j => {
        if (j.due && j.due < t) return 0;
        if (j.status === 'U toku') return 1;
        if (j.due) return 2;
        return j.status === 'Pauzirano' ? 4 : 3;
      };
      const live = db.jobs.filter(j => j.status !== 'Završeno').sort((a, b) => rank(a) - rank(b) || (a.due || a.start || '9').localeCompare(b.due || b.start || '9')).slice(0, 4);
      const rows = live.map(j => {
        // v22: prikazuje se datum POČETKA radova; ako su radovi počeli, kraj.
        const end = j.start && j.days ? L.addWorkdays(j.start, j.days) : '';
        const started = j.start && j.start <= t;
        const d = (started && end ? L.fromISO(end) : L.fromISO(j.start)) || L.fromISO(j.due), late = j.due && j.due < t && j.status !== 'Završeno';
        const when = j.start ? (started ? (end ? 'u toku · do ' + L.shortDate(end, true) : 'počelo ' + L.shortDate(j.start)) : 'počinje ' + L.shortDate(j.start, true) + (end ? ' · do ' + L.shortDate(end) : '')) : (j.due ? 'rok ' + L.shortDate(j.due, true) : esc(j.status));
        return `<button class="v15row" onclick="openJob(${q(j.id)})"><div class="v15day ${late ? 'late' : ''}">${d ? `<b>${d.getDate()}.</b><small>${L.shortDate(L.toISO(d)).split(' ')[1]}</small>` : `<i class="v18dot s-${STAT[j.status] || 'offer'}"></i>`}</div><div class="v15main"><strong>${esc(client(j.client).name || j.name)}</strong><span>${esc(j.name)} · ${late ? 'rok istekao' : when}</span>${j.tasks && j.tasks.length ? `<progress max="100" value="${progress(j)}" aria-label="Napredak radova"></progress>` : ''}</div>${I.chevron}</button>`;
      }).join('');
      h.insertAdjacentHTML('afterend', rows || `<p class="v15empty">Nema otvorenih poslova. Pritisni „Novi posao“ kad dobiješ sledeći.</p>`);
      if (db.jobs.filter(j => j.status !== 'Završeno').length > 4) h.insertAdjacentHTML('beforeend', ` <button class="v20link right" onclick="go('Poslovi')">Svi</button>`);
    }
    const tiles = sheet.querySelector('.v15tiles'); if (tiles) tiles.remove();
    if (h) h.insertAdjacentHTML('beforeend', `<button class="v20link right v21sched" onclick="go('Raspored')">${I.calendar}Raspored</button>`);
    const brand = document.querySelector('.v15brand');
    if (brand && !brand.dataset.v21) {
      // TorlacWorks znak (twbrand.js). Do tada samo naziv proizvoda — bez Torlac Solutions znaka.
      brand.dataset.v21 = '1'; brand.removeAttribute('href'); brand.removeAttribute('target');
      brand.innerHTML = window.TW_BRAND && window.TW_BRAND.logo ? `<img class="v21twlogo" src="${window.TW_BRAND.logo}" alt="TorlacWorks">` : '<span class="v21word">Torlac<b>Works</b></span>';
    }
    const link = sheet.querySelector('.v15link'); if (link) link.remove();
    sheet.querySelectorAll('.v20tools').forEach(x => x.remove());
    const cards = [];
    if (!hasProfile()) cards.push(`<button class="v20nudge" onclick="go('Podešavanja')">${I.user}<span><b>Upiši svoje ime i telefon</b><small>Pojaviće se na svakoj ponudi koju pošalješ.</small></span>${I.chevron}</button>`);
    const lb = db.settings.lastBackup, age = lb ? L.daysBetween(lb, today()) : null;
    if (false && db.jobs.length && (age === null || age > 30)) cards.push(  // v23: podsetnik za kopiju je samo u Podešavanjima
      `<button class="v20nudge" onclick="backup()">${I.download}<span><b>${age === null ? 'Napravi prvu rezervnu kopiju' : 'Rezervna kopija je stara ' + age + ' dana'}</b><small>Ako izgubiš ili promeniš telefon, podaci ostaju sačuvani.</small></span>${I.chevron}</button>`);
    if (cards.length) sheet.querySelector('.v15owed').insertAdjacentHTML('afterend', cards.join(''));
  }

  // ---------- glavni render ----------
  const render0 = render;
  render = function () {
    let changed = false;
    for (const j of db.jobs) if (syncPayments(j)) changed = true;
    if (changed) quiet();
    render0();
    document.body.dataset.page = page;
    const detailView = (page === 'Poslovi' || page === 'Mušterije') && !!selected;
    document.body.classList.toggle('v20detail', detailView);
    drawHeader(); drawNav();
    if (page === 'Poslovi' && selected) jobView(selected);
    else if (page === 'Poslovi') jobsPage();
    else if (page === 'Mušterije' && selected) clientView(selected);
    else if (page === 'Mušterije') clientsPage();
    else if (page === 'Troškovi') expensesPage();
    else if (page === 'Moj novčanik') moneyPage();
    else if (page === 'Podešavanja') settingsPage();
    else if (page === 'Pregled') homeExtras();
    enhanceDates($('app'));
  };
  // Sav tekst se iscrtava fontom iz aplikacije (i ponuda na platnu), pa ga učitavamo unapred.
  if (document.fonts && document.fonts.load) ['400', '600', '700'].forEach(w => document.fonts.load(w + ' 20px Inter').catch(() => {}));
  render();
})();
