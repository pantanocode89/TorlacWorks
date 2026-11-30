// Loads saved data first, then starts the app, so app.js can stay synchronous.
(function () {
  const add = src => new Promise(resolve => {
    const s = document.createElement('script');
    s.src = src; s.async = false; s.onload = s.onerror = resolve;
    document.body.appendChild(s);
  });
  // Licenca se proverava pre svega (licenca.js); bez važeće licence prikazuje se samo ekran za aktivaciju.
  const lic = window.TorlacLicense ? window.TorlacLicense.gate() : Promise.resolve({ state: 'none' });
  lic.then(r => (r && (r.state === 'ok' || r.state === 'expired')) ? TorlacStore.load().catch(() => null) : Promise.reject('locked')).then(data => {
    window.__twdb = data;
    return add('logic.js?v=11').then(() => add('app.js?v=29')).then(() => add('v15.js?v=1')).then(() => add('v16.js?v=5')).then(() => add('v17.js?v=5')).then(() => add('v18.js?v=14')).then(() => add('v20.js?v=10')).then(() => add('v21.js?v=7')).then(() => add('v22.js?v=4')).then(() => add('v24.js?v=6')).then(() => add('v25.js?v=2')).then(() => add('v26.js?v=1')).then(() => add('v27.js?v=2')).then(() => add('v28.js?v=1')).then(() => add('v29.js?v=2')).then(() => add('v30.js?v=1')).then(() => add('v31.js?v=1'));
  }).then(() => {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }).catch(() => { /* zaključano: ekran za aktivaciju je već prikazan */ });
})();
