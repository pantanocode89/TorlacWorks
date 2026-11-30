// v22: mesečni kalendar (radna subota, nedelja i crvena slova), podsetnik 3 dana pre početka,
// skica za mere, tamna tema kao podrazumevana, profesionalnija početna. Učitava se posle v21.js.
(function () {
  'use strict';
  const L = window.TorlacLogic, I = window.twIcons || {};
  const today = () => L.toISO(new Date());
  const MONTHS = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];
  const DAYS = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota'];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const client = id => db.clients.find(c => c.id === id) || {};
  const site = id => db.sites.find(s => s.id === id) || {};
  const persist = async ok => { try { await TorlacStore.save(db); if (ok) twToast(ok); return true; } catch (e) { twToast('Promena NIJE sačuvana. Izvezite rezervnu kopiju.', 'err'); return false; } };
  const addDays = (iso, k) => { const d = L.fromISO(iso); d.setDate(d.getDate() + k); return L.toISO(d); };

  // ---------- pravila rada ----------
  // v24: dani se računaju kako ih majstor upiše; crvena slova su samo oznaka u kalendaru.
  L.setWorkRules({ skipHolidays: false, skipSundays: false });

  // ---------- raspon posla ----------
  function span(j) {
    if (j.start && L.fromISO(j.start)) {
      const s = L.toISO(L.nextWorkday(L.fromISO(j.start)));
      const e = Number(j.days) >= 1 ? L.addWorkdays(j.start, j.days) : (j.due && j.due >= s ? j.due : s);
      return { s, e, exact: true };
    }
    if (j.due && L.fromISO(j.due)) return { s: j.due, e: j.due, exact: false };
    return null;
  }
  window.twSpan = span;

  // ---------- kalendar ----------
  let calMonth = null, calSel = null;
  window.v22cal = (k) => {
    const d = L.fromISO((calMonth || today().slice(0, 7)) + '-01');
    if (k === 0) { calMonth = today().slice(0, 7); calSel = today(); }
    else { d.setMonth(d.getMonth() + k); calMonth = L.toISO(d).slice(0, 7); calSel = null; }
    render();
  };
  window.v22day = iso => { calSel = iso; render(); const p = document.querySelector('.v22daypanel'); if (p) p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  function calendarPage() {
    const t = today(); calMonth = calMonth || t.slice(0, 7); calSel = calSel || (calMonth === t.slice(0, 7) ? t : calMonth + '-01');
    const first = L.fromISO(calMonth + '-01'), y = first.getFullYear(), m = first.getMonth();
    const lead = (first.getDay() + 6) % 7, daysIn = new Date(y, m + 1, 0).getDate();
    const jobs = db.jobs.map(j => ({ j, sp: span(j) })).filter(x => x.sp);
    const on = iso => jobs.filter(x => x.sp.s <= iso && iso <= x.sp.e);
    const cls = j => j.status === 'Završeno' ? 'done' : j.status === 'U toku' ? 'run' : j.status === 'Pauzirano' ? 'pause' : 'plan';
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="v22c empty" aria-hidden="true"></span>');
    for (let dnum = 1; dnum <= daysIn; dnum++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(dnum).padStart(2, '0')}`;
      const d = L.fromISO(iso), h = L.holidayInfo(iso), red = d.getDay() === 0 || !!h;
      const list = on(iso), starts = list.filter(x => x.sp.s === iso), ends = list.filter(x => x.sp.e === iso && x.sp.s !== iso);
      const off = !L.isWorkdayISO(iso);
      const marks = list.slice(0, 3).map(x => `<i class="v22bar ${cls(x.j)} ${x.sp.s === iso ? 's' : ''} ${x.sp.e === iso ? 'e' : ''} ${off ? 'off' : ''}"></i>`).join('');
      const label = `${dnum}. ${MONTHS[m]}${h ? ', ' + h.name : d.getDay() === 0 ? ', nedelja' : ''}${list.length ? ', poslova: ' + list.length : ''}`;
      cells.push(`<button class="v22c ${red ? 'red' : ''} ${iso === t ? 'today' : ''} ${iso === calSel ? 'sel' : ''} ${list.length ? 'busy' : ''}" onclick="v22day('${iso}')" aria-label="${label}" aria-pressed="${iso === calSel}">
<b>${dnum}</b>${h ? '<em class="v22hd"></em>' : ''}${starts.length ? '<small class="v22start">▶</small>' : ends.length ? '<small class="v22end">■</small>' : ''}<span class="v22bars">${marks}</span></button>`);
    }
    // izabrani dan
    const sd = L.fromISO(calSel), sh = L.holidayInfo(calSel), sl = on(calSel);
    const work = L.isWorkdayISO(calSel);
    const dayJobs = sl.map(({ j, sp }) => {
      const c = client(j.client), what = sp.s === calSel && sp.e === calSel ? (sp.exact ? 'počinje i završava se' : 'rok') : sp.s === calSel ? 'počinje' : sp.e === calSel ? 'završava se' : 'u toku';
      const n = sp.exact ? countWork(sp.s, calSel) : 0, total = sp.exact ? countWork(sp.s, sp.e) : 0;
      return `<button class="v22job ${cls(j)}" onclick="openJob('${j.id}')"><i></i><span><b>${esc(c.name || j.name)}</b><small>${esc(j.name)} · ${what}${total > 1 && work ? ` · dan ${n} od ${total}` : ''}</small><small>${L.shortDate(sp.s, true)} – ${L.shortDate(sp.e, true)}</small></span>${I.chevron || '›'}</button>`;
    }).join('');
    // plan meseca
    const monthJobs = jobs.filter(x => x.sp.e >= calMonth + '-01' && x.sp.s <= calMonth + '-31').sort((a, b) => a.sp.s.localeCompare(b.sp.s));
    const reds = Object.entries(L.holidaysOf(y)).filter(([iso]) => iso.startsWith(calMonth)).sort();
    const free = L.freeFrom(jobs.filter(x => x.sp.exact && x.j.status !== 'Završeno').map(x => ({ s: x.sp.s, e: x.sp.e })), t);
    $('app').innerHTML = `<div class="v20page v22cal">
<div class="v20titlerow"><h1>Raspored</h1><button class="v20pill" onclick="edit('jobs')">${I.plus || '+'}Posao</button></div>
<div class="v22free"><span>Slobodan od</span><b>${cap(L.shortDate(free, true))}</b></div>
<div class="v22mnav"><button class="v20icon" onclick="v22cal(-1)" aria-label="Prethodni mesec">${I.back || '‹'}</button>
<button class="v22mt" onclick="v22cal(0)" aria-label="Vrati na danas">${cap(MONTHS[m])} ${y}</button>
<button class="v20icon v22next" onclick="v22cal(1)" aria-label="Sledeći mesec">${I.chevron || '›'}</button></div>
<div class="v22grid" role="grid"><div class="v22wd">${['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'].map((x, i) => `<span class="${i === 6 ? 'red' : ''}">${x}</span>`).join('')}</div>
<div class="v22days">${cells.join('')}</div></div>
<div class="v22legend"><span><i class="v22bar run"></i>u toku</span><span><i class="v22bar plan"></i>zakazano</span><span><i class="v22dotred"></i>crveno slovo / nedelja</span></div>
<section class="v20sec v22daypanel"><div class="v20sech"><h2>${cap(DAYS[sd.getDay()])}, ${sd.getDate()}. ${MONTHS[sd.getMonth()]}</h2>${sh ? '<span class="v22off">crveno slovo</span>' : sd.getDay() === 0 ? '<span class="v22off">nedelja</span>' : ''}</div>
${sh ? `<p class="v22hol"><b>${esc(sh.name)}</b><small>${sh.state ? 'Državni praznik' + (sh.church ? ' · crveno slovo' : '') : 'Crveno slovo (SPC)'}</small></p>` : sd.getDay() === 0 ? '<p class="v22hol sun"><b>Nedelja</b><small>neradni dan</small></p>' : ''}
${dayJobs || '<p class="v20empty">Nema poslova ovog dana.</p>'}</section>
${monthJobs.length ? `<section class="v20sec"><div class="v20sech"><h2>Plan za ${MONTHS[m]}</h2></div>${monthJobs.map(({ j, sp }) => `<button class="v22plan ${cls(j)}" onclick="openJob('${j.id}')"><span class="v22rng"><b>${sp.s === sp.e ? L.shortDate(sp.s) : L.shortDate(sp.s) + ' –'}</b>${sp.s === sp.e ? '' : `<b>${L.shortDate(sp.e)}</b>`}</span><span class="v22pm"><b>${esc(client(j.client).name || j.name)}</b><small>${esc(j.name)}${sp.exact ? '' : ' · rok'}</small></span>${I.chevron || ''}</button>`).join('')}</section>` : ''}
${reds.length ? `<section class="v20sec"><div class="v20sech"><h2>Crvena slova u mesecu</h2></div>${reds.map(([iso, h]) => `<button class="v22redrow" onclick="v22day('${iso}')"><b>${+iso.slice(8)}.</b><span>${esc(h.name)}</span><small>${DAYS[L.fromISO(iso).getDay()].slice(0, 3)}</small></button>`).join('')}</section>` : ''}
</div>`;
  }
  function countWork(a, b) { let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (L.isWorkdayISO(d)) n++; return n; }

  // ---------- podsetnik 3 dana pre početka ----------
  function upcoming() {
    const t = today(), lim = addDays(t, 3);
    return db.jobs.filter(j => j.status !== 'Završeno' && j.start && j.start >= t && j.start <= lim && !(j.status === 'U toku' && j.start <= t))
      .sort((a, b) => a.start.localeCompare(b.start));
  }
  const inDays = iso => { const n = L.daysBetween(today(), iso); return n === 0 ? 'Danas počinješ' : n === 1 ? 'Sutra počinješ' : `Za ${n} dana počinješ`; };
  async function remind() {
    for (const j of upcoming()) {
      if (j.remindedFor === j.start) continue;
      const c = client(j.client), s = site(j.site), tel = L.dialable(c.phone);
      const addr = [s.address, s.name].filter(x => x && x !== 'Objekat').join(', ');
      const mats = (j.materials || []).some(x => x && x.byClient) ? 0 : (j.materials || []).filter(x => x && !x.bought).length;
      const r = await twAsk({
        title: inDays(j.start) + ' posao',
        text: `${c.name || ''} · ${j.name}\n${cap(L.shortDate(j.start, true))}${addr ? ' · ' + addr : ''}\n\nProveri materijal${mats ? ` (${mats} nije kupljeno)` : ''} i alat, i potvrdi termin sa mušterijom.`,
        buttons: [tel ? ['call', 'Pozovi mušteriju'] : null, ['open', 'Otvori posao'], ['ok', 'U redu', 'ghost']].filter(Boolean)
      });
      j.remindedFor = j.start; await persist();
      if (r === 'call') location.href = 'tel:' + tel;
      if (r === 'open') { openJob(j.id); break; }
    }
  }
  const startRemind = () => setTimeout(() => { if (!$('modal').open) remind(); }, 400);
  if (window.torlacIntroDone || !document.getElementById('intro')) startRemind(); else window.addEventListener('torlac-intro-done', startRemind, { once: true });
  window.v22remind = remind;

  // ---------- skica ----------
  window.twSketch = function (onSave) {
    const d = document.createElement('dialog'); d.className = 'v22sketch'; d.setAttribute('aria-label', 'Skica');
    d.innerHTML = `<div class="v22stop"><button type="button" data-a="cancel">Otkaži</button><b>Skica</b><button type="button" class="v22save" data-a="save">Sačuvaj</button></div>
<div class="v22tools" role="toolbar" aria-label="Alati za crtanje"><button type="button" data-t="pen" aria-pressed="true">Olovka</button><button type="button" data-t="line" aria-pressed="false">Linija</button><button type="button" data-t="text" aria-pressed="false">Mera / tekst</button><button type="button" data-a="undo" aria-label="Poništi poslednje">↶</button><button type="button" data-a="clear">Obriši</button></div>
<div class="v22canvas"><canvas></canvas><input class="v22txt" hidden aria-label="Tekst na skici" placeholder="npr. 4,20 m"></div>
<p class="v22shint">Nacrtaj tlocrt prstom. „Linija“ pravi prave zidove, „Mera / tekst“ upisuje dužine.</p>`;
    document.body.append(d); d.showModal();
    const cv = d.querySelector('canvas'), box = d.querySelector('.v22canvas'), txt = d.querySelector('.v22txt');
    const ctx = cv.getContext('2d'), ratio = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, tool = 'pen', items = [], cur = null, textAt = null;
    const size = () => { const r = box.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * ratio; cv.height = H * ratio; cv.style.width = W + 'px'; cv.style.height = H + 'px'; draw(); };
    const draw = () => {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#E6E3DD'; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }
      for (const it of cur ? items.concat([cur]) : items) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (it.t === 'pen') { ctx.strokeStyle = '#1F2125'; ctx.lineWidth = 3; ctx.beginPath(); it.p.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
        if (it.t === 'line') { ctx.strokeStyle = '#1F2125'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke(); }
        if (it.t === 'text') { ctx.font = '700 18px Inter, system-ui, sans-serif'; ctx.fillStyle = '#C25E00'; ctx.textBaseline = 'middle'; ctx.fillText(it.s, Math.max(4, Math.min(it.p[0], W - ctx.measureText(it.s).width - 6)), it.p[1]); }
      }
    };
    const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const snap = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], ang = Math.abs(Math.atan2(dy, dx) * 180 / Math.PI); if (ang < 8 || ang > 172) return [b[0], a[1]]; if (Math.abs(ang - 90) < 8) return [a[0], b[1]]; return b; };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); const p = pt(e);
      if (tool === 'text') { commitText(); pendingText = p; return; }
      cv.setPointerCapture(e.pointerId);
      cur = tool === 'pen' ? { t: 'pen', p: [p] } : { t: 'line', a: p, b: p }; draw();
    });
    cv.addEventListener('pointermove', e => { if (!cur) return; const p = pt(e); if (cur.t === 'pen') cur.p.push(p); else cur.b = snap(cur.a, p); draw(); });
    let pendingText = null;
    const openText = p => { textAt = p; txt.hidden = false; txt.value = ''; txt.style.left = Math.max(0, Math.min(p[0], W - 150)) + 'px'; txt.style.top = Math.max(0, p[1] - 20) + 'px'; setTimeout(() => txt.focus(), 60); };
    const up = () => { if (pendingText) { openText(pendingText); pendingText = null; return; } if (!cur) return; if (cur.t === 'pen' ? cur.p.length > 1 : Math.hypot(cur.b[0] - cur.a[0], cur.b[1] - cur.a[1]) > 6) items.push(cur); cur = null; draw(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function commitText() { if (textAt && txt.value.trim()) items.push({ t: 'text', p: textAt, s: txt.value.trim() }); textAt = null; txt.hidden = true; draw(); }
    txt.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); commitText(); } });
    txt.addEventListener('blur', commitText);
    const close = () => { removeEventListener('resize', size); d.close(); d.remove(); };
    d.addEventListener('cancel', e => { e.preventDefault(); if (!items.length) close(); else twAsk({ title: 'Odbaciti skicu?', text: 'Nacrtano neće biti sačuvano.', buttons: [['yes', 'Odbaci', 'danger'], ['no', 'Nastavi crtanje', 'ghost']] }).then(r => { if (r === 'yes') close(); }); });
    d.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { commitText(); tool = b.dataset.t; d.querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
      if (b.dataset.a === 'undo') { items.pop(); draw(); }
      if (b.dataset.a === 'clear' && items.length) { const r = await twAsk({ title: 'Obrisati celu skicu?', text: '', buttons: [['yes', 'Obriši', 'danger'], ['no', 'Otkaži', 'ghost']] }); if (r === 'yes') { items = []; draw(); } }
      if (b.dataset.a === 'cancel') d.dispatchEvent(new Event('cancel', { cancelable: true }));
      if (b.dataset.a === 'save') { commitText(); if (!items.length) { twToast('Skica je prazna.'); return; } const url = cv.toDataURL('image/jpeg', 0.82); close(); onSave(url, { items: items.slice(), W, H }); }
    });
    addEventListener('resize', size); requestAnimationFrame(size);
  };
  // skica u koraku Mere
  const wiz0 = jobWizard;
  jobWizard = function () {
    wiz0();
    if (!jw || jw.step !== 3) return;
    const body = $('modal').querySelector('.gbody'), sub = body && body.querySelector('.gsub'); if (!sub) return;
    const n = (jw.sketches || []).length;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'v22sk';
    b.innerHTML = `${I.ruler || ''}<span>${n ? 'Skica sačuvana (' + n + ') · nacrtaj još' : 'Nacrtaj skicu prostorije'}</span>`;
    b.onclick = () => window.twSketch(url => { (jw.sketches = jw.sketches || []).push(url); jobWizard(); twToast('Skica je dodata uz posao.'); });
    sub.after(b);
  };
  const commit0 = commitJob;
  commitJob = async function () {
    const sk = jw && jw.sketches ? jw.sketches.slice() : null;
    const before = new Set(db.jobs.map(j => j.id));
    await commit0();
    if (!sk || !sk.length) return;
    const j = db.jobs.find(x => !before.has(x.id)); if (!j) return;
    (j.photos = j.photos || []).push(...sk.map(src => ({ src, group: 'skica', date: today() })));
    await persist(); render();
  };
  window.v22sketchJob = id => window.twSketch(async url => {
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    (j.photos = j.photos || []).push({ src: url, group: 'skica', date: today() });
    if (!(await persist('Skica je sačuvana uz posao.'))) j.photos.pop();
    render();
  });

  // Stari ekran posla iz app.js se više ne prikazuje (v20 crta svoj); bez njega nema ni pokvarenih <img> zahteva.
  detail = () => '';

  // ---------- render ----------
  const render0 = render;
  render = function () {
    render0();
    if (page === 'Raspored') calendarPage();
    if (page === 'Pregled') home();
    if (page === 'Poslovi' && selected) jobExtras();
  };
  function home() {
    const h1 = document.querySelector('.v15greet h1');
    if (h1) {
      h1.textContent = (db.settings.name && db.settings.name !== 'TorlacWorks') ? db.settings.name : (db.settings.person || 'TorlacWorks');
      const run = db.jobs.filter(j => j.status === 'U toku').length, plan = db.jobs.filter(j => j.status === 'Ponuda').length;
      const parts = [run ? `${run} ${run === 1 ? 'posao' : run < 5 ? 'posla' : 'poslova'} u toku` : '', plan ? `${plan} ${plan === 1 ? 'ponuda' : plan < 5 ? 'ponude' : 'ponuda'} na čekanju` : ''].filter(Boolean);
      if (!h1.nextElementSibling) h1.insertAdjacentHTML('afterend', `<p class="v22stat">${parts.join(' · ') || 'Nema aktivnih poslova'}</p>`);
    }
    const owed = document.querySelector('.v15owed > span');
    if (owed && /ništa nije dugovano/.test(owed.textContent)) owed.textContent = 'Sva potraživanja su naplaćena';
    else if (owed && /^kod /.test(owed.textContent)) owed.textContent = 'otvoreno ' + owed.textContent;
    const sheet = document.querySelector('.v15sheet'), anchor = sheet && (sheet.querySelector('.v21today') || sheet.querySelector('.v15owed'));
    const soon = upcoming();
    if (anchor && soon.length && !sheet.querySelector('.v22soon')) {
      const j = soon[0], c = client(j.client);
      anchor.insertAdjacentHTML('afterend', `<button class="v22soon" onclick="openJob('${j.id}')"><span class="v22sd"><b>${L.fromISO(j.start).getDate()}.</b><small>${MONTHS[L.fromISO(j.start).getMonth()].slice(0, 3)}</small></span><span class="v22sm"><small>${inDays(j.start)}</small><b>${esc(c.name || j.name)}</b><span>${esc(j.name)}${soon.length > 1 ? ' · još ' + (soon.length - 1) : ''}</span></span>${I.chevron || '›'}</button>`);
    }
  }
  function jobExtras() {
    const g = document.querySelector('.v20gallery');
    if (g && !document.querySelector('.v22skjob')) g.insertAdjacentHTML('afterend', `<button class="v20link v22skjob" onclick="v22sketchJob('${selected}')">${I.ruler || ''}Nacrtaj skicu</button>`);
  }
  function settingsExtras() {
    const sec = [...document.querySelectorAll('.v20settings .v20sec')].find(s => /Izgled/.test(s.textContent)); if (!sec || document.querySelector('.v22rules')) return;
    const on = db.settings.skipHolidays !== false;
    sec.insertAdjacentHTML('afterend', `<section class="v20sec v22rules"><div class="v20sech"><h2>Kalendar</h2></div><p class="v20note">Subota je radni dan. Nedelja se nikad ne računa.</p>
<button class="v22toggle" role="switch" aria-checked="${on}" onclick="v22holidays()"><span><b>Ne radim praznicima</b><small>Državni praznici i crvena slova se preskaču pri planiranju</small></span><i></i></button></section>`);
  }
  window.v22holidays = async () => {
    db.settings.skipHolidays = db.settings.skipHolidays === false;
    L.setWorkRules({ skipHolidays: db.settings.skipHolidays });
    await persist(db.settings.skipHolidays ? 'Praznici se preskaču.' : 'Praznicima se radi.'); render();
  };
  render();
})();
