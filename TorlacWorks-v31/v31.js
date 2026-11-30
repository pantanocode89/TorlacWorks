// v31: mere po prostorijama se otvaraju (šta je mereno, gde i kako), pregled urađenog za završen posao,
// kalendar se lista prevlačenjem levo/desno. Učitava se poslednji.
(function () {
  'use strict';
  const L = window.TorlacLogic, N = v => L.parseNum(v);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f2 = n => (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace('.', ',');
  const q = v => JSON.stringify(v).replace(/"/g, '&quot;');
  const date = iso => { const d = L.fromISO(iso); return d ? d.toLocaleDateString('sr-Latn') : ''; };

  // merenja posla grupisana po prostoriji (jedan unos = jedna grupa)
  function groups(jobId) {
    const out = [], by = {};
    for (const m of (db.measurements || []).filter(x => x.job === jobId)) {
      const k = m.grp || ('r:' + (m.room || '') + '|' + (m.work || '').split(/[:(–]/)[0].trim());
      if (!by[k]) { by[k] = { key: k, room: m.room || 'Merenje', rows: [], src: null }; out.push(by[k]); }
      by[k].rows.push(m); if (m.src && !by[k].src) by[k].src = m.src;
    }
    return out;
  }
  const mainWork = g => (g.rows[0].work || '').split(/ – |:/)[0].trim();
  const sumMain = g => { const u = {}; g.rows.filter(r => r.mode !== 'option').forEach(r => { u[r.unit] = (u[r.unit] || 0) + (Number(r.value) || 0); }); return Object.entries(u).map(([k, v]) => f2(v) + ' ' + k).join(' + ') || '—'; };

  function detail(jobId, key) {
    const g = groups(jobId).find(x => x.key === key); if (!g) return;
    const s = g.src || {}, parts = [];
    if (Array.isArray(s.surf) && !s.direct) {
      const on = s.surf.filter(x => x.on !== false && (N(x.a) || N(x.b)));
      if (on.length) parts.push('<h3>Površine</h3><div class="v31tbl">' + on.map(x => { const a = x.poly ? N(x.a) : N(x.a) * N(x.b); return `<div><span>${esc(x.name)}</span><small>${x.poly ? 'iz skice' : f2(N(x.a)) + ' × ' + f2(N(x.b)) + ' m'}</small><b>${f2(a)} m²</b></div>`; }).join('') + '</div>');
      const off = s.surf.filter(x => x.on === false).map(x => x.name);
      if (off.length) parts.push(`<p class="v31muted">Ne radi se: ${esc(off.join(', '))}</p>`);
    } else if (s.direct) parts.push(`<p class="v31muted">Površine upisane direktno u m².</p>`);
    else if (N(s.l) && N(s.w)) parts.push(`<p class="v31muted">Mere: ${f2(N(s.l))} × ${f2(N(s.w))}${N(s.h) ? ' × ' + f2(N(s.h)) : ''} m</p>`);
    const ops = (s.open || []).filter(o => N(o.w) && N(o.h));
    if (ops.length) parts.push('<h3>Oduzeti otvori</h3><div class="v31tbl">' + ops.map(o => `<div><span>${esc(o.t || o.name || 'Otvor')}${(Number(o.n) || 1) > 1 ? ' × ' + o.n : ''}</span><small>${f2(N(o.w))} × ${f2(N(o.h))} m</small><b>−${f2(N(o.w) * N(o.h) * (Number(o.n) || 1))} m²</b></div>`).join('') + '</div>');
    parts.push('<h3>Za obračun</h3><div class="v31tbl">' + g.rows.map(r => `<div><span>${esc(r.mode === 'option' ? (r.note || r.work) : r.work)}</span><small></small><b>${f2(r.value)} ${esc(r.unit)}</b></div>`).join('') + '</div>');
    const d = document.createElement('dialog'); d.className = 'v31dlg';
    d.innerHTML = `<div class="v31dh"><div><small>${esc(mainWork(g))}</small><h2>${esc(g.room)}</h2></div><button type="button" class="v31x" aria-label="Zatvori">✕</button></div><div class="v31db">${parts.join('')}</div>`;
    document.body.append(d); d.querySelector('.v31x').onclick = () => d.close(); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.showModal();
  }
  window.twMeasureDetail = detail;

  function measureSection(j) {
    const sec = [...document.querySelectorAll('.v20job .v20sec')].find(x => /^Merenja/.test((x.querySelector('h2') || {}).textContent || ''));
    if (!sec) return;
    const G = groups(j.id); if (!G.length) return;
    const rows = sec.querySelector('.v20rows'); if (!rows) return;
    rows.innerHTML = G.map(g => `<button class="v20row v31mrow" onclick="twMeasureDetail(${q(j.id)},${q(g.key)})"><span><b>${esc(g.room)}</b><small>${esc(mainWork(g))}${g.rows.length > 1 ? ' · ' + g.rows.length + ' stavke' : ''}</small></span><strong>${sumMain(g)}</strong><i class="v31chev">›</i></button>`).join('');
  }

  // završen posao: pregled urađenog na vrhu
  function doneSummary(j) {
    if (j.status !== 'Završeno' || document.querySelector('.v31done')) return;
    const head = document.querySelector('.v20job .v20head'); if (!head) return;
    const G = groups(j.id), byWork = {};
    for (const g of G) for (const r of g.rows) { if (r.mode === 'option') continue; const w = (r.work || '').trim(); const k = w + '|' + r.unit; (byWork[k] = byWork[k] || { w, u: r.unit, v: 0, rooms: new Set() }).v += Number(r.value) || 0; byWork[k].rooms.add(g.room); }
    const W = Object.values(byWork);
    const mats = (j.materials || []).filter(m => m.mat);
    const span = [date(j.start), date(j.finished || j.due)].filter(Boolean).join(' – ');
    const cc = j.currency || db.settings.currency || 'EUR';
    const html = `<section class="v20sec v31done"><div class="v20sech"><h2>Šta je urađeno</h2>${span ? `<span class="v20sum2">${esc(span)}</span>` : ''}</div>
${W.length ? `<div class="v31tbl">${W.map(x => `<div><span>${esc(x.w)}</span><small>${esc([...x.rooms].join(', '))}</small><b>${f2(x.v)} ${esc(x.u)}</b></div>`).join('')}</div>` : `<p class="v31muted">${esc((j.works || [j.name]).join(', '))}</p>`}
${G.length ? `<p class="v31muted">Dodirni prostoriju u „Merenja“ za mere svake površine.</p>` : ''}
${mats.length ? `<h3>Materijal</h3><p class="v31muted">${mats.map(m => esc(m.name) + (N(m.qty) ? ' ' + f2(N(m.qty)).replace(',00', '') + ' ' + esc(m.unit || '') : '')).join(' · ')}${mats.some(m => m.byClient) ? ' (kupila mušterija)' : ''}</p>` : ''}
<div class="v31tbl"><div><span>Ugovoreno</span><small></small><b>${money(j.price, cc)}</b></div><div><span>Naplaćeno</span><small></small><b>${money(L.paidTotal(j.payments || []), cc)}</b></div></div></section>`;
    head.insertAdjacentHTML('afterend', html);
  }

  const render0 = render;
  render = function () {
    render0();
    if (page === 'Poslovi' && selected) { const j = db.jobs.find(x => x.id === selected); if (j) { measureSection(j); doneSummary(j); } }
  };

  // kalendar: prevlačenje levo/desno menja mesec
  let sx = null, sy = null;
  document.addEventListener('touchstart', e => { const g = e.target.closest && e.target.closest('.v22grid'); if (!g) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (sx == null || !window.v22cal) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) window.v22cal(dx < 0 ? 1 : -1);
  }, { passive: true });
  render();
})();
