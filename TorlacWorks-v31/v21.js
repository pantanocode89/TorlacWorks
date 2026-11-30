// v21: korak "Mere" po vrsti radova (plafon + 4 zida, pod + zidovi u visini pločica, lajsne, fasada, krov, komadi),
// praktični dodaci (Danas na poslu, molba za preporuku). Učitava se posle v20.js.
(function () {
  'use strict';
  const L = window.TorlacLogic, N = v => L.parseNum(v);
  const I = window.twIcons || {};
  const fmt = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
  const fq = (v, u) => (u === 'kom' ? String(Math.round(v)) : fmt(v)) + ' ' + u;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };
  const ROOMS = ['Dnevna soba', 'Spavaća soba', 'Kuhinja', 'Kupatilo', 'Hodnik', 'Terasa'];
  const TITLE = {
    room: ['Mere prostorije', 'Plafon i zidovi se računaju sami. Isključi ono što ne radiš.'],
    gips: ['Mere za gips', 'Spušten plafon i obloga zidova dobijaju posebne cene.'],
    tile: ['Pod i zidovi', 'Pod se računa sam, zidovi do visine pločica.'],
    floor: ['Površina poda', 'Pod u m² i lajsne u metrima, bez širine vrata.'],
    facade: ['Zidovi objekta', 'Obim × visina, bez prozora i vrata.'],
    roof: ['Krov', 'Dužina strehe × dužina roga × broj ravni.'],
    qty: ['Količina', 'Upiši koliko ima i u kojoj jedinici.']
  };
  const isCount = p => p.startsWith('count-');
  const roomLike = p => p === 'room' || p === 'gips';

  function fresh(prev) {
    return { work: prev && prev.work, room: '', l: '', w: '', h: prev ? prev.h : '2,6', tileH: prev ? prev.tileH : '2', ceil: true, floor: true, walls: [true, true, true, true], skirting: true,
      open: [], planes: prev ? prev.planes : '2', direct: prev ? prev.direct : false, opts: prev ? { ...(prev.opts || {}) } : {}, optv: {}, dA: '', dB: '', counts: {}, extra: [], qty: '', unit: prev ? prev.unit : 'm²' };
  }
  const expand = ops => ops.flatMap(o => Array.from({ length: Math.max(1, Number(o.n) || 1) }, () => ({ w: N(o.w), h: N(o.h) })));

  // Šta bi se sačuvalo za trenutni unos (redovi za cenu).
  const SURF = p => L.SURF_PROFILES.includes(p);
  function defSurf(profile) {
    const W = profile === 'facade' ? 'Strana ' : 'Zid ';
    const flat = profile === 'facade' ? [] : [{ kind: 'flat', name: profile === 'tile' ? 'Pod' : 'Plafon', a: '', b: '', on: true }];
    return flat.concat('ABCD'.split('').map(c => ({ kind: 'wall', name: W + c, a: '', b: '', on: true })));
  }
  const geoIn = mx => ({ surfaces: SURF(L.measureProfile(mx.work)) && !mx.direct && mx.surf ? mx.surf.map(x => ({ kind: x.kind, name: x.name, on: x.on, a: N(x.a), b: N(x.b) })) : undefined, l: N(mx.l), w: N(mx.w), h: N(mx.h), tileH: N(mx.tileH), ceil: mx.ceil, floor: mx.floor, walls: mx.walls, skirting: mx.skirting, planes: N(mx.planes), openings: expand(mx.open), direct: !!mx.direct, dA: N(mx.dA), dB: N(mx.dB) });
  function rowsFor(mx, profile) {
    const base = baseRows(mx, profile);
    if (isCount(profile) || (!base.length && profile !== 'qty')) return base;
    const nm = mx.room.trim() || (base[0] && base[0].room) || '';
    const extra = L.optionRows(profile, L.roomGeo(profile, geoIn(mx)), mx.opts || {}, Object.fromEntries(Object.entries(mx.optv || {}).map(([k, v]) => [k, N(v)])));
    return base.concat(extra.map(x => ({ work: mx.work + x.suffix, unit: x.unit, value: x.value, note: x.note, room: nm, mode: 'option' })));
  }
  function baseRows(mx, profile) {
    const work = mx.work, nm = mx.room.trim();
    if (isCount(profile)) {
      const items = [...L.COUNT_ITEMS[profile], ...mx.extra];
      return items.filter(t => (mx.counts[t] || 0) > 0).map(t => ({ work: work + ': ' + t, unit: 'kom', value: mx.counts[t], room: nm || t, mode: 'count' }));
    }
    if (profile === 'qty') { const v = N(mx.qty); return v ? [{ work, unit: mx.unit, value: Math.round(v * 100) / 100, room: nm || 'Stavka', mode: 'qty' }] : []; }
    if (mx.direct) {
      const a = N(mx.dA), b = N(mx.dB), out = [];
      const def = { room: ['Plafon', 'Zidovi'], gips: [' – spušten plafon', ' – obloga zidova'], tile: ['', ' (zidovi)'], floor: ['', ' – lajsne'], facade: ['', ''], roof: ['', ''] }[profile];
      const unitB = profile === 'floor' ? 'm' : 'm²';
      if (profile === 'room') { const t = a + b; if (t) out.push({ work, unit: 'm²', value: Math.round(t * 100) / 100, note: `zidovi ${fmt(b)} + plafon ${fmt(a)} m²` }); }
      else { if (a) out.push({ work: work + def[0], unit: 'm²', value: a }); if (b && (profile === 'tile' || profile === 'floor' || profile === 'gips')) out.push({ work: work + def[1], unit: unitB, value: b }); }
      return out.map(r => ({ ...r, room: nm || 'Prostorija', mode: 'direct' }));
    }
    const r = L.roomCalc(profile, geoIn(mx));
    return r.rows.map(x => ({ work: work + x.suffix, unit: x.unit, value: x.value, note: x.note, room: nm || '', mode: profile, v: [N(mx.l), N(mx.w), N(mx.h)], d: expand(mx.open).reduce((s, o) => s + o.w * o.h, 0), ceiling: roomLike(profile) ? mx.ceil : false }));
  }

  function step3() {
    const m = $('modal'), body = m.querySelector('.gbody'), foot = m.querySelector('.gfoot'), msg = m.querySelector('#gmsg');
    if (!body || !foot) return;
    const say = t => { if (msg) msg.textContent = t; };
    const mx = jw._mx = jw._mx || fresh();
    if (!jw.works.includes(mx.work)) mx.work = jw.works[0];
    const profile = L.measureProfile(mx.work);
    // izolacija: lepljenje stiropora, tiplovanje i lepak sa mrežicom su odmah uključeni (mogu se isključiti)
    if (profile === 'facade' && /izolac|stiropor|termo/i.test(mx.work || '') && mx._izo !== mx.work) { mx.opts = { ...(mx.opts || {}), stir: true, tipl: true, lmr: true }; mx._izo = mx.work; }
    body.innerHTML = ''; foot.innerHTML = ''; body.classList.add('v21m');
    const [title, sub] = isCount(profile) ? ['Koliko komada?', 'Dodaj komade — svaki dobija svoju cenu u sledećem koraku.'] : TITLE[profile];
    body.append(el('h2', 'gq', title), el('p', 'gsub', sub));

    // vrste radova kao kartice
    if (jw.works.length > 1) {
      const tabs = el('div', 'v20chips v21tabs'); tabs.setAttribute('role', 'tablist');
      for (const w of jw.works) {
        const n = jw.measurements.filter(r => r.work === w || r.work.startsWith(w + ' ') || r.work.startsWith(w + ':')).length;
        const b = btn(w + (n ? ' · ' + n : ''), '', () => { if (w === mx.work) return; push(); jw._mx = fresh(jw._mx); jw._mx.work = w; jobWizard(); });
        b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', w === mx.work); tabs.append(b);
      }
      body.append(tabs);
    }

    // već sačuvano
    // v24: sačuvane prostorije po grupama; dodir na „Izmeni“ vraća sve mere u formu
    if (jw.measurements.length) {
      const list = el('div', 'v21saved'), groups = [];
      jw.measurements.forEach((r, i) => { const k = r.grp || 'r' + i; let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, rows: [] }); g.rows.push([r, i]); });
      for (const g of groups) {
        const first = g.rows[0][0], src = g.rows.map(([r]) => r.src).find(Boolean);
        const card = el('div', 'v21srow v24grp');
        const t = el('span'); t.append(el('b', '', first.room || first.work));
        for (const [r] of g.rows) t.append(el('small', '', r.work.replace(/^.*? – /, '').replace(/^.*?: /, '') + ' · ' + fq(r.value, r.unit)));
        const acts = el('span', 'v24acts');
        if (src) { const e = btn('Izmeni', 'v24edit', () => {
          jw.measurements = jw.measurements.filter(r => (r.grp || '') !== g.k);
          jw._mx = JSON.parse(JSON.stringify(src)); jobWizard(); say('Mere su vraćene u formu — izmeni pa sačuvaj ponovo.'); }); e.setAttribute('aria-label', 'Izmeni ' + (first.room || first.work)); acts.append(e); }
        const x = btn('✕', 'v21x', () => { const ids = new Set(g.rows.map(([, i]) => i)); jw.measurements = jw.measurements.filter((r, i) => !ids.has(i)); jobWizard(); });
        x.setAttribute('aria-label', 'Ukloni ' + (first.room || first.work)); acts.append(x);
        card.append(t, acts); list.append(card);
      }
      body.append(list);
    }

    const res = el('div', 'v21res'); res.setAttribute('aria-live', 'polite');
    let drawOpts = () => {}, surfRedraw = () => {}, paint = () => {};
    const optionsEl = () => {
      if (isCount(profile) || !L.optionList(profile, {}).length) return document.createTextNode('');
      const wrap = el('div', 'v22opts'); wrap.append(el('div', 'v20lbl', 'Dodatni radovi — svaki dobija svoju cenu'));
      const grid = el('div', 'v21sw'); wrap.append(grid);
      drawOpts = () => {
        grid.innerHTML = '';
        for (const o of L.optionList(profile, L.roomGeo(profile, geoIn(mx)))) {
          const on = !!(mx.opts || {})[o.key];
          const b = btn('', 'v21part' + (on ? ' on' : ''), () => {
            mx.opts = mx.opts || {}; if (on) delete mx.opts[o.key]; else mx.opts[o.key] = 1; upd();
            if (!on && o.input) { const i = grid.querySelector('[data-ok="' + o.key + '"]'); if (i) twFocus(i); }
          });
          b.setAttribute('aria-pressed', on);
          b.append(el('b', '', o.label), el('small', '', o.input ? o.input : o.value ? fq(o.value, o.unit) : 'treba mera'));
          grid.append(b);
          if (on && o.input) {
            const box = el('label', 'v22optin'), i = el('input');
            i.setAttribute('inputmode', 'decimal'); i.value = (mx.optv || {})[o.key] || ''; i.dataset.ok = o.key; i.placeholder = o.input;
            i.oninput = () => { mx.optv = mx.optv || {}; mx.optv[o.key] = i.value; updRes(); };
            box.append(document.createTextNode(o.label + ' — ' + o.input), i); grid.append(box);
          }
        }
      };
      return wrap;
    };
    const num = (label, key, ph) => {
      const l = el('label'); l.append(document.createTextNode(label));
      const i = el('input'); i.setAttribute('inputmode', 'decimal'); i.autocomplete = 'off'; i.value = mx[key] || ''; if (ph) i.placeholder = ph;
      i.oninput = () => { mx[key] = i.value; upd(); }; l.append(i); return l;
    };
    const roomName = () => {
      if (profile === 'roof' || profile === 'facade') return;
      const l = el('label'); l.append(document.createTextNode(isCount(profile) || profile === 'qty' ? 'Opis (opciono)' : 'Prostorija'));
      const i = el('input'); i.value = mx.room; i.placeholder = isCount(profile) ? 'npr. Kuhinja' : 'npr. Dnevna soba';
      l.append(i); body.append(l);
      const ch = el('div', 'v20chips v21quick');
      const mark = () => ch.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === mx.room));
      i.oninput = () => { mx.room = i.value; mark(); };
      if (isCount(profile) || profile === 'qty') return;
      for (const r of ROOMS) { const b = btn(r, '', () => { mx.room = r; i.value = r; mark(); }); b.dataset.r = r; ch.append(b); }
      mark(); body.append(ch);
    };
    roomName();

    if (isCount(profile)) {
      const box = el('div', 'v21counts');
      const items = [...L.COUNT_ITEMS[profile], ...mx.extra];
      for (const t of items) {
        const row = el('div', 'v21crow'), v = el('b', 'v21cval', String(mx.counts[t] || 0));
        const set = d => { mx.counts[t] = Math.max(0, (mx.counts[t] || 0) + d); v.textContent = mx.counts[t]; row.classList.toggle('on', mx.counts[t] > 0); upd(); };
        const minus = btn('−', 'v21step', () => set(-1)), plus = btn('+', 'v21step', () => set(1));
        minus.setAttribute('aria-label', 'Manje: ' + t); plus.setAttribute('aria-label', 'Više: ' + t);
        row.classList.toggle('on', (mx.counts[t] || 0) > 0);
        row.append(el('span', '', t), minus, v, plus); box.append(row);
      }
      const add = el('div', 'grow'), ci = el('input'); ci.placeholder = 'Druga stavka…'; ci.setAttribute('aria-label', 'Druga stavka');
      add.append(ci, btn('Dodaj', 'gghost', () => { const t = ci.value.trim(); if (!t) return; if (!mx.extra.includes(t)) mx.extra.push(t); mx.counts[t] = (mx.counts[t] || 0) + 1; jobWizard(); }));
      body.append(box, add, res);
    } else if (profile === 'qty') {
      body.append(num('Količina', 'qty'));
      const u = el('div', 'v20chips');
      for (const x of ['m²', 'm', 'kom', 'm³', 'dan']) { const b = btn(x, '', () => { mx.unit = x; u.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === b)); upd(); }); b.setAttribute('aria-pressed', x === mx.unit); u.append(b); }
      body.append(u, optionsEl(), res);
    } else {
      if (profile !== 'roof') {
        const seg = el('div', 'gseg');
        for (const [k, t] of [[false, 'Po merama'], [true, 'Upiši m² direktno']]) {
          const b = btn(t, k === !!mx.direct ? 'on' : '', () => { mx.direct = k; jobWizard(); }); b.setAttribute('aria-pressed', k === !!mx.direct); seg.append(b);
        }
        body.append(seg);
      }
      if (mx.direct && profile !== 'roof') {
        const f = { room: [['Plafon (m²)', 'dA'], ['Zidovi (m²)', 'dB']], gips: [['Spušten plafon (m²)', 'dA'], ['Obloga zidova (m²)', 'dB']], tile: [['Pod (m²)', 'dA'], ['Zidovi (m²)', 'dB']], floor: [['Pod (m²)', 'dA'], ['Lajsne (m)', 'dB']], facade: [['Fasada (m²)', 'dA']] }[profile];
        const g = el('div', 'grow2'); f.forEach(([a, k]) => g.append(num(a, k))); body.append(g, optionsEl(), res);
      } else {
        const viz = el('div', 'v21viz'); body.append(viz);
        let surfBox = null;
        if (SURF(profile)) {
          if (!mx.surf || mx.surfFor !== profile) { mx.surf = defSurf(profile); mx.surfFor = profile; }
          // v31: svaka površina ima svoja dva polja, uvek vidljiva. Da bi se manje kucalo, prazna polja se popunjavaju
          // sama (dok ih korisnik ne promeni): visina svih zidova = upisana visina, zid C = zid A, zid D = zid B,
          // plafon / pod = dužina zida A × dužina zida B. Pod i plafon nemaju visinu.
          if (profile === 'tile' && !mx.h) mx.h = '2';
          body.append(viz);
          body.append(el('div', 'v20lbl', profile === 'facade' ? 'Strane objekta — upiši dužinu i visinu svake' : 'Površine — upiši mere svake posebno'), el('p', 'v31hint', 'Sive mere su popunjene same (ista visina, naspramni zid). Promeni ih ako se razlikuju.'));
          surfBox = el('div', 'v23surfs'); body.append(surfBox);
          const walls = () => mx.surf.filter(x => x.kind === 'wall');
          const autoFill = () => {
            const W = walls(), flat = mx.surf.find(x => x.kind === 'flat');
            const hSrc = W.find(x => x.hManual && N(x.b)) || null;
            if (hSrc) mx.h = hSrc.b;
            for (const x of W) if (!x.hManual && !x.poly && (hSrc || mx.h)) x.b = hSrc ? hSrc.b : mx.h;
            const [A, B, C, D] = W;
            if (C && A && !C.aManual && !C.sk) C.a = A.a || '';
            if (D && B && !D.aManual && !D.sk) D.a = B.a || '';
            if (flat && !flat.aManual && !flat.bManual && !flat.poly && A && B) { flat.a = A.a || ''; flat.b = B.a || ''; }
          };
          const LBL = x => x.poly ? [['Površina (m²)', 'a']] : x.kind === 'flat' ? [['Dužina (m)', 'a'], ['Širina (m)', 'b']] : [[profile === 'facade' ? 'Dužina strane (m)' : 'Dužina zida (m)', 'a'], [profile === 'tile' ? 'Pločice do (m)' : 'Visina (m)', 'b']];
          const syncInputs = () => surfBox.querySelectorAll('input[data-s]').forEach(inp => { const x = mx.surf[+inp.dataset.s]; if (document.activeElement !== inp) inp.value = x ? (x[inp.dataset.k] || '') : ''; inp.classList.toggle('auto', !!x && !(inp.dataset.k === 'a' ? x.aManual : x.kind === 'wall' ? x.hManual : x.bManual)); });
          const showArea = () => surfBox.querySelectorAll('.v23s').forEach(card => { const x = mx.surf[+card.dataset.s]; if (!x) return; const a2 = x.poly ? N(x.a) : N(x.a) * N(x.b); card.querySelector('.v23area').textContent = a2 ? fmt(a2) + ' m²' : '—'; });
          // stari unosi (pre v31): ručno upisane mere ostaju ručne
          for (const x of mx.surf) if (x.manual && x.aManual === undefined && x.bManual === undefined && x.hManual === undefined) { x.aManual = !!N(x.a); if (x.kind === 'wall') x.hManual = !!N(x.b); else x.bManual = !!N(x.b); }
          const drawSurf = () => {
            autoFill();
            surfBox.innerHTML = '';
            mx.surf.forEach((x, i) => {
              const card = el('div', 'v23s v31s' + (x.on ? ' on' : '')); card.dataset.s = i;
              const tog = el('button', 'v23tog'); tog.type = 'button'; tog.setAttribute('role', 'checkbox'); tog.setAttribute('aria-checked', !!x.on); tog.setAttribute('aria-label', (x.on ? 'Isključi ' : 'Uključi ') + x.name);
              tog.innerHTML = I.check || '✓'; tog.onclick = () => { x.on = !x.on; drawSurf(); upd(); };
              const head = el('div', 'v31head'); head.append(el('b', '', x.name), el('strong', 'v23area', '—'));
              const main = el('div', 'v31main'); main.append(head);
              if (x.on) {
                const row = el('div', 'v31in');
                for (const [lab, k] of LBL(x)) {
                  const l = el('label'); l.append(document.createTextNode(lab));
                  const inp = el('input'); inp.setAttribute('inputmode', 'decimal'); inp.autocomplete = 'off'; inp.dataset.s = i; inp.dataset.k = k; inp.placeholder = '0,00';
                  inp.oninput = () => {
                    x[k] = inp.value; x.manual = true; if (k === 'a') { x.aManual = true; x.est = false; } else if (x.kind === 'wall') x.hManual = true; else x.bManual = true;
                    if (k === 'b' && x.sk) x.hManual = true;
                    autoFill(); syncInputs(); showArea(); updRes(); drawOpts(); paint();
                  };
                  l.append(inp); row.append(l);
                }
                main.append(row);
                if (x.est) main.append(el('small', 'v26est', 'procena iz skice — proveri'));
              } else main.append(el('small', 'v31off', 'ne radi se — dodirni kvačicu da uključiš'));
              if (i >= (profile === 'facade' ? 4 : 5)) main.append(btn('Ukloni', 'v23rm', () => { mx.surf.splice(i, 1); drawSurf(); upd(); }));
              card.append(tog, main); surfBox.append(card);
            });
            surfBox.append(btn(profile === 'facade' ? '+ Dodaj stranu' : '+ Dodaj zid', 'gghost v23add', () => {
              const n = walls().length;
              mx.surf.push({ kind: 'wall', name: (profile === 'facade' ? 'Strana ' : 'Zid ') + String.fromCharCode(65 + n), a: '', b: mx.h || '', on: true, manual: true, aManual: true });
              drawSurf(); upd(); twFocus(surfBox.querySelector('.v23s:last-of-type input'));
            }));
            syncInputs(); showArea();
          };
          surfBox.addEventListener('redraw', drawSurf);
          drawSurf();
        }
        const g = el('div', profile === 'tile' || profile === 'floor' || profile === 'roof' ? 'grow2' : 'v21row3');
        if (SURF(profile)) { /* mere su u površinama */ }
        else if (profile === 'roof') g.append(num('Dužina strehe (m)', 'l'), num('Dužina roga (m)', 'w'));
        else if (profile === 'facade') g.append(num('Dužina (m)', 'l'), num('Širina (m)', 'w'), num('Visina (m)', 'h'));
        else g.append(num('Dužina (m)', 'l'), num('Širina (m)', 'w'));
        if (!SURF(profile)) body.append(g);
        if (profile === 'roof') {
          const lab = el('div', 'v20lbl', 'Broj krovnih ravni'), ch = el('div', 'v20chips');
          for (const n of ['1', '2', '4']) { const b = btn(n, '', () => { mx.planes = n; ch.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === b)); upd(); }); b.setAttribute('aria-pressed', n === String(mx.planes)); ch.append(b); }
          body.append(lab, ch);
        }
        // površine kao prekidači
        let sw = null;
        if (profile === 'floor') { body.append(el('div', 'v20lbl', 'Šta se računa')); sw = el('div', 'v21sw'); body.append(sw); }
        // otvori
        if (profile !== 'roof') {
          body.append(el('div', 'v20lbl', profile === 'floor' ? 'Vrata (oduzimaju se od lajsni)' : 'Oduzmi otvore'));
          const ob = el('div', 'v20chips v21open');
          const kinds = profile === 'floor' ? L.OPENINGS.slice(0, 1) : L.OPENINGS;
          for (const [nm, w, h] of kinds) ob.append(btn('+ ' + nm, '', () => { const o = mx.open.find(x => x.name === nm); if (o) o.n = (o.n || 1) + 1; else mx.open.push({ name: nm, w: String(w).replace('.', ','), h: String(h).replace('.', ','), n: 1 }); drawOpen(); upd(); }));
          ob.append(btn('+ Drugo', '', () => { mx.open.push({ name: 'Otvor', w: '', h: '', n: 1, custom: true }); drawOpen(); }));
          const ol = el('div', 'v21olist');
          const drawOpen = () => {
            ol.innerHTML = '';
            mx.open.forEach((o, i) => {
              const r = el('div', 'v21orow v24orow');
              const nm = el('span', 'v24on', o.name || 'Otvor');
              const mk = (k, ph) => { const x = el('input'); x.setAttribute('inputmode', 'decimal'); x.placeholder = ph; x.value = o[k] || ''; x.setAttribute('aria-label', (o.name || 'Otvor') + ' ' + ph + ' (m)'); x.oninput = () => { o[k] = x.value; updRes(); drawOpts(); }; return x; };
              const cnt = el('span', 'v24cnt');
              const minus = btn('−', 'v21step', () => { if ((o.n || 1) > 1) { o.n--; drawOpen(); upd(); } else { mx.open.splice(i, 1); drawOpen(); upd(); } });
              const plus = btn('+', 'v21step', () => { o.n = (o.n || 1) + 1; drawOpen(); upd(); });
              minus.setAttribute('aria-label', 'Manje: ' + o.name); plus.setAttribute('aria-label', 'Više: ' + o.name);
              cnt.append(minus, el('b', '', '× ' + (o.n || 1)), plus);
              r.append(nm, mk('w', 'širina'), el('span', 'v21by', '×'), mk('h', 'visina'), cnt); ol.append(r);
            });
          };
          drawOpen(); body.append(ob, ol);
        }
        body.append(optionsEl(), res);
        const drawSw = parts => {
          if (!sw) return; sw.innerHTML = '';
          for (const p of parts.filter(p => p.key !== 'open')) {
            const b = btn('', 'v21part' + (p.on ? ' on' : ''), () => {
              if (p.key === 'ceil') mx.ceil = !mx.ceil; else if (p.key === 'floor' && profile === 'tile') mx.floor = !mx.floor;
              else if (p.key === 'skirt') mx.skirting = !mx.skirting; else if (p.key.startsWith('wall')) { const k = +p.key.slice(4); mx.walls[k] = !mx.walls[k]; }
              else return; upd();
            });
            b.setAttribute('aria-pressed', !!p.on); if (p.key === 'floor' && profile === 'floor') b.disabled = true;
            b.append(el('b', '', p.label), el('small', '', p.value ? fmt(Math.abs(p.value)) + ' ' + (p.unit || 'm²') : '—')); sw.append(b);
          }
          if (profile === 'floor' && !parts.some(p => p.key === 'skirt')) { const b = btn('', 'v21part', () => { mx.skirting = true; upd(); }); b.setAttribute('aria-pressed', 'false'); b.append(el('b', '', 'Lajsne'), el('small', '', 'isključeno')); sw.append(b); }
        };
        const drawViz = parts => {
          let l = N(mx.l), w = N(mx.w);
          viz.hidden = false;
          if (SURF(profile) && mx.shape) {
            const wl = mx.surf.filter(x => x.kind === 'wall'), fl = mx.surf.find(x => x.kind === 'flat'), S = mx.shape;
            const pts = S.lines.map(l => l.a).concat([S.lines[S.lines.length - 1].b]);
            const poly = S.closed ? `<path d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z" class="v21p ${fl && fl.on && N(fl.a) ? 'on' : ''}" data-fill="1"/>` : '';
            viz.innerHTML = `<svg viewBox="0 0 200 116" role="img" aria-label="Oblik iz skice">${poly}${S.lines.map((l, i) => { const w = wl[i]; const mxp = (l.a[0] + l.b[0]) / 2, myp = (l.a[1] + l.b[1]) / 2;
              return `<line x1="${l.a[0]}" y1="${l.a[1]}" x2="${l.b[0]}" y2="${l.b[1]}" class="v21w ${w && w.on ? 'on' : ''}" data-w="${i}"/><text x="${mxp}" y="${myp}" dy="3" text-anchor="middle" class="v26wl">${String.fromCharCode(65 + i)}</text>`; }).join('')}</svg>`;
            viz.querySelectorAll('[data-w]').forEach(n => n.addEventListener('click', () => { const x = wl[+n.dataset.w]; if (x) { x.on = !x.on; surfRedraw(); upd(); } }));
            const fr = viz.querySelector('[data-fill]'); if (fr && fl) fr.addEventListener('click', () => { fl.on = !fl.on; surfRedraw(); upd(); });
            return;
          }
          if (SURF(profile)) {
            const f = mx.surf.find(x => x.kind === 'flat'), wl = mx.surf.filter(x => x.kind === 'wall');
            l = f ? N(f.a) : N(wl[0] && wl[0].a); w = f ? N(f.b) : N(wl[1] && wl[1].a);
            parts = wl.slice(0, 4).map((x, i) => ({ key: 'wall' + i, on: x.on && N(x.a) > 0 }));
          }
          if (profile === 'roof') { viz.innerHTML = `<svg viewBox="0 0 200 110" aria-hidden="true"><path d="M20 90 L100 25 L180 90 Z" class="v21p ${l && w ? 'on' : ''}"/><text x="100" y="104" text-anchor="middle">${l ? fmt(l) + ' m' : 'streha'}</text></svg>`; return; }
          if (!(l && w) && profile !== 'roof') { viz.hidden = true; viz.innerHTML = ''; return; }
          const k = l && w ? Math.min(150 / l, 80 / w) : 0, W2 = l * k || 120, H2 = w * k || 70, x0 = 100 - W2 / 2, y0 = 58 - H2 / 2;
          const on = i => parts.find(p => p.key === 'wall' + i);
          const wall = (i, x1, y1, x2, y2) => { const p = on(i); const show = profile !== 'floor'; return show ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="v21w ${p && p.on ? 'on' : ''}" data-w="${i}"/><text x="${(x1 + x2) / 2 + (i === 1 ? 10 : i === 3 ? -10 : 0)}" y="${(y1 + y2) / 2 + (i === 0 ? -7 : i === 2 ? 13 : 4)}" text-anchor="middle" class="v21wl">${'ABCD'[i]}</text>` : ''; };
          const fillOn = roomLike(profile) ? mx.ceil : profile === 'tile' ? mx.floor : true;
          viz.innerHTML = `<svg viewBox="0 0 200 116" role="img" aria-label="Tlocrt prostorije"><rect x="${x0}" y="${y0}" width="${W2}" height="${H2}" class="v21p ${l && w && fillOn ? 'on' : ''}" data-fill="1"/>${wall(0, x0, y0, x0 + W2, y0)}${wall(1, x0 + W2, y0, x0 + W2, y0 + H2)}${wall(2, x0 + W2, y0 + H2, x0, y0 + H2)}${wall(3, x0, y0 + H2, x0, y0)}${l && w ? `<text x="100" y="${y0 + H2 / 2 + 4}" text-anchor="middle" class="v21dim">${fmt(l)} × ${fmt(w)} m</text>` : ''}</svg>`;
          if (SURF(profile)) {
            const wl = mx.surf.filter(x => x.kind === 'wall'), fl = mx.surf.find(x => x.kind === 'flat');
            viz.querySelectorAll('[data-w]').forEach(n => n.addEventListener('click', () => { const x = wl[+n.dataset.w]; if (x) { x.on = !x.on; surfRedraw(); upd(); } }));
            const fr = viz.querySelector('[data-fill]'); if (fr && fl) { fr.classList.toggle('on', fl.on && N(fl.a) > 0); fr.addEventListener('click', () => { fl.on = !fl.on; surfRedraw(); upd(); }); }
            return;
          }
          viz.querySelectorAll('[data-w]').forEach(n => n.addEventListener('click', () => { const i = +n.dataset.w; mx.walls[i] = !mx.walls[i]; upd(); }));
          const f = viz.querySelector('[data-fill]'); if (f) f.addEventListener('click', () => { if (roomLike(profile)) mx.ceil = !mx.ceil; else if (profile === 'tile') mx.floor = !mx.floor; upd(); });
        };
        upd.hooks = [drawSw, drawViz];
        surfRedraw = () => { if (surfBox) surfBox.dispatchEvent(new Event('redraw')); };
        paint = () => { const parts = L.roomCalc(profile, geoIn(mx)).parts; drawViz(parts); };
      }
    }

    function upd() { updRes(); drawOpts(); if (upd.hooks && !mx.direct) {
        const parts = L.roomCalc(profile, geoIn(mx)).parts; upd.hooks.forEach(f => f(parts)); } }
    function updRes() {
      const rows = rowsFor(mx, profile);
      res.innerHTML = '';
      res.hidden = !rows.length;
      const nxb = document.querySelector('#modal .gfoot .v29next');
      if (!rows.length) { if (nxb) nxb.textContent = 'Dalje: materijal'; }
      else {
        const byUnit = {}; const main = rows.filter(r => r.mode !== 'option'); (main.length ? main : rows).forEach(r => { byUnit[r.unit] = (byUnit[r.unit] || 0) + r.value; });
        const big = el('div', 'v21big'); big.textContent = Object.entries(byUnit).map(([u, v]) => fq(v, u)).join(' + ');
        if (nxb) nxb.textContent = 'Dalje: materijal · ' + big.textContent;
        res.append(big);
        for (const r of rows) {
          const label = r.mode === 'option' ? r.note : r.work === mx.work ? (r.note || mx.work) : r.work.slice(mx.work.length).replace(/^[:\s–(]+|\)$/g, '');
          res.append(el('small', r.mode === 'option' ? 'v22plus' : '', (r.mode === 'option' ? '+ ' : '') + label + ' · ' + fq(r.value, r.unit)));
        }
      }
    }
    upd();

    function push() {
      const rows = rowsFor(mx, profile); if (!rows.length) return false;
      const n = new Set(jw.measurements.map(r => r.room)).size + 1;
      const def = profile === 'facade' ? 'Objekat' : profile === 'roof' ? 'Krov' : 'Prostorija ' + n;
      const grp = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const snap = JSON.parse(JSON.stringify(mx)); if (!snap.room) snap.room = rows[0].room || def;
      rows.forEach((r, i) => jw.measurements.push({ ...r, room: r.room || def, grp, ...(i === 0 ? { src: snap } : {}) }));
      jw._mx = fresh(mx); jw._mx.work = mx.work;
      return true;
    }
    const unit = isCount(profile) ? 'stavke' : profile === 'facade' ? 'strane objekta' : profile === 'roof' ? 'krova' : 'prostorije';
    const more = el('div', 'v29more'); body.append(more);
    more.append(btn(isCount(profile) || profile === 'qty' ? '+ Sačuvaj i dodaj još' : '+ Sačuvaj i dodaj još ' + (profile === 'roof' ? 'jedan krov' : 'jednu prostoriju'), 'gghost', () => {
      if (!push()) { say('Upiši mere ' + unit + '.'); return; }
      say(''); jobWizard(); twFocus($('modal').querySelector('.gbody input'));
    }));
    const nx = btn('Dalje: materijal', 'gprimary v29next', () => { push(); jw.sub = 'mat'; jobWizard(); }); foot.append(nx);
    if (window.twSaveMeasures && !jw.editId) more.append(btn('Sačuvaj mere — obračun kod kuće', 'gghost v24home', () => { push(); window.twSaveMeasures(); }));
    more.append(btn('Preskoči – radim paušalno', 'glink', () => { jw.sub = 'mat'; jobWizard(); }));
    updRes();
  }

  const wiz0 = jobWizard;
  jobWizard = function () { wiz0(); if (jw && jw.step === 3) step3(); };

  // ---------- praktično: molba za preporuku posle naplaćenog posla ----------
  const praise = j => {
    const c = db.clients.find(x => x.id === j.client) || {};
    return `Poštovani ${c.name || ''}, hvala Vam na poverenju! Ako ste zadovoljni radovima, biće mi drago da me preporučite prijateljima. Moj broj: ${db.settings.phone || ''}. ${db.settings.person || ''}${db.settings.name && db.settings.name !== 'TorlacWorks' ? ', ' + db.settings.name : ''}`.replace(/\s+/g, ' ').trim();
  };
  window.v21praise = id => praise(db.jobs.find(j => j.id === id));

  // ---------- render dodaci ----------
  const render0 = render;
  render = function () {
    render0();
    if (page === 'Poslovi' && selected) jobExtras(selected);
    if (page === 'Pregled') todayCard();
  };
  function jobExtras(id) {
    const j = db.jobs.find(x => x.id === id); if (!j) return;
    const c = db.clients.find(x => x.id === j.client) || {}, tel = L.dialable(c.phone), vb = L.viberNumber(c.phone);
    const paidFull = j.status === 'Završeno' && (Number(j.price) || 0) > 0 && (Number(j.paid) || 0) >= (Number(j.price) || 0);
    const main = document.querySelector('.v20main');
    if (paidFull && main && tel && !main.querySelector('.v21praise')) {
      const t = encodeURIComponent(praise(j));
      main.insertAdjacentHTML('beforeend', `<div class="v21praise"><span>Zamoli za preporuku</span><a href="sms:${tel}?&body=${t}">${I.sms || ''}SMS</a>${vb ? `<a href="#" onclick="navigator.clipboard&&navigator.clipboard.writeText(v21praise('${j.id}')).then(()=>twToast('Poruka je kopirana — nalepi je u Viber.'));location.href='viber://chat?number=${encodeURIComponent(vb)}';return false">${I.viber || ''}Viber</a>` : ''}</div>`);
    }
  }
  // Početna: gde radiš danas — jednim dodirom navigacija i poziv.
  function todayCard() {
    const sheet = document.querySelector('.v15sheet'); if (!sheet || sheet.querySelector('.v21today')) return;
    const t = L.toISO(new Date());
    const live = db.jobs.filter(j => j.status === 'U toku' && (!j.start || j.start <= t));
    if (!live.length) return;
    const j = live[0], c = db.clients.find(x => x.id === j.client) || {}, s = db.sites.find(x => x.id === j.site) || {};
    const tel = L.dialable(c.phone), addr = [s.address, s.name].filter(x => x && x !== 'Objekat').join(', ');
    const html = `<div class="v21today"><div class="v21tl"><small>Danas radiš</small><b>${esc(c.name || j.name)}</b><span>${esc(j.name)}${addr ? ' · ' + esc(addr) : ''}</span></div><div class="v21ta">
${addr ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}" target="_blank" rel="noopener" aria-label="Navigacija do ${esc(addr)}">${I.map || ''}</a>` : ''}${tel ? `<a href="tel:${tel}" aria-label="Pozovi ${esc(c.name || '')}">${I.phone || ''}</a>` : ''}<button onclick="openJob('${j.id}')" aria-label="Otvori posao">${I.chevron || '›'}</button></div></div>`;
    const owed = sheet.querySelector('.v15owed'); if (owed) owed.insertAdjacentHTML('afterend', html);
  }
  render();
})();
