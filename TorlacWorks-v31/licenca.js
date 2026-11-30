// Licenca vezana za uređaj, radi bez interneta i bez servera.
// Aktivacioni kod = podaci (ID uređaja, firma, datum isteka) potpisani tajnim ključem (ECDSA P-256).
// Tajni ključ postoji SAMO u alatu licenca-generator.html na računaru Miloša Pantića; ovde je javni ključ,
// kojim se kod može samo proveriti, ne i napraviti. Licenca se ne prenosi kroz rezervnu kopiju.
(function (root) {
  'use strict';
  const PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'QJx8Vhv5m8ZsNaqAx_9EHm3we8AOKzJ8uZ3nDMzBWdI', y: 'llcbr2lhubBynl5ZpeYMOW0SCRDSehx_ApIYNrbHtyI' };
  const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // bez 0/O i 1/I, lako se čita preko telefona

  const b64u = {
    enc(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { const s = atob(String(str).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(str).length + 3) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); }
  };
  const utf8 = { enc: s => new TextEncoder().encode(s), dec: b => new TextDecoder().decode(b) };

  function newDeviceId(rand) {
    const r = rand || (n => crypto.getRandomValues(new Uint8Array(n)));
    const b = r(8); let s = '';
    for (let i = 0; i < 8; i++) s += ABC[b[i] % 32];
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  const normId = id => String(id || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/(.{4})(?=.)/, '$1-');

  // Iz poruke ili linka izvadi sam kod (radi i kad se nalepi cela poruka sa linkom).
  function extractCode(text) {
    const t = String(text || '').trim();
    const m = t.match(/aktiviraj=([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)/) || t.match(/([A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{40,})/);
    return m ? m[1] : '';
  }

  function parse(code) {
    const parts = String(code || '').split('.');
    if (parts.length !== 2) return null;
    try {
      const raw = b64u.dec(parts[0]), sig = b64u.dec(parts[1]);
      const p = JSON.parse(utf8.dec(raw));
      if (!p || p.v !== 1 || !p.d) return null;
      return { raw, sig, data: { device: normId(p.d), firm: p.f || '', exp: p.e || '', issued: p.i || '' } };
    } catch (e) { return null; }
  }

  async function verify(code, subtle, pubKey) {
    const s = subtle || (root.crypto && root.crypto.subtle);
    const p = parse(code); if (!p || !s) return null;
    try {
      const key = await s.importKey('jwk', pubKey || PUBLIC_KEY, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await s.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, p.sig, p.raw);
      return ok ? p.data : null;
    } catch (e) { return null; }
  }

  // Datum na telefonu se može vratiti unazad; pamtimo najkasniji viđeni dan i njega koristimo.
  function effectiveToday(now, seen) {
    const t = now.slice(0, 10);
    return seen && seen > t ? seen : t;
  }
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);

  function evaluate(data, deviceId, today) {
    if (!data) return { state: 'invalid' };
    if (data.device !== normId(deviceId)) return { state: 'other', data };
    if (data.exp && today > data.exp) return { state: 'expired', data, daysLeft: daysBetween(today, data.exp) };
    return { state: 'ok', data, daysLeft: data.exp ? daysBetween(today, data.exp) : null };
  }

  const api = { PUBLIC_KEY, newDeviceId, normId, extractCode, parse, verify, evaluate, effectiveToday, daysBetween, b64u, utf8 };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------------- pregledač ----------------
  const LS = (() => { try { return root.localStorage; } catch (e) { return null; } })();
  const get = k => { try { return LS && LS.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { LS && LS.setItem(k, v); } catch (e) { /* privatni režim */ } };

  function deviceId() {
    let id = get('twDevice');
    if (!id) { id = newDeviceId(); set('twDevice', id); }
    return id;
  }
  function today() {
    const d = new Date(), now = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString();
    const t = effectiveToday(now, get('twLicSeen'));
    set('twLicSeen', t);
    return t;
  }

  async function check(code) {
    const c = code != null ? code : get('twLicense');
    if (!c) return { state: 'none' };
    return evaluate(await verify(c), deviceId(), today());
  }
  async function activate(text) {
    const code = extractCode(text);
    if (!code) return { state: 'invalid' };
    const r = await check(code);
    if (r.state === 'ok' || r.state === 'expired') { set('twLicense', code); }
    return r;
  }

  function requestText(kind) {
    const p = root.TW_PROFILE || {};
    return [kind === 'renew' ? 'TorlacWorks — zahtev za produženje licence' : 'TorlacWorks — zahtev za aktivaciju',
      p.name ? 'Firma: ' + p.name : '', p.person ? 'Ime: ' + p.person : '', 'ID uređaja: ' + deviceId()].filter(Boolean).join('\n');
  }
  const isPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* nastavi */ }
    const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ništa */ }
    ta.remove(); return ok;
  }
  // Vraća 'shared' | 'viber' | 'copied' | 'failed'
  async function sendRequest(kind) {
    const text = requestText(kind);
    if (navigator.share && isPhone()) {
      try { await navigator.share({ text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    if (isPhone()) { location.href = 'viber://forward?text=' + encodeURIComponent(text); return 'viber'; }
    return (await copy(text)) ? 'copied' : 'failed';
  }

  const fmt = iso => iso ? iso.split('-').reverse().join('.') + '.' : '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- instalacija pre aktivacije ----------
  let installEvt = null;
  root.addEventListener && root.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; const b = document.getElementById('twgInstall'); if (b) b.hidden = false; const n = document.getElementById('twgInstallNote'); if (n) n.hidden = true; });
  const standalone = () => { try { return root.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  const isIOS = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function registerSW() { try { if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* ništa */ } }

  // Ekran za aktivaciju. reason: 'none' | 'invalid' | 'other' (kod za drugi uređaj) ; foreign = kod iz linka
  function showGate(reason, foreign) {
    document.querySelectorAll('#twgate').forEach(n => n.remove());
    const g = document.createElement('div'); g.id = 'twgate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'Aktivacija');
    const id = deviceId(), ios = isIOS(), installStep = !standalone();
    const msg = reason === 'other'
      ? '<p class="twg-warn">Ovaj kod je napravljen za drugi uređaj.</p>' + (foreign ? '<p class="twg-note">Ako na iPhone-u aplikaciju otvaraš sa ikonice na početnom ekranu: kopiraj kod ispod, otvori aplikaciju sa ikonice i nalepi ga tamo.</p><button type="button" class="twg-second" id="twgCopyCode">Kopiraj kod</button>' : '')
      : reason === 'invalid' ? '<p class="twg-warn">Kod nije ispravan. Proveri da li je nalepljen ceo.</p>' : '';
    g.innerHTML = `<div class="twg-card">
      <img class="twg-logo" src="${esc((root.TW_BRAND && root.TW_BRAND.logo) || 'torlacworks-logo-light.png')}" alt="TorlacWorks">
      <h1>Aktivacija aplikacije</h1>
      <p class="twg-lead">${installStep ? 'Prvo instaliraj aplikaciju, pa iz nje pošalji zahtev. Aktivacioni link stiže porukom.' : 'Pošalji zahtev, a aktivacioni link stiže porukom. Ovo se radi samo jednom.'}</p>
      ${msg}
      ${installStep ? `<div class="twg-step"><b>1. Instaliraj aplikaciju</b>
        <button type="button" class="twg-main" id="twgInstall"${installEvt ? '' : ' hidden'}>Instaliraj aplikaciju</button>
        <p class="twg-note" id="twgInstallNote"${installEvt ? ' hidden' : ''}>${ios ? 'U Safariju dodirni <b>Podeli</b> (kvadrat sa strelicom) → <b>Dodaj na početni ekran</b>. Zatim otvori TorlacWorks sa ikonice i tamo pošalji zahtev.' : 'U meniju pregledača (⋮) izaberi <b>Instaliraj aplikaciju</b> ili <b>Dodaj na početni ekran</b>, pa otvori aplikaciju sa ikonice.'}</p>
      </div><div class="twg-step"><b>2. Pošalji zahtev</b></div>` : ''}
      <div class="twg-id"><small>ID ovog uređaja</small><b>${esc(id)}</b></div>
      ${ios && installStep ? '<button type="button" class="twg-link" id="twgShowSend">Koristiću je u Safariju — pošalji zahtev odavde</button>' : ''}
      <button type="button" class="${installStep ? 'twg-second' : 'twg-main'}" id="twgSend"${ios && installStep ? ' hidden' : ''}>Pošalji zahtev</button>
      <p class="twg-status" id="twgStatus" aria-live="polite"></p>
      <details class="twg-more"${reason === 'invalid' ? ' open' : ''}><summary>Imam kod — nalepi ga ovde</summary>
        <textarea id="twgCode" rows="3" placeholder="Nalepi poruku ili kod"></textarea>
        <button type="button" class="twg-second" id="twgActivate">Aktiviraj</button>
      </details>
      <div class="twg-foot"><img src="torlac-solutions-logo.svg" alt=""><span>Torlac Solutions · torlacsolutions.com</span></div>
    </div>`;
    document.body.appendChild(g);
    document.body.classList.add('twgated');
    const status = t => { g.querySelector('#twgStatus').textContent = t; };
    g.querySelector('#twgSend').onclick = async () => {
      const r = await sendRequest('activate');
      status(r === 'copied' ? 'Zahtev je kopiran. Pošalji ga porukom Milošu Pantiću.' : r === 'failed' ? 'Pošalji Milošu Pantiću ID uređaja: ' + id : r === 'cancel' ? '' : 'Kad stigne link, samo ga dodirni.');
    };
    g.querySelector('#twgActivate').onclick = async () => {
      const r = await activate(g.querySelector('#twgCode').value);
      if (r.state === 'ok' || r.state === 'expired') { location.replace(location.pathname); return; }
      showGate(r.state === 'other' ? 'other' : 'invalid');
    };
    const ib = g.querySelector('#twgInstall');
    if (ib) ib.onclick = async () => {
      if (!installEvt) return;
      installEvt.prompt();
      try { const c = await installEvt.userChoice; if (c && c.outcome === 'accepted') { ib.hidden = true; status('Aplikacija je instalirana. Otvori TorlacWorks sa ikonice i pošalji zahtev.'); } } catch (e) { /* ništa */ }
      installEvt = null;
    };
    const ss = g.querySelector('#twgShowSend');
    if (ss) ss.onclick = () => { ss.hidden = true; g.querySelector('#twgSend').hidden = false; };
    const cc = g.querySelector('#twgCopyCode');
    if (cc) cc.onclick = async () => { status((await copy(foreign)) ? 'Kod je kopiran.' : 'Kopiranje nije uspelo — zadrži prst na linku i izaberi „Kopiraj“.'); };
  }

  // Poziva boot.js pre učitavanja aplikacije. Vraća stanje; kad je 'none' / 'invalid' / 'other' prikazuje ekran.
  async function gate() {
    registerSW();
    const m = (location.hash || '').match(/aktiviraj=([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)/);
    let fromLink = null;
    if (m) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ništa */ }
      fromLink = await activate(m[1]);
      if (fromLink.state === 'other' || fromLink.state === 'invalid') {
        // kod iz linka nije za ovaj uređaj; ako je ovde već aktivno, ništa ne diramo
        const cur = await check();
        if (cur.state === 'ok' || cur.state === 'expired') { finish(cur, 'Link je za drugi uređaj; ovde je licenca već aktivna.'); return cur; }
        showGate(fromLink.state, m[1]); return fromLink;
      }
    }
    const r = await check();
    if (r.state === 'ok' || r.state === 'expired') { finish(r, fromLink ? 'Aplikacija je aktivirana.' : ''); return r; }
    showGate(r.state === 'none' ? 'none' : r.state); return r;
  }
  function finish(r, note) {
    root.twLicense = r;
    if (note) root.twLicenseNote = note;
  }

  root.TorlacLicense = Object.assign({}, api, { deviceId, check, activate, gate, sendRequest, requestText, showGate, copy, fmt });
})(typeof window !== 'undefined' ? window : globalThis);
