// v18: kartice poslova, naplata, ponuda A4 + Viber, album pre/posle, sitne animacije.
(function () {
  'use strict';
  const L = window.TorlacLogic;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const fmt = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
  const today = () => L.toISO(new Date());
  const safeImg = s => typeof s === 'string' && /^(data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+|blob:[^\s"'()]+)$/.test(s);
  const phoneOf = id => String((db.clients.find(c => c.id === id) || {}).phone || '').replace(/[^0-9+]/g, '');
  const outstanding = j => Math.max(0, (Number(j.price) || 0) - (Number(j.paid) || 0));
  const STAT = { 'U toku': 'run', 'Završeno': 'done', 'Pauzirano': 'pause', 'Ponuda': 'offer' };
  const haptic = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ignore */ } };

  // ---------- kartice poslova ----------
  const ring = p => `<svg class="v18ring" viewBox="0 0 40 40" role="img" aria-label="Napredak ${p}%"><circle cx="20" cy="20" r="16" class="bg"/><circle cx="20" cy="20" r="16" class="fg" style="--p:${p}"/><text x="20" y="24" text-anchor="middle">${p}</text></svg>`;
  jobs = function (arr) {
    return arr.map(j => {
      const st = STAT[j.status] || 'offer', out = outstanding(j), p = j.tasks && j.tasks.length ? progress(j) : null;
      const ph = (j.photos || []).map(x => x && x.src).filter(safeImg).pop();
      const bg = ph ? ` style="background-image:linear-gradient(180deg,#1F212599,#1F2125ee),url(${ph})"` : '';
      return `<div class="v18wrap"><div class="v18act l">Uplata</div><div class="v18act r">Pozovi</div>
<div class="v18card ${ph ? 'hasph' : ''}" data-id="${esc(j.id)}" tabindex="0" role="button" aria-label="Otvori posao ${esc(j.name)}"${bg}>
<div class="v18top"><span class="v18st"><i class="v18dot s-${st}"></i>${esc(j.status)}</span>${p != null ? ring(p) : ''}</div>
<b class="v18name">${esc(j.name)}</b><span class="v18sub">${esc(name(db.clients, j.client))} · ${esc(name(db.sites, j.site))}</span>
<div class="v18bot"><strong>${money(j.price, j.currency)}</strong>${out > 0 ? `<small>Za naplatu ${money(out, j.currency)}</small>` : '<small>Naplaćeno</small>'}</div></div></div>`;
    }).join('') || '<div class="card muted">Još nema poslova.</div>';
  };
  // Pomeranje kartice: desno = uplata, levo = poziv. Klik otvara posao.
  let sw = null;
  document.addEventListener('pointerdown', e => {
    const c = e.target.closest && e.target.closest('.v18card'); if (!c) return;
    sw = { c, x: e.clientX, y: e.clientY, dx: 0, lock: null };
  });
  document.addEventListener('pointermove', e => {
    if (!sw) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (sw.lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (sw.lock !== 'x') return;
    sw.dx = Math.max(-120, Math.min(120, dx)); sw.c.style.transition = 'none'; sw.c.style.transform = `translateX(${sw.dx}px)`;
    sw.c.parentNode.classList.toggle('showl', sw.dx > 0); sw.c.parentNode.classList.toggle('showr', sw.dx < 0);
  });
  const endSwipe = e => {
    if (!sw) return;
    const { c, dx, lock } = sw; sw = null;
    c.style.transition = ''; c.style.transform = ''; c.parentNode.classList.remove('showl', 'showr');
    const id = c.dataset.id;
    if (lock === 'x' && Math.abs(dx) > 80 && e.type === 'pointerup') {
      haptic(12);
      if (dx > 0) jobPayment(id);
      else { const ph = phoneOf((db.jobs.find(j => j.id === id) || {}).client); if (ph) location.href = 'tel:' + ph; else window.twToast('Mušterija nema upisan broj telefona.', 'err'); }
      c._swiped = true; setTimeout(() => { c._swiped = false; }, 400); return;
    }
    // Otvaranje ide na „click“, ne na pointerup: kad bi se ekran promenio već na pointerup, klik koji telefon
    // šalje odmah posle pogodio bi dugme na novom ekranu ispod prsta (Navigacija, SMS, Viber).
    if (lock === 'x') { c._swiped = true; setTimeout(() => { c._swiped = false; }, 400); }
  };
  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.v18card'); if (!c) return;
    if (c._swiped) { c._swiped = false; return; }
    openJob(c.dataset.id);
  });
  document.addEventListener('pointerup', endSwipe); document.addEventListener('pointercancel', endSwipe);
  document.addEventListener('keydown', e => {
    const c = e.target.closest && e.target.closest('.v18card');
    if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openJob(c.dataset.id); }
  });

  // ---------- početni ekran: brojač i naplata ----------
  function countUp(node, to, cur) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !to) return;
    const t0 = performance.now();
    const tick = t => {
      if (!node.isConnected) return;
      const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3);
      node.textContent = money(to * e, cur);
      if (k < 1) requestAnimationFrame(tick); else node.textContent = money(to, cur);
    };
    requestAnimationFrame(tick);
  }
  function enhanceHome() {
    const cur = db.settings.currency || 'EUR';
    const total = db.jobs.filter(j => (j.currency || cur) === cur).reduce((s, j) => s + outstanding(j), 0);
    const strong = document.querySelector('.v15owed strong');
    if (strong) countUp(strong, total, cur);
    const t = today();
    const due = db.jobs.filter(j => outstanding(j) > 0 && (j.status === 'Završeno' || (j.due && j.due < t)))
      .sort((a, b) => (a.due || '9').localeCompare(b.due || '9')).slice(0, 3);
    const host = document.querySelector('.v15owed');
    if (!host || !due.length) return;
    const box = el('section', 'v18remind'); box.append(el('h2', '', 'Podseti na naplatu'));
    for (const j of due) {
      const days = j.due && j.due < t ? Math.round((L.fromISO(t) - L.fromISO(j.due)) / 864e5) : 0;
      const row = el('div', 'v18rrow'), who = name(db.clients, j.client), ph = phoneOf(j.client);
      const info = el('div'); info.append(el('b', '', who + ' · ' + money(outstanding(j), j.currency)), el('small', 'muted', days ? 'rok istekao pre ' + days + (days === 1 ? ' dan' : ' dana') : 'posao je završen'));
      const acts = el('div', 'v18racts');
      if (ph) {
        const call = el('a', 'v18btn', 'Pozovi'); call.href = 'tel:' + ph;
        const msg = `Poštovani ${who}, podsećam Vas na preostali iznos od ${money(outstanding(j), j.currency)} za radove „${j.name}“. Hvala, ${db.settings.person || db.settings.name || ''}`.trim();
        const sms = el('a', 'v18btn', 'SMS'); sms.href = 'sms:' + ph + '?&body=' + encodeURIComponent(msg);
        acts.append(call, sms);
      } else { const o = el('button', 'v18btn', 'Otvori'); o.type = 'button'; o.onclick = () => openJob(j.id); acts.append(o); }
      row.append(info, acts); box.append(row);
    }
    host.after(box);
  }
  const baseRender = render;
  render = function () { baseRender(); document.body.dataset.page = page; if (page === 'Pregled') enhanceHome(); };

  // ---------- ponuda: A4 ----------
  const W = 1240, H = 1754, M = 90;
  function offerMeta(j) {
    if (!j.offerNo) {
      db.settings.offerSeq = (Number(db.settings.offerSeq) || 0) + 1;
      j.offerNo = 'P-' + new Date().getFullYear() + '-' + String(db.settings.offerSeq).padStart(3, '0');
      j.offerDate = today(); save();
    }
    const d = L.fromISO(j.offerDate) || new Date(), until = new Date(d.getTime() + 14 * 864e5);
    return { no: j.offerNo, date: d.toLocaleDateString('sr-Latn'), until: until.toLocaleDateString('sr-Latn') };
  }
  // ---------- v25: nova ponuda (pozadina, foto zaglavlje, centrirano ime, odvojeni radovi i materijal, € / din) ----------
  function offerMoney(j) {
    const dc = j.offerCur || j.currency || 'EUR', rate = Number(j.eurRate || db.settings.eurRate) || 0;
    const conv = (v, from) => { const c = L.convert(v, from || j.currency, dc, rate); return c === null ? null : c; };
    const M = (v, from) => { const c = conv(v, from); return c === null ? money(v, from || j.currency) : money(c, dc); };
    return { dc, rate, conv, M };
  }
  function offerData(j) {
    const { M, conv, dc } = offerMoney(j), cur = j.currency, works = [], groups = {};
    (db.measurements || []).filter(m => m.job === j.id).forEach(m => { const k = m.work + '|' + m.unit; (groups[k] = groups[k] || { work: m.work, unit: m.unit, q: 0, rooms: [] }).q += m.value; groups[k].rooms.push(m.room); });
    for (const [k, g] of Object.entries(groups)) {
      const rate = Number((j.workPrices || {})[k]) || 0;
      works.push({ desc: g.work, sub: [...new Set(g.rooms)].filter(r => r && r !== 'Objekat').join(', '), qty: fmt(g.q) + ' ' + g.unit, price: rate ? M(rate) : '', amount: rate ? M(rate * g.q) : '' });
    }
    if (!works.length) for (const w of (j.works && j.works.length ? j.works : [j.name])) { const p = (j.workPrices || {})[w]; works.push({ desc: w, sub: '', qty: '', price: '', amount: p !== undefined && p !== '' ? M(p) : '' }); }
    for (const e of j.extras || []) works.push({ desc: e.name === 'Paušal' ? 'Radovi – paušalno' : e.name, sub: '', qty: '', price: '', amount: M(e.amount) });
    const mats = (j.materials || []), byClient = mats.some(m => m.byClient), mrows = [];
    let matJob = 0, matOwn = {};
    for (const m of mats) {
      if (!m.mat) { mrows.push({ desc: m.name, sub: '', qty: '', price: '', amount: M(m.amount) }); matJob += Number(m.amount) || 0; continue; }
      const oc = m.cur || cur, own = Number(m.own) || (Number(m.qty) || 0) * (Number(m.price) || 0);
      matOwn[oc] = (matOwn[oc] || 0) + own;
      if (!byClient) matJob += Number(m.amount) || 0;
      const shown = oc === dc ? '' : (conv(own, oc) !== null ? '≈ ' + money(conv(own, oc), dc) : '');
      mrows.push({ desc: m.name, sub: shown, qty: fmt(m.qty) + ' ' + (m.unit || ''), price: m.price ? money(m.price, oc) : '', amount: money(own, oc) });
    }
    const matAll = Object.entries(matOwn).reduce((a, [c, v]) => a + (conv(v, c) ?? 0), 0) + (byClient ? 0 : mats.filter(m => !m.mat).reduce((a, m) => a + (conv(m.amount, cur) || 0), 0));
    const workTotal = (Number(j.price) || 0) - matJob;
    return { works, mrows, byClient, matOwn, matAll, workTotal, total: Number(j.price) || 0, M, dc, conv };
  }
  function offerCanvases(j) {
    const meta = offerMeta(j), D = offerData(j), pages = [];
    const font = (w, s) => `${w} ${s}px Inter, system-ui, Arial, sans-serif`;
    const s = db.settings, c0 = db.clients.find(c => c.id === j.client) || {}, si = db.sites.find(x => x.id === j.site) || {};
    let cv, x, y;
    const text = (t, px, py, size = 28, align = 'left', color = '#1F2125', weight = 400) => { x.font = font(weight, size); x.textAlign = align; x.fillStyle = color; x.fillText(String(t == null ? '' : t), px, py); };
    const hr = (py, c = 'rgba(31,33,37,.12)', a = M, b = W - M) => { x.strokeStyle = c; x.lineWidth = 2; x.beginPath(); x.moveTo(a, py); x.lineTo(b, py); x.stroke(); };
    const wrap = (t, max, size = 28, w = 400) => { x.font = font(w, size); const out = []; let row = ''; for (const wd of String(t == null ? '' : t).split(/\s+/)) { if (row && x.measureText(row + ' ' + wd).width > max) { out.push(row); row = wd; } else row += (row ? ' ' : '') + wd; } out.push(row); return out; };
    const rr = (px, py, w, h, r, fill, stroke) => { x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); } };
    const footer = n => {
      hr(H - 130);
      x.save(); x.translate(M, H - 112); const k = 54 / 324; x.scale(k, k); x.translate(-36, -20);
      x.strokeStyle = '#1F2125'; x.lineWidth = 18; x.stroke(new Path2D('M108 108V43.2H252V295.2')); x.stroke(new Path2D('M57.6 324V122.4H201.6V201.6L129.6 230.4V295.2H108V136.8')); x.restore();
      text('Torlac Solutions', M + 54, H - 88, 22, 'left', '#1F2125', 700);
      text('Founded by Milos Pantic', M + 54, H - 60, 18, 'left', '#7A7771');
      text('torlacsolutions.com', W - M, H - 74, 20, 'right', '#7A7771');
      text('Ponuda ' + meta.no + ' · strana ' + n, W / 2, H - 40, 18, 'center', '#A09C95');
    };
    const paper = () => {
      // topla „papirna“ pozadina umesto čisto bele
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#FBF8F3'); g.addColorStop(1, '#F0EAE1');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const r = x.createRadialGradient(W * 0.85, H * 0.35, 10, W * 0.85, H * 0.35, 700); r.addColorStop(0, 'rgba(242,138,30,.07)'); r.addColorStop(1, 'rgba(242,138,30,0)');
      x.fillStyle = r; x.fillRect(0, 0, W, H);
    };
    const start = first => {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H; x = cv.getContext('2d');
      paper(); pages.push(cv);
      if (!first) { x.fillStyle = '#F28A1E'; x.fillRect(0, 0, W, 10); text((s.name && s.name !== 'TorlacWorks' ? s.name : s.person || '') + ' · nastavak', W / 2, 80, 22, 'center', '#7A7771', 600); y = 120; return; }
      // foto zaglavlje
      const img = window.twHeaderImg, bandH = 230;
      if (img && img.complete && img.naturalWidth && headerOk(img)) {
        const sc = Math.max(W / img.naturalWidth, bandH / img.naturalHeight), iw = img.naturalWidth * sc, ih = img.naturalHeight * sc;
        x.save(); x.beginPath(); x.rect(0, 0, W, bandH); x.clip();
        x.drawImage(img, (W - iw) / 2, (bandH - ih) * 0.62, iw, ih); x.restore();
        const g = x.createLinearGradient(0, 0, 0, bandH); g.addColorStop(0, 'rgba(20,21,24,0)'); g.addColorStop(1, 'rgba(20,21,24,.35)'); x.fillStyle = g; x.fillRect(0, 0, W, bandH);
      } else { x.fillStyle = '#1F2125'; x.fillRect(0, 0, W, bandH); }
      x.fillStyle = '#F28A1E'; x.fillRect(0, bandH, W, 8);
      y = bandH + 78;
      text(s.person || s.name || '', W / 2, y, 50, 'center', '#1F2125', 800);
      if (s.person && s.name && s.name !== 'TorlacWorks') { y += 42; text(s.name, W / 2, y, 28, 'center', '#5A5F67', 600); }
      const contact = [s.phone, s.email, s.pib ? 'PIB ' + s.pib : ''].filter(Boolean).join('   ·   ');
      if (contact) { y += 38; text(contact, W / 2, y, 22, 'center', '#7A7771'); }
      y += 36;
      // podaci o mušteriji
      rr(M, y, W - 2 * M, 168, 22, 'rgba(255,255,255,.72)', 'rgba(31,33,37,.08)');
      const col = (lab, lines, px) => { text(lab, px, y + 42, 17, 'left', '#9A948B', 700); lines.forEach((l, i) => text(l, px, y + 80 + i * 32, i ? 22 : 28, 'left', i ? '#5A5F67' : '#1F2125', i ? 400 : 700)); };
      col('MUŠTERIJA', [c0.name || '—', c0.phone || ''].filter(Boolean), M + 30);
      const adr = [si.address, si.name && si.name !== 'Objekat' && si.name !== si.address ? si.name : ''].filter(Boolean);
      col('ADRESA', adr.length ? adr.slice(0, 2) : ['—'], M + 400);
      const when = [j.start ? new Date(j.start + 'T12:00:00').toLocaleDateString('sr-Latn') : '', j.due ? new Date(j.due + 'T12:00:00').toLocaleDateString('sr-Latn') : ''];
      col('DATUM', [meta.date, when[0] ? 'početak ' + when[0] : '', when[1] ? 'kraj ' + when[1] : ''].filter(Boolean), M + 760);
      y += 200;
    };
    const ensure = h => { if (y + h > H - 170) { footer(pages.length); start(false); } };
    const table = (title, rows, sumLabel, sumValue, note) => {
      ensure(140);
      text(title, M, y, 20, 'left', '#B25F00', 800); if (note) text(note, W - M, y, 18, 'right', '#7A7771', 600); y += 18;
      rr(M, y, W - 2 * M, 56, 14, '#1F2125');
      text('Opis', M + 24, y + 36, 20, 'left', '#fff', 600); text('Količina', 720, y + 36, 20, 'right', '#fff', 600);
      text('Cena', 920, y + 36, 20, 'right', '#fff', 600); text('Iznos', W - M - 24, y + 36, 20, 'right', '#fff', 600); y += 56;
      for (const r of rows) {
        const dl = wrap(r.desc, 460, 25, 600), sl = r.sub ? wrap(r.sub, 460, 19) : [], h = Math.max(66, 30 + dl.length * 32 + sl.length * 25);
        ensure(h);
        x.fillStyle = 'rgba(255,255,255,.62)'; x.fillRect(M, y, W - 2 * M, h);
        dl.forEach((l, i) => text(l, M + 24, y + 42 + i * 32, 25, 'left', '#1F2125', 600));
        sl.forEach((l, i) => text(l, M + 24, y + 40 + dl.length * 32 + i * 25 - 6, 19, 'left', '#7A7771'));
        if (r.qty) text(r.qty, 720, y + 42, 23, 'right', '#1F2125');
        if (r.price) text(r.price, 920, y + 42, 23, 'right', '#5A5F67');
        if (r.amount) text(r.amount, W - M - 24, y + 42, 25, 'right', '#1F2125', 700);
        y += h; hr(y);
      }
      if (sumLabel) { ensure(70); x.fillStyle = 'rgba(242,138,30,.10)'; x.fillRect(M, y, W - 2 * M, 62); text(sumLabel, M + 24, y + 40, 21, 'left', '#5A5F67', 700); text(sumValue, W - M - 24, y + 41, 26, 'right', '#1F2125', 800); y += 62; }
      y += 30;
    };
    start(true);
    // iznosi u obe valute (srednji kurs NBS); bez kursa samo u valuti ponude
    const rate = Number(j.eurRate || db.settings.eurRate) || 0;
    const inDc = v => D.conv(v, j.currency) ?? v;
    const both = vDc => { if (!rate) return [money(vDc, D.dc), '']; const e = D.dc === 'EUR' ? vDc : L.convert(vDc, D.dc, 'EUR', rate), r = D.dc === 'RSD' ? vDc : L.convert(vDc, D.dc, 'RSD', rate); return [money(e, 'EUR'), money(r, 'RSD')]; };
    const bothTxt = vDc => both(vDc).filter(Boolean).join('  ·  ');
    const workDc = inDc(D.workTotal), matDc = D.mrows.length ? D.matAll : 0, grandDc = workDc + matDc;
    table('CENA RADOVA', D.works, 'Ukupno radovi', bothTxt(workDc));
    if (D.mrows.length) table('CENA MATERIJALA', D.mrows, 'Ukupno materijal', bothTxt(matDc), D.byClient ? 'kupuje naručilac' : 'nabavlja izvođač');
    else table('CENA MATERIJALA', [{ desc: 'Materijal nije obuhvaćen ovom ponudom', sub: 'obezbeđuje ga naručilac ili se obračunava posebno', qty: '', price: '', amount: '' }], '', '');
    // ukupna cena posla: tabela radovi / materijal / ukupno u € i din
    const rows3 = [['Cena radova', both(workDc)], ['Cena materijala', D.mrows.length ? both(matDc) : ['—', rate ? '—' : '']]];
    const boxH = 70 + rows3.length * 46 + 96 + (D.byClient && D.mrows.length ? 44 : 0);
    ensure(boxH + 30);
    text('UKUPNA CENA POSLA', M, y, 20, 'left', '#B25F00', 800); y += 18;
    rr(M, y, W - 2 * M, boxH, 24, '#1F2125');
    const cE = W - M - 370, cR = W - M - 32;
    let yy = y + 44;
    text('EVRI (€)', cE, yy, 17, 'right', '#8F8A80', 700); if (rate) text('DINARI (RSD)', cR, yy, 17, 'right', '#8F8A80', 700);
    yy += 46;
    for (const [lab, v] of rows3) { text(lab, M + 32, yy, 24, 'left', '#D9D4CA', 600); text(v[0], rate ? cE : cR, yy, 26, 'right', '#F4F0E8', 700); if (rate && v[1]) text(v[1], cR, yy, 26, 'right', '#F4F0E8', 700); yy += 46; }
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 2; x.beginPath(); x.moveTo(M + 32, yy - 24); x.lineTo(W - M - 32, yy - 24); x.stroke();
    const g2 = both(grandDc);
    text('UKUPNO', M + 32, yy + 26, 22, 'left', '#B9B4AA', 800);
    { let fs = 52; const fit = (t, max) => { x.font = font(800, fs); while (fs > 28 && x.measureText(t).width > max) { fs -= 2; x.font = font(800, fs); } };
      fit(g2[0], 270); if (g2[1]) fit(g2[1], 300);
      text(g2[0], rate ? cE : cR, yy + 34, fs, 'right', '#FF9A2E', 800); if (rate && g2[1]) text(g2[1], cR, yy + 34, fs, 'right', '#FF9A2E', 800); }
    yy += 80;
    if (D.byClient && D.mrows.length) { text('Za uplatu izvođaču (samo radovi)', M + 32, yy, 21, 'left', '#B9B4AA', 600); text(bothTxt(workDc), cR, yy, 23, 'right', '#F4F0E8', 700); }
    y += boxH + 50;
    // plan radova: posle cene, pre obrazloženja (faze, trajanje, početak i kraj)
    if ((j.tasks || []).length) {
      const T = j.tasks.filter(t => String(t.name || '').trim());
      ensure(90);
      text('PLAN RADOVA', M, y, 20, 'left', '#B25F00', 800);
      const sd = j.start ? new Date(j.start + 'T12:00:00').toLocaleDateString('sr-Latn') : '', ed = j.due ? new Date(j.due + 'T12:00:00').toLocaleDateString('sr-Latn') : '';
      if (sd || ed) text([sd ? 'početak ' + sd : '', ed ? 'kraj ' + ed : ''].filter(Boolean).join('  ·  '), W - M, y, 18, 'right', '#7A7771', 600);
      y += 10;
      T.forEach((t, i) => { ensure(40); y += 36; text((i + 1) + '. ' + t.name, M, y, 23, 'left', '#1F2125'); const d = Number(String(t.days || '').replace(',', '.')); if (d > 0) text(String(d).replace('.', ',') + (d === 1 ? ' dan' : ' dana'), W - M, y, 21, 'right', '#5A5F67', 600); y += 4; hr(y + 10, 'rgba(31,33,37,.07)'); });
      y += 50;
    }
    // obrazloženje
    const d = L.fromISO(j.eurRateDate || db.settings.eurRateDate);
    const expl = [
      'Ukupna cena posla = cena radova (' + bothTxt(workDc) + ')' + (D.mrows.length ? ' + cena materijala (' + bothTxt(matDc) + ').' : '; materijal nije obuhvaćen ovom ponudom.'),
      D.mrows.length ? (D.byClient ? 'Materijal kupuje naručilac po navedenim količinama; izvođaču se plaćaju samo radovi.' : 'Materijal nabavlja izvođač i on je uključen u ukupnu cenu.') : '',
      'Cena radova obračunata je po izmerenim količinama (m², m, kom) i jediničnim cenama iz tabele.',
      rate ? 'Iznosi u drugoj valuti preračunati su po srednjem kursu NBS: 1 € = ' + String(rate).replace('.', ',') + ' RSD' + (d ? ' (' + d.toLocaleDateString('sr-Latn') + ')' : '') + '.' : 'Kurs evra nije upisan, pa su iznosi samo u valuti ponude.',
      'Ponuda je informativna i nije fiskalni račun. Količine se mogu menjati po stvarnom stanju na terenu.'
    ].filter(Boolean);
    const el2 = expl.flatMap(t => wrap('•  ' + t, W - 2 * M - 20, 20));
    // obrazloženje i potpisi idu na dno poslednje strane
    const blockH = 24 + el2.length * 30 + 30 + 110;
    if (y + blockH > H - 170) { footer(pages.length); start(false); }
    y = Math.max(y, H - 170 - blockH);
    text('OBRAZLOŽENJE', M, y, 20, 'left', '#B25F00', 800); y += 14;
    el2.forEach(l => { ensure(40); y += 30; text(l, M, y, 20, 'left', '#3F434A'); }); y += 30;
    ensure(100);
    x.strokeStyle = '#1F2125'; x.lineWidth = 2; x.beginPath(); x.moveTo(M, y + 30); x.lineTo(M + 300, y + 30); x.moveTo(W - M - 300, y + 30); x.lineTo(W - M, y + 30); x.stroke();
    text('Izvođač', M, y + 58, 18, 'left', '#7A7771'); text('Naručilac', W - M, y + 58, 18, 'right', '#7A7771');
    y += 110;
    footer(pages.length);
    return pages;
  }
  // Fotografija sme na ponudu samo ako pregledač dozvoli izvoz slike. Kad se aplikacija otvori kao fajl
  // (dvoklik na index.html, file://), Safari/Firefox/Chrome to zabranjuju („The operation is insecure“),
  // pa se tada crta tamna traka umesto fotografije, a PDF se ipak napravi.
  function headerOk(img) {
    if (img.__twOk != null) return img.__twOk;
    try { const c = document.createElement('canvas'); c.width = c.height = 1; const t = c.getContext('2d'); t.drawImage(img, 0, 0, 1, 1); t.getImageData(0, 0, 1, 1); img.__twOk = true; }
    catch (e) { img.__twOk = false; }
    return img.__twOk;
  }
  offerFile = function (id) {
    const j = db.jobs.find(v => v.id === id); if (!j) throw Error('Posao nije pronađen.');
    const pages = offerCanvases(j).map(c => Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), ch => ch.charCodeAt(0)));
    const enc = new TextEncoder(), chunks = [], offsets = [0]; let len = 0;
    const add = v => { const b = typeof v === 'string' ? enc.encode(v) : v; chunks.push(b); len += b.length; };
    const obj = (n, parts) => { offsets[n] = len; add(n + ' 0 obj\n'); parts.forEach(add); add('\nendobj\n'); };
    add('%PDF-1.4\n'); obj(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
    obj(2, [`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}] >>`]);
    pages.forEach((img, i) => {
      const n = 3 + i * 3;
      obj(n, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`]);
      obj(n + 1, [`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`, img, '\nendstream']);
      const c = 'q 595.28 0 0 841.89 0 0 cm /Im0 Do Q'; obj(n + 2, [`<< /Length ${c.length} >>\nstream\n${c}\nendstream`]);
    });
    const xref = len; add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    offsets.slice(1).forEach(o => add(String(o).padStart(10, '0') + ' 00000 n \n'));
    add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new File(chunks, 'Ponuda-' + (j.offerNo || 'TorlacWorks') + '.pdf', { type: 'application/pdf' });
  };
  offer = function (id) {
    const j = db.jobs.find(v => v.id === id); if (!j) return;
    const wrap = el('div', 'v18offer'); const pages = el('div', 'v18pages');
    for (const c of offerCanvases(j)) { const im = el('img'); im.alt = 'Ponuda'; im.src = c.toDataURL('image/jpeg', 0.9); pages.append(im); }
    const bar = el('div', 'v18offbar');
    const b = (t, cls, fn) => { const e = el('button', cls, t); e.type = 'button'; e.onclick = fn; bar.append(e); };
    { const seg = el('div', 'v25cur'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Valuta ponude');
      for (const [c, t] of [['EUR', '€'], ['RSD', 'din']]) { const e = el('button', '', t); e.type = 'button'; e.setAttribute('aria-pressed', (j.offerCur || j.currency) === c);
        e.onclick = async () => { if (c !== j.currency && !(Number(j.eurRate || db.settings.eurRate) > 0)) { window.twToast('Za prikaz u drugoj valuti upiši kurs (Podešavanja → Kurs evra).', 'err'); return; }
          j.offerCur = c; if (!j.eurRate && db.settings.eurRate) { j.eurRate = db.settings.eurRate; j.eurRateDate = db.settings.eurRateDate; } try { await TorlacStore.save(db); } catch (er) { /* prikaz i bez čuvanja */ } offer(id); };
        seg.append(e); }
      bar.append(seg); }
    b('Pošalji na Viber', 'v15-primary', () => window.twViber(id));
    b('Sačuvaj PDF', '', () => downloadOffer(id));
    b('Štampaj', '', () => window.print());
    b('Nazad', 'gghost v29back', () => openJob(id));
    wrap.append(pages, bar); $('app').textContent = ''; $('app').append(wrap);
  };
  window.twViber = async id => {
    try {
      const j = db.jobs.find(v => v.id === id), file = offerFile(id);
      const text = `Ponuda ${j.offerNo}: ${(db.clients.find(c => c.id === j.client) || {}).name || ''} – ${money(j.price, j.currency)}`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Ponuda', text }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      saveOfferFile(file);
      window.twToast('PDF je preuzet. Otvaram Viber – priložite preuzeti fajl.');
      setTimeout(() => { location.href = 'viber://forward?text=' + encodeURIComponent(text); }, 700);
    } catch (e) { window.twToast('Ponuda nije napravljena: ' + e.message, 'err'); }
  };

  // ---------- foto-album sa pre/posle ----------
  const GROUPS = [['pre', 'Pre radova'], ['tokom', 'Tokom radova'], ['posle', 'Posle radova']];
  function viewer(list, idx) {
    const d = el('dialog', 'v18view'); const im = el('img'); im.alt = 'Fotografija';
    const show = () => { im.src = list[idx]; };
    const nav = (dlt) => { idx = (idx + dlt + list.length) % list.length; show(); };
    const prev = el('button', 'v18vb p', '‹'), nextb = el('button', 'v18vb n', '›'), x = el('button', 'v18vb c', '✕');
    prev.type = nextb.type = x.type = 'button'; prev.setAttribute('aria-label', 'Prethodna'); nextb.setAttribute('aria-label', 'Sledeća'); x.setAttribute('aria-label', 'Zatvori');
    prev.onclick = () => nav(-1); nextb.onclick = () => nav(1); x.onclick = () => { d.close(); d.remove(); };
    d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') nav(-1); if (e.key === 'ArrowRight') nav(1); });
    d.addEventListener('close', () => d.remove());
    let tx = null; d.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) nav(dx < 0 ? 1 : -1); tx = null; }, { passive: true });
    d.append(im, x); if (list.length > 1) d.append(prev, nextb);
    document.body.append(d); show(); d.showModal();
  }
  function compare(before, after) {
    const d = el('dialog', 'v18view'); const box = el('div', 'v18cmp');
    const a = el('img'), b = el('img'); a.src = after; b.src = before; a.alt = 'Posle'; b.alt = 'Pre'; b.className = 'top';
    const r = el('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = 50; r.setAttribute('aria-label', 'Pre i posle');
    const set = () => { b.style.clipPath = `inset(0 ${100 - r.value}% 0 0)`; line.style.left = r.value + '%'; };
    const line = el('div', 'v18line'); r.oninput = set;
    box.append(a, b, line, el('span', 'v18tag l', 'PRE'), el('span', 'v18tag r', 'POSLE'));
    const x = el('button', 'v18vb c', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Zatvori'); x.onclick = () => { d.close(); d.remove(); };
    d.addEventListener('close', () => d.remove());
    d.append(box, r, x); document.body.append(d); set(); d.showModal();
  }
  album = function (id) {
    const j = db.jobs.find(v => v.id === id), m = $('modal'); if (!j) return;
    const pics = (j.photos || []).filter(p => p && safeImg(p.src));
    m.textContent = ''; m.classList.remove('jobwizard', 'gw');
    const head = el('h2', '', 'Foto-album'); m.append(head);
    const pre = pics.filter(p => (p.group || 'pre') === 'pre'), post = pics.filter(p => p.group === 'posle');
    if (pre.length && post.length) { const c = el('button', 'v15-primary', 'Pre / posle'); c.type = 'button'; c.onclick = () => compare(pre[0].src, post[post.length - 1].src); m.append(c); }
    for (const [key, title] of GROUPS) {
      const list = pics.filter(p => (p.group || 'pre') === key);
      m.append(el('h3', 'v18gh', title + (list.length ? ' · ' + list.length : '')));
      const lab = el('label', 'photoadd', 'Dodaj fotografije'); const inp = el('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.setAttribute('capture', 'environment');
      inp.onchange = () => albumUpload(inp, id, key); lab.append(inp); m.append(lab);
      const grid = el('div', 'albumgrid');
      list.forEach((p, i) => { const im = el('img'); im.src = p.src; im.loading = 'lazy'; im.alt = title; im.tabIndex = 0; im.onclick = () => viewer(list.map(q => q.src), i); im.onkeydown = e => { if (e.key === 'Enter') viewer(list.map(q => q.src), i); }; grid.append(im); });
      m.append(grid);
    }
    const done = el('button', '', 'Gotovo'); done.type = 'button'; done.onclick = () => m.close(); m.append(done);
    if (!m.open) m.showModal();
  };

  // ---------- sitna povratna informacija ----------
  document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.gprimary,.v15-primary')) haptic(10); });
})();
