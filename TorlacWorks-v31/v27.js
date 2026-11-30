// v27: faze radova sa brojem dana u koraku Cena (zbir = radni dani), otpornija ponuda (stariji telefoni,
// jasna poruka greške, Viber samo na telefonu). Učitava se poslednji.
(function () {
  'use strict';
  const L = window.TorlacLogic, N = v => L.parseNum(v);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; if (fn) b.onclick = fn; return b; };

  // ---------- stariji telefoni: canvas.roundRect ne postoji pre Chrome 99 / iOS 16 ----------
  if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.min(Number(r) || 0, w / 2, h / 2);
      this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); return this;
    };
  }

  // ---------- ponuda: greška se vidi, ne „ništa se ne desi“ ----------
  const offer0 = offer;
  offer = async function (id) {
    try { await offer0(id); }
    catch (e) { twToast('Ponuda nije napravljena: ' + (e && e.message || e), 'err'); console.warn(e); }
  };
  const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  downloadOffer = function (id) {
    try { saveOfferFile(offerFile(id)); twToast('PDF je sačuvan u Preuzimanja.'); }
    catch (e) { twToast('PDF nije napravljen: ' + e.message, 'err'); }
  };
  window.twViber = async id => {
    try {
      const j = db.jobs.find(v => v.id === id), file = offerFile(id);
      const who = (db.clients.find(c => c.id === j.client) || {}).name || '';
      const text = `Ponuda ${j.offerNo}${who ? ' – ' + who : ''}`;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Ponuda', text }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      saveOfferFile(file);
      if (isPhone) { twToast('PDF je preuzet. Otvaram Viber – priloži preuzeti fajl.'); setTimeout(() => { location.href = 'viber://forward?text=' + encodeURIComponent(text); }, 700); }
      else twToast('PDF je preuzet. Na računaru ga pošalji kroz Viber ili mejl kao prilog.');
    } catch (e) { twToast('Ponuda nije napravljena: ' + e.message, 'err'); }
  };

  // ---------- faze radova → radni dani ----------
  const PHASES = {
    room: ['Zaštita i priprema', 'Gletovanje', 'Brušenje', 'Krečenje (2 ruke)'],
    gips: ['Konstrukcija', 'Postavljanje ploča', 'Bandažiranje', 'Gletovanje'],
    tile: ['Priprema podloge', 'Hidroizolacija', 'Postavljanje pločica', 'Fugovanje i silikon'],
    floor: ['Skidanje starog poda', 'Izravnavanje', 'Postavljanje', 'Lajsne'],
    facade: ['Postavljanje skele', 'Lepljenje ploča', 'Tiplovanje', 'Armiranje (lepak + mrežica)', 'Završni sloj'],
    roof: ['Skidanje starog pokrivača', 'Folija i letve', 'Pokrivanje', 'Oluci i opšivke'],
    qty: ['Priprema', 'Radovi', 'Čišćenje']
  };
  function suggestions() {
    const seen = new Set(), out = [];
    for (const w of jw.works || []) for (const p of PHASES[L.measureProfile(w)] || PHASES.qty) {
      const n = (jw.works.length > 1 ? w + ': ' : '') + p; if (!seen.has(n)) { seen.add(n); out.push(n); }
    }
    return out;
  }
  function phaseBlock(m) {
    const di = [...m.querySelectorAll('.gbody label')].find(l => /^Radnih dana/.test(l.textContent));
    if (!di || m.querySelector('.v27ph')) return;
    const daysInput = di.querySelector('input');
    jw.tasks = jw.tasks || [];
    const box = el('div', 'v27ph');
    const sum = () => Math.round(jw.tasks.reduce((a, t) => a + (N(t.days) || 0), 0) * 10) / 10;
    const apply = () => {
      const s = sum(); total.textContent = s ? 'Ukupno ' + String(s).replace('.', ',') + ' ' + (s === 1 ? 'dan' : 'dana') + ' — upisano u „Radnih dana“' : 'Upiši dane po fazi — zbir ide u „Radnih dana“.';
      if (s) { daysInput.value = String(Math.ceil(s)); daysInput.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    const list = el('div', 'v27list'), total = el('small', 'v27sum');
    const draw = () => {
      list.innerHTML = '';
      jw.tasks.forEach((t, i) => {
        const r = el('div', 'v27row');
        const n = el('input'); n.value = t.name || ''; n.placeholder = 'Faza'; n.setAttribute('aria-label', 'Naziv faze ' + (i + 1));
        n.oninput = () => { t.name = n.value; };
        const d = el('input'); d.value = t.days || ''; d.placeholder = 'dana'; d.setAttribute('inputmode', 'decimal'); d.setAttribute('aria-label', 'Broj dana za fazu ' + (t.name || i + 1));
        d.oninput = () => { t.days = d.value; apply(); };
        const x = btn('✕', 'v21x', () => { jw.tasks.splice(i, 1); draw(); apply(); }); x.setAttribute('aria-label', 'Ukloni fazu ' + (t.name || ''));
        r.append(n, d, el('span', 'v27d', 'd'), x); list.append(r);
      });
      chips.innerHTML = '';
      for (const s of suggestions().filter(s => !jw.tasks.some(t => t.name === s))) chips.append(btn('+ ' + s.replace(/^.*?: /, ''), '', () => { add(s); }));
    };
    const add = name => {
      jw.tasks.push({ name, days: '', description: '', start: '', end: '', status: 'u toku', notes: '', done: false });
      draw(); const ins = list.querySelectorAll('.v27row input[inputmode=decimal]'); twFocus(ins[ins.length - 1]);
    };
    const chips = el('div', 'v20chips v27chips');
    box.append(el('div', 'v20lbl', 'Faze radova — koliko dana traje svaka'), list, chips, btn('+ Druga faza', 'gghost v27add', () => add('')), total);
    di.before(box);
    draw(); apply();
  }
  const wiz0 = jobWizard;
  jobWizard = function () {
    wiz0();
    if (jw && jw.step === 4) phaseBlock($('modal'));
  };
  const commit0 = commitJob;
  commitJob = async function () { if (jw && jw.tasks) jw.tasks = jw.tasks.filter(t => String(t.name || '').trim()); return commit0(); };
  render();
})();
