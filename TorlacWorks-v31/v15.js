// TorlacWorks v15: nova početna, Cena posla i Raspored. Učitava se posle app.js i dodaje se kao poslednji sloj render-a.
(() => {
  const L = TorlacLogic;
  const DN = ['ned', 'pon', 'uto', 'sre', 'čet', 'pet', 'sub'];
  const MN = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
  const todayISO = () => L.toISO(new Date());
  const short = iso => { const d = L.fromISO(iso); return d ? DN[d.getDay()] + ', ' + d.getDate() + '. ' + MN[d.getMonth()] : ''; };
  const fmt = (n, d) => n.toFixed(d).replace('.', ',');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const clients = n => { const a = n % 10, b = n % 100; return (a >= 2 && a <= 4 && !(b >= 12 && b <= 14)) || (a === 1 && b !== 11) ? 'klijenta' : 'klijenata'; };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ruler = svg('<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>');

  // Obrazac za rad: polja "Početak radova" i "Radnih dana" u izmeni posla.
  if (!fields.jobs.some(f => f[0] === 'start'))
    fields.jobs.splice(fields.jobs.findIndex(f => f[0] === 'due') + 1, 0, ['start', 'Početak radova', 'date'], ['days', 'Radnih dana', 'number']);
  ['Cena', 'Raspored'].forEach(p => { if (!pages.includes(p)) pages.push(p); });

  /* ---------------- početna ---------------- */
  function owed() {
    const cur = db.settings.currency || 'EUR', by = {};
    for (const j of db.jobs) {
      const c = j.currency || cur, o = Math.max(0, (Number(j.price) || 0) - (Number(j.paid) || 0));
      if (o > 0) { (by[c] = by[c] || { sum: 0, who: new Set() }); by[c].sum += o; by[c].who.add(j.client || j.id); }
    }
    return { cur, by };
  }
  function renderHome() {
    const now = new Date(), h = now.getHours();
    const greet = h < 10 ? 'Dobro jutro' : h < 18 ? 'Dobar dan' : 'Dobro veče';
    const first = String(db.settings.person || '').trim().split(/\s+/)[0];
    const { cur, by } = owed();
    const main = by[cur] || { sum: 0, who: new Set() };
    const others = Object.keys(by).filter(c => c !== cur).map(c => money(by[c].sum, c)).join(' · ');
    const queue = db.jobs.filter(j => j.due && L.fromISO(j.due) && j.status !== 'Završeno').sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
    const rows = queue.map(j => {
      const d = L.fromISO(j.due);
      return `<button class="v15row" onclick="openJob('${j.id}')"><div class="v15day"><b>${d.getDate()}.</b><small>${MN[d.getMonth()]}</small></div><div class="v15main"><strong>${esc(j.name)}</strong><span>${esc(name(db.clients, j.client))} · ${esc(j.status)}</span><progress max="100" value="${progress(j)}" aria-label="Napredak radova"></progress></div></button>`;
    }).join('') || '<p class="v15empty">Nema poslova sa rokom. Dodaj rok kod posla da se pojavi ovde.</p>';
    const tiles = [
      [icon('Poslovi'), 'Poslovi', "go('Poslovi')"], [icon('Mušterije'), 'Mušterije', "go('Mušterije')"],
      [ruler, 'Brzo merenje', "go('Merenja')"], [icon('Kalkulator'), 'Cena posla', "go('Cena')"],
      [icon('Kalendar'), 'Raspored', "go('Raspored')"], [icon('Troškovi'), 'Novčanik', "go('Moj novčanik')"]
    ].map(([i, t, a]) => `<button onclick="${a}">${i}${t}</button>`).join('');
    $('app').innerHTML = `<div class="v15home"><div class="v15hero"><img src="hero.webp" alt="Kuća u izgradnji pri zalasku sunca"><div class="v15shade"></div>
<a class="v15brand" href="https://torlacsolutions.com" target="_blank" rel="noopener"><svg viewBox="36 20 238 324" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="24"><path d="M108 108V43.2H252V295.2"/><path d="M57.6 324V122.4H201.6V201.6L129.6 230.4V295.2H108V136.8"/></g></svg><span>Torlac<b>Works</b></span></a>
<div class="v15greet"><small>${esc(cap(now.toLocaleDateString('sr-Latn', { weekday: 'long', day: 'numeric', month: 'long' })))}</small><h1>${greet}${first ? ', ' + esc(first) : ''}</h1></div></div>
<div class="v15sheet"><button class="v15-primary v15new" onclick="edit('jobs')">Novi posao${svg('<path d="M12 5v14M5 12h14"/>')}</button>
<div class="v15owed"><div><small>Za naplatu</small><strong>${money(main.sum, cur)}</strong>${others ? `<small>+ ${esc(others)}</small>` : ''}</div><span>${main.who.size ? `kod ${main.who.size} ${clients(main.who.size)}` : 'ništa nije dugovano'}</span></div>
<h2>Na redu</h2>${rows}<div class="v15tiles">${tiles}</div><button class="v15link" onclick="go('Podešavanja')">Podešavanja</button></div></div>`;
  }

  /* ---------------- cena posla ---------------- */
  const KEEP = ['waste', 'matPrice', 'output', 'mode', 'rate', 'day', 'minDay'];
  let pc = null;
  function pcInit() {
    if (pc) return;
    pc = { len: '5', wid: '3.2', deduct: '', waste: '10', matPrice: '', output: '4', mode: 'm2', rate: '', fixed: '', day: '', minDay: '', start: '', ...(db.settings.pc || {}) };
    if (!pc.start || !L.fromISO(pc.start) || pc.start < todayISO()) pc.start = todayISO();
  }
  function planSvg(len, wid, area) {
    if (!(len > 0 && wid > 0)) return '<svg class="v15plan" viewBox="0 0 300 170" role="img" aria-label="Unesi dužinu i širinu"><rect x="40" y="30" width="220" height="118" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="6 5" stroke-width="2"/><text x="150" y="96" text-anchor="middle" font-size="13" fill="currentColor" fill-opacity=".6">Unesi dužinu i širinu</text></svg>';
    const sc = Math.min(220 / len, 118 / wid), w = len * sc, h = wid * sc, x = 150 - w / 2, y = 30 + (118 - h) / 2;
    return `<svg class="v15plan" viewBox="0 0 300 170" role="img" aria-label="Tlocrt ${fmt(len, 2)} sa ${fmt(wid, 2)} metra, ${fmt(area, 2)} kvadrata"><defs><pattern id="v15t" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#F28A1E" stroke-opacity=".4"/></pattern></defs>
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#v15t)" stroke="currentColor" stroke-width="2"/>
<path d="M${x} ${y - 12}H${x + w}M${x} ${y - 17}v10M${x + w} ${y - 17}v10M${x - 14} ${y}V${y + h}M${x - 19} ${y}h10M${x - 19} ${y + h}h10" stroke="currentColor" fill="none" stroke-width="1.2"/>
<g font-size="11" text-anchor="middle" fill="currentColor" stroke="var(--v-bg)" stroke-width="4" style="paint-order:stroke"><text x="150" y="${y - 18}">${fmt(len, 2)} m</text><text transform="translate(${x - 22} ${y + h / 2}) rotate(-90)">${fmt(wid, 2)} m</text><text x="150" y="${y + h / 2 + 6}" font-size="20" font-weight="700" fill="var(--v-accent-ink)">${fmt(area, 2)} m²</text></g></svg>`;
  }
  function outHtml(r) {
    const days = r.days === 1 ? '1 dan' : r.days + ' dana';
    return `<svg class="v15ruler" aria-hidden="true"><defs><pattern id="v15k" width="8" height="14" patternUnits="userSpaceOnUse"><path d="M0 14V9M4 14V11" stroke="#F28A1E" stroke-width="1.2"/></pattern></defs><rect width="100%" height="14" fill="url(#v15k)"/></svg>
<div class="in"><small>Cena za klijenta</small><div class="big">${money(r.total)}</div>
<div class="pair"><div><small>Materijal</small><b>${money(r.material)}</b></div><div><small>Rad</small><b>${money(r.labor)}</b></div></div>
<div class="pair"><div><small>Po m²</small><b>${money(r.perM2)}</b></div><div><small>Rad po danu${r.days ? ' (' + days + ')' : ''}</small><b>${money(r.perDay)}</b></div></div>
${r.qty ? `<div class="v15when">Potrebno materijala sa otpadom: ${fmt(r.qty, 2)} m²</div>` : ''}
${r.lowDay ? `<div class="v15warn">Rad po danu je ispod ${money(L.parseNum(pc.minDay))}. Proveri cenu.</div>` : ''}
${r.endISO ? `<div class="v15when">Početak ${short(r.startISO)} · završetak ${short(r.endISO)}</div>` : ''}</div>`;
  }
  function pcUpdate() {
    const r = L.priceJob(pc);
    $('pcPlan').innerHTML = planSvg(L.parseNum(pc.len), L.parseNum(pc.wid), r.area);
    $('pcOut').innerHTML = outHtml(r);
  }
  window.v15pcIn = el => { pc[el.dataset.k] = el.value; pcUpdate(); };
  window.v15pcSave = () => { db.settings.pc = Object.fromEntries(KEEP.map(k => [k, pc[k]])); save(); };
  window.v15pcMode = m => { pc.mode = m; window.v15pcSave(); render(); };
  window.v15pcShare = () => {
    const r = L.priceJob(pc);
    const text = [`Obračun: ${fmt(L.parseNum(pc.len), 2)} × ${fmt(L.parseNum(pc.wid), 2)} m = ${fmt(r.area, 2)} m²`, `Materijal: ${money(r.material)}`, `Rad: ${money(r.labor)}`, `Ukupno: ${money(r.total)}`, r.endISO ? `Radovi: ${short(r.startISO)} do ${short(r.endISO)}` : ''].filter(Boolean).join('\n');
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => alert('Rezime je kopiran.'), () => alert('Kopiranje nije uspelo.'));
  };
  function renderPrice() {
    pcInit();
    const cur = db.settings.currency || 'EUR';
    const f = (k, label, ph) => `<label class="v15field">${label}<input type="text" inputmode="decimal" autocomplete="off" data-k="${k}" value="${esc(pc[k])}" placeholder="${ph || ''}" oninput="v15pcIn(this)" onchange="v15pcSave()"></label>`;
    const modeField = pc.mode === 'fixed' ? f('fixed', `Rad ukupno (${cur})`) : pc.mode === 'day' ? f('day', `Dnevnica (${cur})`) : f('rate', `Rad po m² (${cur})`);
    const seg = [['m2', 'Po m²'], ['fixed', 'Đuture'], ['day', 'Po danu']].map(([k, t]) => `<button type="button" aria-pressed="${pc.mode === k}" onclick="v15pcMode('${k}')">${t}</button>`).join('');
    $('app').innerHTML = `<div class="v15page"><h1>Cena posla</h1><div id="pcPlan"></div>
<div class="v15grid2">${f('len', 'Dužina (m)')}${f('wid', 'Širina (m)')}${f('deduct', 'Oduzmi otvore (m²)')}${f('waste', 'Otpad (%)')}</div>
<div class="v15grid2" style="margin-top:10px">${f('matPrice', `Materijal (${cur} po m²)`)}${modeField}</div>
<div class="v15seg" role="group" aria-label="Način obračuna rada">${seg}</div>
<div class="v15grid2">${f('output', 'Učinak (m² dnevno)')}<label class="v15field">Početak radova<input type="date" data-k="start" value="${esc(pc.start)}" oninput="v15pcIn(this)"></label></div>
<div class="v15grid2" style="margin-top:10px">${f('minDay', `Upozori ako je rad po danu ispod (${cur})`)}</div>
<div class="v15out" id="pcOut"></div>
<button class="v15-primary" style="width:100%" onclick="v15pcShare()">Pošalji rezime</button></div>`;
    pcUpdate();
  }

  /* ---------------- raspored ---------------- */
  let planOff = 0;
  function spans() {
    return db.jobs.filter(j => j.status !== 'Završeno').map(j => {
      const n = Number(j.days);
      if (j.start && L.fromISO(j.start) && n >= 1) return { j, s: L.toISO(L.nextWorkday(L.fromISO(j.start))), e: L.addWorkdays(j.start, n), exact: true };
      if (j.due && L.fromISO(j.due)) return { j, s: j.due, e: j.due, exact: false };
      return null;
    }).filter(Boolean);
  }
  window.v15planMove = d => { planOff = d === 0 ? 0 : planOff + d; render(); };
  function renderPlan() {
    const all = spans(), exact = all.filter(x => x.exact), today = todayISO();
    const t = new Date(); t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + planOff * 7);
    const iso = Array.from({ length: 14 }, (_, i) => { const d = new Date(t); d.setDate(d.getDate() + i); return L.toISO(d); });
    const free = L.freeFrom(exact.map(x => ({ s: x.s, e: x.e })), today);
    const clashes = [];
    for (let i = 0; i < exact.length; i++) for (let k = i + 1; k < exact.length; k++)
      if (L.overlaps(exact[i], exact[k])) clashes.push(`${esc(exact[i].j.name)} i ${esc(exact[k].j.name)}`);
    const heads = 'PUSČPSN'.repeat(2).split('').map(c => `<span>${c}</span>`).join('');
    const nums = iso.map((s, i) => `<b class="${i % 7 >= 5 ? 'we' : ''} ${s === today ? 'today' : ''}">${+s.slice(8)}</b>`).join('');
    const bars = all.filter(x => x.e >= iso[0] && x.s <= iso[13]).map(x => {
      const a = x.s <= iso[0] ? 1 : iso.indexOf(x.s) + 1, b = x.e >= iso[13] ? 14 : iso.indexOf(x.e) + 1;
      const cls = x.j.status === 'U toku' ? 'run' : x.j.status === 'Pauzirano' ? 'pause' : 'offer';
      return `<button class="v15bar ${cls}" style="grid-column:${a} / ${b + 1}" onclick="openJob('${x.j.id}')">${esc(x.j.name)}<span>${esc(name(db.clients, x.j.client))}</span></button>`;
    }).join('');
    const label = `${+iso[0].slice(8)}. ${MN[+iso[0].slice(5, 7) - 1]} – ${+iso[13].slice(8)}. ${MN[+iso[13].slice(5, 7) - 1]}`;
    $('app').innerHTML = `<div class="v15page"><h1>Raspored</h1><div class="v15free"><small>Slobodan od</small><strong>${short(free)}</strong></div>
<div class="v15weeknav"><button onclick="v15planMove(-1)" aria-label="Prethodne dve nedelje">‹</button><button onclick="v15planMove(0)">${label}</button><button onclick="v15planMove(1)" aria-label="Sledeće dve nedelje">›</button></div>
<div class="v15cal" aria-hidden="true">${heads}${nums}</div>
<div class="v15bars">${bars}</div>
${clashes.length ? `<div class="v15clash">Preklapanje: ${clashes.slice(0, 2).join('; ')}</div>` : ''}
<p class="v15note">${all.length ? 'Sivo su vikendi. Rad se broji samo radnim danima. Posao bez početka i broja dana prikazan je samo na dan roka.' : 'Još nema poslova sa rokom. Otvori posao, pritisni Izmeni i upiši početak radova i broj radnih dana.'}</p></div>`;
  }

  const previous = render;
  render = function () {
    previous();
    if (page === 'Pregled') renderHome();
    else if (page === 'Cena') renderPrice();
    else if (page === 'Raspored') renderPlan();
  };
  render();
})();
