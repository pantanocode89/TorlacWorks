// Pure business logic (no DOM, no storage) so it can be tested in Node and reused by the app.
(function (root) {
  const CURRENCIES = ['EUR', 'RSD', 'BAM', 'CHF'];
  const ID = /^[A-Za-z0-9_-]{1,64}$/;

  // Same formula the calculator always used; only moved out of the DOM code.
  function calcMaterial(v) {
    const n = x => { x = Number(x); return Number.isFinite(x) && x > 0 ? x : 0; };
    const area = Math.max(0, n(v.len) * n(v.wid) - n(v.deduct));
    const vol = area * n(v.depth) / 100;
    const q = (n(v.depth) ? vol : area) * (1 + n(v.waste) / 100);
    return { area, vol, q, unit: n(v.depth) ? 'm³' : 'm²', material: q * n(v.mat), labor: area * n(v.labor) };
  }

  const isId = x => (typeof x === 'string' && ID.test(x)) || (typeof x === 'number' && Number.isFinite(x));
  const isNum = x => typeof x === 'number' && Number.isFinite(x);
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

  // A backup file is untrusted input: ids end up inside onclick="..." attributes and
  // currencies go to Intl.NumberFormat, so reject anything that could break or abuse them.
  function validateBackup(d) {
    const bad = error => ({ ok: false, error });
    if (!isObj(d)) return bad('Kopija nije objekat.');
    for (const k of ['jobs', 'clients', 'sites', 'expenses'])
      if (!Array.isArray(d[k])) return bad('Nedostaje lista: ' + k);
    if (d.measurements !== undefined && !Array.isArray(d.measurements)) return bad('Neispravna lista merenja.');
    if (!isObj(d.settings)) return bad('Nedostaju podešavanja.');
    if (d.settings.currency !== undefined && !CURRENCIES.includes(d.settings.currency)) return bad('Nepoznata valuta.');
    const lists = ['jobs', 'clients', 'sites', 'expenses', 'measurements'];
    for (const k of lists) {
      for (const r of d[k] || []) {
        if (!isObj(r) || !isId(r.id)) return bad('Neispravan zapis u listi ' + k + '.');
        for (const ref of ['client', 'site', 'job'])
          if (r[ref] !== undefined && r[ref] !== '' && !isId(r[ref])) return bad('Neispravna veza u listi ' + k + '.');
        if (r.currency !== undefined && r.currency !== '' && !CURRENCIES.includes(r.currency)) return bad('Nepoznata valuta u zapisu.');
      }
    }
    if (d.drafts !== undefined) {
      if (!Array.isArray(d.drafts)) return bad('Neispravna lista nacrta.');
      for (const r of d.drafts) if (!isObj(r) || !isId(r.id) || !isObj(r.data)) return bad('Neispravan nacrt.');
    }
    for (const j of d.jobs) for (const f of ['price', 'paid']) if (j[f] !== undefined && !isNum(j[f])) return bad('Neispravan iznos u poslu.');
    for (const j of d.jobs) {
      if (j.payments === undefined) continue;
      if (!Array.isArray(j.payments)) return bad('Neispravna lista uplata.');
      for (const p of j.payments) if (!isObj(p) || !isId(p.id) || !isNum(p.amount) || (p.date !== undefined && typeof p.date !== 'string')) return bad('Neispravna uplata.');
    }
    for (const k of ['person', 'name', 'phone', 'email', 'address', 'pib'])
      if (d.settings[k] !== undefined && typeof d.settings[k] !== 'string') return bad('Neispravan profil firme.');
    for (const e of d.expenses) if (e.amount !== undefined && !isNum(e.amount)) return bad('Neispravan iznos troška.');
    for (const m of d.measurements || []) {
      if (!isNum(m.value)) return bad('Neispravna vrednost merenja.');
      if (m.unit !== undefined && typeof m.unit !== 'string') return bad('Neispravna jedinica merenja.');
    }
    return { ok: true };
  }

  // Telefon za otkrivanje duplikata: samo cifre, 00381/381/+381 -> 0...
  function normPhone(p) {
    let d = String(p == null ? '' : p).replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('381')) d = '0' + d.slice(3);
    return d.length >= 6 ? d : '';
  }
  const extra = { normPhone };
  // ---- v15: cena posla i raspored (čista logika, bez DOM-a) ----
  const pad = n => String(n).padStart(2, '0');
  const toISO = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function fromISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  // ---- v22: radni dani = pon–sub; ne radi se nedeljom i praznicima (državni + crveno slovo SPC) ----
  // v24: podrazumevano se NE preskače ništa — majstor sam upisuje dane (npr. 1–9. jan, a 7. jan ne radi).
  const WORK = { skipHolidays: false, skipSundays: false };
  function setWorkRules(o) { Object.assign(WORK, o || {}); HCACHE.clear(); }
  // Pravoslavni Vaskrs (julijanski računski, + 13 dana za 1900–2099)
  function orthodoxEaster(y) {
    const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7;
    const m = Math.floor((d + e + 114) / 31), day = ((d + e + 114) % 31) + 1;
    const dt = new Date(y, m - 1, day); dt.setDate(dt.getDate() + 13); return dt;
  }
  const CHURCH = [['01-07', 'Božić'], ['01-08', 'Sabor Presvete Bogorodice'], ['01-09', 'Sveti Stefan (Stevanjdan)'], ['01-14', 'Sveti Vasilije Veliki (Mali Božić)'],
    ['01-19', 'Bogojavljenje'], ['01-20', 'Sveti Jovan (Jovanjdan)'], ['01-27', 'Sveti Sava'], ['02-15', 'Sretenje Gospodnje'], ['04-07', 'Blagovesti'],
    ['05-06', 'Đurđevdan'], ['05-22', 'Prenos moštiju Svetog Nikole'], ['06-28', 'Vidovdan'], ['07-07', 'Ivanjdan'], ['07-12', 'Petrovdan'],
    ['08-02', 'Ilindan'], ['08-19', 'Preobraženje'], ['08-28', 'Velika Gospojina'], ['09-11', 'Usekovanje glave Svetog Jovana'], ['09-21', 'Mala Gospojina'],
    ['09-27', 'Krstovdan'], ['10-14', 'Pokrov Presvete Bogorodice'], ['10-27', 'Sveta Petka'], ['11-08', 'Mitrovdan'], ['11-21', 'Aranđelovdan'],
    ['12-04', 'Vavedenje'], ['12-19', 'Sveti Nikola']];
  const STATE_GROUPS = [[['01-01', 'Nova godina'], ['01-02', 'Nova godina (drugi dan)']], [['02-15', 'Dan državnosti'], ['02-16', 'Dan državnosti (drugi dan)']],
    [['05-01', 'Praznik rada'], ['05-02', 'Praznik rada (drugi dan)']], [['11-11', 'Dan primirja']]];
  const HCACHE = new Map();
  function holidaysOf(y) {
    if (HCACHE.has(y)) return HCACHE.get(y);
    const out = {}, add = (iso, name, kind) => { const o = out[iso]; if (o) { if (!o.name.includes(name)) o.name += ' · ' + name; if (kind === 'state') o.state = true; } else out[iso] = { name, state: kind === 'state', church: kind === 'church' }; if (kind === 'church') out[iso].church = true; };
    for (const [md, n] of CHURCH) add(y + '-' + md, n, 'church');
    add(y + '-01-07', 'Božić', 'state');
    for (const g of STATE_GROUPS) {
      for (const [md, n] of g) add(y + '-' + md, n, 'state');
      // zakon: ako praznik pada u nedelju, ne radi se prvog narednog radnog dana
      if (g.some(([md]) => fromISO(y + '-' + md).getDay() === 0)) {
        const d = fromISO(y + '-' + g[g.length - 1][0]); do d.setDate(d.getDate() + 1); while (d.getDay() === 0);
        add(toISO(d), 'Neradni dan (' + g[0][1] + ')', 'state');
      }
    }
    const E = orthodoxEaster(y), rel = k => { const d = new Date(E); d.setDate(d.getDate() + k); return toISO(d); };
    add(rel(-7), 'Cveti', 'church'); add(rel(-2), 'Veliki petak', 'state'); add(rel(-1), 'Velika subota', 'state');
    add(rel(0), 'Vaskrs', 'state'); add(rel(1), 'Vaskršnji ponedeljak', 'state'); add(rel(39), 'Spasovdan', 'church'); add(rel(49), 'Duhovi (Trojice)', 'church');
    HCACHE.set(y, out); return out;
  }
  function holidayInfo(iso) { const d = fromISO(iso); return d ? holidaysOf(d.getFullYear())[iso] || null : null; }
  const isWorkday = d => !(WORK.skipSundays && d.getDay() === 0) && !(WORK.skipHolidays && holidaysOf(d.getFullYear())[toISO(d)]);
  function nextWorkday(d) { const x = new Date(d); while (!isWorkday(x)) x.setDate(x.getDate() + 1); return x; }
  // Dan 1 je prvi radni dan od početka (uključujući i sam početak). Nedelje i praznici se ne broje.
  function addWorkdays(startISO, days) {
    const s = fromISO(startISO), n = Math.ceil(Number(days));
    if (!s || !(n >= 1)) return null;
    const d = nextWorkday(s); let left = n - 1;
    while (left > 0) { d.setDate(d.getDate() + 1); if (isWorkday(d)) left--; }
    return toISO(d);
  }
  function nextFree(endISO) { const e = fromISO(endISO); e.setDate(e.getDate() + 1); return toISO(nextWorkday(e)); }
  function parseNum(v) {
    if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : 0;
    const n = Number(String(v == null ? '' : v).trim().replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  // mode: 'm2' (cena rada po m²), 'fixed' (đuture), 'day' (dnevnica × broj dana)
  function priceJob(v) {
    const base = calcMaterial({ len: parseNum(v.len), wid: parseNum(v.wid), deduct: parseNum(v.deduct), depth: 0, waste: parseNum(v.waste), mat: parseNum(v.matPrice), labor: 0 });
    const area = base.area, material = base.material;
    const output = parseNum(v.output);
    const days = area > 0 ? Math.max(1, output > 0 ? Math.ceil(area / output) : 1) : 0;
    const labor = v.mode === 'fixed' ? parseNum(v.fixed) : v.mode === 'day' ? days * parseNum(v.day) : area * parseNum(v.rate);
    const total = material + labor;
    const startISO = fromISO(v.start) ? toISO(nextWorkday(fromISO(v.start))) : null;
    const endISO = startISO && days ? addWorkdays(startISO, days) : null;
    const minDay = parseNum(v.minDay), perDay = days ? labor / days : 0;
    return { area, qty: base.q, material, labor, total, days, perM2: area ? total / area : 0, perDay,
      lowDay: minDay > 0 && days > 0 && perDay < minDay, startISO, endISO };
  }

  // ---- v18: procena materijala (PROCENA, ne inženjerska specifikacija) ----
  const up1 = x => Math.ceil(x * 10 - 1e-9) / 10;
  const num = (v, d) => { const n = parseNum(v); return n > 0 ? n : d; };
  function materialKind(work) {
    const w = String(work || '').toLowerCase();
    if (/gletov/.test(w)) return 'glet';
    if (/mre[žz]ic|armir|lepak/.test(w) && !/keram|plo[čc]/.test(w)) return 'armiranje';
    if (/fasad|demit|izolac|stiropor|termo/.test(w)) return 'fasada';
    if (/krov|crep/.test(w)) return 'krov';
    if (/moler|kre[čc]/.test(w)) return 'moleraj';
    if (/keram|plo[čc]/.test(w)) return 'keramika';
    if (/gips|suva/.test(w)) return 'gips';
    if (/pod|laminat|parket/.test(w)) return 'podovi';
    return '';
  }
  function materialEstimate(kind, o) {
    const area = parseNum(o.area), waste = o.waste === '' || o.waste == null ? 10 : Math.max(0, Number(String(o.waste).replace(',', '.')) || 0), k = 1 + waste / 100;
    if (!area) return [];
    if (kind === 'moleraj') {
      const coats = num(o.coats, 2), cov = num(o.coverage, 10);
      return [{ key: 'boja', name: 'Boja', qty: up1(area * coats / cov * k), unit: 'l' }];
    }
    if (kind === 'keramika') {
      const tw = num(o.tw, 30), th = num(o.th, 60), pack = num(o.pack, 1.44), need = area * k;
      return [
        { key: 'plocice', name: 'Pločice', qty: Math.ceil(need / pack - 1e-9), unit: 'pak', note: Math.ceil(need / (tw * th / 10000) - 1e-9) + ' kom' },
        { key: 'lepak', name: 'Lepak (kesa 25 kg)', qty: Math.ceil(area * 5 / 25 - 1e-9), unit: 'kesa' },
        { key: 'fuga', name: 'Fuga', qty: up1(area * 0.5), unit: 'kg' }];
    }
    if (kind === 'gips') {
      const board = num(o.board, 3), layers = num(o.layers, 1), sides = num(o.sides, 1), a = area * layers * sides * k;
      return [
        { key: 'ploce', name: 'Gips ploče', qty: Math.ceil(a / board - 1e-9), unit: 'kom' },
        { key: 'sraf', name: 'Šrafovi (procena)', qty: Math.ceil(area * layers * sides * 15), unit: 'kom' }];
    }
    if (kind === 'armiranje') return [
      { key: 'lepak', name: 'Lepak za armiranje (25 kg)', qty: Math.ceil(area * 4.5 * k / 25 - 1e-9), unit: 'kesa', note: '~4,5 kg/m² (jedan sloj sa mrežicom)' },
      { key: 'mreza', name: 'Mrežica', qty: up1(area * 1.1), unit: 'm²', note: 'sa preklopom 10 cm' },
      { key: 'ugao', name: 'Ugaoni profil sa mrežicom', qty: 0, unit: 'm', note: 'upiši dužinu ivica' }].filter(x => x.qty > 0 || x.key === 'ugao');
    if (kind === 'glet') return [{ key: 'glet', name: 'Glet masa (25 kg)', qty: Math.ceil(area * 1.2 * k / 25 - 1e-9), unit: 'kesa', note: 'dva sloja, ~1,2 kg/m²' }];
    if (kind === 'fasada') return [
      { key: 'ploce', name: 'Stiropor / izolacione ploče', qty: up1(area * k), unit: 'm²' },
      { key: 'lepak', name: 'Lepak za fasadu (25 kg)', qty: Math.ceil(area * 9 / 25 - 1e-9), unit: 'kesa', note: 'lepljenje + armiranje, ~9 kg/m²' },
      { key: 'mreza', name: 'Mrežica', qty: up1(area * 1.1), unit: 'm²' },
      { key: 'tipli', name: 'Tiplovi', qty: Math.ceil(area * 6), unit: 'kom' },
      { key: 'malter', name: 'Završni malter (25 kg)', qty: Math.ceil(area * 2.5 / 25 - 1e-9), unit: 'kesa' }];
    if (kind === 'krov') return [
      { key: 'crep', name: 'Crep', qty: Math.ceil(area * 12 * k), unit: 'kom', note: 'procena ~12 kom/m², zavisi od modela' },
      { key: 'folija', name: 'Paropropusna folija', qty: up1(area * 1.1), unit: 'm²' },
      { key: 'letve', name: 'Letve', qty: Math.ceil(area * 3.3), unit: 'm' }];
    if (kind === 'podovi') {
      const pack = num(o.pack, 2.2);
      return [
        { key: 'pod', name: 'Laminat / parket', qty: Math.ceil(area * k / pack - 1e-9), unit: 'pak' },
        { key: 'podloga', name: 'Podloga', qty: Math.ceil(area), unit: 'm²' }];
    }
    return [];
  }
  const overlaps = (a, b) => a.s <= b.e && b.s <= a.e;
  function freeFrom(spans, todayISO) {
    const live = spans.filter(x => x.e >= todayISO);
    if (!live.length) return toISO(nextWorkday(fromISO(todayISO)));
    return nextFree(live.reduce((m, x) => (x.e > m ? x.e : m), live[0].e));
  }
  Object.assign(extra, { materialKind, materialEstimate, toISO, fromISO, isWorkday, nextWorkday, addWorkdays, nextFree, parseNum, priceJob, overlaps, freeFrom });

  // ---- v20: uplate sa datumom, mesečni pregled, datumi ----
  const PAY_TYPES = ['Avans', 'Delimična uplata', 'Završna uplata', 'Povraćaj'];
  const LEGACY_PAY = 'Ranije evidentirano';
  const MN = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'avg', 'sep', 'okt', 'nov', 'dec'];
  const DN = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota'];
  // Povraćaj umanjuje uplaćeno; iznos se uvek čuva kao pozitivan broj.
  const paySign = p => (p && p.type === 'Povraćaj' ? -1 : 1);
  function paidTotal(payments) {
    return Math.round((payments || []).reduce((s, p) => s + paySign(p) * (Number(p && p.amount) || 0), 0) * 100) / 100;
  }
  // Neporušavajuća migracija: postojeći "paid" postaje jedna uplata bez datuma.
  function migratePayments(job) {
    if (Array.isArray(job.payments)) return job.payments;
    const paid = Number(job.paid) || 0;
    return paid > 0 ? [{ id: 'p0', amount: Math.round(paid * 100) / 100, date: '', type: LEGACY_PAY, method: '' }] : [];
  }
  // Poslednjih n meseci zaključno sa mesecem datuma endISO. Uplate bez datuma idu u "undated".
  function monthSeries(jobs, expenses, currency, endISO, n) {
    const end = fromISO(endISO) || new Date(), out = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
      out.push({ key: d.getFullYear() + '-' + pad(d.getMonth() + 1), label: MN[d.getMonth()], paid: 0, cost: 0, net: 0 });
    }
    const at = k => out.find(m => m.key === k);
    let undated = 0;
    for (const j of jobs || []) {
      if ((j.currency || currency) !== currency) continue;
      for (const p of migratePayments(j)) {
        const v = paySign(p) * (Number(p.amount) || 0);
        if (!fromISO(p.date)) { undated += v; continue; }
        const m = at(p.date.slice(0, 7)); if (m) m.paid += v;
      }
    }
    for (const e of expenses || []) {
      if ((e.currency || currency) !== currency || !fromISO(e.date)) continue;
      const m = at(e.date.slice(0, 7)); if (m) m.cost += Number(e.amount) || 0;
    }
    for (const m of out) { m.paid = Math.round(m.paid * 100) / 100; m.cost = Math.round(m.cost * 100) / 100; m.net = Math.round((m.paid - m.cost) * 100) / 100; }
    return { months: out, undated: Math.round(undated * 100) / 100 };
  }
  function daysBetween(aISO, bISO) {
    const a = fromISO(aISO), b = fromISO(bISO);
    return a && b ? Math.round((b - a) / 864e5) : 0;
  }
  // "7. dec" / "pon, 7. dec"
  function shortDate(iso, withDay) {
    const d = fromISO(iso); if (!d) return '';
    return (withDay ? DN[d.getDay()].slice(0, 3) + ', ' : '') + d.getDate() + '. ' + MN[d.getMonth()];
  }
  // Brzi izbor datuma za majstora: danas, sutra, sledeći ponedeljak (ako nije sutra).
  function datePresets(todayISO) {
    const t = fromISO(todayISO); if (!t) return [];
    const add = k => { const d = new Date(t); d.setDate(d.getDate() + k); return toISO(d); };
    const out = [{ label: 'Danas', iso: todayISO }, { label: 'Sutra', iso: add(1) }];
    const toMon = ((8 - t.getDay()) % 7) || 7;
    if (toMon > 1) out.push({ label: 'Ponedeljak', iso: add(toMon) });
    out.push({ label: 'Za 2 nedelje', iso: add(14) });
    return out;
  }
  // tel/sms/viber: samo cifre i vodeći +; srpski 06x broj dobija +381 za Viber.
  function dialable(p) { return String(p == null ? '' : p).replace(/[^0-9+]/g, '').replace(/(?!^)\+/g, ''); }
  function viberNumber(p) {
    let d = dialable(p);
    if (d.startsWith('00')) d = '+' + d.slice(2);
    else if (d.startsWith('0')) d = '+381' + d.slice(1);
    else if (d && !d.startsWith('+')) d = '+' + d;
    return d.length >= 8 ? d : '';
  }
  // ---- v21: mere po vrsti radova ----
  // Profil određuje koja polja majstor vidi u koraku Mere.
  function measureProfile(work) {
    const w = String(work || '').toLowerCase();
    if (/gips|suva|knauf|rigips/.test(w)) return 'gips';
    if (/moler|kre[čc]|glet|boj[ea]nj|farb|malter|zidn[ae] tapet|tapet/.test(w)) return 'room';
    if (/keram|plo[čc]|kamen|mozaik/.test(w)) return 'tile';
    if (/pod|laminat|parket|estrih|ko[šs]uljic|hidroizol|epoks|vinil/.test(w)) return 'floor';
    if (/fasad|izolac|demit|stiropor|mre[žz]ic|armir|lepak|termo|kulir|zidanj|zidar/.test(w)) return 'facade';
    if (/krov|crep|lim |limar|oluk/.test(w)) return 'roof';
    if (/elektr|struj/.test(w)) return 'count-elektro';
    if (/vodo|kanaliz|sanit/.test(w)) return 'count-vodo';
    if (/stolar|prozor|vrata/.test(w)) return 'count-stolarija';
    return 'qty';
  }
  const COUNT_ITEMS = {
    'count-elektro': ['Utičnica', 'Prekidač', 'Rasvetno mesto', 'Razvodna tabla', 'Utičnica za šporet', 'Internet / TV priključak'],
    'count-vodo': ['Izlivno mesto', 'WC šolja', 'Lavabo', 'Tuš / kada', 'Bojler', 'Sudopera', 'Ventil'],
    'count-stolarija': ['Prozor', 'Balkonska vrata', 'Sobna vrata', 'Ulazna vrata', 'Roletna', 'Komarnik']
  };
  const OPENINGS = [['Vrata', 0.9, 2.05], ['Prozor', 1.2, 1.4], ['Balkonska vrata', 0.9, 2.2], ['Garažna vrata', 2.5, 2.2]];
  const r2 = n => Math.round(n * 100) / 100;
  const fc = n => r2(n).toFixed(2).replace('.', ',');
  // Površine jedne prostorije. o: {l, w, h, tileH, ceil, walls:[a,b,c,d], floor, openings:[{w,h}]}
  // Rezultat: delovi za prikaz i redovi (work-sufiks, jedinica, količina) za cenu.
  // v23: svaka površina ima svoje mere. surfaces: [{kind:'flat'|'wall', name, on, a, b}]
  // flat = plafon/pod (dužina × širina), wall = zid (širina × visina).
  const SURF_PROFILES = ['room', 'gips', 'tile', 'facade'];
  function surfaceCalc(profile, o) {
    const S = o.surfaces.map((x, i) => ({ ...x, i, a: Number(x.a) || 0, b: Number(x.b) || 0 }));
    const ops = (o.openings || []).filter(x => x && Number(x.w) > 0 && Number(x.h) > 0);
    const walls = S.filter(x => x.kind === 'wall'), flats = S.filter(x => x.kind !== 'wall');
    const wallsOn = walls.filter(x => x.on !== false && x.a > 0 && x.b > 0);
    const maxH = wallsOn.reduce((m, x) => Math.max(m, x.b), 0);
    const gross = wallsOn.reduce((t, x) => t + x.a * x.b, 0);
    const opArea = wallsOn.length ? ops.reduce((t, x) => t + x.w * (profile === 'tile' ? Math.min(x.h, maxH) : x.h), 0) : 0;
    const wallSum = Math.max(0, gross - opArea);
    const flat = flats.filter(x => x.on !== false).reduce((t, x) => t + x.a * x.b, 0);
    const parts = S.map(x => ({ key: 's' + x.i, label: x.name, value: r2(x.a * x.b), on: x.on !== false, dims: [x.a, x.b], kind: x.kind }));
    if (opArea) parts.push({ key: 'open', label: 'Otvori (oduzeto)', value: -r2(opArea), on: true });
    const rows = [];
    if (profile === 'gips') {
      if (flat > 0) rows.push({ suffix: ' – spušten plafon', unit: 'm²', value: r2(flat), note: 'plafon' });
      if (wallSum > 0) rows.push({ suffix: ' – obloga zidova', unit: 'm²', value: r2(wallSum), note: 'zidovi' });
    } else if (profile === 'tile') {
      if (flat > 0) rows.push({ suffix: '', unit: 'm²', value: r2(flat), note: 'pod' });
      if (wallSum > 0) rows.push({ suffix: ' (zidovi)', unit: 'm²', value: r2(wallSum), note: 'zidovi' });
    } else if (profile === 'facade') {
      if (wallSum > 0) rows.push({ suffix: '', unit: 'm²', value: r2(wallSum), note: `zidovi ${fc(wallSum)} m²` });
    } else if (wallSum + flat > 0) rows.push({ suffix: '', unit: 'm²', value: r2(wallSum + flat), note: `zidovi ${fc(wallSum)} + plafon ${fc(flat)} m²` });
    const f0 = flats[0] || { a: 0, b: 0 };
    return { parts, rows, total: r2(wallSum + (profile === 'facade' ? 0 : flat)),
      geo: { l: f0.a, w: f0.b, h: maxH, tileH: maxH, perim: walls.reduce((t, x) => t + x.a, 0), gross, flat, wallsOn: wallsOn.length } };
  }
  function roomCalc(profile, o) {
    if (Array.isArray(o.surfaces) && SURF_PROFILES.includes(profile)) return surfaceCalc(profile, o);
    const l = Number(o.l) || 0, w = Number(o.w) || 0, h = Number(o.h) || 0;
    const sel = o.walls || [true, true, true, true];
    const ops = (o.openings || []).filter(x => x && Number(x.w) > 0 && Number(x.h) > 0);
    const wallLen = [l, w, l, w];
    const anyWall = sel.some(Boolean);
    const parts = [], rows = [];
    if (profile === 'room' || profile === 'gips' || profile === 'facade') {
      const roomy = profile !== 'facade';
      const wallsH = h;
      const walls = wallLen.map((len, i) => (sel[i] ? len * wallsH : 0));
      const opArea = anyWall ? ops.reduce((s, x) => s + x.w * x.h, 0) : 0;
      const wallSum = Math.max(0, walls.reduce((a, b) => a + b, 0) - opArea);
      const ceil = roomy && o.ceil !== false ? l * w : 0;
      wallLen.forEach((len, i) => parts.push({ key: 'wall' + i, label: 'Zid ' + 'ABCD'[i], value: r2(sel[i] ? len * wallsH : 0), on: !!sel[i], dims: [len, wallsH] }));
      if (roomy) parts.unshift({ key: 'ceil', label: 'Plafon', value: r2(l * w), on: o.ceil !== false, dims: [l, w] });
      if (opArea) parts.push({ key: 'open', label: 'Otvori (oduzeto)', value: -r2(opArea), on: true });
      const total = r2(wallSum + ceil);
      if (profile === 'gips') {
        if (ceil > 0) rows.push({ suffix: ' – spušten plafon', unit: 'm²', value: r2(ceil), note: 'plafon' });
        if (wallSum > 0) rows.push({ suffix: ' – obloga zidova', unit: 'm²', value: r2(wallSum), note: 'zidovi' });
      } else if (total > 0) rows.push({ suffix: '', unit: 'm²', value: total, note: profile === 'room' ? `zidovi ${fc(wallSum)} + plafon ${fc(ceil)} m²` : `zidovi ${fc(wallSum)} m²` });
      return { parts, rows, total };
    }
    if (profile === 'tile') {
      const th = Number(o.tileH) || 0;
      const floor = o.floor !== false ? l * w : 0;
      const walls = wallLen.map((len, i) => (sel[i] && th ? len * th : 0));
      const opArea = th && anyWall ? ops.reduce((s, x) => s + x.w * Math.min(x.h, th), 0) : 0;
      const wallSum = Math.max(0, walls.reduce((a, b) => a + b, 0) - opArea);
      parts.push({ key: 'floor', label: 'Pod', value: r2(l * w), on: o.floor !== false, dims: [l, w] });
      wallLen.forEach((len, i) => parts.push({ key: 'wall' + i, label: 'Zid ' + 'ABCD'[i], value: r2(th ? len * th : 0), on: !!sel[i] && th > 0, dims: [len, th] }));
      if (opArea) parts.push({ key: 'open', label: 'Otvori (oduzeto)', value: -r2(opArea), on: true });
      if (floor > 0) rows.push({ suffix: '', unit: 'm²', value: r2(floor), note: 'pod' });
      if (wallSum > 0) rows.push({ suffix: ' (zidovi)', unit: 'm²', value: r2(wallSum), note: `zidovi do ${fc(th)} m` });
      return { parts, rows, total: r2(floor + wallSum) };
    }
    if (profile === 'floor') {
      const floor = l * w, doors = ops.reduce((s, x) => s + x.w, 0);
      const skirting = o.skirting === false ? 0 : Math.max(0, 2 * (l + w) - doors);
      parts.push({ key: 'floor', label: 'Pod', value: r2(floor), on: true, dims: [l, w] });
      if (skirting) parts.push({ key: 'skirt', label: 'Lajsne', value: r2(skirting), unit: 'm', on: true });
      if (floor > 0) rows.push({ suffix: '', unit: 'm²', value: r2(floor), note: 'pod' });
      if (skirting > 0) rows.push({ suffix: ' – lajsne', unit: 'm', value: r2(skirting), note: 'obim bez vrata' });
      return { parts, rows, total: r2(floor) };
    }
    if (profile === 'roof') {
      const n = Number(o.planes) || 1, area = l * w * n;
      parts.push({ key: 'roof', label: n + (n === 1 ? ' krovna ravan' : ' krovne ravni'), value: r2(area), on: true, dims: [l, w] });
      if (area > 0) rows.push({ suffix: '', unit: 'm²', value: r2(area), note: `${n} × ${fc(l)} × ${fc(w)} m` });
      return { parts, rows, total: r2(area) };
    }
    return { parts, rows, total: 0 };
  }
  // Dodatne stavke po vrsti radova: svaka postaje svoj red sa svojom cenom.
  // q(g, v) vraća količinu iz geometrije g; v je broj koji majstor upiše (za stavke sa poljem).
  const MEASURE_OPTIONS = {
    room: [['glet', 'Gletovanje', 'm²', g => g.net], ['strug', 'Struganje starog sloja', 'm²', g => g.net], ['podl', 'Podloga / impregnacija', 'm²', g => g.net],
      ['zast', 'Zaštita poda i nameštaja', 'm²', g => g.floor], ['ugao', 'Ugaone lajsne', 'm', g => g.h ? 4 * g.h : 0]],
    gips: [['pregr', 'Pregradni zid', 'm²', (g, v) => v * (g.h || 0), 'dužina (m)'], ['vuna', 'Izolacija (vuna)', 'm²', g => g.net], ['spoj', 'Bandažiranje i gletovanje spojeva', 'm²', g => g.net],
      ['ugao', 'Ugaone lajsne', 'm', g => g.h ? 4 * g.h : 0], ['rev', 'Revizioni otvor', 'kom', (g, v) => v, 'komada']],
    tile: [['sokla', 'Sokla', 'm', g => (g.wallsTiled ? 0 : Math.max(0, g.perim - g.doorsW))], ['hidro', 'Hidroizolacija', 'm²', g => g.floor],
      ['skid', 'Skidanje stare keramike', 'm²', g => g.net], ['lajs', 'Ugaone lajsne', 'm', g => (g.wallsTiled ? 4 * g.tileH : 0)], ['silik', 'Silikon (spojevi)', 'm', g => g.perim]],
    floor: [['izr', 'Izravnavanje (samonivelišuća masa)', 'm²', g => g.floor], ['skid', 'Skidanje starog poda', 'm²', g => g.floor],
      ['podl', 'Podloga', 'm²', g => g.floor], ['prel', 'Prelazne lajsne (vrata)', 'kom', g => g.doors]],
    facade: [['stir', 'Lepljenje stiropora', 'm²', g => g.net], ['tipl', 'Tiplovanje', 'm²', g => g.net], ['lmr', 'Lepak i mrežica (armiranje)', 'm²', g => g.net],
      ['spal', 'Špalete', 'm', g => g.opEdges], ['ugao', 'Ugaone lajsne', 'm', g => (g.h ? 4 * g.h : 0)], ['sokla', 'Sokla', 'm', g => Math.max(0, g.perim - g.doorsW)],
      ['skela', 'Skela', 'm²', g => g.gross], ['okap', 'Okapnice / solbanci', 'm', g => g.winW]],
    roof: [['oluk', 'Horizontalni oluci', 'm', g => g.l * (g.planes >= 2 ? 2 : 1)], ['vert', 'Vertikalni oluci', 'm', (g, v) => v, 'dužina (m)'],
      ['sleme', 'Slemenjaci', 'm', g => (g.planes >= 2 ? g.l : 0)], ['skid', 'Skidanje starog pokrivača', 'm²', g => g.area], ['folija', 'Folija', 'm²', g => g.area], ['letve', 'Letvisanje', 'm²', g => g.area]],
    qty: [['sut', 'Odvoz šuta', 'm³', (g, v) => v, 'm³'], ['kont', 'Kontejner', 'kom', (g, v) => v, 'komada']]
  };
  // Geometrija za dodatne stavke (isti ulaz kao roomCalc); u direktnom unosu postoje samo površine.
  function roomGeo(profile, o) {
    const l = Number(o.l) || 0, w = Number(o.w) || 0, h = Number(o.h) || 0, th = Number(o.tileH) || 0;
    const ops = (o.openings || []).filter(x => x && Number(x.w) > 0 && Number(x.h) > 0);
    const doors = ops.filter(x => x.h >= 1.9), wins = ops.filter(x => x.h < 1.9);
    const r = roomCalc(profile, o), floorOn = o.floor !== false;
    if (r.geo) {
      const s = r.geo;
      return { l: s.l, w: s.w, h: s.h, tileH: s.tileH, perim: s.perim, doors: doors.length, doorsW: doors.reduce((t, x) => t + x.w, 0), winW: wins.reduce((t, x) => t + x.w, 0),
        opEdges: ops.reduce((t, x) => t + 2 * x.h + x.w, 0), floor: s.flat, net: r.total, gross: s.gross, area: r.total, planes: 1, wallsTiled: profile === 'tile' && s.wallsOn > 0 };
    }
    const g = { l, w, h, tileH: th, perim: 2 * (l + w), doors: doors.length, doorsW: doors.reduce((s, x) => s + x.w, 0), winW: wins.reduce((s, x) => s + x.w, 0),
      opEdges: ops.reduce((s, x) => s + 2 * x.h + x.w, 0), floor: l * w * (profile === 'tile' && !floorOn ? 0 : 1), net: r.total, gross: 2 * (l + w) * h,
      area: r.total, planes: Number(o.planes) || 1, wallsTiled: profile === 'tile' && th > 0 && (o.walls || [1, 1, 1, 1]).some(Boolean) };
    if (o.direct) Object.assign(g, { l: 0, w: 0, h: 0, perim: 0, gross: 0, opEdges: 0, doorsW: 0, winW: 0, floor: Number(o.dA) || 0, net: (Number(o.dA) || 0) + (Number(o.dB) || 0), area: Number(o.dA) || 0 });
    return g;
  }
  function optionRows(profile, g, picked, vals) {
    const out = [];
    for (const [key, label, unit, q, input] of MEASURE_OPTIONS[profile] || []) {
      if (!(picked || {})[key]) continue;
      const v = input ? Number((vals || {})[key]) || 0 : 0;
      const n = Math.round(q(g, v) * 100) / 100;
      if (n > 0) out.push({ key, suffix: ' – ' + label.toLowerCase(), unit, value: n, note: label });
    }
    return out;
  }
  // Koje stavke uopšte imaju smisla za ovu geometriju (npr. bez visine nema ugaonih lajsni).
  function optionList(profile, g) {
    return (MEASURE_OPTIONS[profile] || []).map(([key, label, unit, q, input]) => ({ key, label, unit, input: input || '', value: input ? null : Math.round(q(g, 0) * 100) / 100 }));
  }
  // v24: preračun EUR ↔ RSD po srednjem kursu (rate = dinara za 1 evro)
  function convert(amount, from, to, rate) {
    const a = Number(amount) || 0; if (from === to) return Math.round(a * 100) / 100;
    const r = Number(rate) || 0; if (!r) return null;
    if (from === 'RSD' && to === 'EUR') return Math.round(a / r * 100) / 100;
    if (from === 'EUR' && to === 'RSD') return Math.round(a * r * 100) / 100;
    return null;
  }
  // v26: skica → zidovi. lines: [{a:[x,y], b:[x,y]}], texts: [{p:[x,y], s:'4,20 m'}]
  // Dužina zida = upisana mera pored linije; ostale se procenjuju iz razmere upisanih.
  function sketchWalls(lines, texts) {
    const len = l => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
    const mid = l => [(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2];
    const num = t => { const m = String(t.s || '').replace(',', '.').match(/\d+(\.\d+)?/); return m ? Number(m[0]) : 0; };
    const used = new Set();
    const walls = lines.map(l => {
      const m = mid(l); let best = null, bd = 90;
      texts.forEach((t, i) => { if (used.has(i) || !num(t)) return; const d = Math.hypot(t.p[0] - m[0], t.p[1] - m[1]); if (d < bd) { bd = d; best = i; } });
      if (best !== null) used.add(best);
      return { px: len(l), m: best !== null ? num(texts[best]) : 0 };
    });
    const scales = walls.filter(w => w.m && w.px).map(w => w.m / w.px);
    const sc = scales.length ? scales.reduce((a, b) => a + b, 0) / scales.length : 0;
    const out = walls.map(w => ({ width: w.m || (sc ? Math.round(w.px * sc * 20) / 20 : 0), measured: !!w.m }));
    // zatvoren oblik → površina poda/plafona (shoelace) po razmeri
    let area = 0, closed = false;
    if (lines.length >= 3) {
      const pts = [lines[0].a, ...lines.map(l => l.b)], first = pts[0], last = pts[pts.length - 1];
      closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 30;
      if (closed && sc) { let s2 = 0; for (let i = 0; i < pts.length - 1; i++) s2 += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1]; area = Math.round(Math.abs(s2) / 2 * sc * sc * 100) / 100; }
    }
    return { walls: out, area, closed, scale: sc };
  }
  Object.assign(extra, { sketchWalls, convert, SURF_PROFILES, measureProfile, roomCalc, roomGeo, optionRows, optionList, COUNT_ITEMS, OPENINGS });
  Object.assign(extra, { orthodoxEaster, holidayInfo, holidaysOf, setWorkRules, isWorkdayISO: iso => { const d = fromISO(iso); return !!d && isWorkday(d); } });

  Object.assign(extra, { PAY_TYPES, LEGACY_PAY, paidTotal, migratePayments, monthSeries, daysBetween, shortDate, datePresets, dialable, viberNumber });

  const api = Object.assign({ calcMaterial, validateBackup, CURRENCIES }, extra);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TorlacLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
