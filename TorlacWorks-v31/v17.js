// v17: vođeni tok „Novi posao“ – jedno pitanje po ekranu, živa cena, bez obaveznih mera.
(function () {
  'use strict';
  const L = window.TorlacLogic, N = v => L.parseNum(v);
  const STEPS = 5;
  const sp = w => /moler|gips/i.test(w || '');
  const fmt = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dir = 1, mm = { work: '', l: '', w: '', h: '', d: '', ceil: true, room: '' };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const field = (label, attrs) => {
    const l = el('label'); l.append(document.createTextNode(label));
    const i = el('input'); for (const k in attrs) i.setAttribute(k, attrs[k]); l.append(i); return [l, i];
  };
  const go = n => { dir = n > jw.step ? 1 : -1; jw.step = n; jobWizard(); };

  function countTo(node, to, cur) {
    const cc = jw && jw.currency, money_ = v => money(v, cc);
    if (reduce() || cur == null) { node.textContent = money_(to); node._v = to; return; }
    const from = cur, t0 = performance.now();
    const tick = t => {
      if (!node.isConnected) return;
      const k = Math.min(1, (t - t0) / 260), e = 1 - Math.pow(1 - k, 3);
      node.textContent = money_(from + (to - from) * e); node._v = from + (to - from) * e;
      if (k < 1) requestAnimationFrame(tick); else node._v = to;
    };
    requestAnimationFrame(tick);
  }

  jobWizard = function () {
    const w = jw, m = $('modal');
    w.step = Math.min(Math.max(Number(w.step) || 1, 1), STEPS);
    m.classList.add('jobwizard', 'gw'); m.textContent = '';
    const top = el('div', 'gtop');
    const back = btn('‹', 'gicon', () => jobBack()); back.setAttribute('aria-label', w.step === 1 ? 'Zatvori' : 'Nazad');
    if (w.step === 1) back.style.visibility = 'hidden';
    const dots = el('div', 'gdots'); dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', 'Korak ' + w.step + ' od ' + STEPS);
    for (let i = 1; i <= STEPS; i++) dots.append(el('span', i <= w.step ? 'on' : ''));
    const close = btn('✕', 'gicon', () => window.twLeave()); close.setAttribute('aria-label', 'Zatvori');
    top.append(back, dots, close);
    const form = el('form'); form.id = 'jwForm'; form.noValidate = true;
    const body = el('div', 'gbody ' + (reduce() ? '' : dir > 0 ? 'gin' : 'gout'));
    const foot = el('div', 'gfoot'); const msg = el('p', 'gmsg'); msg.id = 'gmsg'; msg.setAttribute('role', 'alert');
    form.append(body, msg, foot);
    m.append(top, form);
    R[w.step](body, foot, form, text => { msg.textContent = text; });
    form.onsubmit = e => { e.preventDefault(); };
    if (!m.open) m.showModal();
    m.onclose = () => m.classList.remove('jobwizard', 'gw');
    const f = body.querySelector('input:not([type=checkbox])'); if (f && w.step === 1 && !w.cn) twFocus(f);
  };


  const FLD = {
    moleraj: [['coats', 'Slojeva', '2'], ['coverage', 'm² po litri', '10']],
    keramika: [['tw', 'Pločica – širina (cm)', '30'], ['th', 'Pločica – visina (cm)', '60'], ['pack', 'm² u pakovanju', '1,44']],
    gips: [['layers', 'Slojeva', '1'], ['sides', 'Strana', '1'], ['board', 'm² po ploči', '3']],
    podovi: [['pack', 'm² u pakovanju', '2,2']]
  };
  function matBlock(body, upd) {
    const groups = {};
    jw.measurements.forEach(r => { if (r.unit === 'm²') groups[r.work] = (groups[r.work] || 0) + r.value; });
    const rel = Object.entries(groups).map(([wk, a]) => [wk, a, L.materialKind(wk)]).filter(x => x[2] && FLD[x[2]]);
    if (!rel.length) return;
    jw._mp = jw._mp || {};
    const sync = () => {
      jw.materials = jw.materials.filter(x => !x.est);
      for (const [wk, a, kind] of rel) {
        const p = jw._mp[wk] || {};
        for (const ln of L.materialEstimate(kind, { ...p, area: a })) {
          const pr = N((p.prices || {})[ln.key]);
          if (pr) jw.materials.push({ name: ln.name + ' (' + ln.qty + ' ' + ln.unit + ')', amount: Math.round(ln.qty * pr * 100) / 100, est: true });
        }
      }
      upd();
    };
    for (const [wk, a, kind] of rel) {
      const p = (jw._mp[wk] = jw._mp[wk] || { prices: {} }); p.prices = p.prices || {};
      const det = el('details', 'gmat'); const sum = el('summary', '', 'Procena materijala – ' + wk + ' (' + fmt(a) + ' m²)');
      const box = el('div', 'gmatbox'), lines = el('div', 'glines');
      det.append(sum, box);
      const fl = [...FLD[kind], ['waste', 'Otpad (%)', '10']];
      const grid = el('div', 'grow2');
      for (const [k, lab, def] of fl) {
        const [l, i] = field(lab, { inputmode: 'decimal', placeholder: def, value: p[k] || '' });
        i.oninput = () => { p[k] = i.value; drawLines(); sync(); }; grid.append(l);
      }
      const drawLines = () => {
        lines.textContent = '';
        for (const ln of L.materialEstimate(kind, { ...p, area: a })) {
          const r = el('div', 'gmline'); const t = el('div'); t.append(el('b', '', ln.qty + ' ' + ln.unit + ' · ' + ln.name), el('small', 'muted', ln.note ? ln.note : ''));
          const [pl, pi] = field('cena po ' + ln.unit, { inputmode: 'decimal', value: p.prices[ln.key] || '' });
          pi.oninput = () => { p.prices[ln.key] = pi.value; sync(); }; r.append(t, pl); lines.append(r);
        }
      };
      drawLines();
      box.append(grid, lines, el('p', 'muted gmatnote', 'Ovo je procena. Proverite količine sa prodavcem. Upisana cena se dodaje u materijal.'));
      body.append(det);
    }
  }
  const next = (foot, label, fn) => { const b = btn(label || 'Dalje', 'gprimary', fn); foot.append(b); return b; };
  const R = {
    1(body, foot, form, say) {
      body.append(el('h2', 'gq', 'Za koga radiš?'), el('p', 'gsub', 'Ime i telefon mušterije.'));
      const [l1, i1] = field('Ime i prezime', { name: 'cn', autocomplete: 'off', value: jw.cn || '' });
      const [l2, i2] = field('Telefon', { name: 'phone', type: 'tel', inputmode: 'tel', value: jw.phone || '' });
      const [l3, i3] = field('Adresa ili mesto radova (opciono)', { name: 'sn', autocomplete: 'off', value: jw.sn || '' });
      i1.oninput = () => { jw.cn = i1.value; }; i2.oninput = () => { jw.phone = i2.value; }; i3.oninput = () => { jw.sn = i3.value; };
      body.append(l1, l2, l3);
      window.twPicker(form);
      next(foot, 'Dalje', () => { if (!jw.cn.trim()) { say('Upišite ime mušterije.'); i1.focus(); return; } go(2); });
    },
    2(body, foot, form, say) {
      body.append(el('h2', 'gq', 'Šta radiš?'), el('p', 'gsub', 'Možeš izabrati više vrsta radova.'));
      const grid = el('div', 'gtiles');
      const all = () => [...new Set([...workTypes, ...(db.customWorks || []), ...jw.works])];
      const draw = () => {
        grid.textContent = '';
        const main = (window.TW_MAIN_WORKS || []).filter(t => all().includes(t)), list = [...main, ...all().filter(t => !main.includes(t))];
        for (const t of list) {
          if (main.length && t === list[main.length]) grid.append(el('div', 'gdivider', 'Ostali radovi'));
          const on = jw.works.includes(t), b = btn(t, 'gtile' + (on ? ' on' : ''));
          b.setAttribute('aria-pressed', on);
          b.onclick = () => { jw.works = on ? jw.works.filter(x => x !== t) : [...jw.works, t]; say(''); draw(); };
          if (on) b.prepend(el('span', 'gcheck', '✓'));
          grid.append(b);
        }
      };
      draw(); body.append(grid);
      const row = el('div', 'grow'); const ci = el('input'); ci.placeholder = 'Druga vrsta radova…'; ci.setAttribute('aria-label', 'Druga vrsta radova');
      const add = btn('Dodaj', 'gghost', () => {
        const t = ci.value.trim(); if (!t) return;
        db.customWorks = [...new Set([...(db.customWorks || []), t])]; save();
        if (!jw.works.includes(t)) jw.works.push(t); ci.value = ''; draw();
      });
      row.append(ci, add); body.append(row);
      next(foot, 'Dalje', () => { if (!jw.works.length) { say('Izaberite bar jednu vrstu radova.'); return; } go(3); });
    },
    3(body, foot, form, say) {
      body.append(el('h2', 'gq', 'Koliko ima kvadrata?'), el('p', 'gsub', 'Unesi mere prostorije. Ako radiš paušalno, preskoči.'));
      if (!jw.works.includes(mm.work)) mm.work = jw.works[0];
      if (jw.works.length > 1) {
        const l = el('label'); l.append(document.createTextNode('Za koje radove'));
        const s = el('select'); for (const t of jw.works) { const o = el('option', '', t); if (t === mm.work) o.selected = true; s.append(o); }
        s.onchange = () => { mm.work = s.value; jobWizard(); }; l.append(s); body.append(l);
      }
      const S = sp(mm.work);
      const fl = (lab, key, req) => {
        const [l, i] = field(lab, { inputmode: 'decimal', autocomplete: 'off', value: mm[key] });
        i.oninput = () => { mm[key] = i.value; upd(); }; return l;
      };
      const viz = el('div', 'gviz'), out = el('div', 'gres');
      const cg = el('div', 'grow2'); cg.append(fl('Dužina (m)', 'l'), fl('Širina (m)', 'w'));
      body.append(viz, cg);
      if (S) body.append(fl('Visina zida (m)', 'h'));
      body.append(fl('Oduzmi vrata i prozore (m²)', 'd'));
      let cb = null;
      if (S) {
        const l = el('label', 'gcheck2'); cb = el('input'); cb.type = 'checkbox'; cb.checked = mm.ceil;
        cb.onchange = () => { mm.ceil = cb.checked; upd(); }; l.append(cb, document.createTextNode(' Računaj i plafon')); body.append(l);
      }
      const [rl, ri] = field('Naziv prostorije (opciono)', { value: mm.room, placeholder: 'npr. Kupatilo' }); ri.oninput = () => { mm.room = ri.value; };
      body.append(rl, out);
      const val = () => {
        const l = N(mm.l), w = N(mm.w), h = N(mm.h), d = N(mm.d);
        if (!l || !w || (S && !h)) return 0;
        return S ? wizardMeasureValue(mm.work, 'area', [l, w, h], d, mm.ceil) : Math.max(0, l * w - d);
      };
      const upd = () => {
        const v = val(), l = N(mm.l), w = N(mm.w), k = l && w ? Math.min(150 / l, 90 / w) : 0;
        viz.innerHTML = l && w
          ? `<svg viewBox="0 0 200 120" role="img" aria-label="Crtež prostorije"><rect x="${100 - l * k / 2}" y="${60 - w * k / 2}" width="${l * k}" height="${w * k}" rx="4" class="gr"/><text x="100" y="${60 - w * k / 2 - 6}" text-anchor="middle">${fmt(l)} m</text><text x="${100 + l * k / 2 + 6}" y="60" dominant-baseline="middle">${fmt(w)} m</text></svg>`
          : '<svg viewBox="0 0 200 120" aria-hidden="true"><rect x="40" y="25" width="120" height="70" rx="4" class="gr dim"/></svg>';
        out.textContent = v ? '= ' + fmt(v) + ' m²' : '';
      };
      upd();
      const list = el('div', 'glist');
      jw.measurements.forEach((r, i) => {
        const row = el('div', 'grow'); row.append(el('span', '', r.room + ' · ' + r.work + ' · ' + fmt(r.value) + ' ' + r.unit));
        const x = btn('Ukloni', 'gghost', () => { jw.measurements.splice(i, 1); jobWizard(); }); row.append(x); list.append(row);
      });
      body.append(list);
      const push = () => {
        const v = val(); if (!v) return false;
        const l = N(mm.l), w = N(mm.w), h = N(mm.h);
        jw.measurements.push({ work: mm.work, mode: S ? 'walls-ceiling' : 'area', v: S ? [l, w, h] : [l, w], d: N(mm.d), ceiling: S ? mm.ceil : false, value: v, unit: 'm²', room: mm.room.trim() || 'Prostorija ' + (jw.measurements.length + 1) });
        mm = { work: mm.work, l: '', w: '', h: '', d: '', ceil: true, room: '' }; return true;
      };
      foot.append(btn('+ Dodaj još jednu prostoriju', 'gghost', () => { if (!push()) { say('Unesite dužinu i širinu' + (S ? ' i visinu' : '') + '.'); return; } jobWizard(); }));
      next(foot, 'Dalje', () => { push(); go(4); });
      foot.append(btn('Preskoči – radim paušalno', 'glink', () => go(4)));
    },
    4(body, foot, form, say) {
      body.append(el('h2', 'gq', 'Koliko košta?'));
      const has = jw.measurements.length > 0;
      if (!jw.pmode) jw.pmode = has ? 'm2' : 'fixed';
      if (!has) jw.pmode = 'fixed';
      const total = el('div', 'gtotal'); total.setAttribute('aria-live', 'polite');
      const upd = () => { countTo(total, jobPricingTotal(jw), total._v); };
      if (has) {
        const seg = el('div', 'gseg');
        for (const [k, t] of [['m2', 'Po m²'], ['fixed', 'Paušal']]) {
          const b = btn(t, k === jw.pmode ? 'on' : '', () => {
            if (k === jw.pmode) return;
            if (k === 'fixed') { jw._rates = jw.rates; jw.rates = {}; } else { jw.rates = jw._rates || {}; jw.extras = jw.extras.filter(x => x.name !== 'Paušal'); }
            jw.pmode = k; jobWizard();
          });
          b.setAttribute('aria-pressed', k === jw.pmode); seg.append(b);
        }
        body.append(seg);
      }
      if (jw.pmode === 'm2') {
        const groups = {}; jw.measurements.forEach(r => { const k = r.work + '|' + r.unit; (groups[k] ??= { work: r.work, unit: r.unit, q: 0 }).q += r.value; });
        for (const [k, g] of Object.entries(groups)) {
          const [l, i] = field(g.work + ' · ' + fmt(g.q) + ' ' + g.unit + ' — cena po ' + g.unit, { inputmode: 'decimal', value: jw.rates[k] ?? '' });
          i.oninput = () => { jw.rates[k] = N(i.value) || ''; upd(); }; body.append(l);
        }
      } else {
        const cur = jw.extras.find(x => x.name === 'Paušal');
        const [l, i] = field('Dogovorena cena rada', { inputmode: 'decimal', value: cur ? cur.amount : '' });
        i.oninput = () => { jw.extras = jw.extras.filter(x => x.name !== 'Paušal'); const v = N(i.value); if (v) jw.extras.push({ name: 'Paušal', amount: v }); upd(); };
        body.append(l);
      }
      const mat = jw.materials.find(x => x.name === 'Materijal');
      const [ml, mi] = field('Materijal (opciono, ukupan iznos)', { inputmode: 'decimal', value: mat ? mat.amount : '' });
      mi.oninput = () => { jw.materials = jw.materials.filter(x => x.name !== 'Materijal'); const v = N(mi.value); if (v) jw.materials.push({ name: 'Materijal', amount: v }); upd(); };
      const cl = el('label'); cl.append(document.createTextNode('Valuta')); const cs = el('select');
      for (const c of currencies) { const o = el('option', '', c); if (c === jw.currency) o.selected = true; cs.append(o); }
      cs.onchange = () => { jw.currency = cs.value; upd(); }; cl.append(cs);
      const [dl, di] = field('Rok završetka (opciono)', { type: 'date', value: jw.due || '' }); di.oninput = () => { jw.due = di.value; };
      const [sl, si] = field('Početak radova (opciono)', { type: 'date', value: jw.start || '' });
      const [yl, yi] = field('Radnih dana (opciono)', { inputmode: 'numeric', value: jw.days || '' });
      const note = el('p', 'gsched'); note.setAttribute('aria-live', 'polite');
      const dshort = iso => new Date(iso + 'T12:00:00').toLocaleDateString('sr-Latn', { weekday: 'short', day: 'numeric', month: 'short' });
      const sched = () => {
        jw.start = si.value; jw.days = N(yi.value) || ''; note.textContent = '';
        if (!jw.start || !L.fromISO(jw.start) || !jw.days) return;
        const s = L.toISO(L.nextWorkday(L.fromISO(jw.start))), e = L.addWorkdays(s, jw.days);
        jw.due = e; di.value = e;
        const spans = db.jobs.filter(j => j.start && j.days && j.status !== 'Završeno').map(j => { const a = L.toISO(L.nextWorkday(L.fromISO(j.start))); return { j, s: a, e: L.addWorkdays(a, j.days) }; });
        const clash = spans.filter(x => L.overlaps({ s, e }, x));
        note.textContent = 'Radiš od ' + dshort(s) + ' do ' + dshort(e) + '.' + (clash.length
          ? ' Preklapa se sa: ' + clash.map(x => x.j.name + ' (do ' + dshort(x.e) + ')').join(', ') + '. Slobodan si od ' + dshort(L.freeFrom(spans.map(x => ({ s: x.s, e: x.e })), L.toISO(new Date()))) + '.' : ' Nema preklapanja.');
        note.className = 'gsched' + (clash.length ? ' warn' : '');
      };
      si.oninput = sched; yi.oninput = sched;
      body.append(ml);
      matBlock(body, upd);
      body.append(cl, sl, yl, note, dl, el('div', 'gtl', 'Ukupno'), total);
      sched();
      upd();
      next(foot, 'Dalje', () => go(5));
    },
    5(body, foot, form, say) {
      body.append(el('h2', 'gq', 'Sve je spremno'), el('p', 'gsub', 'Proveri i sačuvaj.'));
      const line = (k, v, step) => {
        const r = el('div', 'gline'); const t = el('div'); t.append(el('small', 'muted', k), el('div', 'gv', v || '—'));
        r.append(t, btn('Izmeni', 'glink', () => go(step))); body.append(r);
      };
      const area = jw.measurements.filter(r => r.unit === 'm²').reduce((a, r) => a + r.value, 0);
      line('Mušterija', jw.cn + (jw.phone ? ' · ' + jw.phone : ''), 1);
      line('Mesto radova', jw.sn, 1);
      line('Radovi', jw.works.join(', '), 2);
      line('Površina', area ? fmt(area) + ' m²' : 'Paušalno', 3);
      line('Rok', jw.due ? new Date(jw.due).toLocaleDateString('sr-Latn') : '', 4);
      const t = el('div', 'gtotal', money(jobPricingTotal(jw), jw.currency)); body.append(el('div', 'gtl', 'Ukupna cena'), t);
      next(foot, 'Sačuvaj posao', () => { if (!jw.sn.trim()) jw.sn = 'Objekat'; commitJob(); });
      foot.append(btn('Sačuvaj kao nacrt', 'gghost', () => window.twSaveDraftClose()));
    }
  };
})();
