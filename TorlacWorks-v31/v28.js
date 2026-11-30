// v28: licenca u aplikaciji. Istekla licenca = samo pregled (poslovi, novac, rezervna kopija rade;
// novi posao, obračun i ponuda traže produženje). Upozorenje 14 dana pre isteka. Odeljak „Licenca“ u Podešavanjima.
// Proveru pre pokretanja radi licenca.js + boot.js. Učitava se poslednji.
(function () {
  'use strict';
  const LIC = window.TorlacLicense;
  if (!LIC) return;
  const st = () => window.twLicense || { state: 'none' };
  const expired = () => st().state === 'expired';
  const toast = (t, k) => window.twToast ? window.twToast(t, k) : alert(t);

  async function renew() {
    const r = await LIC.sendRequest('renew');
    if (r === 'copied') toast('Zahtev je kopiran. Pošalji ga Milošu Pantiću.');
    else if (r === 'failed') toast('ID uređaja: ' + LIC.deviceId());
  }
  window.twLicenseRenew = renew;

  function blocked() {
    const ask = window.twAsk;
    const text = 'Licenca je istekla ' + LIC.fmt(st().data.exp) + '. Poslovi i podaci su sačuvani i mogu da se pregledaju; za nove poslove i ponude potrebno je produženje.';
    if (ask) ask({ title: 'Licenca je istekla', text, buttons: [[true, 'Zatraži produženje', 'v15-primary'], [false, 'Zatvori']] }).then(ok => { if (ok) renew(); });
    else if (confirm(text + '\n\nPoslati zahtev za produženje?')) renew();
  }
  // Funkcije koje prave nešto novo; pregled, uplate i rezervna kopija ostaju slobodni.
  const guard = name => {
    const f = window[name]; if (typeof f !== 'function') return;
    window[name] = function () { if (expired()) { blocked(); return; } return f.apply(this, arguments); };
  };
  ['newJob', 'commitJob', 'offer', 'downloadOffer', 'shareOffer', 'twFinish', 'twSaveMeasures'].forEach(guard);

  function line() {
    const s = st(), d = s.data || {};
    if (s.state === 'expired') return `<b class="v28bad">Istekla ${LIC.fmt(d.exp)}</b>`;
    if (!d.exp) return '<b>Trajna licenca</b>';
    return `<b>Važi do ${LIC.fmt(d.exp)}</b> <span>· još ${s.daysLeft} ${s.daysLeft === 1 ? 'dan' : 'dana'}</span>`;
  }

  function settingsExtras() {
    const box = document.querySelector('.v20settings'); if (!box || box.querySelector('.v28lic')) return;
    const anchor = box.querySelector('.v21twabout') || box.lastElementChild;
    const d = st().data || {};
    anchor.insertAdjacentHTML('beforebegin', `<section class="v20sec v28lic"><div class="v20sech"><h2>Licenca</h2></div>
<p class="v28line">${line()}</p>
<p class="v20note">${d.firm ? 'Na ime: <b>' + escape(d.firm) + '</b> · ' : ''}ID uređaja: <b class="v28id">${escape(LIC.deviceId())}</b></p>
<div class="v24rbtns"><button class="v20second" onclick="twLicenseRenew()">${d.exp ? 'Zatraži produženje' : 'Pošalji ID uređaja'}</button><button class="v20second" onclick="twLicenseEnter()">Unesi novi kod</button></div>
<p class="v20note">Licenca važi samo na ovom telefonu i ne prenosi se rezervnom kopijom. Na novom telefonu: vrati kopiju i zatraži novi kod.</p></section>`);
  }
  const escape = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  window.twLicenseEnter = function () {
    const t = prompt('Nalepi aktivacioni kod ili celu poruku sa linkom:');
    if (!t) return;
    LIC.activate(t).then(r => {
      if (r.state === 'ok' || r.state === 'expired') { window.twLicense = r; toast(r.state === 'ok' ? 'Licenca je produžena.' : 'Kod je ispravan, ali je već istekao.', r.state === 'ok' ? '' : 'err'); render(); }
      else toast(r.state === 'other' ? 'Ovaj kod je za drugi uređaj.' : 'Kod nije ispravan.', 'err');
    });
  };

  function homeExtras() {
    const sheet = document.querySelector('.v15sheet'); if (!sheet || sheet.querySelector('.v28banner')) return;
    const s = st();
    const soon = s.state === 'ok' && s.daysLeft != null && s.daysLeft <= 14;
    if (!expired() && !soon) return;
    const txt = expired() ? '<b>Licenca je istekla</b><small>Samo pregled. Dodirni za produženje.</small>' : `<b>Licenca ističe ${LIC.fmt(s.data.exp)}</b><small>Još ${s.daysLeft} ${s.daysLeft === 1 ? 'dan' : 'dana'}. Dodirni za produženje.</small>`;
    sheet.insertAdjacentHTML('afterbegin', `<button class="v28banner${expired() ? ' bad' : ''}" onclick="twLicenseRenew()"><span>${txt}</span></button>`);
  }

  const render0 = render;
  render = function () {
    render0();
    if (page === 'Pregled') homeExtras();
    if (page === 'Podešavanja') settingsExtras();
  };
  document.body.classList.toggle('v28ro', expired());
  if (window.twLicenseNote) { const n = window.twLicenseNote; window.twLicenseNote = ''; setTimeout(() => toast(n), 400); }
  render();
})();
