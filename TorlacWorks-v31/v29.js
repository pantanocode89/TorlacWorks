// v29: mobilni unos — Enter na tastaturi vodi na sledeće polje pa na „Dalje“; glavne vrste radova prve.
// Učitava se poslednji.
(function () {
  'use strict';
  // ---------- vrste radova: glavne (profile.js) prve, pa ostale bez duplikata ----------
  const MAIN = window.TW_MAIN_WORKS || [];
  if (MAIN.length && typeof workTypes !== 'undefined') {
    const replaced = { 'Gipsarski radovi': 'Gipsani radovi', 'Stolarija': 'Ugradnja prozora i vrata' };
    const rest = workTypes.filter(t => !MAIN.includes(t) && !(replaced[t] && MAIN.includes(replaced[t])));
    workTypes.splice(0, workTypes.length, ...MAIN, ...rest);
  }

  // ---------- tastatura: „Dalje“ umesto „Idi“, Enter = sledeće polje ----------
  const SKIP = /^(checkbox|radio|file|button|submit|reset|hidden|range|color|date|time|month|week)$/;
  const fields = root => [...root.querySelectorAll('input,select')].filter(x => !SKIP.test(x.type) && !x.disabled && !x.readOnly && x.offsetParent !== null);
  const scope = el => el.closest('dialog[open]') || el.closest('form') || document.getElementById('app');
  document.addEventListener('focusin', e => {
    const t = e.target;
    if (t.tagName !== 'INPUT' || SKIP.test(t.type) || t.hasAttribute('enterkeyhint')) return;
    const list = fields(scope(t) || document), last = list[list.length - 1] === t;
    t.setAttribute('enterkeyhint', last && t.form ? 'done' : 'next');
  });
  // dodir na polje u kom već nešto piše označi ceo sadržaj, pa se odmah kuca nova vrednost („kom“ → „m²“)
  document.addEventListener('focusin', e => {
    const t = e.target;
    if (t.tagName !== 'INPUT' || !/^(text|tel|number|email|)$/.test(t.type) || !t.value || t.closest('.v20search')) return;
    t._twSel = true;
    setTimeout(() => { try { if (document.activeElement === t) t.select(); } catch (x) { /* ignore */ } }, 0);
  });
  document.addEventListener('mouseup', e => { const t = e.target; if (t && t._twSel) { t._twSel = false; e.preventDefault(); } }, true);
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (e.key !== 'Enter' || e.isComposing || t.tagName !== 'INPUT' || SKIP.test(t.type)) return;
    const sc = scope(t); if (!sc) return;
    const list = fields(sc), i = list.indexOf(t);
    if (i >= 0 && i < list.length - 1) { e.preventDefault(); list[i + 1].focus(); try { list[i + 1].select && list[i + 1].type !== 'number' && list[i + 1].select(); } catch (x) { /* ignore */ } return; }
    if (t.form) return; // poslednje polje u formi: običan „pošalji“
    const dlg = t.closest('dialog[open]');
    const primary = dlg && (dlg.querySelector('.gfoot .gprimary, .gfoot .v15-primary, .jwbuttons button:not([type=button]), .v15-primary, .gprimary'));
    e.preventDefault(); t.blur();
    if (primary && !primary.disabled) primary.click();
  });
})();

// ---------- ponuda: fotografija u zaglavlju i kad pregledač ne dozvoli izvoz slike sa diska ----------
(function () {
  'use strict';
  const B = window.TW_BRAND || {};
  let ready = null;
  const exportable = img => { try { const c = document.createElement('canvas'); c.width = c.height = 1; const t = c.getContext('2d'); t.drawImage(img, 0, 0, 1, 1); t.getImageData(0, 0, 1, 1); return true; } catch (e) { return false; } };
  const loadScript = src => new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = res; document.head.appendChild(s); });
  function printHeader() {
    if (ready) return ready;
    ready = (async () => {
      let img = window.twHeaderImg;
      if (img && !img.complete) { try { await img.decode(); } catch (e) { /* nije učitana */ } }
      if (img && img.naturalWidth && exportable(img)) return;
      if (!B.headerPrint) return;
      if (!window.TW_HEADER_DATA) await loadScript(B.headerPrint);
      if (!window.TW_HEADER_DATA) return;
      const im = new Image(); im.src = window.TW_HEADER_DATA;
      try { await im.decode(); window.twHeaderImg = im; } catch (e) { /* ostaje tamna traka */ }
    })();
    return ready;
  }
  if (typeof offer === 'function') {
    const offer1 = offer;
    offer = async function () { await printHeader(); return offer1.apply(this, arguments); };
  }
  if (typeof downloadOffer === 'function') {
    const dl1 = downloadOffer;
    downloadOffer = async function () { await printHeader(); return dl1.apply(this, arguments); };
  }
})();
