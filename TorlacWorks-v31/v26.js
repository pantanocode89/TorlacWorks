// v26: aplikacija prepoznaje kako se meri svaki posao (i pita za nove), skica postaje oblik i zidovi u merama,
// pamćenje cena materijala. Učitava se poslednji.
(function () {
  'use strict';
  const L = window.TorlacLogic, I = window.twIcons || {}, N = v => L.parseNum(v);
  const persist = async ok => { try { await TorlacStore.save(db); if (ok) twToast(ok); return true; } catch (e) { twToast('Promena NIJE sačuvana.', 'err'); return false; } };

  // ---------- način merenja po vrsti radova ----------
  const KINDS = [['room', 'Zidovi i plafon', 'unutra, m²'], ['facade', 'Zidovi spolja / fasada', 'm²'], ['floor', 'Pod', 'm² + lajsne'],
    ['tile', 'Pod i zidovi (pločice)', 'm²'], ['roof', 'Krov', 'm²'], ['qty', 'Količina', 'm, kom, m³, dan']];
  const mp0 = L.measureProfile;
  L.measureProfile = w => ((db.settings.workProfiles || {})[w]) || mp0(w);
  const builtIn = w => (typeof workTypes !== 'undefined' && workTypes.includes(w));
  const guessed = w => mp0(w) !== 'qty';
  window.v26setKind = async (work, kind) => {
    (db.settings.workProfiles = db.settings.workProfiles || {})[work] = kind;
    if (jw && jw._mx && jw._mx.work === work) { delete jw._mx.surf; delete jw._mx.shape; }
    await persist(); jobWizard();
  };
  function chooser(body, work, open) {
    const set = (db.settings.workProfiles || {})[work], cur = L.measureProfile(work);
    if (builtIn(work) && !set) return;
    const box = document.createElement('div'); box.className = 'v26kind' + (open ? ' open' : '');
    if (!open) {
      const k = KINDS.find(x => x[0] === cur);
      box.innerHTML = `<span><small>Način merenja za „${esc(work)}“</small><b>${k ? k[1] : 'Količina'}</b></span>`;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'v20link'; b.textContent = 'promeni';
      b.onclick = () => { box.replaceWith(chooser(null, work, true)); };
      box.append(b);
    } else {
      box.innerHTML = `<b>Kako se meri „${esc(work)}“?</b><small>${guessed(work) && !set ? 'Predlog je označen — potvrdi ili izaberi drugo.' : 'Izaberi jednom, aplikacija pamti za sledeće poslove.'}</small>`;
      const g = document.createElement('div'); g.className = 'v26kinds';
      for (const [k, t, s] of KINDS) {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', k === cur);
        b.innerHTML = `<b>${t}</b><small>${s}</small>`; b.onclick = () => window.v26setKind(work, k); g.append(b);
      }
      box.append(g);
    }
    if (body) { const sub = body.querySelector('.gsub'); (sub || body.firstChild).after(box); }
    return box;
  }

  // ---------- skica → oblik i zidovi ----------
  function applySketch(data) {
    const mx = jw && jw._mx; if (!mx || !data) return false;
    const profile = L.measureProfile(mx.work); if (!L.SURF_PROFILES.includes(profile)) return false;
    const lines = data.items.filter(x => x.t === 'line').map(x => ({ a: x.a, b: x.b }));
    const texts = data.items.filter(x => x.t === 'text').map(x => ({ p: x.p, s: x.s }));
    if (lines.length < 2) return false;
    const r = L.sketchWalls(lines, texts);
    const W = profile === 'facade' ? 'Strana ' : 'Zid ', h = mx.h || '';
    const walls = r.walls.map((w, i) => ({ kind: 'wall', name: W + String.fromCharCode(65 + i), a: w.width ? String(w.width).replace('.', ',') : '', b: h, on: true, manual: true, sk: true, est: !!w.width && !w.measured }));
    const flat = profile === 'facade' ? [] : [{ kind: 'flat', name: profile === 'tile' ? 'Pod' : 'Plafon', a: r.area ? String(r.area).replace('.', ',') : '', b: '1', on: true, manual: true, poly: true }];
    mx.surf = flat.concat(walls); mx.surfFor = profile; mx.direct = false; mx.openSurf = -1;
    // oblik za prikaz (uklopljen u 200 × 116)
    const P = lines.flatMap(l => [l.a, l.b]), xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, hh = Math.max(...ys) - y0 || 1, k = Math.min(170 / w, 92 / hh);
    const ox = 100 - w * k / 2, oy = 58 - hh * k / 2, f = p => [ox + (p[0] - x0) * k, oy + (p[1] - y0) * k];
    mx.shape = { lines: lines.map(l => ({ a: f(l.a), b: f(l.b) })), closed: r.closed };
    const est = r.walls.filter(x => x.width && !x.measured).length, miss = r.walls.filter(x => !x.width).length;
    twToast(`Iz skice: ${walls.length} ${profile === 'facade' ? 'strana' : 'zidova'}` + (est ? `, ${est} procenjeno iz razmere` : '') + (miss ? `, ${miss} bez mere` : '') + '. Proveri i dopuni visinu.');
    return true;
  }

  // ---------- pamćenje cena materijala ----------
  const mkey = n => String(n || '').trim().toLocaleLowerCase('sr');
  window.twMatRemember = it => {
    const k = mkey(it.name); if (!k) return;
    const p = N(it.price); if (!p) return;
    (db.settings.matPrices = db.settings.matPrices || {})[k] = { name: it.name.trim(), price: p, cur: it.cur || (jw && jw.currency) || 'EUR', unit: it.unit || '', date: L.toISO(new Date()) };
  };
  window.twMatHook = list => {
    const mem = db.settings.matPrices || {};
    for (const it of list) {
      const m = mem[mkey(it.name)]; if (!m) continue;
      it.mem = m;
      if (!it._pf && !N(it.price)) { it.price = String(m.price).replace('.', ','); it.cur = m.cur; if (!it.unit && m.unit) it.unit = m.unit; it._pf = 1; }
    }
    let dl = document.getElementById('v26matnames');
    if (!dl) { dl = document.createElement('datalist'); dl.id = 'v26matnames'; document.body.append(dl); }
    dl.innerHTML = Object.values(mem).map(m => `<option value="${esc(m.name)}">`).join('');
  };

  // ---------- vođeni tok ----------
  const wiz0 = jobWizard;
  jobWizard = function () {
    wiz0();
    if (!jw || jw.step !== 3 || jw.sub === 'mat') return;
    const m = $('modal'), body = m.querySelector('.gbody'), mx = jw._mx;
    if (!body || !mx) return;
    const set = (db.settings.workProfiles || {})[mx.work];
    // nova vrsta radova koju aplikacija ne prepoznaje → pitaj; prepoznata/izabrana → prikaži uz „promeni“
    if (!builtIn(mx.work)) chooser(body, mx.work, !set && !guessed(mx.work));
    // skica: nacrtani zidovi postaju površine sa poljima za mere
    const sk = body.querySelector('.v22sk');
    if (sk) sk.onclick = () => window.twSketch((url, data) => {
      (jw.sketches = jw.sketches || []).push(url);
      if (!applySketch(data)) twToast('Skica je sačuvana uz posao.');
      jobWizard();
    });
  };
  render();
})();
