// v24: korak Materijal (EUR/RSD) između Mera i Cene, srednji kurs NBS, „mere na terenu – obračun kod kuće“,
// izmena posla kroz vođeni tok, dugme Sačuvaj belešku, brisanje fotografija. Učitava se poslednji.
(function () {
  'use strict';
  const L = window.TorlacLogic, I = window.twIcons || {}, N = v => L.parseNum(v);
  const fmt = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('sr-Latn', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const today = () => L.toISO(new Date());
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const persist = async ok => { try { await TorlacStore.save(db); if (ok) twToast(ok); return true; } catch (e) { twToast('Promena NIJE sačuvana. Izvezite rezervnu kopiju.', 'err'); return false; } };
  const client = id => db.clients.find(c => c.id === id) || {};
  const site = id => db.sites.find(s => s.id === id) || {};

  // ---------- srednji kurs NBS ----------
  const rate = () => Number(db.settings.eurRate) || 0;
  const rateLine = () => rate() ? `1 € = ${rate().toLocaleString('sr-Latn', { minimumFractionDigits: 4, maximumFractionDigits: 4 })} RSD` + (db.settings.eurRateDate ? ` (${db.settings.eurRateSrc === 'ručno' ? 'ručno, ' : 'NBS, '}${L.fromISO(db.settings.eurRateDate) ? L.fromISO(db.settings.eurRateDate).toLocaleDateString('sr-Latn') : db.settings.eurRateDate})` : '') : 'kurs nije upisan';
  async function refreshRate(manualToast) {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 7000);
      // kurs.resenje.org prenosi zvaničnu kursnu listu NBS (srednji kurs)
      const r = await fetch('https://kurs.resenje.org/api/v1/currencies/eur/rates/today', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
      const j = await r.json();
      const v = Number(j && j.exchange_middle);
      if (!(v > 50 && v < 500)) throw new Error('kurs');
      db.settings.eurRate = v; db.settings.eurRateDate = j.date || today(); db.settings.eurRateSrc = 'NBS';
      await persist(manualToast ? 'Kurs je osvežen: ' + rateLine() : '');
      return true;
    } catch (e) { if (manualToast) twToast('Kurs nije preuzet (nema interneta ili servis ne odgovara). Upiši ga ručno.', 'err'); return false; }
  }
  window.twRefreshRate = async () => { await refreshRate(true); render(); if (jw && $('modal').open) jobWizard(); };
  window.twSetRate = async () => {
    const v = prompt2('Srednji kurs: koliko dinara je 1 €?', rate() ? String(rate()).replace('.', ',') : '');
    v.then(async x => { const n = N(x); if (!(n > 50 && n < 500)) { if (x !== null) twToast('Upiši kurs, npr. 117,20.', 'err'); return; }
      db.settings.eurRate = n; db.settings.eurRateDate = today(); db.settings.eurRateSrc = 'ručno'; await persist('Kurs je upisan.'); render(); if (jw && $('modal').open) jobWizard(); });
  };
  // mali dijalog sa jednim poljem (bez native prompt-a)
  function prompt2(title, value) {
    return new Promise(res => {
      const d = el('dialog', 'twdlg v24prompt'); const h = el('h2', '', title); const i = el('input'); i.setAttribute('inputmode', 'decimal'); i.value = value || '';
      const row = el('div', 'twdlgbtns'); const ok = btn('Sačuvaj', '', () => { d.close(); d.remove(); res(i.value); }); const no = btn('Otkaži', 'ghost', () => { d.close(); d.remove(); res(null); });
      row.append(ok, no); d.append(h, i, row); document.body.append(d); d.showModal(); setTimeout(() => i.focus(), 30);
      d.addEventListener('cancel', e => { e.preventDefault(); no.click(); });
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } });
    });
  }
  if (navigator.onLine !== false && (!rate() || db.settings.eurRateSrc === 'NBS' && db.settings.eurRateDate !== today())) refreshRate(false);

  // ---------- materijal ----------
  const conv = (amount, from, to) => L.convert(amount, from, to, rate());
  function matItems() {
    if (!jw.matList) jw.matList = (jw.materials || []).filter(x => x.mat).map(x => ({ name: x.name, qty: x.qty, unit: x.unit, price: x.price, cur: x.cur, key: x.key }));
    if (jw.matByClient === undefined) jw.matByClient = (jw.materials || []).some(x => x.mat && x.byClient);
    return jw.matList;
  }
  function syncMaterials() {
    if (!jw) return;
    const list = matItems(), cur = jw.currency || db.settings.currency || 'EUR';
    jw.materials = (jw.materials || []).filter(x => !x.mat && !x.est && x.name !== 'Materijal');
    let missing = false;
    for (const it of list) {
      const q = N(it.qty), p = N(it.price); if (!it.name || !q) continue;
      if (p && window.twMatRemember) window.twMatRemember(it);
      const own = Math.round(q * p * 100) / 100, a = conv(own, it.cur || cur, cur);
      if (a === null) missing = true;
      jw.materials.push({ name: it.name, qty: q, unit: it.unit || '', price: p, cur: it.cur || cur, own, amount: jw.matByClient ? 0 : (a || 0), mat: true, byClient: !!jw.matByClient, bought: false, key: it.key || '' });
    }
    jw._rateMissing = missing;
  }
  window.twSyncMaterials = syncMaterials;
  function suggestions() {
    const by = {};
    for (const r of jw.measurements || []) {
      if (r.unit !== 'm²') continue;
      const kind = L.materialKind(r.work); if (!kind) continue;
      if (r.mode === 'option' && kind !== 'glet') continue;
      (by[r.work] = by[r.work] || { kind, area: 0 }).area += r.value;
    }
    return Object.entries(by).map(([work, g]) => ({ work, area: Math.round(g.area * 100) / 100, lines: L.materialEstimate(g.kind, { area: g.area }) })).filter(x => x.lines.length);
  }
  function matStep() {
    const m = $('modal'), body = m.querySelector('.gbody'), foot = m.querySelector('.gfoot'), msg = m.querySelector('#gmsg');
    if (!body || !foot) return;
    const cur = jw.currency || db.settings.currency || 'EUR', list = matItems();
    if (window.twMatHook) window.twMatHook(list);
    body.innerHTML = ''; foot.innerHTML = ''; body.classList.add('v24mat');
    if (msg) msg.textContent = '';
    body.append(el('h2', 'gq', 'Materijal'), el('p', 'gsub', 'Šta treba kupiti. Cena može biti u dinarima ili evrima — preračun ide po srednjem kursu NBS.'));
    const sw = btn('', 'v22toggle v24by'); sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', !!jw.matByClient);
    sw.append(Object.assign(el('span'), { innerHTML: '<b>Materijal kupuje mušterija</b><small>Spisak ide u ponudu, ali ne ulazi u cenu</small>' }), el('i'));
    sw.onclick = () => { jw.matByClient = !jw.matByClient; matStep(); };
    body.append(sw);
    // predlozi iz mera
    for (const sg of suggestions()) {
      const card = el('div', 'v24sug');
      const has = list.some(it => it.src === sg.work);
      card.append(el('b', '', 'Predlog: ' + sg.work + ' · ' + fmt(sg.area) + ' m²'), el('small', '', sg.lines.map(l => l.qty + ' ' + l.unit + ' ' + l.name).join(' · ')));
      card.append(btn(has ? 'Osveži količine' : '+ Dodaj u spisak', 'v24sugbtn', () => {
        for (const l of sg.lines) {
          const ex = list.find(it => it.src === sg.work && it.key === l.key);
          if (ex) ex.qty = String(l.qty).replace('.', ','); else list.push({ name: l.name, qty: String(l.qty).replace('.', ','), unit: l.unit, price: '', cur: 'RSD', key: l.key, src: sg.work });
        }
        matStep();
      }));
      card.append(el('small', 'v24note', 'Procena — proveri količine sa prodavcem.'));
      body.append(card);
    }
    // stavke
    const box = el('div', 'v24items'); body.append(box);
    const res = el('div', 'v21res v24res'); res.setAttribute('aria-live', 'polite');
    const total = () => {
      syncMaterials();
      const sum = jw.materials.filter(x => x.mat).reduce((a, x) => a + (conv(x.own, x.cur, cur) || 0), 0);
      const rsd = jw.materials.filter(x => x.mat && x.cur === 'RSD').reduce((a, x) => a + x.own, 0);
      res.innerHTML = '';
      if (!list.length) { res.append(el('span', 'v21hint', 'Dodaj stavke ili preskoči ako nema materijala.')); return; }
      res.append(el('div', 'v21big', fmt(sum) + (cur === 'EUR' ? ' €' : ' ' + cur)));
      if (rsd && cur !== 'RSD') res.append(el('small', '', 'od toga ' + fmt(rsd) + ' RSD → ' + fmt(conv(rsd, 'RSD', cur) || 0) + ' € po kursu ' + rateLine()));
      if (jw.matByClient) res.append(el('small', 'v22plus', 'Kupuje mušterija — ne ulazi u cenu radova'));
      if (jw._rateMissing) res.append(el('small', 'v24warn', 'Nema kursa za preračun — osveži ili upiši kurs ispod.'));
    };
    const draw = () => {
      box.innerHTML = '';
      list.forEach((it, i) => {
        const card = el('div', 'v24item');
        const name = el('input'); name.value = it.name || ''; name.placeholder = 'Naziv, npr. Lepak 25 kg'; name.setAttribute('aria-label', 'Naziv materijala');
        name.oninput = () => { it.name = name.value; total(); };
        name.setAttribute('list', 'v26matnames');
        name.onchange = () => { if (window.twMatHook && !N(it.price)) { delete it._pf; window.twMatHook([it]); if (N(it.price)) { draw(); total(); } } };
        const rm = btn('✕', 'v21x', () => { list.splice(i, 1); draw(); total(); }); rm.setAttribute('aria-label', 'Ukloni ' + (it.name || 'stavku'));
        const top = el('div', 'v24itop'); top.append(name, rm);
        const f = (ph, k, w) => { const x = el('input'); x.value = it[k] || ''; x.placeholder = k === 'unit' ? 'kom' : '0'; x.setAttribute('aria-label', ph); if (k !== 'unit') x.setAttribute('inputmode', 'decimal'); x.style.width = w; x.oninput = () => { it[k] = x.value; line(); total(); };
          const l = el('label', 'v24f'); l.append(document.createTextNode(ph), x); return l; };
        const seg = el('div', 'v24cur');
        for (const c of ['EUR', 'RSD']) { const b = btn(c === 'EUR' ? '€' : 'din', '', () => { it.cur = c; draw(); total(); }); b.setAttribute('aria-pressed', (it.cur || cur) === c); b.setAttribute('aria-label', 'Cena u ' + c); seg.append(b); }
        const row = el('div', 'v24irow'); row.append(f('Količina', 'qty'), f('Jed.', 'unit'), f('Cena po jed.', 'price'), seg);
        const out = el('small', 'v24line');
        const line = () => { const q = N(it.qty), p = N(it.price), own = q * p, c = it.cur || cur; out.textContent = q && p ? '= ' + fmt(own) + ' ' + (c === 'EUR' ? '€' : 'RSD') + (c !== cur && conv(own, c, cur) !== null ? ' ≈ ' + fmt(conv(own, c, cur)) + (cur === 'EUR' ? ' €' : ' ' + cur) : '') : q ? 'upiši cenu' : ''; };
        line(); card.append(top, row, out);
        if (it.mem) { const h = el('small', 'v26mem'); const same = N(it.price) === it.mem.price && (it.cur || cur) === it.mem.cur;
          h.textContent = (same ? 'zapamćena cena' : 'ranije') + ': ' + money(it.mem.price, it.mem.cur) + (it.mem.unit ? ' / ' + it.mem.unit : '') + (it.mem.date && L.fromISO(it.mem.date) ? ' (' + L.fromISO(it.mem.date).toLocaleDateString('sr-Latn') + ')' : '') + (same ? ' — promeni ako je poskupelo' : '');
          card.append(h); }
        box.append(card);
      });
      box.append(btn('+ Dodaj stavku', 'gghost v24add', () => { list.push({ name: '', qty: '', unit: 'kom', price: '', cur: 'RSD' }); draw(); const ins = box.querySelectorAll('.v24item input'); twFocus(ins[ins.length - 5]); }));
    };
    draw();
    const rl = el('div', 'v24rate'); rl.append(el('span', '', 'Srednji kurs: ' + rateLine()), btn('Osveži', 'v20link', () => window.twRefreshRate()), btn('Upiši', 'v20link', () => window.twSetRate()));
    body.append(rl, res); total();
    foot.append(btn('Dalje: cena', 'gprimary', () => { syncMaterials(); jw.sub = null; jw.step = 4; jobWizard(); }));
    foot.append(btn('Bez materijala', 'glink', () => { jw.matList = []; syncMaterials(); jw.sub = null; jw.step = 4; jobWizard(); }));
  }

  // ---------- tok: 6 koraka (Mušterija, Radovi, Mere, Materijal, Cena, Pregled) ----------
  const wiz0 = jobWizard;
  jobWizard = function () {
    if (jw && jw.step >= 4) { jw.sub = null; syncMaterials(); }
    wiz0();
    if (!jw) return;
    const m = $('modal');
    if (jw.step === 3 && jw.sub === 'mat') matStep();
    if (jw.step === 4) {
      // stari unos „Materijal (ukupan iznos)“ i procena su sada u posebnom koraku
      [...m.querySelectorAll('.gbody label')].filter(l => /^Materijal \(opciono/.test(l.textContent)).forEach(l => l.remove());
      m.querySelectorAll('.gbody .gmat').forEach(x => x.remove());
      const mats = (jw.materials || []).filter(x => x.mat);
      if (mats.length) {
        const sum = mats.reduce((a, x) => a + x.amount, 0), info = el('div', 'v24minfo');
        info.append(el('span', '', jw.matByClient ? 'Materijal (kupuje mušterija): ' + mats.length + ' stavki' : 'Materijal: ' + fmt(sum) + ' ' + (jw.currency === 'EUR' ? '€' : jw.currency)), btn('Izmeni', 'glink', () => { jw.step = 3; jw.sub = 'mat'; jobWizard(); }));
        const gq = m.querySelector('.gbody .gq'); if (gq) gq.after(info);
      }
      const sel = [...m.querySelectorAll('select')].find(s => [...s.options].some(o => o.text === 'RSD'));
      if (sel) sel.addEventListener('change', () => { syncMaterials(); jobWizard(); });
    }
    // tačkice: 6 koraka
    const dots = m.querySelector('.gdots');
    if (dots) {
      const at = jw.step < 3 ? jw.step : jw.step === 3 ? (jw.sub === 'mat' ? 4 : 3) : jw.step + 1;
      dots.innerHTML = ''; for (let i = 1; i <= 6; i++) dots.append(el('span', i <= at ? 'on' : ''));
      dots.setAttribute('aria-label', 'Korak ' + at + ' od 6');
    }
    if (jw.editId) { const p = m.querySelector('.gfoot .gprimary'); if (jw.step === 5 && p) p.textContent = 'Sačuvaj izmene'; }
  };
  const back0 = jobBack;
  jobBack = function () {
    if (jw && jw.step === 3 && jw.sub === 'mat') { jw.sub = null; jobWizard(); return; }
    if (jw && jw.step === 4) { jw.step = 3; jw.sub = 'mat'; jobWizard(); return; }
    back0();
  };

  // ---------- mere na terenu → obračun kod kuće ----------
  window.twSaveMeasures = async () => {
    if (!jw) return;
    if (!jw.measurements.length) { const r = await twAsk({ title: 'Nema sačuvanih mera', text: 'Upiši bar jednu prostoriju pa sačuvaj.', buttons: [['ok', 'U redu']] }); return r; }
    jw._measuresOnly = true;
    const before = new Set(db.jobs.map(j => j.id));
    await commitJob();
    const j = db.jobs.find(x => !before.has(x.id));
    if (!j) { if (jw) jw._measuresOnly = false; return; }
    j.pending = 'obracun';
    await persist(); render();
    twToast('Mere su sačuvane. Obračun završi kod kuće: Početna → Za obračun.');
  };
  // otvara postojeći posao u vođenom toku (od mera ili od materijala)
  window.twFinish = (id, from) => {
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    const c = client(j.client), s = site(j.site);
    const ms = (db.measurements || []).filter(x => x.job === id).map(r => { const o = { ...r }; delete o.id; delete o.job; delete o.site; return o; });
    const fixed = (j.extras || []).some(x => x.name === 'Paušal');
    jw = { step: 3, sub: from === 'mere' ? null : 'mat', editId: id, cn: c.name || '', phone: c.phone || '', sn: s.name || '', address: s.address || '', client: j.client, site: j.site,
      works: (j.works && j.works.length ? j.works : [j.name]).slice(), measurements: ms, rates: { ...(j.workPrices || {}) }, materials: (j.materials || []).map(x => ({ ...x })),
      extras: (j.extras || []).map(x => ({ ...x })), tasks: (j.tasks || []).map(t => ({ ...t })), currency: j.currency || db.settings.currency || 'EUR', due: j.due || '', start: j.start || '', days: j.days || '',
      pmode: (Object.keys(j.workPrices || {}).length || ms.length) && !fixed ? 'm2' : 'fixed' };
    $('modal').className = ''; jobWizard();
  };
  const commit0 = commitJob;
  commitJob = async function () {
    syncMaterials();
    if (!jw || !jw.editId) {
      const before = new Set(db.jobs.map(j => j.id));
      await commit0();
      const j = db.jobs.find(x => !before.has(x.id));
      if (j && rate()) { j.eurRate = rate(); j.eurRateDate = db.settings.eurRateDate || today(); await persist(); }
      return;
    }
    // izmena postojećeg posla
    const w = jw, j = db.jobs.find(x => x.id === w.editId); if (!j) return;
    const snap = JSON.stringify({ j, m: db.measurements, c: db.clients, s: db.sites });
    const c = db.clients.find(x => x.id === j.client), s = db.sites.find(x => x.id === j.site);
    if (c) { c.name = (w.cn || c.name).trim(); c.phone = w.phone || ''; }
    if (s) { s.name = w.sn || s.name; s.address = w.address || s.address || ''; }
    j.tasks = (w.tasks || []).filter(t => String(t.name || '').trim());
    Object.assign(j, { works: w.works, name: w.works.join(', '), workPrices: w.rates, currency: w.currency, price: jobPricingTotal(w), materials: w.materials, extras: w.extras,
      due: w.due || '', start: w.start || '', days: Number(w.days) || 0 });
    if (rate()) { j.eurRate = rate(); j.eurRateDate = db.settings.eurRateDate || today(); }
    delete j.pending;
    db.measurements = (db.measurements || []).filter(x => x.job !== j.id).concat(w.measurements.map(r => ({ ...r, id: uid(), site: j.site, job: j.id })));
    j.paid = L.paidTotal(j.payments || []);
    if (!(await persist())) { const o = JSON.parse(snap); Object.assign(j, o.j); db.measurements = o.m; db.clients = o.c; db.sites = o.s; return; }
    jw = null; $('modal').close(); openJob(j.id); twToast('Obračun je sačuvan.');
  };

  // ---------- ekran posla: obračun, beleška, brisanje fotografija ----------
  let photoEdit = false;
  window.v24photoEdit = () => { photoEdit = !photoEdit; render(); };
  window.v24delPhoto = async (id, i) => {
    const j = db.jobs.find(x => x.id === id); if (!j || !j.photos[i]) return;
    const r = await twAsk({ title: 'Obrisati fotografiju?', text: 'Fotografija će biti trajno uklonjena iz posla.', buttons: [['del', 'Obriši', 'danger'], ['no', 'Otkaži', 'ghost']] });
    if (r !== 'del') return;
    const removed = j.photos.splice(i, 1);
    if (!(await persist('Fotografija je obrisana.'))) j.photos.splice(i, 0, ...removed);
    render();
  };
  window.v24saveNote = async id => {
    const j = db.jobs.find(x => x.id === id), ta = document.querySelector('.v20notes'); if (!j || !ta) return;
    const before = j.notes; j.notes = ta.value;
    if (!(await persist('Beleška je sačuvana.'))) j.notes = before;
  };
  window.v20jobMenu = async id => {
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    const r = await twAsk({ title: j.name, text: (client(j.client).name || '') + ' · ' + j.status, buttons: [['mere', 'Izmeni mere i obračun'], ['edit', 'Izmeni podatke posla'], ['status', 'Promeni status'], ['offer', 'Ponuda / PDF'], ['del', 'Obriši posao', 'danger'], ['cancel', 'Zatvori', 'ghost']] });
    if (r === 'mere') window.twFinish(id, 'mere');
    if (r === 'edit') editAllJob(id);
    if (r === 'offer') offer(id);
    if (r === 'del') remove('jobs', id);
    if (r === 'status') {
      const S = ['Ponuda', 'U toku', 'Pauzirano', 'Završeno'];
      const s = await twAsk({ title: 'Status posla', text: 'Sada: ' + j.status, buttons: S.filter(x => x !== j.status).map(x => [x, x]).concat([['cancel', 'Otkaži', 'ghost']]) });
      if (S.includes(s)) window.v20status(id, s);
    }
  };
  function jobExtras() {
    const id = selected, j = db.jobs.find(x => x.id === id); if (!j) return;
    if (j.pending === 'obracun') {
      const main = document.querySelector('.v20main');
      if (main) main.innerHTML = `<div class="v24pend"><b>Mere su uzete</b><span>Obračun materijala i cene još nije urađen.</span></div><button class="v20primary" onclick="twFinish('${id}')">${I.calc || ''}Završi obračun</button>`;
    }
    const ta = document.querySelector('.v20notes');
    if (ta && !document.querySelector('.v24note')) ta.insertAdjacentHTML('afterend', `<button class="v20second v24note" onclick="v24saveNote('${id}')">${I.check || ''}Sačuvaj belešku</button>`);
    const sec = [...document.querySelectorAll('.v20sec')].find(s => /^Fotografije/.test((s.querySelector('h2') || {}).textContent || ''));
    const pics = (j.photos || []).map((p, i) => [p, i]).filter(([p]) => p && typeof p.src === 'string' && /^(data:image\/|blob:)/.test(p.src));
    if (sec && pics.length) {
      const head = sec.querySelector('.v20sech');
      if (head && !head.querySelector('.v24pe')) head.insertAdjacentHTML('beforeend', `<button class="v20link v24pe" onclick="v24photoEdit()">${photoEdit ? 'Gotovo' : 'Obriši'}</button>`);
      if (photoEdit) {
        const th = sec.querySelector('.v20thumbs');
        const html = `<div class="v20thumbs v24del">${pics.map(([p, i]) => `<div class="v24ph"><img src="${p.src}" alt="" loading="lazy"><button onclick="v24delPhoto('${id}',${i})" aria-label="Obriši fotografiju ${i + 1}">✕</button></div>`).join('')}</div>`;
        if (th) th.outerHTML = html; else head.insertAdjacentHTML('afterend', html);
      }
    }
  }
  function home() {
    const sheet = document.querySelector('.v15sheet'); if (!sheet || sheet.querySelector('.v24todo')) return;
    const list = db.jobs.filter(j => j.pending === 'obracun'); if (!list.length) return;
    const anchor = sheet.querySelector('.v22soon') || sheet.querySelector('.v21today') || sheet.querySelector('.v15owed');
    anchor.insertAdjacentHTML('afterend', `<div class="v24todo"><div class="v24th"><b>Za obračun</b><small>mere uzete, cena još nije urađena</small></div>${list.map(j => `<button onclick="twFinish('${j.id}')"><span><b>${esc(client(j.client).name || j.name)}</b><small>${esc(j.name)}</small></span><em>Obračunaj</em></button>`).join('')}</div>`);
  }
  function settingsExtras() {
    const sec = [...document.querySelectorAll('.v20settings .v20sec')].find(s => /Izgled/.test(s.textContent)); if (!sec || document.querySelector('.v24rates')) return;
    sec.insertAdjacentHTML('afterend', `<section class="v20sec v24rates"><div class="v20sech"><h2>Kurs evra</h2></div><p class="v20note">Srednji kurs NBS za preračun materijala u dinarima. Preuzima se sam kad ima interneta.</p><p class="v24rbig">${rateLine()}</p><div class="v24rbtns"><button class="v20second" onclick="twRefreshRate()">Osveži sa NBS</button><button class="v20second" onclick="twSetRate()">Upiši ručno</button></div></section>`);
  }
  const render0 = render;
  render = function () {
    render0();
    if (page === 'Poslovi' && selected) jobExtras(); else photoEdit = false;
    if (page === 'Pregled') home();
    if (page === 'Podešavanja') settingsExtras();
  };
  render();
})();
